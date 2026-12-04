<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Services\Weather\WeatherCardService;
use Illuminate\Http\JsonResponse;

/** Read-only weather card data for the customer dashboard. Fixed to MIGO's service area, no user input. */
class CustomerWeatherController extends Controller
{
    public function __invoke(WeatherCardService $weather): JsonResponse
    {
        return response()->json(['weather' => $weather->card()])
            ->header('Cache-Control', 'no-store');
    }
}
