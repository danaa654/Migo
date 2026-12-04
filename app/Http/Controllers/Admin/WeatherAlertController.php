<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\RoadReport;
use App\Models\SafePickupPoint;
use App\Models\WeatherAdvisory;
use App\Services\Weather\MigoWeatherAlertService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * MigoWeather Alert for staff (route middleware "admin.area:weather": Administrator and Operations Admin).
 * Staff post advisories copied from an OFFICIAL source (this is what makes them "verified"), verify or dismiss rider
 * road reports, and keep the list of safer pickup points. Every action is written to the audit log.
 */
class WeatherAlertController extends Controller
{
    public function index(MigoWeatherAlertService $migoWeather): Response
    {
        return Inertia::render('admin/weather-alerts', [
            'advisories' => WeatherAdvisory::query()->inForce()->orderByDesc('starts_at')->get()->map(fn ($a) => $migoWeather->presentAdvisory($a))->values(),
            'reports' => RoadReport::query()->active()->with('rider:id,full_name')
                ->withCount(['confirmations as blocked_count' => fn ($c) => $c->where('still_blocked', true)])
                ->orderByRaw("case status when 'unconfirmed' then 0 else 1 end")->latest()->limit(100)->get()
                ->map(fn ($r) => $migoWeather->presentReport($r) + ['reporter' => $r->rider?->full_name])->values(),
            'pickups' => SafePickupPoint::query()->orderBy('name')->get(['id', 'name', 'note', 'latitude', 'longitude', 'is_active']),
            'sources' => WeatherAdvisory::SOURCES,
            'levels' => WeatherAdvisory::LEVELS,
        ]);
    }

    public function storeAdvisory(Request $request): RedirectResponse
    {
        $d = $request->validate([
            'source' => ['required', Rule::in(WeatherAdvisory::SOURCES)],
            'level' => ['required', Rule::in(WeatherAdvisory::LEVELS)],
            'title' => ['required', 'string', 'max:120'],
            'message' => ['required', 'string', 'max:1000'],
            'area_name' => ['nullable', 'string', 'max:120'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90', 'required_with:radius_km'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180', 'required_with:radius_km'],
            'radius_km' => ['nullable', 'numeric', 'min:0.5', 'max:200'],
            'source_url' => ['nullable', 'url', 'max:255'],
            'hours' => ['required', 'integer', 'min:1', 'max:72'],
        ]);

        $a = WeatherAdvisory::create([
            'admin_id' => $request->user()->adminProfile?->id,
            'source' => $d['source'], 'level' => $d['level'], 'title' => $d['title'], 'message' => $d['message'],
            'area_name' => $d['area_name'] ?? null, 'latitude' => $d['latitude'] ?? null, 'longitude' => $d['longitude'] ?? null,
            'radius_km' => $d['radius_km'] ?? null, 'source_url' => $d['source_url'] ?? null,
            'starts_at' => now(), 'expires_at' => now()->addHours((int) $d['hours']),
        ]);
        $this->audit($request, 'weather.advisory_posted', $a->source.' '.$a->level.': '.$a->title, 'weather_advisory', null);

        return back()->with('status', 'Advisory posted.');
    }

    public function cancelAdvisory(Request $request, int $advisory): RedirectResponse
    {
        $a = WeatherAdvisory::findOrFail($advisory);
        $a->update(['cancelled_at' => now()]);
        $this->audit($request, 'weather.advisory_cancelled', $a->title, 'weather_advisory', null);

        return back()->with('status', 'Advisory cancelled.');
    }

    /** Staff confirmed the report themselves (for example by phone with the LGU or by seeing a photo). */
    public function verifyReport(Request $request, int $report, MigoWeatherAlertService $migoWeather): RedirectResponse
    {
        $r = RoadReport::findOrFail($report);
        $migoWeather->staffVerify($r, $request->user()->adminProfile?->id);
        $this->audit($request, 'weather.report_verified', ($r->road_name ?: 'Road report #'.$r->id), 'road_report', null);

        return back()->with('status', 'Report verified.');
    }

    /** dismissed = the report was wrong; cleared = it was real but the road is passable again. */
    public function closeReport(Request $request, int $report, MigoWeatherAlertService $migoWeather): RedirectResponse
    {
        $d = $request->validate(['as' => ['required', Rule::in(['dismissed', 'cleared'])]]);
        $r = RoadReport::findOrFail($report);
        $migoWeather->staffClose($r, $d['as']);
        $this->audit($request, 'weather.report_'.$d['as'], ($r->road_name ?: 'Road report #'.$r->id), 'road_report', null);

        return back()->with('status', 'Report closed.');
    }

    public function storePickup(Request $request): RedirectResponse
    {
        $d = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'note' => ['nullable', 'string', 'max:200'],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
        ]);
        SafePickupPoint::create($d + ['is_active' => true]);
        $this->audit($request, 'weather.pickup_added', $d['name'], 'safe_pickup', null);

        return back()->with('status', 'Safer pickup point added.');
    }

    public function togglePickup(Request $request, int $pickup): RedirectResponse
    {
        $p = SafePickupPoint::findOrFail($pickup);
        $p->update(['is_active' => ! $p->is_active]);
        $this->audit($request, 'weather.pickup_toggled', $p->name, 'safe_pickup', null);

        return back();
    }

    private function audit(Request $request, string $action, string $description, string $type, ?string $subjectId): void
    {
        DB::table('audit_logs')->insert([
            'id' => (string) Str::uuid(), 'admin_id' => $request->user()->adminProfile?->id, 'action' => $action,
            'description' => Str::limit($description, 250, ''), 'subject_type' => $type, 'subject_id' => $subjectId, 'created_at' => now(),
        ]);
    }
}
