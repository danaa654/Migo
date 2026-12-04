import { Link } from '@inertiajs/react';
import { Navigation } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePolling } from '@/hooks/use-polling';

const BASE = '/biker/dispatch';

type Offer = {
    id: number;
    distance_to_pickup: number;
    service_label: string;
    expires_in: number;
};

// One shared AudioContext. Browsers only allow sound after the user has touched the page, so the first click / tap / key
// press anywhere (for example the rider's own navigation click) unlocks it for the rest of the session.
let audioCtx: AudioContext | null = null;
function unlockAudio() {
    try {
        audioCtx ??= new (
            window.AudioContext || (window as any).webkitAudioContext
        )();
        void audioCtx.resume();
    } catch {
        /* sound is optional */
    }
}
/** Two quick rising tones, easy to hear over traffic. */
function ding() {
    try {
        if (!audioCtx || audioCtx.state !== 'running') return;
        [880, 1175].forEach((freq, i) => {
            const o = audioCtx!.createOscillator();
            const g = audioCtx!.createGain();
            const t = audioCtx!.currentTime + i * 0.18;
            o.frequency.value = freq;
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
            o.connect(g);
            g.connect(audioCtx!.destination);
            o.start(t);
            o.stop(t + 0.17);
        });
        navigator.vibrate?.([200, 100, 200]);
    } catch {
        /* sound is optional */
    }
}

const xsrf = () =>
    decodeURIComponent(
        document.cookie
            .split('; ')
            .find((c) => c.startsWith('XSRF-TOKEN='))
            ?.split('=')
            .slice(1)
            .join('=') ?? '',
    );

const metres = (m: number) =>
    m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1)} km`;

/**
 * Keeps an ONLINE rider reachable on every rider page, not only on "Ride requests".
 *
 * Before this, GPS and the offer poll only ran on the Ride requests page. A rider sitting on the Dashboard (or Profile,
 * Subscription ...) stopped sending GPS, so after 60 s the server saw them as "not nearby" and never offered them a ride.
 * While the rider is online this component (1) keeps the GPS fresh, (2) polls for offers and (3) shows a banner with a
 * link to the Ride requests page. It is not mounted on the Ride requests page itself, which already does all of this.
 */
export default function RiderRequestWatcher() {
    const [online, setOnline] = useState(false);
    const [offers, setOffers] = useState<Offer[]>([]);
    const seen = useRef<Set<number>>(new Set());
    const lastSent = useRef(0);

    const refresh = useCallback(async () => {
        try {
            const r = await fetch(`${BASE}/state`, {
                credentials: 'same-origin',
                headers: { Accept: 'application/json' },
            });
            if (!r.ok) return r.status === 401 || r.status === 403;
            const s = await r.json();
            setOnline(!!s.availability?.is_online);
            const list: Offer[] = s.offers ?? [];
            setOffers(list);
            const fresh = list.filter((o) => !seen.current.has(o.id));
            fresh.forEach((o) => seen.current.add(o.id));
            if (
                fresh.length &&
                document.hidden &&
                'Notification' in window &&
                Notification.permission === 'granted'
            ) {
                new Notification('NEW RIDE REQUEST!', {
                    body: `A passenger ${metres(fresh[0].distance_to_pickup)} away needs a rider.`,
                });
            }
        } catch {
            return false;
        }
    }, []);

    usePolling(refresh, 3000, { pauseWhenHidden: false, maxBackoffMs: 10_000 });

    // Same GPS rules as the Ride requests page: send while online, and repeat every 15 s so a rider who stays in one place
    // does not go "stale" on the server.
    useEffect(() => {
        if (!online || !('geolocation' in navigator)) return;
        const send = (p: GeolocationPosition, force: boolean) => {
            const now = Date.now();
            if (!force && now - lastSent.current < 10_000) return;
            lastSent.current = now;
            const { latitude, longitude, accuracy, heading, speed } = p.coords;
            void fetch(`${BASE}/location`, {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-XSRF-TOKEN': xsrf(),
                },
                body: JSON.stringify({
                    latitude,
                    longitude,
                    accuracy,
                    heading: heading ?? null,
                    speed: speed != null ? speed * 3.6 : null,
                }),
            }).catch(() => undefined);
        };
        const watch = navigator.geolocation.watchPosition(
            (p) => send(p, false),
            () => undefined,
            { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
        );
        const beat = setInterval(
            () =>
                navigator.geolocation.getCurrentPosition(
                    (p) => send(p, true),
                    () => undefined,
                    { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 },
                ),
            15_000,
        );

        return () => {
            navigator.geolocation.clearWatch(watch);
            clearInterval(beat);
        };
    }, [online]);

    // Unlock sound on the first touch of the page.
    useEffect(() => {
        const events = ['pointerdown', 'keydown', 'touchstart'] as const;
        const go = () => {
            unlockAudio();
            events.forEach((e) => window.removeEventListener(e, go));
        };
        events.forEach((e) => window.addEventListener(e, go));

        return () => events.forEach((e) => window.removeEventListener(e, go));
    }, []);

    // Ring while a request is waiting: once straight away, then every 3 s until it is answered or expires.
    const waiting = online && offers.length > 0;
    useEffect(() => {
        if (!waiting) return;
        ding();
        const id = setInterval(ding, 3000);

        return () => clearInterval(id);
    }, [waiting]);

    if (!online || offers.length === 0) return null;

    const first = offers[0];

    return (
        <Link
            href={`${BASE}`}
            role="alert"
            className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border-2 border-[#16A36A] bg-m-mint px-4 py-3 text-sm shadow-lg motion-safe:animate-pulse"
        >
            <Navigation className="size-5 shrink-0 text-[#16A36A]" aria-hidden />
            <span className="min-w-0 flex-1">
                <span className="block font-semibold text-m-ink">
                    New ride request
                    {offers.length > 1 ? ` (+${offers.length - 1} more)` : ''}
                </span>
                <span className="block truncate text-m-body2">
                    {first.service_label} · {metres(first.distance_to_pickup)}{' '}
                    away · {first.expires_in}s left
                </span>
            </span>
            <span className="rounded-full bg-[#16A36A] px-3 py-1 text-xs font-semibold text-white">
                Open
            </span>
        </Link>
    );
}