<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A weather advisory typed in by staff from an official source (table `weather_advisories`). Staff-posted, so always "verified". */
class WeatherAdvisory extends Model
{
    public const SOURCES = ['PAGASA', 'LGU', 'NDRRMC', 'OTHER'];

    public const LEVELS = ['info', 'yellow', 'orange', 'red'];

    protected $fillable = ['admin_id', 'source', 'level', 'title', 'message', 'area_name', 'latitude', 'longitude', 'radius_km', 'source_url', 'starts_at', 'expires_at', 'cancelled_at'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['latitude' => 'float', 'longitude' => 'float', 'radius_km' => 'float', 'starts_at' => 'datetime', 'expires_at' => 'datetime', 'cancelled_at' => 'datetime'];
    }

    /** Advisories that are in force right now. */
    public function scopeInForce($q)
    {
        return $q->whereNull('cancelled_at')->where('starts_at', '<=', now())->where('expires_at', '>', now());
    }
}
