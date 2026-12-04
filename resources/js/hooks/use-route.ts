import { useEffect, useRef, useState } from 'react';
import type { Point } from '@/components/booking/location-picker';

export type RouteStep = {
    instruction: string; // e.g. "Turn left onto Colon Street"
    name: string; // street name, may be empty
    type: number; // ORS maneuver type: 0 left, 1 right, 2 sharp left, 3 sharp right, 4 slight left, 5 slight right, 6 straight, 7 roundabout, 9 u-turn, 10 arrive, 11 depart
    distance: number; // metres travelled in this step
    duration: number; // seconds
    from: number; // index range of this step in `coords`
    to: number;
};
export type RouteData = {
    coords: [number, number][]; // [lat, lng]
    distance: number; // metres
    duration: number; // seconds
    steps: RouteStep[];
};
export type RouteLeg = 'pickup' | 'trip';

const metersBetween = (a: Point, b: Point) => {
    const R = 6371000;
    const dLat = ((b.lat - a.lat) * Math.PI) / 180;
    const dLng = ((b.lng - a.lng) * Math.PI) / 180;
    const x =
        Math.sin(dLat / 2) ** 2 +
        Math.cos((a.lat * Math.PI) / 180) *
            Math.cos((b.lat * Math.PI) / 180) *
            Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
};

/** Distance from the rider to the nearest vertex of the route line (the line is dense, so this is close enough). */
const offRouteBy = (p: Point, coords: [number, number][]) => {
    let best = Infinity;
    for (const [lat, lng] of coords)
        best = Math.min(best, metersBetween(p, { lat, lng }));
    return best;
};

/**
 * Loads the road route for the rider's active booking from our own server (the ORS key never reaches the browser).
 * - Before the trip starts: rider -> pickup, re-requested when the rider leaves the line (off route) or after a long detour.
 * - Once the trip is in progress: pickup -> destination, requested once.
 * To protect the free quota, a re-request needs the rider to be 100+ m off the line AND at least 45 s since the last one.
 */
export function useRoute({
    baseUrl = '',
    urlFor,
    bookingId,
    status,
    rider,
}: {
    /** Rider side: the dispatch base URL (the route is at {baseUrl}/bookings/{id}/route). */
    baseUrl?: string;
    /** Any other side (the passenger's page): the full URL for a leg. Overrides baseUrl. */
    urlFor?: (leg: RouteLeg) => string;
    bookingId: string | null;
    status: string | null;
    rider: Point | null;
}) {
    const [route, setRoute] = useState<RouteData | null>(null);
    const [leg, setLeg] = useState<RouteLeg>('pickup');
    const [error, setError] = useState<string | null>(null);
    const last = useRef<{ key: string; at: number } | null>(null);

    const wantLeg: RouteLeg = status === 'in_progress' ? 'trip' : 'pickup';
    const key = bookingId ? `${bookingId}:${wantLeg}` : null;

    const load = async (k: string, l: RouteLeg) => {
        last.current = { key: k, at: Date.now() };
        try {
            const r = await fetch(
                urlFor ? urlFor(l) : `${baseUrl}/bookings/${bookingId}/route?leg=${l}`,
                {
                    credentials: 'same-origin',
                    headers: { Accept: 'application/json' },
                },
            );
            if (!r.ok) {
                if (last.current?.key === k) setError(`http_${r.status}`);
                return;
            }
            const d = await r.json();
            // Ignore an answer that arrived after the booking or leg already changed.
            if (last.current?.key !== k) return;
            setRoute(d.route ?? null);
            setError(d.route ? null : (d.error ?? 'unavailable'));
            setLeg(l);
        } catch {
            if (last.current?.key === k) setError('network');
        }
    };

    useEffect(() => {
        if (!key) {
            setRoute(null);
            setError(null);
            last.current = null;
            return;
        }
        // New booking or the leg changed (trip started): drop the old line and load the new one.
        if (last.current?.key !== key) {
            setRoute(null);
            setError(null);
            void load(key, wantLeg);
            return;
        }
        // Same leg: only the rider -> pickup line can go out of date, and only when the rider left it.
        if (wantLeg !== 'pickup' || !rider || !route) return;
        if (Date.now() - (last.current?.at ?? 0) < 45000) return;
        if (offRouteBy(rider, route.coords) > 100) void load(key, wantLeg);
    }, [key, rider?.lat, rider?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

    /** Ask the server again (the Retry button on the "route unavailable" notice). */
    const reload = () => {
        if (key) {
            setError(null);
            void load(key, wantLeg);
        }
    };

    return { route, leg, error, reload };
}
