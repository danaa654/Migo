import { useEffect, useState } from 'react';
import type { Point } from '@/components/booking/location-picker';

export type LivePosition = Point & {
    heading: number | null;
    speedKmh: number | null;
    accuracy: number;
};

/**
 * The rider's own GPS straight from the phone, once a second or so, while `active`.
 * Navigation needs this: the position the server stores is throttled and polled, so it can lag several seconds behind.
 * Very inaccurate fixes (over 150 m) are ignored so the marker doesn't jump around.
 */
export function useLivePosition(active: boolean) {
    const [pos, setPos] = useState<LivePosition | null>(null);

    useEffect(() => {
        if (!active || !('geolocation' in navigator)) {
            setPos(null);
            return;
        }
        const id = navigator.geolocation.watchPosition(
            (p) => {
                if (p.coords.accuracy > 150) return;
                setPos({
                    lat: p.coords.latitude,
                    lng: p.coords.longitude,
                    heading: p.coords.heading,
                    speedKmh:
                        p.coords.speed != null ? p.coords.speed * 3.6 : null,
                    accuracy: p.coords.accuracy,
                });
            },
            () => {
                /* the main page already warns when GPS access is lost */
            },
            { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 },
        );
        return () => navigator.geolocation.clearWatch(id);
    }, [active]);

    return pos;
}
