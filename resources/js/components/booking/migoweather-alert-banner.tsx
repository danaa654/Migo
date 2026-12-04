import {
    BadgeCheck,
    ChevronDown,
    CloudRain,
    Clock,
    ExternalLink,
    HelpCircle,
    MapPin,
    OctagonAlert,
    TriangleAlert,
    X,
} from 'lucide-react';
import { useState } from 'react';
import type { MigoWeatherAssessment, MigoWeatherSaferPickup } from '@/hooks/use-migoweather-alert';

type Props = {
    data: MigoWeatherAssessment | null;
    /** Booking page only: lets the passenger move the pickup to a safer point with one tap. */
    onUseSaferPickup?: (p: MigoWeatherSaferPickup) => void;
    className?: string;
};

const RAIN: Record<string, string> = {
    light: 'Mahinang ulan',
    moderate: 'Katamtamang ulan',
    heavy: 'Malakas na ulan',
    intense: 'Napakalakas na ulan',
};

const STYLE = {
    watch: {
        box: 'border-m-amber/40 bg-m-amber/5',
        icon: 'text-m-amber',
        Icon: CloudRain,
        title: 'Abangan ang panahon',
    },
    warning: {
        box: 'border-m-red/50 bg-m-red/5',
        icon: 'text-m-redtext',
        Icon: TriangleAlert,
        title: 'Posibleng matagalan ang biyahe',
    },
    danger: {
        box: 'border-m-red/50 bg-m-red/5',
        icon: 'text-m-redtext',
        Icon: OctagonAlert,
        title: 'Delikado ang daan',
    },
} as const;

const RANK = { watch: 1, warning: 2, danger: 3 } as const;
const HIDE_KEY = 'migoweather-banner-hidden';

/** Remembers (for this browser tab only) the highest level the user hid. A worse level shows the banner again. */
function readHidden(): number {
    try {
        return Number(sessionStorage.getItem(HIDE_KEY) ?? 0);
    } catch {
        return 0;
    }
}
function writeHidden(rank: number | null) {
    try {
        if (rank === null) sessionStorage.removeItem(HIDE_KEY);
        else sessionStorage.setItem(HIDE_KEY, String(rank));
    } catch {
        // storage can be blocked; the banner then simply comes back on reload
    }
}

const SEEN_KEY = 'migoweather-banner-seen';

function readSeen(): string {
    try {
        return sessionStorage.getItem(SEEN_KEY) ?? '';
    } catch {
        return '';
    }
}
function writeSeen(sig: string | null) {
    try {
        if (sig === null) sessionStorage.removeItem(SEEN_KEY);
        else sessionStorage.setItem(SEEN_KEY, sig);
    } catch {
        // storage can be blocked; the glow then simply shows again on reload
    }
}

/** Identifies "what the user is being warned about", so a NEW advisory or road report glows again. */
function signatureOf(d: MigoWeatherAssessment): string {
    return [
        d.level,
        d.advisories.map((a) => a.id).join(','),
        d.reports.map((r) => r.id).join(','),
    ].join('|');
}

/** One small label that says whether an item is verified or not. Nothing is ever shown without it. */
function Tag({ verified, text }: { verified: boolean; text: string }) {
    const Icon = verified ? BadgeCheck : HelpCircle;

    return (
        <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                verified
                    ? 'bg-m-mint text-m-greentext'
                    : 'bg-m-soft text-m-muted'
            }`}
        >
            <Icon className="size-3.5" aria-hidden />
            {text}
        </span>
    );
}

/**
 * MigoWeather Alert banner for passengers. Shows nothing when there is no weather concern. Every advisory and road report
 * carries its trust label (Verified / Community-confirmed / Unconfirmed) exactly as the server decided it.
 */
export default function MigoWeatherAlertBanner({
    data,
    onUseSaferPickup,
    className = '',
}: Props) {
    // Minimized by default: one slim line. Click it to read the details. The X hides it until the level gets worse.
    const [open, setOpen] = useState(false);
    const [hiddenRank, setHiddenRank] = useState(readHidden);
    const [seen, setSeen] = useState(readSeen);
    const level = data?.level ?? 'none';

    // Back to "no concern": forget the hidden choice, so the next alert shows again.
    if (level === 'none' && hiddenRank !== 0) {
        writeHidden(null);
        setHiddenRank(0);
    }
    if (level === 'none' && seen !== '') {
        writeSeen(null);
        setSeen('');
    }

    if (!data || data.level === 'none') {
        return null;
    }

    const s = STYLE[data.level];
    const rank = RANK[data.level];
    const alert = data.level !== 'watch';
    const sig = signatureOf(data);
    // Anything NEW the user has not opened yet glows red so it cannot be missed: a serious level, or any advisory /
    // road report posted by staff or riders (even an "info" advisory). The forecast-only card never glows.
    const hasNews = data.advisories.length > 0 || data.reports.length > 0;
    const glow = (alert || hasNews) && seen !== sig;

    if (hiddenRank >= rank) {
        return (
            <button
                type="button"
                onClick={() => {
                    writeHidden(null);
                    setHiddenRank(0);
                }}
                className={`inline-flex items-center gap-2 self-start rounded-full border px-3 py-1 text-xs font-semibold text-m-ink ${s.box} ${className}`}
            >
                <s.Icon className={`size-3.5 ${s.icon}`} aria-hidden />
                Ipakita ang MigoWeather Alert
            </button>
        );
    }

    const { eta, forecast } = data;
    const rainy =
        forecast && forecast.category !== 'none'
            ? (RAIN[forecast.category] ?? null)
            : null;

    return (
        <section
            role={alert ? 'alert' : 'status'}
            aria-live="polite"
            className={`rounded-2xl border text-sm text-m-body ${s.box} ${glow ? 'migoweather-glow' : ''} ${className}`}
        >
            <div className="flex items-center gap-1 pr-2">
                <button
                    type="button"
                    onClick={() => {
                        if (glow) {
                            writeSeen(sig);
                            setSeen(sig);
                        }
                        setOpen(!open);
                    }}
                    aria-expanded={open}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-4 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m-accent"
                >
                    <s.Icon
                        className={`size-5 shrink-0 ${s.icon} ${alert ? 'motion-safe:animate-pulse' : ''}`}
                        aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-m-ink">
                            MigoWeather Alert · {s.title}
                            {glow && (
                                <span className="ml-2 rounded-full bg-m-red px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
                                    Bago
                                </span>
                            )}
                        </span>
                        {!open && (
                            <span className="block truncate text-xs">
                                {data.summary}
                            </span>
                        )}
                    </span>
                    <ChevronDown
                        className={`size-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
                        aria-hidden
                    />
                </button>
                <button
                    type="button"
                    onClick={() => {
                        writeHidden(rank);
                        setHiddenRank(rank);
                    }}
                    aria-label="Itago ang MigoWeather Alert"
                    title="Itago"
                    className="rounded-full p-1.5 text-m-muted hover:bg-m-soft focus-visible:outline-2 focus-visible:outline-m-accent"
                >
                    <X className="size-4" aria-hidden />
                </button>
            </div>

            {open && (
                <div className="space-y-3 border-t border-m-line/60 px-4 py-3">
                    <p>{data.summary}</p>

            {eta.extra_minutes ? (
                <p className="flex items-center gap-2 font-medium text-m-ink">
                    <Clock className="size-4 shrink-0" aria-hidden />
                    Posibleng madagdagan ng mga {eta.extra_minutes} min
                    {eta.estimated_minutes
                        ? ` (≈ ${eta.estimated_minutes} min kabuuan)`
                        : ''}
                </p>
            ) : null}

            <ul className="space-y-2">
                {rainy && forecast && (
                    <li className="flex flex-wrap items-center gap-2">
                        <span>
                            {rainy}
                            {forecast.thunderstorm ? ' na may kulog' : ''} ·{' '}
                            {forecast.probability}% tsansa ng ulan
                        </span>
                        <Tag verified={false} text="Automated forecast" />
                    </li>
                )}
                {data.advisories.map((a) => (
                    <li key={`a${a.id}`} className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-m-ink">
                                {a.title}
                            </span>
                            <Tag verified text={`Verified · ${a.source}`} />
                            {a.source_url && (
                                <a
                                    href={a.source_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-m-accent underline underline-offset-2 hover:opacity-80"
                                >
                                    Tingnan ang source
                                    <ExternalLink
                                        className="size-3"
                                        aria-hidden
                                    />
                                    <span className="sr-only">
                                        (magbubukas sa bagong tab)
                                    </span>
                                </a>
                            )}
                        </div>
                        <p className="text-m-body2">{a.message}</p>
                    </li>
                ))}
                {data.reports.map((r) => (
                    <li
                        key={`r${r.id}`}
                        className="flex flex-wrap items-center gap-2"
                    >
                        <span>
                            {r.kind === 'impassable'
                                ? 'Hindi madaanan'
                                : 'Baha'}
                            {r.road_name ? ` sa ${r.road_name}` : ' sa ruta'}
                        </span>
                        <Tag
                            verified={r.verified}
                            text={
                                r.verified
                                    ? r.label
                                    : 'Unconfirmed · hindi pa na-verify'
                            }
                        />
                    </li>
                ))}
            </ul>

            {data.safer_pickups.length > 0 && (
                <div className="space-y-2 border-t border-m-line pt-3">
                    <p className="font-medium text-m-ink">
                        Mas ligtas na pickup point sa malapit
                    </p>
                    {data.safer_pickups.map((p) => (
                        <div
                            key={p.id}
                            className="flex flex-wrap items-center justify-between gap-2"
                        >
                            <span className="flex items-center gap-2">
                                <MapPin
                                    className="size-4 shrink-0 text-m-green"
                                    aria-hidden
                                />
                                {p.name} · {p.distance_m} m
                            </span>
                            {onUseSaferPickup && (
                                <button
                                    type="button"
                                    onClick={() => onUseSaferPickup(p)}
                                    className="rounded-full border border-m-accent px-3 py-1 text-xs font-semibold text-m-accent transition hover:bg-m-mint"
                                >
                                    Gamitin ito
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}
                </div>
            )}
        </section>
    );
}