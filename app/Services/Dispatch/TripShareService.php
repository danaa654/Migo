<?php

namespace App\Services\Dispatch;

use App\Enums\BookingStatus;
use App\Models\Booking;
use App\Models\Passenger;
use App\Models\TripShare;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Live trip sharing: a passenger creates a read-only tracking link for family or friends.
 *
 * Privacy rules (all decided here, on the server):
 *  - the link only exists while a rider is committed to the trip (assigned, arrived or in progress);
 *  - the public view is a WHITELIST: no phone numbers, no fare, no account details, rider shown as "First L.";
 *  - once the trip ends, the passenger stops sharing, or the link expires, no location is returned any more.
 */
class TripShareService
{
    /** Statuses in which a passenger can start sharing: a rider is committed to the trip. */
    public const SHAREABLE = BookingStatus::RIDER_COMMITTED;

    /** A link also dies on its own after this many hours, even if a trip somehow never ends. */
    private const VALID_HOURS = 12;

    public function __construct(private TripService $trips) {}

    /** The booking's current usable link, if any. */
    public function current(Booking $booking): ?TripShare
    {
        return TripShare::where('booking_id', $booking->id)->active()->latest('id')->first();
    }

    /**
     * Start sharing (or return the link that is already on, so pressing the button twice never makes two links).
     *
     * @return array{ok: bool, code: string, message: string, share?: TripShare}
     */
    public function start(Booking $booking, ?int $userId): array
    {
        return DB::transaction(function () use ($booking, $userId) {
            // Lock the booking row: re-checks the status and stops two quick taps from creating two links.
            $b = Booking::whereKey($booking->id)->lockForUpdate()->first();
            if (! $b || ! in_array($b->booking_status, self::SHAREABLE, true)) {
                return ['ok' => false, 'code' => 'not_shareable', 'message' => 'You can share your trip once a rider has accepted it.'];
            }

            $share = TripShare::where('booking_id', $b->id)->active()->latest('id')->first()
                ?? TripShare::create([
                    'booking_id' => $b->id,
                    'created_by_user_id' => $userId,
                    'token' => Str::random(40),
                    'expires_at' => now()->addHours(self::VALID_HOURS),
                ]);

            return ['ok' => true, 'code' => 'shared', 'message' => 'Trip sharing is on.', 'share' => $share];
        });
    }

    /** Stop sharing: every open link of this booking stops working at once. */
    public function stop(Booking $booking): void
    {
        TripShare::where('booking_id', $booking->id)->whereNull('revoked_at')->update(['revoked_at' => now()]);
    }

    /**
     * What the passenger sees about their own link (the link itself plus how many times it was opened).
     *
     * @return array{url: string, expires_at: string, views: int, last_viewed_at: string|null}
     */
    public function present(TripShare $share): array
    {
        return [
            'url' => route('track.show', ['token' => $share->token]),
            'expires_at' => $share->expires_at->toIso8601String(),
            'views' => $share->view_count,
            'last_viewed_at' => $share->last_viewed_at?->toIso8601String(),
        ];
    }

    /**
     * What a family member sees when they open the link. Null = no such link (the controller answers 404).
     * Anything other than state "active" carries NO location and NO rider details.
     *
     * @return array<string, mixed>|null
     */
    public function publicView(string $token, bool $countView = false): ?array
    {
        $share = TripShare::where('token', $token)->first();
        $booking = $share ? Booking::find($share->booking_id) : null;
        if (! $share || ! $booking) {
            return null;
        }

        $first = $this->firstName(Passenger::whereKey($booking->passenger_id)->value('full_name'));
        $status = BookingStatus::tryFrom($booking->booking_status);

        if ($share->revoked_at !== null) {
            return ['state' => 'stopped', 'passenger_first_name' => $first];
        }
        if ($status?->isTerminal()) {
            $endedAt = $booking->completed_at ?? $booking->cancelled_at ?? $booking->updated_at;

            return [
                'state' => 'ended', 'passenger_first_name' => $first,
                'outcome' => $booking->booking_status === 'completed' ? 'completed' : 'cancelled',
                'ended_at' => $endedAt?->toIso8601String(),
            ];
        }
        if ($share->expires_at->isPast()) {
            return ['state' => 'expired', 'passenger_first_name' => $first];
        }

        $this->recordView($share, $countView);

        // The rider cancelled and the system is looking for a new one: the same link keeps working once one is found.
        if (! in_array($booking->booking_status, self::SHAREABLE, true)) {
            return ['state' => 'waiting', 'passenger_first_name' => $first];
        }

        // Reuse the passenger's own live view (ETA, distance, GPS freshness) but copy out only what a stranger may see.
        $live = $this->trips->live($booking);
        $rider = $live['rider'];

        return [
            'state' => 'active',
            'status' => $live['status'],
            'service_label' => $live['service_label'],
            'passenger_first_name' => $first,
            'pickup_location' => $live['pickup_location'],
            'destination' => $live['destination'],
            'pickup' => $live['pickup'],
            'dest' => $live['dest'],
            'rider' => $rider ? [
                'name' => $this->shortName($rider['name']),
                'photo_url' => $rider['photo_url'],
                'plate' => $rider['plate'],
                'vehicle_type' => $rider['vehicle_type'],
                'rating' => $rider['rating'],
                'rating_count' => $rider['rating_count'],
            ] : null,
            'rider_location' => $live['rider_location'],
            'eta_minutes' => $live['eta_minutes'],
            'distance_to_target_m' => $live['distance_to_target_m'],
            'updated_at' => now()->toIso8601String(),
        ];
    }

    /** A page opening counts as a view; ordinary refreshes only keep "last viewed" fresh (at most once a minute). */
    private function recordView(TripShare $share, bool $countView): void
    {
        $query = TripShare::whereKey($share->id);
        if ($countView) {
            $query->update(['view_count' => DB::raw('view_count + 1'), 'last_viewed_at' => now()]);
        } elseif (! $share->last_viewed_at || $share->last_viewed_at->lt(now()->subMinute())) {
            $query->update(['last_viewed_at' => now()]);
        }
    }

    private function firstName(?string $fullName): ?string
    {
        $parts = preg_split('/\s+/', trim((string) $fullName), -1, PREG_SPLIT_NO_EMPTY);

        return $parts ? $parts[0] : null;
    }

    /** "Juan Dela Cruz" -> "Juan C." */
    private function shortName(string $fullName): string
    {
        $parts = preg_split('/\s+/', trim($fullName), -1, PREG_SPLIT_NO_EMPTY) ?: [];
        if (count($parts) < 2) {
            return $parts[0] ?? '';
        }

        return $parts[0].' '.mb_strtoupper(mb_substr(end($parts), 0, 1)).'.';
    }
}
