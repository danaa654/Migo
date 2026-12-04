<?php

namespace App\Services\Weather;

use App\Models\Booking;
use App\Models\Rider;
use App\Models\RiderLocation;
use App\Models\RoadReport;
use App\Models\RoadReportConfirmation;
use App\Models\SafePickupPoint;
use App\Models\WeatherAdvisory;
use App\Services\Dispatch\PushNotifier;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Throwable;

/**
 * MigoWeather Alert: weather-aware ride planning. Everything is decided here, on the server.
 *
 * TRUST RULE (the whole point of the feature): nothing is shown as fact unless it is labelled.
 *  - Advisories are typed in by staff from an official source and show the source ("PAGASA", "LGU"...).
 *  - Automated rain data (Open-Meteo) is shown as "Automated forecast", never as an official advisory.
 *  - A rider's road report is "Unconfirmed" until staff verify it or enough DIFFERENT riders confirm it.
 *    Unconfirmed reports only warn; they never add minutes to the ETA, so one wrong report cannot slow everyone down.
 *  - Every report expires by itself, and a verified report can be closed by staff at any time.
 */
class MigoWeatherAlertService
{
    public const LEVEL_NONE = 'none';

    public const LEVEL_WATCH = 'watch';

    public const LEVEL_WARNING = 'warning';

    public const LEVEL_DANGER = 'danger';

    public function __construct(private PushNotifier $push) {}

    // ------------------------------------------------------------------------------------------------------------
    // Assessment (used by the booking page, the ride page and the scheduled tick)
    // ------------------------------------------------------------------------------------------------------------

    /**
     * What the weather means for a trip from pickup to destination (destination optional).
     *
     * @return array<string, mixed>
     */
    public function assess(float $pickupLat, float $pickupLng, ?float $destLat = null, ?float $destLng = null, ?int $baseMinutes = null): array
    {
        $forecast = $this->forecast($pickupLat, $pickupLng);
        $advisories = $this->advisoriesNear($pickupLat, $pickupLng, $destLat, $destLng);
        $reports = $this->reportsForTrip($pickupLat, $pickupLng, $destLat, $destLng);

        $cfg = config('migoweather.eta');
        $extra = 0;
        $level = self::LEVEL_NONE;
        $reasons = [];

        if ($forecast && $forecast['category'] === 'intense') {
            $extra += $cfg['intense_rain'];
            $level = $this->max($level, self::LEVEL_WARNING);
            $reasons[] = 'Napakalakas na ulan ngayon (automated forecast).';
        } elseif ($forecast && $forecast['category'] === 'heavy') {
            $extra += $cfg['heavy_rain'];
            $level = $this->max($level, self::LEVEL_WARNING);
            $reasons[] = 'Malakas na ulan ngayon (automated forecast).';
        } elseif ($forecast && ($forecast['category'] === 'moderate' || $forecast['probability'] >= 70)) {
            $level = $this->max($level, self::LEVEL_WATCH);
            $reasons[] = 'May ulan o posibleng ulan sa susunod na oras.';
        }

        $worstAdvisory = 0;
        foreach ($advisories as $a) {
            $worstAdvisory = max($worstAdvisory, (int) ($cfg['advisory'][$a['level']] ?? 0));
            $level = $this->max($level, match ($a['level']) {
                'red' => self::LEVEL_DANGER,
                'orange', 'yellow' => self::LEVEL_WARNING,
                default => self::LEVEL_WATCH,
            });
            $reasons[] = $a['source'].': '.$a['title'];
        }
        $extra += $worstAdvisory;

        $onRoute = false;
        foreach ($reports as $r) {
            if ($r['verified']) {
                $extra += $r['kind'] === 'impassable' ? $cfg['verified_impassable_on_route'] : $cfg['verified_flood_on_route'];
                $level = $this->max($level, $r['kind'] === 'impassable' ? self::LEVEL_DANGER : self::LEVEL_WARNING);
                $reasons[] = ($r['kind'] === 'impassable' ? 'Hindi madaanan' : 'Baha').' sa '.($r['road_name'] ?: 'daan sa ruta').' ('.$r['label'].').';
                $onRoute = true;
            } else {
                $level = $this->max($level, self::LEVEL_WATCH);
                $reasons[] = 'May hindi pa-confirmed na report ng baha malapit sa ruta ('.$r['label'].').';
            }
        }

        $extra = min((int) $cfg['max_extra_percent'], $extra);
        $extraMinutes = $baseMinutes ? (int) ceil($baseMinutes * $extra / 100) : null;

        return [
            'level' => $level,
            'summary' => $this->summary($level, $onRoute),
            'reasons' => array_values(array_unique($reasons)),
            'forecast' => $forecast,
            'advisories' => $advisories,
            'reports' => $reports,
            'safer_pickups' => $this->saferPickups($pickupLat, $pickupLng, $reports),
            'eta' => [
                'extra_percent' => $extra,
                'extra_minutes' => $extraMinutes,
                'base_minutes' => $baseMinutes,
                'estimated_minutes' => $baseMinutes && $extraMinutes !== null ? $baseMinutes + $extraMinutes : null,
            ],
            'generated_at' => now()->toIso8601String(),
        ];
    }

    private function summary(string $level, bool $onRoute): string
    {
        return match ($level) {
            self::LEVEL_DANGER => 'Delikado ang daan. Maaaring hindi madaanan ang ruta; mag-ingat o ipagpaliban muna kung kaya.',
            self::LEVEL_WARNING => $onRoute ? 'May baha sa ruta. Mas matagal ang biyahe kaysa karaniwan.' : 'Malakas ang ulan o may weather advisory. Maaaring mas matagal ang biyahe.',
            self::LEVEL_WATCH => 'May ulan o hindi pa-confirmed na baha sa paligid. Abangan ang update.',
            default => 'Walang weather concern na nakikita ngayon.',
        };
    }

    private function max(string $a, string $b): string
    {
        $order = [self::LEVEL_NONE => 0, self::LEVEL_WATCH => 1, self::LEVEL_WARNING => 2, self::LEVEL_DANGER => 3];

        return $order[$b] > $order[$a] ? $b : $a;
    }

    // ------------------------------------------------------------------------------------------------------------
    // Automated forecast (Open-Meteo)
    // ------------------------------------------------------------------------------------------------------------

    /**
     * Current and next-2-hours rain at a point. Cached about 1 km / 10 minutes. Returns null when the service is off or
     * unreachable: a missing forecast must never block a booking.
     *
     * @return array{category: string, mm_per_hour: float, probability: int, thunderstorm: bool, source: string, label: string}|null
     */
    public function forecast(float $lat, float $lng): ?array
    {
        $cfg = config('migoweather.forecast');
        if (! $cfg['enabled']) {
            return null;
        }

        $key = sprintf('migoweather:forecast:%.2f:%.2f', $lat, $lng);

        return Cache::remember($key, now()->addMinutes((int) $cfg['cache_minutes']), function () use ($cfg, $lat, $lng) {
            try {
                $res = Http::timeout((int) $cfg['timeout_seconds'])->acceptJson()->get($cfg['url'], [
                    'latitude' => round($lat, 4),
                    'longitude' => round($lng, 4),
                    'current' => 'precipitation,weather_code',
                    'hourly' => 'precipitation,precipitation_probability',
                    'forecast_hours' => 3,
                    'timezone' => 'Asia/Manila',
                ]);
                if (! $res->ok()) {
                    return null;
                }
                $j = $res->json();
                $now = (float) ($j['current']['precipitation'] ?? 0);
                $next = array_map('floatval', array_slice($j['hourly']['precipitation'] ?? [], 0, 3));
                $prob = array_map('intval', array_slice($j['hourly']['precipitation_probability'] ?? [], 0, 3));
                $rate = max([$now, ...$next]);
                $code = (int) ($j['current']['weather_code'] ?? 0);

                return [
                    'category' => $this->rainCategory($rate),
                    'mm_per_hour' => round($rate, 1),
                    'probability' => $prob ? max($prob) : 0,
                    'thunderstorm' => in_array($code, [95, 96, 99], true),
                    'source' => 'Open-Meteo',
                    'label' => 'Automated forecast (hindi opisyal na advisory)',
                ];
            } catch (Throwable) {
                return null;
            }
        });
    }

    private function rainCategory(float $mm): string
    {
        $c = config('migoweather.forecast');

        return match (true) {
            $mm >= $c['intense_mm_per_hour'] => 'intense',
            $mm >= $c['heavy_mm_per_hour'] => 'heavy',
            $mm >= 2.5 => 'moderate',
            $mm >= 0.2 => 'light',
            default => 'none',
        };
    }

    // ------------------------------------------------------------------------------------------------------------
    // Advisories (staff-posted, always verified)
    // ------------------------------------------------------------------------------------------------------------

    /** @return list<array<string, mixed>> Advisories in force that cover the pickup or the destination (or the whole service area). */
    public function advisoriesNear(float $lat, float $lng, ?float $dLat = null, ?float $dLng = null): array
    {
        return WeatherAdvisory::query()->inForce()->orderByDesc('starts_at')->get()
            ->filter(function (WeatherAdvisory $a) use ($lat, $lng, $dLat, $dLng) {
                if ($a->latitude === null || $a->longitude === null || ! $a->radius_km) {
                    return true;
                }
                $r = $a->radius_km * 1000;
                if ($this->meters($lat, $lng, $a->latitude, $a->longitude) <= $r) {
                    return true;
                }

                return $dLat !== null && $dLng !== null && $this->meters($dLat, $dLng, $a->latitude, $a->longitude) <= $r;
            })
            ->map(fn (WeatherAdvisory $a) => $this->presentAdvisory($a))
            ->values()->all();
    }

    /** @return array<string, mixed> */
    public function presentAdvisory(WeatherAdvisory $a): array
    {
        return [
            'id' => $a->id, 'source' => $a->source, 'level' => $a->level, 'title' => $a->title, 'message' => $a->message,
            'area_name' => $a->area_name, 'source_url' => $a->source_url,
            'verified' => true, 'label' => 'Verified: '.$a->source.' advisory (in-post ng Migo staff)',
            'starts_at' => $a->starts_at->toIso8601String(), 'expires_at' => $a->expires_at->toIso8601String(),
        ];
    }

    // ------------------------------------------------------------------------------------------------------------
    // Road reports
    // ------------------------------------------------------------------------------------------------------------

    /**
     * Active reports touching the pickup, the destination or the straight line between them (within the report's radius).
     *
     * @return list<array<string, mixed>>
     */
    public function reportsForTrip(float $lat, float $lng, ?float $dLat = null, ?float $dLng = null): array
    {
        $dLat ??= $lat;
        $dLng ??= $lng;
        $pad = 0.01; // about 1.1 km: cheap bounding box before the exact check
        $q = RoadReport::query()->active()
            ->whereBetween('latitude', [min($lat, $dLat) - $pad, max($lat, $dLat) + $pad])
            ->whereBetween('longitude', [min($lng, $dLng) - $pad, max($lng, $dLng) + $pad])
            ->withCount(['confirmations as blocked_count' => fn ($c) => $c->where('still_blocked', true)])
            ->get();

        return $q->filter(fn (RoadReport $r) => $this->distanceToSegment($r->latitude, $r->longitude, $lat, $lng, $dLat, $dLng) <= $r->radius_m + 100)
            ->sortByDesc(fn (RoadReport $r) => [$r->isVerified(), $r->kind === 'impassable'])
            ->map(fn (RoadReport $r) => $this->presentReport($r))
            ->values()->all();
    }

    /** @return list<array<string, mixed>> Active reports inside a map area (for the rider's own map). */
    public function reportsAround(float $lat, float $lng, float $radiusKm = 5): array
    {
        $d = $radiusKm / 111;

        return RoadReport::query()->active()
            ->whereBetween('latitude', [$lat - $d, $lat + $d])->whereBetween('longitude', [$lng - $d, $lng + $d])
            ->withCount(['confirmations as blocked_count' => fn ($c) => $c->where('still_blocked', true)])
            ->get()->map(fn (RoadReport $r) => $this->presentReport($r))->values()->all();
    }

    /** @return array<string, mixed> */
    public function presentReport(RoadReport $r): array
    {
        $count = (int) ($r->blocked_count ?? $r->confirmations()->where('still_blocked', true)->count()) + ($r->rider_id ? 1 : 0);
        $label = match (true) {
            $r->isVerified() && $r->verified_by === 'staff' => 'Verified ng Migo staff',
            $r->isVerified() => 'Community-confirmed ('.$count.' riders)',
            default => 'Unconfirmed: report ng rider, hindi pa na-verify',
        };

        return [
            'id' => $r->id, 'kind' => $r->kind, 'latitude' => $r->latitude, 'longitude' => $r->longitude, 'radius_m' => $r->radius_m,
            'road_name' => $r->road_name, 'note' => $r->note, 'status' => $r->status, 'verified' => $r->isVerified(),
            'verified_by' => $r->verified_by, 'label' => $label, 'rider_count' => $count,
            'reported_at' => $r->created_at->toIso8601String(), 'expires_at' => $r->expires_at->toIso8601String(),
        ];
    }

    /**
     * A rider marks a road. If an active report is already close by, this counts as a confirmation of it (no duplicates).
     *
     * @return array{ok: bool, code: string, message: string, report?: array<string, mixed>}
     */
    public function submitReport(Rider $rider, string $kind, float $lat, float $lng, ?string $roadName, ?string $note): array
    {
        $cfg = config('migoweather.reports');

        $loc = RiderLocation::where('rider_id', $rider->id)->first();
        if ($loc && $loc->last_location_update && $loc->last_location_update->gt(now()->subMinutes(15))
            && $this->meters($lat, $lng, $loc->latitude, $loc->longitude) > $cfg['max_rider_distance_m']) {
            return ['ok' => false, 'code' => 'too_far', 'message' => 'Masyadong malayo ang lugar sa kinaroroonan mo. Mag-report lang ng daan na malapit sa iyo.'];
        }

        return DB::transaction(function () use ($rider, $kind, $lat, $lng, $roadName, $note, $cfg) {
            $near = RoadReport::query()->active()->lockForUpdate()
                ->whereBetween('latitude', [$lat - 0.003, $lat + 0.003])->whereBetween('longitude', [$lng - 0.003, $lng + 0.003])->get()
                ->first(fn (RoadReport $r) => $this->meters($lat, $lng, $r->latitude, $r->longitude) <= $cfg['merge_radius_m']);

            if ($near) {
                $res = $this->answer($rider, $near, true);

                return $res['ok'] ? ['ok' => true, 'code' => 'merged', 'message' => 'May report na dito. Na-count ang iyo bilang kumpirmasyon.', 'report' => $res['report']] : $res;
            }

            $report = RoadReport::create([
                'rider_id' => $rider->id, 'kind' => $kind, 'latitude' => $lat, 'longitude' => $lng, 'radius_m' => (int) $cfg['default_radius_m'],
                'road_name' => $roadName ? Str::limit(trim($roadName), 120, '') : null, 'note' => $note ? Str::limit(trim($note), 200, '') : null,
                'status' => 'unconfirmed', 'expires_at' => now()->addMinutes((int) $cfg['unconfirmed_ttl_minutes']),
            ]);

            return ['ok' => true, 'code' => 'created', 'message' => 'Salamat! Naka-label ito bilang "Unconfirmed" hanggang ma-verify ng staff o ng ibang riders.', 'report' => $this->presentReport($report)];
        });
    }

    /**
     * A rider answers "still blocked" or "passable now" on an existing report. One answer per rider; it can be changed.
     *
     * @return array{ok: bool, code: string, message: string, report?: array<string, mixed>}
     */
    public function answer(Rider $rider, RoadReport $report, bool $stillBlocked): array
    {
        if (! in_array($report->status, RoadReport::ACTIVE, true) || $report->expires_at->isPast()) {
            return ['ok' => false, 'code' => 'closed', 'message' => 'Sarado na ang report na ito.'];
        }
        if ($report->rider_id === $rider->id) {
            return ['ok' => false, 'code' => 'own', 'message' => 'Ikaw ang nag-report nito. Ang ibang riders ang magko-confirm.'];
        }

        RoadReportConfirmation::updateOrCreate(['road_report_id' => $report->id, 'rider_id' => $rider->id], ['still_blocked' => $stillBlocked]);
        $this->evaluate($report);

        return ['ok' => true, 'code' => 'answered', 'message' => $stillBlocked ? 'Salamat sa kumpirmasyon.' : 'Salamat! Naitala na madadaanan na.', 'report' => $this->presentReport($report->fresh())];
    }

    /** Promote to community-verified or close the report once enough different riders agree. */
    private function evaluate(RoadReport $report): void
    {
        $cfg = config('migoweather.reports');
        $blocked = $report->confirmations()->where('still_blocked', true)->count() + ($report->rider_id ? 1 : 0);
        $passable = $report->confirmations()->where('still_blocked', false)->count();

        if ($passable >= $cfg['clear_confirmations'] && $report->verified_by !== 'staff') {
            $report->update(['status' => 'cleared', 'closed_at' => now()]);

            return;
        }
        if ($report->status === 'unconfirmed' && $blocked >= $cfg['community_confirmations']) {
            $report->update(['status' => 'verified', 'verified_by' => 'community', 'verified_at' => now(), 'expires_at' => now()->addMinutes((int) $cfg['verified_ttl_minutes'])]);
        }
    }

    /** Staff decisions. Staff-verified reports can only be closed by staff (or by expiry). */
    public function staffVerify(RoadReport $report, ?string $adminId): void
    {
        $report->update(['status' => 'verified', 'verified_by' => 'staff', 'verified_admin_id' => $adminId, 'verified_at' => now(),
            'expires_at' => now()->addMinutes((int) config('migoweather.reports.verified_ttl_minutes'))]);
    }

    public function staffClose(RoadReport $report, string $as): void
    {
        $report->update(['status' => $as === 'dismissed' ? 'dismissed' : 'cleared', 'closed_at' => now()]);
    }

    /** Housekeeping for the scheduler: reports whose time is up. */
    public function expireStale(): int
    {
        return RoadReport::query()->whereIn('status', RoadReport::ACTIVE)->where('expires_at', '<=', now())
            ->update(['status' => 'expired', 'closed_at' => now()]);
    }

    // ------------------------------------------------------------------------------------------------------------
    // Safer pickup points
    // ------------------------------------------------------------------------------------------------------------

    /**
     * Staff-curated spots near the pickup that are NOT inside any active report. Only offered when the pickup itself is
     * affected by a report or an area advisory ("when available"); otherwise the list is empty.
     *
     * @param  list<array<string, mixed>>  $reports
     * @return list<array<string, mixed>>
     */
    public function saferPickups(float $lat, float $lng, array $reports): array
    {
        $affected = collect($reports)->contains(fn ($r) => $this->meters($lat, $lng, $r['latitude'], $r['longitude']) <= $r['radius_m'] + 50);
        if (! $affected) {
            return [];
        }
        $max = (int) config('migoweather.safer_pickup_max_distance_m');
        $d = $max / 111000;

        return SafePickupPoint::query()->where('is_active', true)
            ->whereBetween('latitude', [$lat - $d, $lat + $d])->whereBetween('longitude', [$lng - $d * 1.1, $lng + $d * 1.1])->get()
            ->map(fn (SafePickupPoint $p) => ['p' => $p, 'm' => $this->meters($lat, $lng, $p->latitude, $p->longitude)])
            ->filter(fn ($x) => $x['m'] <= $max && ! collect($reports)->contains(fn ($r) => $this->meters($x['p']->latitude, $x['p']->longitude, $r['latitude'], $r['longitude']) <= $r['radius_m'] + 50))
            ->sortBy('m')->take(3)
            ->map(fn ($x) => ['id' => $x['p']->id, 'name' => $x['p']->name, 'note' => $x['p']->note, 'latitude' => $x['p']->latitude, 'longitude' => $x['p']->longitude, 'distance_m' => (int) round($x['m'])])
            ->values()->all();
    }

    // ------------------------------------------------------------------------------------------------------------
    // Notifications about ETA (called by the scheduled tick)
    // ------------------------------------------------------------------------------------------------------------

    /** Tell the passenger (and the assigned rider) when conditions are likely to slow this trip. Returns true if a notice was sent. */
    public function notifyBooking(Booking $b): bool
    {
        if ($b->pickup_lat === null || $b->pickup_lng === null) {
            return false;
        }
        $a = $this->assess($b->pickup_lat, $b->pickup_lng, $b->destination_lat, $b->destination_lng, $b->estimated_duration ? (int) $b->estimated_duration : null);
        $cfg = config('migoweather.eta');

        $serious = in_array($a['level'], [self::LEVEL_WARNING, self::LEVEL_DANGER], true);
        $minutes = $a['eta']['extra_minutes'];
        if (! $serious || ($minutes !== null && $minutes < $cfg['notify_min_extra_minutes'])) {
            return false;
        }

        $body = $a['summary'].($minutes ? " Posibleng madagdagan ng mga {$minutes} minuto ang biyahe (trip {$b->booking_reference})." : " (trip {$b->booking_reference}).");
        $sent = false;

        $targets = [['user_id' => $b->passenger?->user_id, 'who' => 'passenger']];
        if ($b->rider && in_array($b->booking_status, ['rider_assigned', 'rider_arrived', 'in_progress'], true)) {
            $targets[] = ['user_id' => $b->rider->user_id, 'who' => 'rider'];
        }

        foreach ($targets as $t) {
            if (! $t['user_id']) {
                continue;
            }
            $recent = DB::table('notifications')->where('user_id', $t['user_id'])->where('booking_id', $b->id)->where('event', 'weather_eta')
                ->where('created_at', '>', now()->subMinutes((int) $cfg['renotify_minutes']))->exists();
            if ($recent) {
                continue;
            }
            DB::table('notifications')->insert([
                'id' => (string) Str::uuid(), 'user_id' => $t['user_id'], 'booking_id' => $b->id,
                'title' => 'MigoWeather Alert: '.($a['level'] === self::LEVEL_DANGER ? 'Delikadong daan' : 'Posibleng matagalan'),
                'message' => $body, 'notification_type' => 'weather_alert', 'event' => 'weather_eta',
                'data' => json_encode(['level' => $a['level'], 'extra_minutes' => $minutes, 'reasons' => $a['reasons']]),
                'is_read' => false, 'created_at' => now(),
            ]);
            try {
                $this->push->send((int) $t['user_id'], 'MigoWeather Alert', $body, ['booking_id' => $b->id, 'event' => 'weather_eta']);
            } catch (Throwable) {
                // a failed push never breaks anything
            }
            $sent = true;
        }

        return $sent;
    }

    // ------------------------------------------------------------------------------------------------------------
    // Geometry
    // ------------------------------------------------------------------------------------------------------------

    public function meters(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $r = 6371000;
        $p1 = deg2rad($lat1);
        $p2 = deg2rad($lat2);
        $a = sin(($p2 - $p1) / 2) ** 2 + cos($p1) * cos($p2) * sin(deg2rad($lng2 - $lng1) / 2) ** 2;

        return 2 * $r * asin(min(1, sqrt($a)));
    }

    /** Distance in metres from point P to the segment A-B (flat-earth approximation, fine at city scale). */
    public function distanceToSegment(float $pLat, float $pLng, float $aLat, float $aLng, float $bLat, float $bLng): float
    {
        $kx = 111320 * cos(deg2rad($pLat));
        $ky = 110540;
        $ax = ($aLng - $pLng) * $kx;
        $ay = ($aLat - $pLat) * $ky;
        $bx = ($bLng - $pLng) * $kx;
        $by = ($bLat - $pLat) * $ky;
        $dx = $bx - $ax;
        $dy = $by - $ay;
        $len2 = $dx * $dx + $dy * $dy;
        $t = $len2 > 0 ? max(0, min(1, -($ax * $dx + $ay * $dy) / $len2)) : 0;

        return hypot($ax + $t * $dx, $ay + $t * $dy);
    }
}
