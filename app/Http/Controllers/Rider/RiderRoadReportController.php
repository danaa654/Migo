<?php

namespace App\Http\Controllers\Rider;

use App\Http\Controllers\Controller;
use App\Models\Rider;
use App\Models\RoadReport;
use App\Services\Weather\MigoWeatherAlertService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rule;

/**
 * Rider side of MigoWeather Alert (routes under /biker/dispatch, role biker + approved). Riders mark a road as flooded or
 * impassable and answer other riders' reports. A new report is always "unconfirmed" (see MigoWeatherAlertService).
 * Rate limiting is done here with its own keys (same reason as RiderSosController: throttle:N,1 shares one counter).
 */
class RiderRoadReportController extends Controller
{
    /** Active reports around the rider's position (for the dispatch map) plus the advisories that cover it. */
    public function index(Request $request, MigoWeatherAlertService $migoWeather): JsonResponse
    {
        $d = $request->validate(['lat' => ['required', 'numeric', 'between:-90,90'], 'lng' => ['required', 'numeric', 'between:-180,180']]);
        $lat = (float) $d['lat'];
        $lng = (float) $d['lng'];

        return response()->json([
            'reports' => $migoWeather->reportsAround($lat, $lng),
            'advisories' => $migoWeather->advisoriesNear($lat, $lng),
            'forecast' => $migoWeather->forecast($lat, $lng),
        ])->header('Cache-Control', 'no-store');
    }

    public function store(Request $request, MigoWeatherAlertService $migoWeather): JsonResponse
    {
        $rider = $this->rider($request);
        $d = $request->validate([
            'kind' => ['required', Rule::in(RoadReport::KINDS)],
            'lat' => ['required', 'numeric', 'between:-90,90'],
            'lng' => ['required', 'numeric', 'between:-180,180'],
            'road_name' => ['nullable', 'string', 'max:120'],
            'note' => ['nullable', 'string', 'max:200'],
        ]);

        $key = 'migoweather-report:'.$request->user()->id;
        $max = (int) config('migoweather.reports.max_per_rider_per_hour');
        if (RateLimiter::tooManyAttempts($key, $max)) {
            return response()->json(['ok' => false, 'message' => 'Masyadong maraming report sa loob ng isang oras. Subukan ulit mamaya.'], 429);
        }
        RateLimiter::hit($key, 3600);

        $res = $migoWeather->submitReport($rider, $d['kind'], (float) $d['lat'], (float) $d['lng'], $d['road_name'] ?? null, $d['note'] ?? null);

        return response()->json($res, $res['ok'] ? 200 : 422);
    }

    /** "Still blocked" (true) or "passable now" (false) on someone else's report. */
    public function answer(Request $request, int $report, MigoWeatherAlertService $migoWeather): JsonResponse
    {
        $rider = $this->rider($request);
        $d = $request->validate(['still_blocked' => ['required', 'boolean']]);

        $key = 'migoweather-answer:'.$request->user()->id;
        if (RateLimiter::tooManyAttempts($key, 60)) {
            return response()->json(['ok' => false, 'message' => 'Masyadong maraming sagot. Subukan ulit mamaya.'], 429);
        }
        RateLimiter::hit($key, 3600);

        $res = $migoWeather->answer($rider, RoadReport::findOrFail($report), (bool) $d['still_blocked']);

        return response()->json($res, $res['ok'] ? 200 : 409);
    }

    private function rider(Request $request): Rider
    {
        $rider = $request->user()->rider;
        abort_unless($rider, 403);

        return $rider;
    }
}
