import { Head } from '@inertiajs/react';
import {
    CircleCheck,
    Clock,
    Loader2,
    Navigation,
    ShieldCheck,
    Star,
    TriangleAlert,
    WifiOff,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import LiveRideMap from '@/components/booking/live-ride-map';
import { MigoBrand, TopBar } from '@/components/shared/migo-bar';

type Pt = { lat: number; lng: number };

type Active = {
    state: 'active';
    status: string;
    service_label: string;
    passenger_first_name: string | null;
    pickup_location: string;
    destination: string;
    pickup: Pt | null;
    dest: Pt | null;
    rider: {
        name: string;
        photo_url: string | null;
        plate: string;
        vehicle_type: string | null;
        rating: number | null;
        rating_count: number;
    } | null;
    rider_location: (Pt & { heading: number | null }) | null;
    eta_minutes: number | null;
    distance_to_target_m: number | null;
    updated_at: string;
};

type View =
    | Active
    | { state: 'waiting'; passenger_first_name: string | null }
    | { state: 'stopped' | 'expired'; passenger_first_name: string | null }
    | {
          state: 'ended';
          passenger_first_name: string | null;
          outcome: 'completed' | 'cancelled';
          ended_at: string | null;
      }
    | { state: 'unavailable' };

/** Once the page reaches one of these it stops asking the server for updates. */
const FINAL = ['ended', 'stopped', 'expired', 'unavailable'];

const STATUS_LINE: Record<string, string> = {
    rider_assigned: 'Papunta pa ang rider sa pickup point',
    rider_arrived: 'Nasa pickup point na ang rider',
    in_progress: 'Nasa byahe na, papunta sa destination',
};

const card = 'rounded-lg border border-m-line bg-m-card p-5 shadow-sm sm:p-6';
const metres = (m: number) =>
    m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1)} km`;
const clock = (iso: string) =>
    new Date(iso).toLocaleTimeString('en-PH', {
        hour: 'numeric',
        minute: '2-digit',
    });

/**
 * PUBLIC page opened from a shared tracking link (no login). It only polls /track/{token}/live and shows what the
 * server allows a stranger to see. Wording is Taglish because the people opening it are usually family.
 */
export default function TripShare({ token }: { token: string }) {
    const [view, setView] = useState<View | null>(null);
    const [offline, setOffline] = useState(false);
    const first = useRef(true);

    const load = useCallback(async () => {
        if (document.hidden) return;
        // The very first request tells the server "the page was opened" (counted once for the passenger's "Opened N times").
        const open = first.current;
        first.current = false;
        try {
            const r = await fetch(
                `/track/${token}/live${open ? '?open=1' : ''}`,
                { headers: { Accept: 'application/json' } },
            );
            if (r.status === 404) {
                setView({ state: 'unavailable' });

                return;
            }
            if (!r.ok) throw new Error('bad status');
            setView((await r.json()) as View);
            setOffline(false);
        } catch {
            if (open) first.current = true;
            setOffline(true);
        }
    }, [token]);

    const final = view !== null && FINAL.includes(view.state);

    useEffect(() => {
        if (final) return;
        void load();
        const timer = setInterval(load, 5000);
        const onVisible = () => {
            if (!document.hidden) void load();
        };
        document.addEventListener('visibilitychange', onVisible);

        return () => {
            clearInterval(timer);
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, [load, final]);

    return (
        <>
            <Head title="Live na byahe | Migo">
                <meta name="robots" content="noindex, nofollow" />
            </Head>
            <div
                className="min-h-dvh bg-m-page text-m-body"
                style={{
                    fontFamily:
                        'Inter, Arial, ui-sans-serif, system-ui, sans-serif',
                }}
            >
                <TopBar
                    sticky={false}
                    width="max-w-6xl"
                    left={<MigoBrand subtitle="Live Trip" />}
                />
                <main className="mx-auto max-w-6xl space-y-3 px-4 py-4">
                    {offline && (
                        <p
                            role="status"
                            className="flex items-center gap-2 rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/5 px-4 py-2 text-sm text-m-amber"
                        >
                            <WifiOff className="size-4 shrink-0" aria-hidden />
                            Nawala ang koneksyon. Sinusubukan ulit...
                        </p>
                    )}

                    {!view && (
                        <p className="flex items-center gap-2 text-sm text-m-muted">
                            <Loader2
                                className="size-4 animate-spin"
                                aria-hidden
                            />
                            Kinukuha ang live na byahe...
                        </p>
                    )}

                    {view?.state === 'active' && <ActiveTrip a={view} />}

                    {view?.state === 'waiting' && (
                        <Notice
                            icon={
                                <Loader2
                                    className="size-6 animate-spin text-m-accent"
                                    aria-hidden
                                />
                            }
                            title="Naghahanap pa ng rider"
                            text={`${view.passenger_first_name ?? 'Ang pasahero'} ay naghihintay ng bagong rider. Mag-a-update ang page na ito kapag may rider na.`}
                        />
                    )}

                    {view?.state === 'ended' && (
                        <Notice
                            icon={
                                view.outcome === 'completed' ? (
                                    <CircleCheck
                                        className="size-6 text-m-greentext"
                                        aria-hidden
                                    />
                                ) : (
                                    <TriangleAlert
                                        className="size-6 text-m-amber"
                                        aria-hidden
                                    />
                                )
                            }
                            title={
                                view.outcome === 'completed'
                                    ? 'Tapos na ang byahe'
                                    : 'Na-cancel ang byahe'
                            }
                            text={
                                view.outcome === 'completed'
                                    ? `Natapos na ang byahe ni ${view.passenger_first_name ?? 'ng pasahero'}${view.ended_at ? ` noong ${clock(view.ended_at)}` : ''}. Hindi na ipinapakita ang lokasyon.`
                                    : `Na-cancel ang byahe ni ${view.passenger_first_name ?? 'ng pasahero'}. Hindi na ipinapakita ang lokasyon.`
                            }
                        />
                    )}

                    {view?.state === 'stopped' && (
                        <Notice
                            icon={
                                <ShieldCheck
                                    className="size-6 text-m-accent"
                                    aria-hidden
                                />
                            }
                            title="Itinigil na ang pagbabahagi"
                            text={`Itinigil na ni ${view.passenger_first_name ?? 'ng pasahero'} ang pagbabahagi ng byahe. Hindi na ipinapakita ang lokasyon.`}
                        />
                    )}

                    {view?.state === 'expired' && (
                        <Notice
                            icon={
                                <Clock
                                    className="size-6 text-m-amber"
                                    aria-hidden
                                />
                            }
                            title="Nag-expire na ang link"
                            text="Hindi na gumagana ang link na ito. Humingi ng bagong link sa nagbahagi kung kailangan pa."
                        />
                    )}

                    {view?.state === 'unavailable' && (
                        <Notice
                            icon={
                                <TriangleAlert
                                    className="size-6 text-m-amber"
                                    aria-hidden
                                />
                            }
                            title="Hindi valid ang link na ito"
                            text="Maaaring may mali sa pagkaka-type o tinanggal na ang link. Humingi ng bagong link sa nagbahagi."
                        />
                    )}

                    <p className="text-center text-xs text-m-muted">
                        Kung may emergency, tumawag agad sa 911.
                    </p>
                </main>
            </div>
        </>
    );
}

function Notice({
    icon,
    title,
    text,
}: {
    icon: ReactNode;
    title: string;
    text: string;
}) {
    return (
        <section
            className={`${card} mx-auto mt-6 w-full max-w-xl`}
            aria-live="polite"
        >
            {icon}
            <h1 className="mt-2 text-lg font-semibold text-m-ink">{title}</h1>
            <p className="mt-1 text-sm text-m-muted">{text}</p>
        </section>
    );
}

function ActiveTrip({ a }: { a: Active }) {
    const inProgress = a.status === 'in_progress';

    return (
        <div className="grid grid-cols-1 gap-3 lg:h-[calc(100dvh-9rem)] lg:min-h-[480px] lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[auto_minmax(0,1fr)]">
            {/* Who and what is happening: always the first thing you read. */}
            <section className="rounded-lg border border-m-line bg-m-card px-4 py-3 shadow-sm lg:col-start-2 lg:row-start-1">
                <p className="text-[11px] font-semibold tracking-wide text-m-accent uppercase">
                    Live trip · {a.service_label}
                </p>
                <h1 className="text-lg leading-snug font-semibold text-m-ink">
                    {a.passenger_first_name
                        ? `Sinusubaybayan mo ang byahe ni ${a.passenger_first_name}`
                        : 'Sinusubaybayan mo ang isang byahe sa Migo'}
                </h1>
                <p
                    className="mt-1 flex items-center gap-2 text-sm font-medium text-m-greentext"
                    aria-live="polite"
                >
                    <span
                        className="relative flex size-2.5 shrink-0"
                        aria-hidden
                    >
                        <span className="absolute inline-flex size-full animate-ping rounded-full bg-m-green opacity-60" />
                        <span className="relative inline-flex size-2.5 rounded-full bg-m-green" />
                    </span>
                    {STATUS_LINE[a.status] ?? 'Aktibo ang byahe'}
                </p>
            </section>

            {/* The map fills the screen; ETA and distance sit on top of it so they are visible without scrolling. */}
            <section className="relative h-[46dvh] min-h-[280px] lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:h-full">
                <LiveRideMap
                    pickup={a.pickup}
                    destination={a.dest}
                    rider={a.rider_location}
                    className="h-full w-full"
                />
                <dl className="pointer-events-none absolute top-3 right-3 left-14 z-10 grid grid-cols-2 gap-2">
                    <div className="rounded-lg border border-m-line bg-m-card/95 px-3 py-2 shadow-md backdrop-blur">
                        <dt className="flex items-center gap-1 text-[11px] font-medium text-m-muted">
                            <Clock className="size-3" aria-hidden />
                            {inProgress
                                ? 'Dating sa destination'
                                : 'Dating ng rider'}
                        </dt>
                        <dd className="text-lg leading-tight font-bold text-m-ink">
                            {a.eta_minutes != null
                                ? `${a.eta_minutes} min`
                                : 'Hinihintay ang GPS'}
                        </dd>
                    </div>
                    <div className="rounded-lg border border-m-line bg-m-card/95 px-3 py-2 shadow-md backdrop-blur">
                        <dt className="flex items-center gap-1 text-[11px] font-medium text-m-muted">
                            <Navigation className="size-3" aria-hidden />
                            {inProgress
                                ? 'Layo sa destination'
                                : 'Layo ng rider'}
                        </dt>
                        <dd className="text-lg leading-tight font-bold text-m-ink">
                            {a.distance_to_target_m != null
                                ? metres(a.distance_to_target_m)
                                : '—'}
                        </dd>
                    </div>
                </dl>
            </section>

            {/* Rider and route, compact. Scrolls inside itself on short screens instead of pushing the map away. */}
            <aside className="space-y-3 lg:col-start-2 lg:row-start-2 lg:overflow-y-auto">
                {a.rider && (
                    <section className="rounded-lg border border-m-line bg-m-card p-4 shadow-sm">
                        <div className="flex items-center gap-3">
                            {a.rider.photo_url ? (
                                <img
                                    src={a.rider.photo_url}
                                    alt=""
                                    className="size-14 shrink-0 rounded-full object-cover"
                                />
                            ) : (
                                <span
                                    className="flex size-14 shrink-0 items-center justify-center rounded-full bg-m-mint text-xl font-bold text-m-accent"
                                    aria-hidden
                                >
                                    {a.rider.name.charAt(0)}
                                </span>
                            )}
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-base font-semibold text-m-ink">
                                    {a.rider.name}
                                </p>
                                <p className="flex items-center gap-1 text-sm text-m-muted">
                                    <Star
                                        className="size-4 text-[#F59E0B]"
                                        aria-hidden
                                    />
                                    {a.rider.rating
                                        ? `${a.rider.rating} (${a.rider.rating_count})`
                                        : 'Bagong rider'}
                                    {a.rider.vehicle_type
                                        ? ` · ${a.rider.vehicle_type.replace(/_/g, ' ')}`
                                        : ''}
                                </p>
                            </div>
                            <div className="shrink-0 rounded-md bg-m-mint px-3 py-1.5 text-center">
                                <p className="text-[10px] font-medium text-m-muted uppercase">
                                    Plate
                                </p>
                                <p className="text-base font-bold tracking-wide text-m-ink">
                                    {a.rider.plate}
                                </p>
                            </div>
                        </div>
                        <p className="mt-2 text-xs text-m-muted">
                            Siguraduhing tugma ang plate number at mukha ng
                            rider sa sumundo sa pasahero.
                        </p>
                    </section>
                )}

                <section className="rounded-lg border border-m-line bg-m-card p-4 shadow-sm">
                    <ol className="space-y-3 text-sm">
                        <li className="flex gap-3">
                            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-m-green text-xs font-bold text-white">
                                A
                            </span>
                            <div className="min-w-0">
                                <p className="text-xs font-medium text-m-muted">
                                    Pickup
                                </p>
                                <p className="line-clamp-2 font-semibold text-m-ink">
                                    {a.pickup_location}
                                </p>
                            </div>
                        </li>
                        <li className="flex gap-3">
                            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-m-red text-xs font-bold text-white">
                                B
                            </span>
                            <div className="min-w-0">
                                <p className="text-xs font-medium text-m-muted">
                                    Destination
                                </p>
                                <p className="line-clamp-2 font-semibold text-m-ink">
                                    {a.destination}
                                </p>
                            </div>
                        </li>
                    </ol>
                </section>

                <p className="px-1 text-center text-[11px] leading-relaxed text-m-muted">
                    Huling update {clock(a.updated_at)} · awtomatikong
                    nag-a-update. Titigil ang link kapag natapos ang byahe o
                    itinigil ng nagbahagi.
                </p>
            </aside>
        </div>
    );
}
