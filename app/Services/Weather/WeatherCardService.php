<?php

namespace App\Services\Weather;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Throwable;

/**
 * Weather card for the customer dashboard (current conditions, next hours, next 7 days) from Open-Meteo.
 * Free, no API key. Cached so many dashboard visits make only a few upstream calls.
 * Returns null when Open-Meteo is unreachable: the card then simply hides, it never breaks the dashboard.
 */
class WeatherCardService
{
    /** MIGO's service area. Cebu City. */
    public const DEFAULT_LAT = 10.3157;

    public const DEFAULT_LNG = 123.8854;

    public const DEFAULT_LABEL = 'Cebu City, Cebu';

    /** @return array<string, mixed>|null */
    public function card(float $lat = self::DEFAULT_LAT, float $lng = self::DEFAULT_LNG, string $label = self::DEFAULT_LABEL): ?array
    {
        $cfg = config('migoweather.forecast');
        if (! ($cfg['enabled'] ?? true)) {
            return null;
        }

        $key = sprintf('weather:card:%.2f:%.2f', $lat, $lng);

        // Cache::remember does not store null, so a failed call is retried on the next visit.
        return Cache::remember($key, now()->addMinutes(20), function () use ($cfg, $lat, $lng, $label) {
            try {
                $res = Http::timeout(max(5, (int) ($cfg['timeout_seconds'] ?? 5)))->acceptJson()->get($cfg['url'], [
                    'latitude' => round($lat, 4),
                    'longitude' => round($lng, 4),
                    'current' => 'temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code,is_day',
                    'hourly' => 'temperature_2m,precipitation_probability,wind_speed_10m,weather_code',
                    'daily' => 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
                    'forecast_days' => 7,
                    'timezone' => 'Asia/Manila',
                ]);
                if (! $res->ok()) {
                    return null;
                }

                return $this->shape($res->json(), $label);
            } catch (Throwable) {
                return null;
            }
        });
    }

    /** @param array<string, mixed> $j */
    private function shape(array $j, string $label): ?array
    {
        $cur = $j['current'] ?? null;
        $h = $j['hourly'] ?? null;
        $d = $j['daily'] ?? null;
        if (! $cur || ! $h || ! $d) {
            return null;
        }

        // Start the hourly strip at the current hour.
        $nowHour = substr((string) $cur['time'], 0, 13);
        $start = 0;
        foreach ($h['time'] as $i => $t) {
            if (substr($t, 0, 13) >= $nowHour) {
                $start = $i;
                break;
            }
        }

        $hourly = [];
        for ($i = $start; $i < min($start + 24, count($h['time'])); $i += 3) {
            $hourly[] = [
                'time' => $h['time'][$i],
                'temp' => (int) round($h['temperature_2m'][$i]),
                'rain' => (int) ($h['precipitation_probability'][$i] ?? 0),
                'wind' => (int) round($h['wind_speed_10m'][$i]),
                'code' => (int) $h['weather_code'][$i],
            ];
        }

        $daily = [];
        foreach ($d['time'] as $i => $date) {
            $daily[] = [
                'date' => $date,
                'code' => (int) $d['weather_code'][$i],
                'max' => (int) round($d['temperature_2m_max'][$i]),
                'min' => (int) round($d['temperature_2m_min'][$i]),
                'rain' => (int) ($d['precipitation_probability_max'][$i] ?? 0),
            ];
        }

        return [
            'location' => $label,
            'current' => [
                'temp' => (int) round($cur['temperature_2m']),
                'humidity' => (int) $cur['relative_humidity_2m'],
                'wind' => (int) round($cur['wind_speed_10m']),
                'rain' => $hourly[0]['rain'] ?? 0,
                'code' => (int) $cur['weather_code'],
                'isDay' => (bool) ($cur['is_day'] ?? true),
            ],
            'hourly' => $hourly,
            'daily' => $daily,
            'source' => 'Open-Meteo',
            'label' => 'Automated forecast (hindi opisyal na advisory)',
        ];
    }
}
