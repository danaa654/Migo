<?php

namespace App\Http\Controllers\Weather;

use App\Http\Controllers\Controller;
use App\Services\Weather\MigoWeatherAlertService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Public, read-only MigoWeather Alert check for the booking page and the ride page (route "migoweather.assess", throttled).
 * Sends back the weather picture for a trip: forecast, verified advisories, labelled road reports, safer pickup
 * points and the ETA impact. Nothing is saved and no rider identity is ever included.
 */
class MigoWeatherAlertController extends Controller
{
    public function assess(Request $request, MigoWeatherAlertService $migoWeather): JsonResponse
    {
        $d = $request->validate([
            'lat' => ['required', 'numeric', 'between:-90,90'],
            'lng' => ['required', 'numeric', 'between:-180,180'],
            'dest_lat' => ['nullable', 'numeric', 'between:-90,90', 'required_with:dest_lng'],
            'dest_lng' => ['nullable', 'numeric', 'between:-180,180', 'required_with:dest_lat'],
            'minutes' => ['nullable', 'integer', 'min:1', 'max:600'],
        ]);

        return response()->json($migoWeather->assess(
            (float) $d['lat'], (float) $d['lng'],
            isset($d['dest_lat']) ? (float) $d['dest_lat'] : null,
            isset($d['dest_lng']) ? (float) $d['dest_lng'] : null,
            isset($d['minutes']) ? (int) $d['minutes'] : null,
        ))->header('Cache-Control', 'no-store');
    }
}
