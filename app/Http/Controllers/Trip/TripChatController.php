<?php

namespace App\Http\Controllers\Trip;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Services\Dispatch\TripChatService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Trip chat for BOTH sides. The passenger routes live under /customer (role:customer) and the rider routes under
 * /biker/dispatch (role:biker + biker.approved); the route name tells this controller which side is talking, and
 * every query is scoped to the signed-in person's OWN booking (404 otherwise, so booking ids cannot be probed).
 */
class TripChatController extends Controller
{
    /** Messages of the trip (poll with ?after=<last id>). */
    public function index(Request $request, string $booking, TripChatService $chat): JsonResponse
    {
        $role = $this->role($request);
        $b = $this->own($request, $booking, $role);

        if ($limited = $this->limited('read', $request, 120)) {
            return $limited;
        }

        return response()->json($chat->thread($b, $role, (int) $request->query('after', 0), $request->boolean('seen')));
    }

    /** Send a typed message or a one-tap quick reply. */
    public function store(Request $request, string $booking, TripChatService $chat): JsonResponse
    {
        $role = $this->role($request);
        $b = $this->own($request, $booking, $role);

        if ($limited = $this->limited('send', $request, 30)) {
            return $limited;
        }

        $data = $request->validate([
            'body' => ['nullable', 'string', 'max:'.TripChatService::MAX_LENGTH],
            'quick' => ['nullable', 'string', 'max:20'],
        ]);

        $result = $chat->send($b, $role, $request->user()->id, $data['body'] ?? null, $data['quick'] ?? null);

        if (! $result['ok']) {
            return response()->json(['ok' => false, 'code' => $result['code'], 'message' => $result['message']], $result['code'] === 'empty' ? 422 : 409);
        }

        return response()->json(['ok' => true, 'message' => $result['message'], 'sent' => $result['data']]);
    }

    /**
     * Own rate limit for the chat. Laravel's inline throttle:N,1 middleware shares ONE counter per signed-in user across
     * every route, so the ride page's other 3-second polls would use up the chat's allowance. These keys are chat-only.
     */
    private function limited(string $kind, Request $request, int $perMinute): ?JsonResponse
    {
        $key = 'trip-chat-'.$kind.':'.$request->user()->id;
        if (RateLimiter::tooManyAttempts($key, $perMinute)) {
            return response()->json(['ok' => false, 'message' => 'You are sending messages too fast. Please wait a few seconds.'], 429);
        }
        RateLimiter::hit($key, 60);

        return null;
    }

    private function role(Request $request): string
    {
        return $request->routeIs('biker.*') ? TripChatService::ROLE_RIDER : TripChatService::ROLE_PASSENGER;
    }

    /** The booking, only if the signed-in passenger owns it, or the signed-in rider is its assigned rider. */
    private function own(Request $request, string $booking, string $role): Booking
    {
        if ($role === TripChatService::ROLE_RIDER) {
            $rider = $request->user()->rider;
            abort_unless($rider, 403);

            return Booking::where('id', $booking)->where('rider_id', $rider->id)->firstOrFail();
        }

        $passenger = $request->user()->passenger;
        abort_unless($passenger, 403);

        return Booking::where('id', $booking)->where('passenger_id', $passenger->id)->firstOrFail();
    }
}
