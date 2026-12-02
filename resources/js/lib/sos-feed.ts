import { useSyncExternalStore } from 'react';

export type SosItem = {
    /** The incident report (complaint) id: the SOS opens at /admin/complaints/{id}. */
    id: string;
    /** Who pressed it. */
    initiator: 'passenger' | 'rider';
    /** Name of the person who pressed it (the field name is historical). */
    passenger_name: string;
    pressed_at: string;
    /** The passenger cancelled it ("I'm safe"). Staff still confirm they are safe, but it never rings. */
    false_alarm: boolean;
    /** A staff member already started investigating it. */
    claimed: boolean;
    location_source: 'passenger' | 'rider_phone' | 'rider' | 'pickup' | 'none';
    /** SOS this person pressed before, and how many of those they cancelled as false alarms. */
    earlier: number;
    earlier_false_alarms: number;
};
export type SosFeed = { alerts: SosItem[]; unclaimed: number };

/**
 * Tiny shared store: the alarm in the admin layout polls /admin/sos/feed and puts the answer here, so the dashboard
 * panel shows the same live data without a second poller.
 */
let current: SosFeed | null = null;
const subs = new Set<() => void>();

export const setSosFeed = (feed: SosFeed) => {
    current = feed;
    subs.forEach((s) => s());
};

const subscribe = (cb: () => void) => {
    subs.add(cb);

    return () => {
        subs.delete(cb);
    };
};

/** The latest live feed, or `initial` (the server-rendered data) until the first poll answers. */
export function useSosFeed(initial: SosFeed | null): SosFeed | null {
    const live = useSyncExternalStore(
        subscribe,
        () => current,
        () => null,
    );

    return live ?? initial;
}
