<?php

namespace App\Http\Controllers\Rider;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Rider;
use App\Services\Dispatch\SosService;
use App\Services\Dispatch\TripShareService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

/**
 * The signed-in rider's SOS button (routes under /biker/dispatch, role biker + approved). Every query is scoped to the
 * rider's OWN booking (404 otherwise). Rate limiting is done here with its own keys, not with throttle:N,1, because that
 * middleware shares one counter per user across all routes and the dispatch page's polling would use it up.
 * The passenger is never told about a rider's SOS.
 */
class RiderSosController extends Controller
{
    /** Is there an active SOS of mine on this booking, and can one be sent now? */
    public function current(Request $request, string $booking, SosService $sos): JsonResponse
    {
        $b = $this->own($request, $booking);
        $alert = $sos->current($b, SosService::BY_RIDER);

        return response()->json([
            'sos' => $alert ? $sos->present($alert, $b) : null,
            'can_sos' => in_array($b->booking_status, TripShareService::SHAREABLE, true),
            'contact' => null,
        ]);
    }

    /** Send the SOS. Optional lat / lng / accuracy come from the phone's GPS at the moment of the press. */
    public function store(Request $request, string $booking, SosService $sos): JsonResponse
    {
        $rider = $this->rider($request);
        $b = $this->own($request, $booking);

        $data = $request->validate([
            'lat' => ['nullable', 'numeric', 'between:-90,90'],
            'lng' => ['nullable', 'numeric', 'between:-180,180'],
            'accuracy' => ['nullable', 'numeric', 'min:0', 'max:100000'],
        ]);

        // Generous on purpose: this only stops a script. An alert that is already active never creates another one.
        $key = 'sos-trigger:rider:'.$request->user()->id;
        if (RateLimiter::tooManyAttempts($key, SosService::MAX_TRIGGERS_PER_HOUR)) {
            return response()->json(['ok' => false, 'message' => 'Too many SOS alerts in the last hour. If you are in danger, call 911 now.'], 429);
        }
        RateLimiter::hit($key, 3600);

        $result = $sos->triggerAsRider(
            $b, $rider, $request->user()->id,
            isset($data['lat']) ? (float) $data['lat'] : null,
            isset($data['lng']) ? (float) $data['lng'] : null,
            isset($data['accuracy']) ? (int) round((float) $data['accuracy']) : null,
        );

        if (! $result['ok']) {
            return response()->json(['ok' => false, 'code' => $result['code'], 'message' => $result['message']], 409);
        }

        return response()->json(['ok' => true, 'message' => $result['message'], 'sos' => $sos->present($result['alert'], $b), 'contact' => null]);
    }

    /** "I'm safe": mark the alert as a false alarm. Support Staff are told and close the report themselves. */
    public function cancel(Request $request, string $booking, SosService $sos): JsonResponse
    {
        $result = $sos->cancelAsRider($this->own($request, $booking), $this->rider($request));

        if (! $result['ok']) {
            return response()->json(['ok' => false, 'code' => $result['code'], 'message' => $result['message']], 409);
        }

        return response()->json(['ok' => true, 'message' => $result['message'], 'sos' => null]);
    }

    private function rider(Request $request): Rider
    {
        $rider = $request->user()->rider;
        abort_unless($rider, 403);

        return $rider;
    }

    /** The booking, only if the signed-in rider is its assigned rider. */
    private function own(Request $request, string $booking): Booking
    {
        return Booking::where('id', $booking)->where('rider_id', $this->rider($request)->id)->firstOrFail();
    }
}
