<?php

namespace App\Services\Dispatch;

use App\Enums\BookingStatus;
use App\Models\Booking;
use App\Models\Passenger;
use App\Models\Rider;
use App\Models\TripMessage;
use App\Support\TripChatPhrases;
use Illuminate\Support\Facades\DB;

/**
 * In-app chat between the passenger and the assigned rider of one booking.
 *
 * Rules (all decided here, on the server, never in React):
 *  - messages can be SENT only while a rider is committed to the trip (assigned, arrived or in progress);
 *  - once the trip ends or is cancelled the chat is locked: nobody can send any more;
 *  - every message is saved, so Support Staff can read the conversation when a complaint is linked to the trip;
 *  - a trip holds at most MAX_MESSAGES messages, so the chat cannot be used to flood the database.
 */
class TripChatService
{
    /** Statuses in which the chat is open for sending. */
    public const OPEN = BookingStatus::RIDER_COMMITTED;

    public const MAX_LENGTH = 500;

    public const MAX_MESSAGES = 300;

    public const ROLE_PASSENGER = 'passenger';

    public const ROLE_RIDER = 'rider';

    public function isOpen(Booking $booking): bool
    {
        return in_array($booking->booking_status, self::OPEN, true);
    }

    /**
     * Messages for one side of the chat. $after = the last message id the browser already has (so polling is cheap).
     * $markRead is true only while the person has the chat panel OPEN, so a collapsed chat keeps its unread badge.
     *
     * @return array{open: bool, messages: list<array<string, mixed>>, quick_replies: list<array{key: string, text: string}>, unread: int, max_length: int}
     */
    public function thread(Booking $booking, string $viewerRole, int $after = 0, bool $markRead = false): array
    {
        $other = $viewerRole === self::ROLE_RIDER ? self::ROLE_PASSENGER : self::ROLE_RIDER;

        $unreadQuery = TripMessage::where('booking_id', $booking->id)->where('sender_role', $other)->whereNull('read_at');
        if ($markRead) {
            (clone $unreadQuery)->update(['read_at' => now()]);
        }

        $rows = TripMessage::where('booking_id', $booking->id)
            ->when($after > 0, fn ($q) => $q->where('id', '>', $after))
            ->orderByDesc('id')->limit(100)->get()->reverse()->values();

        return [
            'open' => $this->isOpen($booking),
            'messages' => $rows->map(fn (TripMessage $m) => $this->present($m, $viewerRole))->all(),
            'quick_replies' => TripChatPhrases::list($viewerRole),
            'unread' => $unreadQuery->count(),
            'max_length' => self::MAX_LENGTH,
        ];
    }

    /**
     * Save one message. $quickKey (a TripChatPhrases key) wins over $body when given.
     *
     * @return array{ok: bool, code: string, message: string, data?: array<string, mixed>}
     */
    public function send(Booking $booking, string $role, ?int $userId, ?string $body, ?string $quickKey = null): array
    {
        $quick = $quickKey !== null && $quickKey !== '' ? (TripChatPhrases::for($role)[$quickKey] ?? null) : null;
        $text = $quick ?? $this->clean((string) $body);
        if ($text === '') {
            return ['ok' => false, 'code' => 'empty', 'message' => 'Type a message first.'];
        }

        return DB::transaction(function () use ($booking, $role, $userId, $text, $quick) {
            // Lock the booking row so a message can never slip in after the trip has just ended.
            $b = Booking::whereKey($booking->id)->lockForUpdate()->first();
            if (! $b || ! $this->isOpen($b)) {
                return ['ok' => false, 'code' => 'chat_closed', 'message' => 'This chat is closed because the trip is no longer active.'];
            }
            if (TripMessage::where('booking_id', $b->id)->count() >= self::MAX_MESSAGES) {
                return ['ok' => false, 'code' => 'limit', 'message' => 'This chat reached its message limit. Please use Call Rider instead.'];
            }

            $m = TripMessage::create([
                'booking_id' => $b->id,
                'sender_role' => $role,
                'sender_user_id' => $userId,
                'body' => $text,
                'is_quick_reply' => $quick !== null,
            ]);

            return ['ok' => true, 'code' => 'sent', 'message' => 'Sent.', 'data' => $this->present($m, $role)];
        });
    }

    /**
     * The whole conversation, oldest first, for Support Staff (read-only). Sender names come from the booking's
     * passenger and assigned rider.
     *
     * @return array{count: int, passenger_name: string|null, rider_name: string|null, messages: list<array<string, mixed>>}
     */
    public function transcript(Booking $booking): array
    {
        $messages = TripMessage::where('booking_id', $booking->id)->orderBy('id')->get();

        return [
            'count' => $messages->count(),
            'passenger_name' => Passenger::whereKey($booking->passenger_id)->value('full_name') ?: null,
            'rider_name' => $booking->rider_id ? (Rider::whereKey($booking->rider_id)->value('full_name') ?: null) : null,
            'messages' => $messages->map(fn (TripMessage $m) => [
                'id' => $m->id,
                'sender' => $m->sender_role,
                'body' => $m->body,
                'quick' => $m->is_quick_reply,
                'created_at' => $m->created_at?->toIso8601String(),
            ])->all(),
        ];
    }

    /** @return array<string, mixed> */
    private function present(TripMessage $m, string $viewerRole): array
    {
        return [
            'id' => $m->id,
            'mine' => $m->sender_role === $viewerRole,
            'sender' => $m->sender_role,
            'body' => $m->body,
            'quick' => $m->is_quick_reply,
            'read' => $m->read_at !== null,
            'created_at' => $m->created_at?->toIso8601String(),
        ];
    }

    /** Trim, remove control characters, collapse long blank runs and cap the length. */
    private function clean(string $body): string
    {
        $body = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $body) ?? '';
        $body = preg_replace("/\n{3,}/", "\n\n", str_replace("\r", '', trim($body))) ?? '';

        return mb_substr($body, 0, self::MAX_LENGTH);
    }
}
