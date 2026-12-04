import { useEffect, useMemo, useRef, useState } from 'react';
import type { Point } from '@/components/booking/location-picker';
import type { RouteData, RouteStep } from '@/hooks/use-route';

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

export type NavState = {
    /** The maneuver coming up (what the banner shows). */
    next: RouteStep | null;
    /** The maneuver after that, for the "Then ..." line. */
    then: RouteStep | null;
    /** Name of the road the rider is on now (may be empty). */
    current: string;
    /** Index of the rider's nearest point on the route line (used to hide the part already driven). */
    idx: number;
    /** Metres until that maneuver. */
    distToNext: number;
    remainingM: number;
    remainingSec: number;
    /** 0..1 along the route. */
    progress: number;
    arrived: boolean;
};

/**
 * Follows the rider along a route that already has turn-by-turn steps.
 * - Finds where on the line the rider is (searching forward first, so a route that doubles back is not mistaken).
 * - Works out the upcoming maneuver, the distance to it, and what is left of the trip.
 * - Optionally speaks the maneuver ("In 300 meters, turn left onto ...", then again just before it).
 * Everything is computed in the browser from the route we already have: no extra API calls while driving.
 */
export function useNavigation({
    route,
    position,
    active,
    voice,
}: {
    route: RouteData | null;
    position: Point | null;
    active: boolean;
    voice: boolean;
}): NavState | null {
    // Distance from the start of the line to each vertex.
    const cum = useMemo(() => {
        if (!route) return [] as number[];
        const out = [0];
        for (let i = 1; i < route.coords.length; i++)
            out.push(
                out[i - 1] +
                    metersBetween(
                        { lat: route.coords[i - 1][0], lng: route.coords[i - 1][1] },
                        { lat: route.coords[i][0], lng: route.coords[i][1] },
                    ),
            );
        return out;
    }, [route]);

    const [idx, setIdx] = useState(0);
    const idxRef = useRef(0);
    const spoken = useRef<{ step: number; stage: 'none' | 'far' | 'near' }>({
        step: -1,
        stage: 'none',
    });

    // New route (new leg, or a re-route): start again from the beginning of the line.
    useEffect(() => {
        idxRef.current = 0;
        setIdx(0);
        spoken.current = { step: -1, stage: 'none' };
    }, [route]);

    // Move along the line as the rider moves. Look a little ahead first; search the whole line only if that fails.
    useEffect(() => {
        if (!active || !route || !position) return;
        const pts = route.coords;
        const nearest = (from: number, to: number) => {
            let best = from;
            let bestD = Infinity;
            for (let i = from; i <= to; i++) {
                const d = metersBetween(position, { lat: pts[i][0], lng: pts[i][1] });
                if (d < bestD) {
                    bestD = d;
                    best = i;
                }
            }
            return { best, bestD };
        };
        let r = nearest(
            idxRef.current,
            Math.min(pts.length - 1, idxRef.current + 80),
        );
        if (r.bestD > 80) r = nearest(0, pts.length - 1);
        if (r.best !== idxRef.current) {
            idxRef.current = r.best;
            setIdx(r.best);
        }
    }, [active, route, position?.lat, position?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

    const nav = useMemo<NavState | null>(() => {
        if (!route || !route.steps.length || cum.length === 0) return null;
        const total = cum[cum.length - 1] || route.distance;
        const walked = cum[Math.min(idx, cum.length - 1)];
        const remainingM = Math.max(0, total - walked);

        // Current step = the one whose index range holds the rider; the maneuver to announce is the NEXT step's.
        let si = route.steps.findIndex((s) => idx >= s.from && idx < s.to);
        if (si === -1) si = route.steps.length - 1;
        const next = route.steps[si + 1] ?? route.steps[si];
        const endIdx = route.steps[si].to;
        const distToNext = Math.max(
            0,
            (cum[Math.min(endIdx, cum.length - 1)] ?? total) - walked,
        );
        return {
            next,
            then: route.steps[si + 2] ?? null,
            current: route.steps[si].name,
            idx,
            distToNext: Math.round(distToNext),
            remainingM: Math.round(remainingM),
            remainingSec: Math.round(
                (remainingM / Math.max(1, total)) * route.duration,
            ),
            progress: Math.min(1, walked / Math.max(1, total)),
            arrived: remainingM < 30,
        };
    }, [route, cum, idx]);

    // Voice prompts: once "far" (about 300 m before), once "near" (about 80 m before).
    useEffect(() => {
        if (!voice || !active || !nav || !route || !('speechSynthesis' in window))
            return;
        const stepNo = route.steps.indexOf(nav.next!);
        const say = (text: string) => {
            window.speechSynthesis.cancel();
            window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
        };
        if (nav.arrived) {
            if (spoken.current.step !== -2) {
                spoken.current = { step: -2, stage: 'near' };
                say('You have arrived at your destination.');
            }
            return;
        }
        if (spoken.current.step !== stepNo)
            spoken.current = { step: stepNo, stage: 'none' };
        const instruction = nav.next!.instruction;
        if (nav.distToNext <= 80 && spoken.current.stage !== 'near') {
            spoken.current.stage = 'near';
            say(instruction);
        } else if (
            nav.distToNext <= 300 &&
            nav.distToNext > 80 &&
            spoken.current.stage === 'none'
        ) {
            spoken.current.stage = 'far';
            say(
                `In ${Math.round(nav.distToNext / 50) * 50} meters, ${instruction}`,
            );
        }
    }, [nav?.distToNext, nav?.next, nav?.arrived, voice, active]); // eslint-disable-line react-hooks/exhaustive-deps

    // Stop talking when navigation ends.
    useEffect(() => {
        if (!active && 'speechSynthesis' in window)
            window.speechSynthesis.cancel();
    }, [active]);

    return active ? nav : null;
}