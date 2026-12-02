import { Link } from '@inertiajs/react';
import { ArrowRight, CircleCheck, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSosFeed, type SosFeed } from '@/lib/sos-feed';

const ago = (iso: string) => {
    const mins = Math.max(
        0,
        Math.floor((Date.now() - new Date(iso).getTime()) / 60000),
    );
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins} min ago`;
    const h = Math.floor(mins / 60);

    return h < 24 ? `${h} h ago` : `${Math.floor(h / 24)} d ago`;
};

/**
 * SOS panel at the top of the staff dashboard. Same live data as the alarm (polled every 5 seconds by the admin layout).
 * Quiet green strip when nothing is open; a red panel with one row per open SOS otherwise.
 */
export default function SosPanel({ initial }: { initial: SosFeed | null }) {
    const feed = useSosFeed(initial);
    const [, tick] = useState(0);

    // Re-render now and then so "5 min ago" keeps counting.
    useEffect(() => {
        const t = setInterval(() => tick((n) => n + 1), 30000);

        return () => clearInterval(t);
    }, []);

    if (!feed) {
        return (
            <section className="mb-4 rounded-xl border border-m-line bg-m-card px-4 py-3 text-sm text-m-muted shadow-sm">
                SOS alerts: data not yet available.
            </section>
        );
    }

    if (feed.alerts.length === 0) {
        return (
            <section
                aria-label="SOS alerts"
                className="mb-4 flex items-center gap-3 rounded-xl border border-m-line bg-m-card px-4 py-3 shadow-sm"
            >
                <CircleCheck className="size-5 text-m-green" aria-hidden />
                <p className="text-sm font-semibold text-m-ink">
                    No active SOS
                    <span className="ml-2 font-normal text-m-muted">
                        This panel updates by itself and the alarm beeps if a
                        passenger presses SOS.
                    </span>
                </p>
            </section>
        );
    }

    return (
        <section
            aria-label="SOS alerts"
            className="mb-4 overflow-hidden rounded-xl border-2 border-m-red bg-m-card shadow-sm"
        >
            <div className="flex items-center gap-2 bg-m-red px-4 py-2.5 text-white">
                <ShieldAlert className="size-5 animate-pulse" aria-hidden />
                <h2 className="text-sm font-bold">
                    SOS Alerts ({feed.alerts.length})
                </h2>
                <span className="ml-auto text-xs text-white/85">Live</span>
            </div>
            <ul className="divide-y divide-m-line">
                {feed.alerts.map((a) => (
                    <li
                        key={a.id}
                        className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
                    >
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-m-ink">
                                {a.passenger_name}{' '}
                                <span className="rounded bg-m-mint px-1.5 py-0.5 text-[10px] font-semibold text-m-accent uppercase">
                                    {a.initiator}
                                </span>
                            </p>
                            <p className="text-xs text-m-muted">
                                Pressed {ago(a.pressed_at)}
                                {a.location_source === 'none'
                                    ? ' · no location available'
                                    : a.location_source === 'pickup'
                                      ? ' · pickup point only'
                                      : ''}
                            </p>
                            {a.earlier > 0 && (
                                <p
                                    className={`text-xs ${a.earlier_false_alarms >= 2 ? 'font-semibold text-m-amber' : 'text-m-muted'}`}
                                >
                                    {a.earlier} earlier SOS from this{' '}
                                    {a.initiator}
                                    {a.earlier_false_alarms > 0
                                        ? ` (${a.earlier_false_alarms} cancelled as false alarm${a.earlier_false_alarms > 1 ? 's' : ''})`
                                        : ''}
                                </p>
                            )}
                        </div>
                        <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                a.false_alarm
                                    ? 'bg-m-amber/15 text-m-amber'
                                    : a.claimed
                                      ? 'bg-[#7C3AED]/10 text-m-purple'
                                      : 'animate-pulse bg-m-red text-white'
                            }`}
                        >
                            {a.false_alarm
                                ? 'Passenger says false alarm'
                                : a.claimed
                                  ? 'Being handled'
                                  : 'New: nobody has taken it'}
                        </span>
                        <Link
                            href={`/admin/complaints/${a.id}`}
                            className="inline-flex items-center gap-1.5 rounded-md bg-m-red px-3 py-1.5 text-xs font-bold text-white transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m-red"
                        >
                            {a.claimed ? 'Open' : 'Respond'}{' '}
                            <ArrowRight className="size-3.5" aria-hidden />
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}
