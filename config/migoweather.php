<?php

/** MigoWeather Alert settings. Every value can be overridden in .env. */
return [
    // Automated rain data (Open-Meteo, free, no API key). Shown as "Automated forecast", never as an official advisory.
    'forecast' => [
        'enabled' => env('MIGOWEATHER_FORECAST', true),
        'url' => env('MIGOWEATHER_FORECAST_URL', 'https://api.open-meteo.com/v1/forecast'),
        'cache_minutes' => 10,
        'timeout_seconds' => 4,
        'heavy_mm_per_hour' => 7.5,     // PAGASA "heavy" starts at 7.5 mm/h
        'intense_mm_per_hour' => 15.0,  // "intense"
    ],

    'reports' => [
        'default_radius_m' => 150,
        'unconfirmed_ttl_minutes' => 120,  // an unconfirmed report disappears by itself after 2 hours
        'verified_ttl_minutes' => 480,     // a verified one after 8 hours unless renewed / cleared sooner
        'community_confirmations' => 3,    // different riders (reporter included) needed to call it community-confirmed
        'clear_confirmations' => 2,        // different riders saying "passable now" to close a report
        'merge_radius_m' => 250,           // a new report this close to an active one counts as a confirmation of it
        'max_rider_distance_m' => 3000,    // rider must be this close to the spot (by their last GPS)
        'max_per_rider_per_hour' => 10,
    ],

    // How much longer a trip may take, in percent. The largest items add up, capped by max_extra_percent.
    'eta' => [
        'heavy_rain' => 15,
        'intense_rain' => 30,
        'advisory' => ['info' => 0, 'yellow' => 10, 'orange' => 20, 'red' => 35],
        'verified_flood_on_route' => 25,
        'verified_impassable_on_route' => 40,
        'max_extra_percent' => 60,
        'notify_min_extra_minutes' => 3,   // do not bother the passenger for less than this
        'renotify_minutes' => 30,
    ],

    'safer_pickup_max_distance_m' => 700,
];
