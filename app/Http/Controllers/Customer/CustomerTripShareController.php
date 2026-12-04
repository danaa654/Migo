<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Services\Dispatch\TripShareService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

/** The signed-in passenger turns live trip sharing on or off for THEIR OWN booking. Every query is scoped to them. */
class CustomerTripShareController extends Controller
{
    /** Is this booking being shared right now, and can it be? */
    public function current(Request $request, string $booking, TripShareService $shares): JsonResponse
    {
        $b = $this->own($request, $booking);
        if ($limited = $this->limited('status', $request, 60)) {
            return $limited;
        }
        $share = $shares->current($b);

        return response()->json([
            'share' => $share ? $shares->present($share) : null,
            'can_share' => in_array($b->booking_status, TripShareService::SHAREABLE, true),
        ]);
    }

    /** Start sharing (or return the link that is already on). */
    public function store(Request $request, string $booking, TripShareService $shares): JsonResponse
    {
        $b = $this->own($request, $booking);
        if ($limited = $this->limited('start', $request, 10)) {
            return $limited;
        }
        $result = $shares->start($b, $request->user()->id);

        if (! $result['ok']) {
            return response()->json(['ok' => false, 'code' => $result['code'], 'message' => $result['message']], 409);
        }

        return response()->json(['ok' => true, 'message' => $result['message'], 'share' => $shares->present($result['share'])]);
    }

    /** Stop sharing: the link stops working immediately. */
    public function stop(Request $request, string $booking, TripShareService $shares): JsonResponse
    {
        $b = $this->own($request, $booking);
        if ($limited = $this->limited('stop', $request, 10)) {
            return $limited;
        }
        $shares->stop($b);

        return response()->json(['ok' => true, 'message' => 'Trip sharing stopped.', 'share' => null]);
    }

    /**
     * Own rate limit for trip sharing. Laravel's inline throttle:N,1 middleware shares ONE counter per signed-in user across
     * every route, so the ride page's 3-second polling used up the small allowance of Share / Stop. These keys are share-only.
     */
    private function limited(string $kind, Request $request, int $perMinute): ?JsonResponse
    {
        $key = 'trip-share-'.$kind.':'.$request->user()->id;
        if (RateLimiter::tooManyAttempts($key, $perMinute)) {
            return response()->json(['ok' => false, 'message' => 'Too many tries. Please wait a few seconds and try again.'], 429);
        }
        RateLimiter::hit($key, 60);

        return null;
    }

    /** The booking, only if it belongs to the signed-in customer (404 otherwise, so ids cannot be probed). */
    private function own(Request $request, string $booking): Booking
    {
        $passenger = $request->user()->passenger;
        abort_unless($passenger, 403);

        return Booking::where('id', $booking)->where('passenger_id', $passenger->id)->firstOrFail();
    }
}
