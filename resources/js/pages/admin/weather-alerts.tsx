import { router, useForm } from '@inertiajs/react';
import {
    CheckCircle2,
    CloudRain,
    MapPin,
    ShieldCheck,
    TriangleAlert,
} from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import AdminLayout, { formatDate } from '@/layouts/admin-layout';

type Advisory = {
    id: number;
    source: string;
    level: string;
    title: string;
    message: string;
    area_name: string | null;
    source_url: string | null;
    label: string;
    starts_at: string;
    expires_at: string;
};
type Report = {
    id: number;
    kind: string;
    latitude: number;
    longitude: number;
    radius_m: number | null;
    road_name: string | null;
    note: string | null;
    status: string;
    verified: boolean;
    verified_by: string | null;
    label: string;
    rider_count: number;
    reported_at: string;
    expires_at: string;
    reporter: string | null;
};
type Pickup = {
    id: number;
    name: string;
    note: string | null;
    latitude: number;
    longitude: number;
    is_active: boolean;
};
type Props = {
    advisories: Advisory[];
    reports: Report[];
    pickups: Pickup[];
    sources: string[];
    levels: string[];
};

const control =
    'w-full rounded-md border border-m-line bg-m-card px-3 py-2 text-sm outline-none focus:border-m-accent focus:ring-2 focus:ring-m-accent/20 disabled:opacity-60';
const ring =
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m-accent';
const primary = `rounded-md bg-m-forest px-4 py-2 text-sm font-medium text-white hover:bg-m-forest-hover disabled:cursor-not-allowed disabled:opacity-60 ${ring}`;
const small = `rounded-md border border-m-line bg-m-card px-3 py-1.5 text-xs font-medium hover:bg-m-page disabled:opacity-60 ${ring}`;
const card = 'mb-6 rounded-lg border border-m-line bg-m-card shadow-sm';

const levelStyle: Record<string, string> = {
    info: 'bg-m-muted/10 text-m-muted',
    yellow: 'bg-m-amber/10 text-m-amber',
    orange: 'bg-m-amber/20 text-m-amber',
    red: 'bg-m-red/10 text-m-red',
};

function Field({
    id,
    label,
    error,
    hint,
    children,
}: {
    id: string;
    label: string;
    error?: string;
    hint?: string;
    children: ReactNode;
}) {
    return (
        <div>
            <label htmlFor={id} className="mb-1 block text-sm font-medium">
                {label}
            </label>
            {children}
            {hint && !error && (
                <p className="mt-1 text-xs text-m-muted">{hint}</p>
            )}
            {error && (
                <p role="alert" className="mt-1 text-xs text-m-red">
                    {error}
                </p>
            )}
        </div>
    );
}

export default function WeatherAlerts({
    advisories,
    reports,
    pickups,
    sources,
    levels,
}: Props) {
    const [notice, setNotice] = useState<string | null>(null);
    const done = (message: string) => ({
        preserveScroll: true,
        onSuccess: () => setNotice(message),
    });

    const advisory = useForm({
        source: sources[0] ?? 'PAGASA',
        level: levels[0] ?? 'info',
        title: '',
        message: '',
        area_name: '',
        latitude: '',
        longitude: '',
        radius_km: '',
        source_url: '',
        hours: '6',
    });
    const pickup = useForm({
        name: '',
        note: '',
        latitude: '',
        longitude: '',
    });

    const postAdvisory = (e: FormEvent) => {
        e.preventDefault();
        advisory.post('/admin/weather/advisories', {
            ...done('Advisory posted.'),
            onSuccess: () => {
                setNotice('Advisory posted.');
                advisory.reset('title', 'message', 'area_name', 'source_url');
            },
        });
    };

    const postPickup = (e: FormEvent) => {
        e.preventDefault();
        pickup.post('/admin/weather/pickups', {
            preserveScroll: true,
            onSuccess: () => {
                setNotice('Safer pickup point added.');
                pickup.reset();
            },
        });
    };

    const cancelAdvisory = (a: Advisory) => {
        if (
            !window.confirm(
                `Cancel the advisory "${a.title}"? Passengers and riders will stop seeing it.`,
            )
        )
            return;
        router.post(
            `/admin/weather/advisories/${a.id}/cancel`,
            {},
            done('Advisory cancelled.'),
        );
    };

    const verify = (r: Report) =>
        router.post(
            `/admin/weather/reports/${r.id}/verify`,
            {},
            done('Report verified.'),
        );

    const close = (r: Report, as: 'dismissed' | 'cleared') => {
        const text =
            as === 'dismissed'
                ? 'Dismiss this report? It was wrong.'
                : 'Mark this road as passable again?';
        if (!window.confirm(text)) return;
        router.post(
            `/admin/weather/reports/${r.id}/close`,
            { as },
            done('Report closed.'),
        );
    };

    const togglePickup = (p: Pickup) =>
        router.post(
            `/admin/weather/pickups/${p.id}/toggle`,
            {},
            done(p.is_active ? 'Pickup point disabled.' : 'Pickup point enabled.'),
        );

    return (
        <AdminLayout title="MigoWeather Alert">
            <div className="mb-4">
                <h2 className="text-2xl font-bold">MigoWeather Alert</h2>
                <p className="text-sm text-m-muted">
                    Post official weather advisories, verify or close road
                    reports from riders, and keep the list of safer pickup
                    points.
                </p>
            </div>

            {notice && (
                <p
                    role="status"
                    className="mb-4 flex items-center gap-2 rounded-md border border-m-green/30 bg-m-green/5 px-4 py-2 text-sm text-m-green"
                >
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden />
                    <span className="[overflow-wrap:anywhere]">{notice}</span>
                </p>
            )}

            {/* Advisories */}
            <section className={card}>
                <div className="border-b border-m-line px-5 py-3">
                    <h3 className="flex items-center gap-2 text-base font-semibold">
                        <CloudRain className="size-4" aria-hidden /> Verified
                        advisories in force
                    </h3>
                </div>
                {advisories.length === 0 ? (
                    <p className="px-5 py-6 text-sm text-m-muted">
                        No advisory is in force right now.
                    </p>
                ) : (
                    <ul className="divide-y divide-m-line">
                        {advisories.map((a) => (
                            <li
                                key={a.id}
                                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between"
                            >
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span
                                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${levelStyle[a.level] ?? levelStyle.info}`}
                                        >
                                            {a.level}
                                        </span>
                                        <span className="text-xs font-semibold text-m-muted">
                                            {a.source}
                                        </span>
                                        <h4 className="text-sm font-semibold [overflow-wrap:anywhere]">
                                            {a.title}
                                        </h4>
                                    </div>
                                    <p className="mt-1 text-sm [overflow-wrap:anywhere]">
                                        {a.message}
                                    </p>
                                    <p className="mt-1 text-xs text-m-muted">
                                        {a.area_name
                                            ? `${a.area_name} · `
                                            : ''}
                                        Until {formatDate(a.expires_at, true)}
                                        {a.source_url && (
                                            <>
                                                {' · '}
                                                <a
                                                    href={a.source_url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="underline"
                                                >
                                                    Source
                                                </a>
                                            </>
                                        )}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => cancelAdvisory(a)}
                                    className={small}
                                >
                                    Cancel
                                </button>
                            </li>
                        ))}
                    </ul>
                )}

                <form
                    onSubmit={postAdvisory}
                    className="space-y-4 border-t border-m-line px-5 py-5"
                    noValidate
                >
                    <h4 className="text-sm font-semibold">
                        Post an advisory
                    </h4>
                    <p className="text-xs text-m-muted">
                        Copy it from an official source (PAGASA, LGU or NDRRMC).
                        Posting it marks it as verified for passengers and
                        riders.
                    </p>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <Field
                            id="adv_source"
                            label="Source"
                            error={advisory.errors.source}
                        >
                            <select
                                id="adv_source"
                                value={advisory.data.source}
                                onChange={(e) =>
                                    advisory.setData('source', e.target.value)
                                }
                                className={control}
                            >
                                {sources.map((s) => (
                                    <option key={s} value={s}>
                                        {s}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field
                            id="adv_level"
                            label="Level"
                            error={advisory.errors.level}
                        >
                            <select
                                id="adv_level"
                                value={advisory.data.level}
                                onChange={(e) =>
                                    advisory.setData('level', e.target.value)
                                }
                                className={control}
                            >
                                {levels.map((l) => (
                                    <option key={l} value={l}>
                                        {l}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field
                            id="adv_hours"
                            label="Stays active (hours)"
                            error={advisory.errors.hours}
                            hint="1 to 72 hours"
                        >
                            <input
                                id="adv_hours"
                                type="number"
                                min={1}
                                max={72}
                                value={advisory.data.hours}
                                onChange={(e) =>
                                    advisory.setData('hours', e.target.value)
                                }
                                className={control}
                            />
                        </Field>
                    </div>
                    <Field
                        id="adv_title"
                        label="Title"
                        error={advisory.errors.title}
                    >
                        <input
                            id="adv_title"
                            placeholder="e.g. HEAVY RAIN WARNING"
                            value={advisory.data.title}
                            maxLength={120}
                            onChange={(e) =>
                                advisory.setData('title', e.target.value)
                            }
                            className={control}
                        />
                    </Field>
                    <Field
                        id="adv_message"
                        label="Message"
                        error={advisory.errors.message}
                    >
                        <textarea
                            id="adv_message"
                            placeholder="e.g. Heavy rain is expected in Cebu City in the next 3 hours. Avoid flooded roads and ride carefully."
                            rows={3}
                            maxLength={1000}
                            value={advisory.data.message}
                            onChange={(e) =>
                                advisory.setData('message', e.target.value)
                            }
                            className={control}
                        />
                    </Field>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field
                            id="adv_area"
                            label="Area name (optional)"
                            error={advisory.errors.area_name}
                        >
                            <input
                                id="adv_area"
                                placeholder="e.g. Cebu City"
                                value={advisory.data.area_name}
                                onChange={(e) =>
                                    advisory.setData(
                                        'area_name',
                                        e.target.value,
                                    )
                                }
                                className={control}
                            />
                        </Field>
                        <Field
                            id="adv_url"
                            label="Source link (recommended)"
                            error={advisory.errors.source_url}
                        >
                            <input
                                id="adv_url"
                                placeholder="e.g. https://www.pagasa.dost.gov.ph/"
                                type="url"
                                value={advisory.data.source_url}
                                onChange={(e) =>
                                    advisory.setData(
                                        'source_url',
                                        e.target.value,
                                    )
                                }
                                className={control}
                            />
                        </Field>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <Field
                            id="adv_lat"
                            label="Latitude (optional)"
                            error={advisory.errors.latitude}
                        >
                            <input
                                id="adv_lat"
                                placeholder="e.g. 10.3157"
                                inputMode="decimal"
                                value={advisory.data.latitude}
                                onChange={(e) =>
                                    advisory.setData('latitude', e.target.value)
                                }
                                className={control}
                            />
                        </Field>
                        <Field
                            id="adv_lng"
                            label="Longitude (optional)"
                            error={advisory.errors.longitude}
                        >
                            <input
                                id="adv_lng"
                                placeholder="e.g. 123.8854"
                                inputMode="decimal"
                                value={advisory.data.longitude}
                                onChange={(e) =>
                                    advisory.setData(
                                        'longitude',
                                        e.target.value,
                                    )
                                }
                                className={control}
                            />
                        </Field>
                        <Field
                            id="adv_radius"
                            label="Radius km (optional)"
                            error={advisory.errors.radius_km}
                            hint="Leave empty to apply to the whole service area"
                        >
                            <input
                                id="adv_radius"
                                placeholder="e.g. 10"
                                inputMode="decimal"
                                value={advisory.data.radius_km}
                                onChange={(e) =>
                                    advisory.setData(
                                        'radius_km',
                                        e.target.value,
                                    )
                                }
                                className={control}
                            />
                        </Field>
                    </div>
                    <button
                        type="submit"
                        disabled={advisory.processing}
                        className={primary}
                    >
                        Post advisory
                    </button>
                </form>
            </section>

            {/* Road reports */}
            <section className={card}>
                <div className="border-b border-m-line px-5 py-3">
                    <h3 className="flex items-center gap-2 text-base font-semibold">
                        <TriangleAlert className="size-4" aria-hidden /> Road
                        reports from riders
                    </h3>
                    <p className="text-xs text-m-muted">
                        Unconfirmed reports are listed first. Verify a report
                        once you have confirmed it, dismiss it if it was wrong,
                        or mark it cleared when the road is passable again.
                    </p>
                </div>
                {reports.length === 0 ? (
                    <p className="px-5 py-6 text-sm text-m-muted">
                        No active road reports.
                    </p>
                ) : (
                    <ul className="divide-y divide-m-line">
                        {reports.map((r) => (
                            <li
                                key={r.id}
                                className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-start lg:justify-between"
                            >
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span
                                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.verified ? 'bg-m-green/10 text-m-green' : 'bg-m-amber/10 text-m-amber'}`}
                                        >
                                            {r.verified
                                                ? 'Verified'
                                                : 'Unconfirmed'}
                                        </span>
                                        <span className="rounded-full bg-m-red/10 px-2.5 py-0.5 text-xs font-semibold text-m-red capitalize">
                                            {r.kind}
                                        </span>
                                        <h4 className="text-sm font-semibold [overflow-wrap:anywhere]">
                                            {r.road_name ||
                                                `Road report #${r.id}`}
                                        </h4>
                                    </div>
                                    {r.note && (
                                        <p className="mt-1 text-sm [overflow-wrap:anywhere]">
                                            {r.note}
                                        </p>
                                    )}
                                    <p className="mt-1 text-xs text-m-muted">
                                        {r.label}
                                        {r.reporter
                                            ? ` · Reported by ${r.reporter}`
                                            : ''}
                                        {' · '}
                                        {formatDate(r.reported_at, true)}
                                        {' · '}
                                        <a
                                            href={`https://www.google.com/maps?q=${r.latitude},${r.longitude}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="underline"
                                        >
                                            View on map
                                        </a>
                                    </p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {!r.verified && (
                                        <button
                                            type="button"
                                            onClick={() => verify(r)}
                                            className={`${small} inline-flex items-center gap-1`}
                                        >
                                            <ShieldCheck
                                                className="size-3.5"
                                                aria-hidden
                                            />
                                            Verify
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => close(r, 'cleared')}
                                        className={small}
                                    >
                                        Road is clear
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => close(r, 'dismissed')}
                                        className={small}
                                    >
                                        Dismiss
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {/* Safer pickup points */}
            <section className={card}>
                <div className="border-b border-m-line px-5 py-3">
                    <h3 className="flex items-center gap-2 text-base font-semibold">
                        <MapPin className="size-4" aria-hidden /> Safer pickup
                        points
                    </h3>
                </div>
                {pickups.length === 0 ? (
                    <p className="px-5 py-6 text-sm text-m-muted">
                        No pickup points yet.
                    </p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="text-xs text-m-muted uppercase">
                                <tr>
                                    <th className="px-5 py-2 font-medium">
                                        Name
                                    </th>
                                    <th className="px-5 py-2 font-medium">
                                        Note
                                    </th>
                                    <th className="px-5 py-2 font-medium">
                                        Location
                                    </th>
                                    <th className="px-5 py-2 font-medium">
                                        Status
                                    </th>
                                    <th className="px-5 py-2 font-medium">
                                        <span className="sr-only">Action</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-m-line">
                                {pickups.map((p) => (
                                    <tr key={p.id}>
                                        <td className="px-5 py-3 font-medium">
                                            {p.name}
                                        </td>
                                        <td className="px-5 py-3 text-m-muted">
                                            {p.note || '—'}
                                        </td>
                                        <td className="px-5 py-3">
                                            <a
                                                href={`https://www.google.com/maps?q=${p.latitude},${p.longitude}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="underline"
                                            >
                                                {Number(p.latitude).toFixed(5)},{' '}
                                                {Number(p.longitude).toFixed(5)}
                                            </a>
                                        </td>
                                        <td className="px-5 py-3">
                                            <span
                                                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.is_active ? 'bg-m-green/10 text-m-green' : 'bg-m-muted/10 text-m-muted'}`}
                                            >
                                                {p.is_active
                                                    ? 'Active'
                                                    : 'Disabled'}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3 text-right">
                                            <button
                                                type="button"
                                                onClick={() => togglePickup(p)}
                                                className={small}
                                            >
                                                {p.is_active
                                                    ? 'Disable'
                                                    : 'Enable'}
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <form
                    onSubmit={postPickup}
                    className="space-y-4 border-t border-m-line px-5 py-5"
                    noValidate
                >
                    <h4 className="text-sm font-semibold">
                        Add a safer pickup point
                    </h4>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field
                            id="pk_name"
                            label="Name"
                            error={pickup.errors.name}
                        >
                            <input
                                id="pk_name"
                                placeholder="e.g. Naga City Hall covered parking"
                                value={pickup.data.name}
                                maxLength={120}
                                onChange={(e) =>
                                    pickup.setData('name', e.target.value)
                                }
                                className={control}
                            />
                        </Field>
                        <Field
                            id="pk_note"
                            label="Note (optional)"
                            error={pickup.errors.note}
                        >
                            <input
                                id="pk_note"
                                placeholder="e.g. Elevated area, rarely floods"
                                value={pickup.data.note}
                                maxLength={200}
                                onChange={(e) =>
                                    pickup.setData('note', e.target.value)
                                }
                                className={control}
                            />
                        </Field>
                        <Field
                            id="pk_lat"
                            label="Latitude"
                            error={pickup.errors.latitude}
                        >
                            <input
                                id="pk_lat"
                                placeholder="e.g. 10.2097"
                                inputMode="decimal"
                                value={pickup.data.latitude}
                                onChange={(e) =>
                                    pickup.setData('latitude', e.target.value)
                                }
                                className={control}
                            />
                        </Field>
                        <Field
                            id="pk_lng"
                            label="Longitude"
                            error={pickup.errors.longitude}
                        >
                            <input
                                id="pk_lng"
                                placeholder="e.g. 123.7583"
                                inputMode="decimal"
                                value={pickup.data.longitude}
                                onChange={(e) =>
                                    pickup.setData('longitude', e.target.value)
                                }
                                className={control}
                            />
                        </Field>
                    </div>
                    <button
                        type="submit"
                        disabled={pickup.processing}
                        className={primary}
                    >
                        Add pickup point
                    </button>
                </form>
            </section>
        </AdminLayout>
    );
}