<?php

namespace App\Services\Dispatch;

use App\Models\Booking;
use App\Models\Complaint;
use App\Models\Passenger;
use App\Models\Rider;
use App\Models\RiderLocation;
use App\Models\SosAlert;
use App\Support\PhilippinePhone;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * The SOS button, for the passenger AND for the rider.
 *
 * What one press does (all decided here, on the server):
 *  - works only while a rider is committed to the trip (assigned, arrived or in progress); pressing again while an alert
 *    of the same person is active never makes a second one;
 *  - files an INCIDENT report (safety, category "threat") linked to the trip, so it follows the normal Support Center
 *    handling and Support Staff can also read the trip chat. It does not name the other person: SOS says "I need help",
 *    not "this person did something", so nobody gets penalty points or a "report filed" notice from it;
 *  - puts a top notification in the staff feed (same feed and type as other incident reports);
 *  - saves the location (the phone's GPS, else the rider's last GPS, else the pickup point);
 *  - passenger SOS only: makes sure the live tracking link exists and saves a COPY of the emergency contact.
 * The other person on the trip is never told about an SOS (that could make a dangerous situation worse).
 * No SMS is sent by the app. The passenger texts their contact from their own phone (sms: link on the ride page).
 */
class SosService
{
    public const MAX_TRIGGERS_PER_HOUR = 10;

    public const BY_PASSENGER = 'passenger';

    public const BY_RIDER = 'rider';

    public function __construct(private TripShareService $shares) {}

    /** The booking's active (not cancelled) alert of this initiator, if any. */
    public function current(Booking $booking, string $initiator = self::BY_PASSENGER): ?SosAlert
    {
        return SosAlert::where('booking_id', $booking->id)->where('initiator', $initiator)->where('status', 'active')->latest('id')->first();
    }

    /** @return array{ok: bool, code: string, message: string, alert?: SosAlert} */
    public function trigger(Booking $booking, Passenger $passenger, ?int $userId, ?float $lat, ?float $lng, ?int $accuracy): array
    {
        return $this->fire($booking, self::BY_PASSENGER, $passenger, null, $userId, $lat, $lng, $accuracy);
    }

    /** @return array{ok: bool, code: string, message: string, alert?: SosAlert} */
    public function triggerAsRider(Booking $booking, Rider $rider, ?int $userId, ?float $lat, ?float $lng, ?int $accuracy): array
    {
        return $this->fire($booking, self::BY_RIDER, null, $rider, $userId, $lat, $lng, $accuracy);
    }

    /**
     * "I'm safe": the passenger says it was a false alarm. The incident report stays open so Support Staff can check
     * and close it themselves, and they get a notification.
     *
     * @return array{ok: bool, code: string, message: string}
     */
    public function cancel(Booking $booking, Passenger $passenger): array
    {
        return $this->cancelAlert($booking, self::BY_PASSENGER, $passenger->id, trim((string) $passenger->full_name) !== '' ? $passenger->full_name : 'The passenger');
    }

    /** @return array{ok: bool, code: string, message: string} */
    public function cancelAsRider(Booking $booking, Rider $rider): array
    {
        return $this->cancelAlert($booking, self::BY_RIDER, $rider->id, trim((string) $rider->full_name) !== '' ? 'Rider '.$rider->full_name : 'The rider');
    }

    /**
     * What the person who pressed SOS sees about their own alert.
     *
     * @return array{id: int, status: string, pressed_at: string, location_source: string, tracking_url: string|null}
     */
    public function present(SosAlert $alert, Booking $booking): array
    {
        $share = $alert->initiator === self::BY_PASSENGER ? $this->shares->current($booking) : null;

        return [
            'id' => $alert->id,
            'status' => $alert->status,
            'pressed_at' => $alert->created_at->toIso8601String(),
            'location_source' => $alert->location_source,
            'tracking_url' => $share ? route('track.show', ['token' => $share->token]) : null,
        ];
    }

    /**
     * Open SOS alerts for the staff dashboard panel and the alarm (everything whose incident report is still open).
     * "claimed" = a staff member already started investigating it; the alarm only rings for alerts nobody has claimed.
     * "false_alarm" = the person cancelled; shown so staff confirm they are safe, but it never rings.
     * "earlier" / "earlier_false_alarms" = how many SOS this person pressed before (spots misuse at a glance).
     *
     * @return array{alerts: list<array<string, mixed>>, unclaimed: int}
     */
    public function activeForStaff(int $limit = 20): array
    {
        $rows = SosAlert::query()
            ->join('complaints', 'complaints.id', '=', 'sos_alerts.complaint_id')
            ->leftJoin('passengers', 'passengers.id', '=', 'sos_alerts.passenger_id')
            ->leftJoin('riders', 'riders.id', '=', 'sos_alerts.rider_id')
            ->whereIn('complaints.complaint_status', Complaint::OPEN)
            ->orderByRaw("case when sos_alerts.status = 'active' then 0 else 1 end")
            ->orderByRaw("case complaints.complaint_status when 'pending' then 0 else 1 end")
            ->orderBy('sos_alerts.created_at')
            ->limit($limit)
            ->get(['sos_alerts.id as alert_id', 'sos_alerts.complaint_id', 'sos_alerts.status as sos_status', 'sos_alerts.created_at',
                'sos_alerts.location_source', 'sos_alerts.initiator', 'sos_alerts.passenger_id', 'sos_alerts.rider_id',
                'complaints.complaint_status', 'passengers.full_name as passenger_name', 'riders.full_name as rider_name']);

        $alerts = $rows->map(function ($r) {
            $isRider = $r->initiator === self::BY_RIDER;
            $earlier = $this->earlier((int) $r->alert_id, (string) $r->initiator, $r->passenger_id, $r->rider_id);

            return [
                'id' => $r->complaint_id,
                'initiator' => $isRider ? 'rider' : 'passenger',
                'passenger_name' => ($isRider ? $r->rider_name : $r->passenger_name) ?: ($isRider ? 'A rider' : 'A passenger'),
                'pressed_at' => $r->created_at->toIso8601String(),
                'false_alarm' => $r->sos_status === 'cancelled',
                'claimed' => $r->complaint_status !== 'pending',
                'location_source' => $r->location_source,
                'earlier' => $earlier['count'],
                'earlier_false_alarms' => $earlier['false_alarms'],
            ];
        })->values()->all();

        return [
            'alerts' => $alerts,
            'unclaimed' => count(array_filter($alerts, fn ($a) => ! $a['false_alarm'] && ! $a['claimed'])),
        ];
    }

    /**
     * What Support Staff see on the incident report: where, who to call, history and a live link while the trip is running.
     * Null when the report is not an SOS.
     *
     * @return array<string, mixed>|null
     */
    public function forComplaint(Complaint $complaint): ?array
    {
        $alert = SosAlert::where('complaint_id', $complaint->id)->first();
        if (! $alert) {
            return null;
        }

        $booking = Booking::find($alert->booking_id);
        $share = $booking ? $this->shares->current($booking) : null;
        $live = $share && $booking && in_array($booking->booking_status, TripShareService::SHAREABLE, true);
        $lat = $alert->latitude;
        $lng = $alert->longitude;
        $earlier = $this->earlier($alert->id, (string) $alert->initiator, $alert->passenger_id, $alert->rider_id);

        return [
            'initiator' => $alert->initiator === self::BY_RIDER ? 'rider' : 'passenger',
            'status' => $alert->status === 'cancelled' ? 'cancelled' : ($complaint->isOpen() ? 'active' : 'handled'),
            'pressed_at' => $alert->created_at->toIso8601String(),
            'cancelled_at' => $alert->cancelled_at?->toIso8601String(),
            'latitude' => $lat,
            'longitude' => $lng,
            'accuracy_m' => $alert->accuracy_m,
            'location_source' => $alert->location_source,
            'map_url' => $lat !== null ? sprintf('https://www.openstreetmap.org/?mlat=%s&mlon=%s#map=17/%s/%s', $lat, $lng, $lat, $lng) : null,
            'tracking_url' => $live ? route('track.show', ['token' => $share->token]) : null,
            'contact_name' => $alert->contact_name,
            'contact_phone' => $alert->contact_phone ? PhilippinePhone::format($alert->contact_phone) : null,
            'history' => [
                'previous' => $earlier['count'],
                'false_alarms' => $earlier['false_alarms'],
                'last_at' => $earlier['last_at'],
            ],
        ];
    }

    /** @return array{ok: bool, code: string, message: string, alert?: SosAlert} */
    private function fire(Booking $booking, string $initiator, ?Passenger $passenger, ?Rider $riderActor, ?int $userId, ?float $lat, ?float $lng, ?int $accuracy): array
    {
        $isRider = $initiator === self::BY_RIDER;

        return DB::transaction(function () use ($booking, $initiator, $isRider, $passenger, $riderActor, $userId, $lat, $lng, $accuracy) {
            // Lock the booking row: re-checks the status and stops two quick taps from making two alerts.
            $b = Booking::whereKey($booking->id)->when($isRider, fn ($q) => $q->where('rider_id', $riderActor->id))->lockForUpdate()->first();
            if (! $b || ! in_array($b->booking_status, TripShareService::SHAREABLE, true)) {
                return ['ok' => false, 'code' => 'not_active', 'message' => ($isRider ? 'SOS works while you have an active trip.' : 'SOS works once a rider has accepted your trip.').' If you are in danger, call 911 now.'];
            }
            if ($existing = $this->current($b, $initiator)) {
                return ['ok' => true, 'code' => 'already', 'message' => 'Your SOS alert is already with Migo Support.', 'alert' => $existing];
            }

            [$lat, $lng, $accuracy, $source] = $this->resolveLocation($b, $initiator, $lat, $lng, $accuracy);

            // Passenger SOS: reuse the tracking link the passenger already shared, otherwise start it (a false alarm stops it again).
            $share = null;
            $hadLink = false;
            if (! $isRider) {
                $hadLink = $this->shares->current($b) !== null;
                $started = $this->shares->start($b, $userId);
                $share = $started['ok'] ? $started['share'] : null;
            }

            $rider = $isRider ? $riderActor : ($b->rider_id ? Rider::find($b->rider_id) : null);
            $pax = $isRider ? ($b->passenger_id ? Passenger::find($b->passenger_id) : null) : $passenger;
            $reference = $b->booking_reference ?? 'no reference';
            $paxName = $pax && trim((string) $pax->full_name) !== '' ? $pax->full_name : 'A passenger';
            $riderName = $rider && trim((string) $rider->full_name) !== '' ? $rider->full_name : 'A rider';

            $report = Complaint::create([
                'reporter_id' => $isRider ? $riderActor->id : $passenger->id,
                'reporter_type' => $initiator,
                'report_type' => Complaint::TYPE_INCIDENT,
                'complaint_category' => 'threat',
                'description' => 'SOS alert pressed by the '.$initiator.' during an active trip. Open the SOS card on this page for the location'.($isRider ? '' : ' and the saved emergency contact').'. Treat this as urgent: contact the '.$initiator.' and the '.($isRider ? 'passenger' : 'rider').' right away. If nobody can be reached, escalate to the proper emergency services.',
                'complaint_status' => 'pending',
                'booking_id' => $b->id,
                'against_type' => null,
                'against_id' => null,
                'occurred_at' => now(),
                'incident_location' => $lat !== null ? sprintf('Live location at the SOS: %.5f, %.5f', $lat, $lng) : (string) $b->pickup_location,
            ]);

            DB::table('audit_logs')->insert([
                'id' => (string) Str::uuid(),
                'admin_id' => null,
                'action' => 'complaint.filed',
                'description' => null,
                'subject_type' => 'complaint',
                'subject_id' => $report->id,
                'created_at' => now(),
            ]);

            // Staff feed (user_id NULL). Same type as other incident reports, so only staff with the support area see it.
            DB::table('notifications')->insert([
                'id' => (string) Str::uuid(),
                'title' => 'SOS ALERT: '.$initiator.' needs help',
                'message' => $isRider
                    ? 'Rider '.$riderName.' (plate '.$rider->motorcycle_plate_number.') pressed SOS on trip '.$reference.($pax ? ' with passenger '.$paxName : '').'. Open it now.'
                    : $paxName.' pressed SOS on trip '.$reference.($rider ? ' (rider '.$riderName.', plate '.$rider->motorcycle_plate_number.')' : '').'. Open it now.',
                'notification_type' => 'incident_filed',
                'data' => json_encode(['url' => '/admin/complaints/'.$report->id]),
                'is_read' => false,
                'created_at' => now(),
            ]);

            $alert = SosAlert::create([
                'booking_id' => $b->id,
                'initiator' => $initiator,
                'passenger_id' => $isRider ? $b->passenger_id : $passenger->id,
                'rider_id' => $isRider ? $riderActor->id : $b->rider_id,
                'complaint_id' => $report->id,
                'trip_share_id' => $share?->id,
                'share_started_by_sos' => $share !== null && ! $hadLink,
                'latitude' => $lat,
                'longitude' => $lng,
                'accuracy_m' => $accuracy,
                'location_source' => $source,
                'contact_name' => $isRider ? null : $passenger->emergency_contact_name,
                'contact_phone' => $isRider ? null : $passenger->emergency_contact_phone,
                'status' => 'active',
            ]);

            return ['ok' => true, 'code' => 'sent', 'message' => 'SOS sent. Migo Support has been alerted.', 'alert' => $alert];
        });
    }

    /** @return array{ok: bool, code: string, message: string} */
    private function cancelAlert(Booking $booking, string $initiator, string $actorId, string $who): array
    {
        return DB::transaction(function () use ($booking, $initiator, $actorId, $who) {
            $alert = SosAlert::where('booking_id', $booking->id)->where('initiator', $initiator)->where('status', 'active')
                ->where($initiator === self::BY_RIDER ? 'rider_id' : 'passenger_id', $actorId)
                ->lockForUpdate()->latest('id')->first();
            if (! $alert) {
                return ['ok' => false, 'code' => 'none', 'message' => 'There is no active SOS alert to cancel.'];
            }

            $alert->update(['status' => 'cancelled', 'cancelled_at' => now()]);
            if ($alert->share_started_by_sos) {
                $this->shares->stop($booking);
            }

            DB::table('notifications')->insert([
                'id' => (string) Str::uuid(),
                'title' => 'SOS cancelled by the '.$initiator,
                'message' => $who.' says the SOS on trip '.($booking->booking_reference ?? '').' was a false alarm. Please confirm they are safe, then close the incident report.',
                'notification_type' => 'incident_filed',
                'data' => json_encode(['url' => '/admin/complaints/'.$alert->complaint_id]),
                'is_read' => false,
                'created_at' => now(),
            ]);

            return ['ok' => true, 'code' => 'cancelled', 'message' => 'SOS cancelled. Glad you are safe.'];
        });
    }

    /**
     * How many SOS the same person pressed BEFORE this one (older alert ids), how many of those were cancelled as false
     * alarms, and when the last one was.
     *
     * @return array{count: int, false_alarms: int, last_at: string|null}
     */
    private function earlier(int $beforeId, string $initiator, ?string $passengerId, ?string $riderId): array
    {
        $q = SosAlert::query()->where('id', '<', $beforeId)->where('initiator', $initiator === self::BY_RIDER ? self::BY_RIDER : self::BY_PASSENGER);
        $initiator === self::BY_RIDER ? $q->where('rider_id', $riderId) : $q->where('passenger_id', $passengerId);

        $last = (clone $q)->latest('id')->value('created_at');

        return [
            'count' => (clone $q)->count(),
            'false_alarms' => (clone $q)->where('status', 'cancelled')->count(),
            'last_at' => $last ? Carbon::parse($last)->toIso8601String() : null,
        ];
    }

    /**
     * @return array{0: float|null, 1: float|null, 2: int|null, 3: string} lat, lng, accuracy in metres, source:
     *                                                                     passenger (their phone) | rider_phone (the rider's phone) | rider (rider's last GPS on the server) | pickup | none
     */
    private function resolveLocation(Booking $b, string $initiator, ?float $lat, ?float $lng, ?int $accuracy): array
    {
        $valid = $lat !== null && $lng !== null && abs($lat) <= 90 && abs($lng) <= 180 && ! ($lat == 0.0 && $lng == 0.0);
        if ($valid) {
            return [round($lat, 7), round($lng, 7), $accuracy, $initiator === self::BY_RIDER ? 'rider_phone' : 'passenger'];
        }

        $loc = $b->rider_id ? RiderLocation::where('rider_id', $b->rider_id)->first() : null;
        if ($loc) {
            return [$loc->latitude, $loc->longitude, $loc->accuracy !== null ? (int) round($loc->accuracy) : null, 'rider'];
        }

        if ($b->pickup_lat !== null && $b->pickup_lng !== null) {
            return [$b->pickup_lat, $b->pickup_lng, null, 'pickup'];
        }

        return [null, null, null, 'none'];
    }
}
