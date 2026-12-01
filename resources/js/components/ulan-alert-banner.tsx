import {
    BadgeCheck,
    CloudRain,
    Clock,
    HelpCircle,
    MapPin,
    OctagonAlert,
    TriangleAlert,
} from 'lucide-react';
import type { UlanAssessment, UlanSaferPickup } from '@/hooks/use-ulan-alert';

type Props = {
    data: UlanAssessment | null;
    /** Booking page only: lets the passenger move the pickup to a safer point with one tap. */
    onUseSaferPickup?: (p: UlanSaferPickup) => void;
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
        box: 'border-m-amber/60 bg-m-amber/10',
        icon: 'text-m-amber',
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
 * MIGO UlanAlert banner for passengers. Shows nothing when there is no weather concern. Every advisory and road report
 * carries its trust label (Verified / Community-confirmed / Unconfirmed) exactly as the server decided it.
 */
export default function UlanAlertBanner({
    data,
    onUseSaferPickup,
    className = '',
}: Props) {
    if (!data || data.level === 'none') {
        return null;
    }

    const s = STYLE[data.level];
    const { eta, forecast } = data;
    const rainy =
        forecast && forecast.category !== 'none'
            ? (RAIN[forecast.category] ?? null)
            : null;

    return (
        <section
            role="status"
            aria-live="polite"
            className={`space-y-3 rounded-2xl border px-4 py-3 text-sm text-m-body ${s.box} ${className}`}
        >
            <div className="flex items-start gap-3">
                <s.Icon
                    className={`mt-0.5 size-5 shrink-0 ${s.icon}`}
                    aria-hidden
                />
                <div className="min-w-0">
                    <p className="font-semibold text-m-ink">
                        UlanAlert · {s.title}
                    </p>
                    <p className="mt-0.5">{data.summary}</p>
                </div>
            </div>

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
        </section>
    );
}