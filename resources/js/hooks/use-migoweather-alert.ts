import { useEffect, useState } from 'react';

export type MigoWeatherLevel = 'none' | 'watch' | 'warning' | 'danger';

export type MigoWeatherAdvisory = {
    id: number;
    source: string;
    level: 'info' | 'yellow' | 'orange' | 'red';
    title: string;
    message: string;
    area_name: string | null;
    source_url: string | null;
    verified: true;
    label: string;
};

export type MigoWeatherReport = {
    id: number;
    kind: 'flooded' | 'impassable';
    latitude: number;
    longitude: number;
    radius_m: number;
    road_name: string | null;
    note: string | null;
    verified: boolean;
    label: string;
};

export type MigoWeatherSaferPickup = {
    id: number;
    name: string;
    note: string | null;
    latitude: number;
    longitude: number;
    distance_m: number;
};

export type MigoWeatherAssessment = {
    level: MigoWeatherLevel;
    summary: string;
    reasons: string[];
    forecast: {
        category: 'none' | 'light' | 'moderate' | 'heavy' | 'intense';
        mm_per_hour: number;
        probability: number;
        thunderstorm: boolean;
        label: string;
    } | null;
    advisories: MigoWeatherAdvisory[];
    reports: MigoWeatherReport[];
    safer_pickups: MigoWeatherSaferPickup[];
    eta: {
        extra_percent: number;
        extra_minutes: number | null;
        base_minutes: number | null;
        estimated_minutes: number | null;
    };
};

const REFRESH_MS = 120_000;

/**
 * MigoWeather Alert: asks the public GET /migoweather/assess for the weather picture of a trip (forecast, verified advisories,
 * labelled road reports, safer pickups, ETA impact). Waits 400 ms after the pins stop moving, refreshes every 2 minutes
 * while the tab is visible, and keeps the last answer if a refresh fails. A failure never blocks booking: it returns null.
 */
export function useMigoWeatherAlert(
    pickup: { lat: number; lng: number } | null,
    destination: { lat: number; lng: number } | null,
    minutes: number | null,
    enabled = true,
): MigoWeatherAssessment | null {
    const [data, setData] = useState<MigoWeatherAssessment | null>(null);
    const lat = pickup ? Number(pickup.lat.toFixed(4)) : null;
    const lng = pickup ? Number(pickup.lng.toFixed(4)) : null;
    const dLat = destination ? Number(destination.lat.toFixed(4)) : null;
    const dLng = destination ? Number(destination.lng.toFixed(4)) : null;

    useEffect(() => {
        if (!enabled || lat === null || lng === null) {
            return;
        }

        let stopped = false;
        let ctrl: AbortController | null = null;

        const load = async () => {
            if (document.hidden) return;
            ctrl?.abort();
            ctrl = new AbortController();
            try {
                const qs = new URLSearchParams({
                    lat: String(lat),
                    lng: String(lng),
                });
                if (dLat !== null && dLng !== null) {
                    qs.set('dest_lat', String(dLat));
                    qs.set('dest_lng', String(dLng));
                }
                if (minutes) qs.set('minutes', String(Math.round(minutes)));
                const res = await fetch(`/migoweather/assess?${qs}`, {
                    headers: { Accept: 'application/json' },
                    signal: ctrl.signal,
                });
                if (res.ok && !stopped) {
                    setData((await res.json()) as MigoWeatherAssessment);
                }
            } catch {
                // keep the last answer; weather info is a bonus, never a blocker
            }
        };

        const first = setTimeout(load, 400);
        const timer = setInterval(load, REFRESH_MS);

        return () => {
            stopped = true;
            clearTimeout(first);
            clearInterval(timer);
            ctrl?.abort();
        };
    }, [enabled, lat, lng, dLat, dLng, minutes]);

    return enabled && lat !== null ? data : null;
}
