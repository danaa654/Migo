<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Dispatch\SosService;
use Illuminate\Http\JsonResponse;

/**
 * Live list of open SOS alerts for the staff alarm (route middleware "admin.area:support": Administrator and Support
 * Staff). Polled every few seconds by the alarm in the admin layout. Read-only; no rate limit middleware on purpose,
 * because Laravel's throttle:N,1 shares one counter per user across all routes.
 */
class SosFeedController extends Controller
{
    public function __invoke(SosService $sos): JsonResponse
    {
        return response()->json($sos->activeForStaff());
    }
}
