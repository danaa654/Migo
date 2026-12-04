<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Passenger;
use App\Services\Dispatch\SosService;
use App\Services\Dispatch\TripShareService;
use App\Support\PhilippinePhone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

/**
 * The signed-in passenger's emergency contact and SOS button. Every query is scoped to THEIR OWN passenger row and booking
 * (404 otherwise, so ids cannot be probed). Rate limiting is done here with its own keys: Laravel's inline throttle:N,1
 * shares one counter per user across all routes, which the ride page's polling would use up.
 */
class CustomerSosController extends Controller
{
    /** The saved emergency contact (or null). */
    public function contact(Request $request): JsonResponse
    {
        return response()->json(['contact' => $this->contactOf($this->passenger($request))]);
    }

    /** Save the emergency contact. The checkbox records that the passenger agreed to Migo sharing their trip link with this person. */
    public function saveContact(Request $request): JsonResponse
    {
        $passenger = $this->passenger($request);

        $data = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:80'],
            'phone' => ['required', 'string', 'max:30'],
            'consent' => ['accepted'],
        ], [
            'name.required' => 'Please enter the name of your emergency contact.',
            'name.min' => 'Please enter the full name of your emergency contact.',
            'phone.required' => 'Please enter their mobile number.',
            'consent.accepted' => 'Please confirm that this person agreed to be your emergency contact.',
        ]);

        $phone = PhilippinePhone::normalize($data['phone']);
        if ($phone === null) {
            throw ValidationException::withMessages(['phone' => 'Enter a valid Philippine mobile number, like 0917 123 4567.']);
        }
        if ($request->user()->phone && PhilippinePhone::normalize($request->user()->phone) === $phone) {
            throw ValidationException::withMessages(['phone' => 'Choose someone else. This is your own number.']);
        }

        $passenger->forceFill([
            'emergency_contact_name' => trim($data['name']),
            'emergency_contact_phone' => $phone,
            'emergency_contact_consent_at' => now(),
        ])->save();

        return response()->json(['ok' => true, 'message' => 'Emergency contact saved.', 'contact' => $this->contactOf($passenger)]);
    }

    public function removeContact(Request $request): JsonResponse
    {
        $this->passenger($request)->forceFill([
            'emergency_contact_name' => null,
            'emergency_contact_phone' => null,
            'emergency_contact_consent_at' => null,
        ])->save();

        return response()->json(['ok' => true, 'message' => 'Emergency contact removed.', 'contact' => null]);
    }

    /** Is there an active SOS on this booking, and can one be sent now? */
    public function current(Request $request, string $booking, SosService $sos): JsonResponse
    {
        $b = $this->own($request, $booking);
        $alert = $sos->current($b);

        return response()->json([
            'sos' => $alert ? $sos->present($alert, $b) : null,
            'can_sos' => in_array($b->booking_status, TripShareService::SHAREABLE, true),
            'contact' => $this->contactOf($request->user()->passenger),
        ]);
    }

    /** Send the SOS. Optional lat / lng / accuracy come from the phone's GPS at the moment of the press. */
    public function store(Request $request, string $booking, SosService $sos): JsonResponse
    {
        $passenger = $this->passenger($request);
        $b = $this->own($request, $booking);

        $data = $request->validate([
            'lat' => ['nullable', 'numeric', 'between:-90,90'],
            'lng' => ['nullable', 'numeric', 'between:-180,180'],
            'accuracy' => ['nullable', 'numeric', 'min:0', 'max:100000'],
        ]);

        // Generous on purpose: this only stops a script. An alert that is already active never creates another one.
        $key = 'sos-trigger:'.$request->user()->id;
        if (RateLimiter::tooManyAttempts($key, SosService::MAX_TRIGGERS_PER_HOUR)) {
            return response()->json(['ok' => false, 'message' => 'Too many SOS alerts in the last hour. If you are in danger, call 911 now.'], 429);
        }
        RateLimiter::hit($key, 3600);

        $result = $sos->trigger(
            $b, $passenger, $request->user()->id,
            isset($data['lat']) ? (float) $data['lat'] : null,
            isset($data['lng']) ? (float) $data['lng'] : null,
            isset($data['accuracy']) ? (int) round((float) $data['accuracy']) : null,
        );

        if (! $result['ok']) {
            return response()->json(['ok' => false, 'code' => $result['code'], 'message' => $result['message']], 409);
        }

        return response()->json([
            'ok' => true,
            'message' => $result['message'],
            'sos' => $sos->present($result['alert'], $b),
            'contact' => $this->contactOf($passenger),
        ]);
    }

    /** "I'm safe": mark the alert as a false alarm. Support Staff are told and close the report themselves. */
    public function cancel(Request $request, string $booking, SosService $sos): JsonResponse
    {
        $result = $sos->cancel($this->own($request, $booking), $this->passenger($request));

        if (! $result['ok']) {
            return response()->json(['ok' => false, 'code' => $result['code'], 'message' => $result['message']], 409);
        }

        return response()->json(['ok' => true, 'message' => $result['message'], 'sos' => null]);
    }

    private function passenger(Request $request): Passenger
    {
        $passenger = $request->user()->passenger;
        abort_unless($passenger, 403);

        return $passenger;
    }

    /** The booking, only if it belongs to the signed-in customer. */
    private function own(Request $request, string $booking): Booking
    {
        return Booking::where('id', $booking)->where('passenger_id', $this->passenger($request)->id)->firstOrFail();
    }

    /** @return array{name: string, phone: string, display: string}|null */
    private function contactOf(?Passenger $passenger): ?array
    {
        if (! $passenger || ! $passenger->emergency_contact_phone) {
            return null;
        }

        return [
            'name' => (string) $passenger->emergency_contact_name,
            'phone' => $passenger->emergency_contact_phone,
            'display' => PhilippinePhone::format($passenger->emergency_contact_phone),
        ];
    }
}
