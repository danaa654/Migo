<?php

namespace App\Http\Controllers\Trip;

use App\Http\Controllers\Controller;
use App\Services\Dispatch\TripShareService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * PUBLIC, read-only live tracking for family and friends (no account, no login).
 * The long random token in the URL is the only credential. All data comes from TripShareService::publicView().
 */
class TripTrackingController extends Controller
{
    /** The tracking page itself. It shows the same "not available" screen for a wrong link, so tokens cannot be probed. */
    public function show(string $token): Response
    {
        return Inertia::render('track/trip-share', ['token' => $token]);
    }

    /** Polled by the page every few seconds. ?open=1 is sent once, by the first request after the page opens. */
    public function live(Request $request, string $token, TripShareService $shares): JsonResponse
    {
        $view = $shares->publicView($token, $request->boolean('open'));

        if ($view === null) {
            return response()->json(['state' => 'unavailable'], 404);
        }

        return response()->json($view)->header('Cache-Control', 'no-store, private');
    }
}
