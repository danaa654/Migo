import { Link, router, usePage } from '@inertiajs/react';
import {
    Activity,
    ArrowRight,
    ArrowUpRight,
    Bike,
    CalendarClock,
    CalendarDays,
    ClipboardCheck,
    Map,
    MessageSquareWarning,
    RefreshCw,
    UserCog,
    UserPlus,
    Users,
    Zap,
    type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import WeatherCard, {
    RainOverlay,
    WeatherChip,
} from '@/components/booking/weather-card';
import AdminLayout, { formatDate } from '@/layouts/admin-layout';
import { adminRoleTheme } from '@/lib/admin-role-theme';

type Rider = {
    id: string;
    full_name: string;
    email: string;
    phone: string;
    application_status: string;
    created_at: string;
};
type Booking = {
    id: string;
    passenger_name: string | null;
    rider_name: string | null;
    pickup_location: string;
    destination: string;
    booking_status: string;
    booked_at: string;
};
type Complaint = {
    id: string;
    reporter_name: string | null;
    reporter_type: string;
    complaint_category: string;
    complaint_status: string;
    created_at: string;
};
type Props = {
    stats: {
        riders: { total: number; pending: number; approved: number } | null;
        passengers: number | null;
        bookings: number | null;
        openComplaints: number | null;
    };
    riders: Rider[] | null;
    bookings: Booking[] | null;
    complaints: Complaint[] | null;
};

const tones: Record<string, string> = {
    pending: 'bg-[#F59E0B]/10 text-m-amber',
    approved: 'bg-m-green/10 text-m-green',
    completed: 'bg-m-green/10 text-m-green',
    resolved: 'bg-m-green/10 text-m-green',
    rejected: 'bg-m-red/10 text-m-red',
    cancelled: 'bg-m-red/10 text-m-red',
    accepted: 'bg-m-forest/10 text-m-accent-hover',
    ongoing: 'bg-m-forest/10 text-m-accent-hover',
    under_investigation: 'bg-m-solid/10 text-m-ink',
};
const Badge = ({ s }: { s: string }) => (
    <span
        className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap capitalize ${tones[s] ?? 'bg-m-page text-m-muted'}`}
    >
        {s.replace('_', ' ')}
    </span>
);

const initialsOf = (name: string) =>
    name
        .split(' ')
        .filter(Boolean)
        .map((w) => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase() || '?';

const td = 'px-4 py-2.5 align-middle';
const action =
    'inline-block rounded-full border border-m-accent px-3 py-1 text-[11px] font-semibold whitespace-nowrap text-m-accent transition hover:bg-m-mint';
const shortId = (id: string) => id.slice(0, 8).toUpperCase();

const timeAgo = (iso: string) => {
    const t = Date.parse(iso);
    if (Number.isNaN(t)) return '';
    const m = Math.max(0, Math.round((Date.now() - t) / 60000));
    if (m < 1) return 'just now';
    if (m < 60) return `${m}m ago`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h}h ago`;
    const d = Math.round(h / 24);
    return d < 30 ? `${d}d ago` : formatDate(iso);
};

/* ---------- KPI card ---------- */
function Kpi({
    icon: Icon,
    label,
    sub,
    value,
    href,
    accent,
    tone,
    progress,
}: {
    icon: LucideIcon;
    label: string;
    sub: string;
    value: number | null | undefined;
    href: string;
    /** Colour of the thin bar on top of the card. */
    accent: string;
    tone: string;
    /** 0-100, optional progress bar under the number. */
    progress?: number | null;
}) {
    return (
        <Link
            href={href}
            className="group relative overflow-hidden rounded-xl border border-m-line bg-m-card p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
        >
            <span
                aria-hidden
                className={`absolute inset-x-0 top-0 h-1 ${accent}`}
            />
            <span
                aria-hidden
                className={`absolute -top-6 -right-6 size-16 rounded-full opacity-[0.12] ${accent}`}
            />
            <div className="relative flex items-start justify-between gap-3">
                <span
                    className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${tone}`}
                >
                    <Icon className="size-4" />
                </span>
                <ArrowUpRight className="size-4 text-m-faint transition group-hover:text-m-accent" />
            </div>
            <p className="relative mt-2 text-xs font-medium text-m-body2">
                {label}
            </p>
            {value == null ? (
                <p className="relative mt-1 text-sm font-medium text-m-muted">
                    Data not yet available
                </p>
            ) : (
                <p className="relative text-2xl leading-tight font-extrabold text-m-ink">
                    {value.toLocaleString()}
                </p>
            )}
            <p className="relative text-[11px] text-m-muted">{sub}</p>
            {progress != null && (
                <div className="relative mt-2 h-1 overflow-hidden rounded-full bg-m-line">
                    <div
                        className={`h-full rounded-full ${accent}`}
                        style={{
                            width: `${Math.min(100, Math.max(0, progress))}%`,
                        }}
                    />
                </div>
            )}
        </Link>
    );
}

/* ---------- small cards for the side column ---------- */
function Card({
    title,
    icon: Icon,
    children,
}: {
    title: string;
    icon: LucideIcon;
    children: ReactNode;
}) {
    return (
        <section className="overflow-hidden rounded-2xl border border-m-line bg-m-card shadow-sm">
            <h2 className="flex items-center gap-2 border-b border-m-line px-4 py-3 text-sm font-bold text-m-ink">
                <span className="flex size-7 items-center justify-center rounded-lg bg-m-mint text-m-accent">
                    <Icon className="size-4" />
                </span>
                {title}
            </h2>
            {children}
        </section>
    );
}

/** Ring chart of rider applications: approved / pending / others, from the real totals. */
function RiderRing({
    total,
    approved,
    pending,
}: {
    total: number;
    approved: number;
    pending: number;
}) {
    const other = Math.max(total - approved - pending, 0);
    const r = 38;
    const c = 2 * Math.PI * r;
    const parts = [
        {
            label: 'Approved',
            n: approved,
            stroke: 'stroke-m-green',
            dot: 'bg-m-green',
        },
        {
            label: 'Pending',
            n: pending,
            stroke: 'stroke-[#F59E0B]',
            dot: 'bg-[#F59E0B]',
        },
        {
            label: 'Rejected / other',
            n: other,
            stroke: 'stroke-m-red',
            dot: 'bg-m-red',
        },
    ];
    let offset = 0;

    return (
        <div className="flex items-center gap-4 p-4">
            <svg
                viewBox="0 0 100 100"
                className="size-28 shrink-0 -rotate-90"
                role="img"
                aria-label="Rider applications breakdown"
            >
                <circle
                    cx="50"
                    cy="50"
                    r={r}
                    fill="none"
                    strokeWidth="12"
                    className="stroke-m-line"
                />
                {total > 0 &&
                    parts.map((p) => {
                        const len = (p.n / total) * c;
                        const el = (
                            <circle
                                key={p.label}
                                cx="50"
                                cy="50"
                                r={r}
                                fill="none"
                                strokeWidth="12"
                                strokeDasharray={`${len} ${c - len}`}
                                strokeDashoffset={-offset}
                                className={p.stroke}
                            />
                        );
                        offset += len;
                        return p.n > 0 ? el : null;
                    })}
                <g
                    className="rotate-90"
                    style={{ transformOrigin: '50px 50px' }}
                >
                    <text
                        x="50"
                        y="50"
                        textAnchor="middle"
                        className="fill-m-ink text-[20px] font-extrabold"
                    >
                        {total}
                    </text>
                    <text
                        x="50"
                        y="64"
                        textAnchor="middle"
                        className="fill-m-muted text-[8px]"
                    >
                        riders
                    </text>
                </g>
            </svg>
            <ul className="min-w-0 flex-1 space-y-1.5 text-xs">
                {parts.map((p) => (
                    <li key={p.label} className="flex items-center gap-2">
                        <span
                            className={`size-2.5 shrink-0 rounded-full ${p.dot}`}
                        />
                        <span className="flex-1 truncate text-m-body2">
                            {p.label}
                        </span>
                        <span className="font-bold text-m-ink">{p.n}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

function EmptyState({ title, hint }: { title: string; hint: string }) {
    return (
        <div className="px-4 py-10 text-center">
            <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-m-mint text-m-accent">
                <CalendarClock className="size-6" />
            </span>
            <p className="mt-2 text-sm font-bold text-m-ink">{title}</p>
            <p className="mt-0.5 text-xs text-m-muted">{hint}</p>
        </div>
    );
}

function DataTable<T>({
    cols,
    rows,
    render,
    empty,
    emptyHint,
}: {
    cols: string[];
    rows: T[] | null;
    render: (r: T) => ReactNode;
    empty: string;
    emptyHint?: string;
}) {
    if (rows === null)
        return (
            <p className="px-4 py-10 text-center text-sm text-m-muted">
                Data not yet available.
            </p>
        );
    if (rows.length === 0)
        return (
            <EmptyState
                title={empty}
                hint={emptyHint ?? 'Nothing to show right now.'}
            />
        );
    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[13px]">
                <thead className="bg-m-mint/60 text-xs font-semibold text-m-body">
                    <tr>
                        {cols.map((c) => (
                            <th key={c} scope="col" className="px-4 py-2">
                                {c}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-m-line">
                    {rows.map(render)}
                </tbody>
            </table>
        </div>
    );
}

type TabKey = 'riders' | 'bookings' | 'reports';

export default function Dashboard({
    stats,
    riders,
    bookings,
    complaints,
}: Props) {
    const { admin } = usePage().props as unknown as {
        admin: { role: string } | null;
    };
    const theme = adminRoleTheme(admin?.role);
    const isOperations = admin?.role === 'operations_admin';
    const [refreshing, setRefreshing] = useState(false);
    const [tab, setTab] = useState<TabKey>('riders');
    const today = new Date().toLocaleDateString('en-PH', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });
    const refresh = () =>
        router.reload({
            only: [
                'stats',
                'riders',
                'bookings',
                'complaints',
                'adminNotifications',
            ],
            onStart: () => setRefreshing(true),
            onFinish: () => setRefreshing(false),
        });

    // Things that need the admin right now, shown as chips in the banner.
    const attention = [
        {
            label: 'pending applications',
            count: stats.riders?.pending ?? 0,
            href: '/admin/riders',
            tone: 'bg-[#F59E0B]/15 text-m-amber ring-1 ring-[#F59E0B]/30',
        },
        {
            label: 'open reports',
            count: stats.openComplaints ?? 0,
            href: '/admin/complaints',
            tone: 'bg-m-red/10 text-m-red ring-1 ring-m-red/25',
        },
    ].filter((a) => a.count > 0);

    const quick: [string, string, LucideIcon][] = [
        ['Rider Applications', '/admin/riders', ClipboardCheck],
        ['Passengers', '/admin/passengers', UserCog],
        ['Bookings', '/admin/bookings', Map],
        ['Support Center', '/admin/complaints', MessageSquareWarning],
    ];

    const tabs: {
        key: TabKey;
        label: string;
        icon: LucideIcon;
        count: number | null;
        href: string;
        linkText: string;
    }[] = [
        {
            key: 'riders',
            label: 'Rider Applications',
            icon: Users,
            count: riders?.length ?? null,
            href: '/admin/riders',
            linkText: 'View All Riders',
        },
        {
            key: 'bookings',
            label: 'Bookings',
            icon: Map,
            count: bookings?.length ?? null,
            href: '/admin/bookings',
            linkText: 'View All Bookings',
        },
        {
            key: 'reports',
            label: 'Reports',
            icon: MessageSquareWarning,
            count: complaints?.length ?? null,
            href: '/admin/complaints',
            linkText: 'Open Support Center',
        },
    ];
    const current = tabs.find((t) => t.key === tab) ?? tabs[0];

    // One feed built from the three real lists, newest first.
    const feed = [
        ...(riders ?? []).map((r) => ({
            id: `r-${r.id}`,
            at: r.created_at,
            icon: UserPlus,
            tone: 'bg-m-mint text-m-accent',
            title: `${r.full_name} applied as a rider`,
            href: `/admin/riders/${r.id}`,
        })),
        ...(bookings ?? []).map((b) => ({
            id: `b-${b.id}`,
            at: b.booked_at,
            icon: Map,
            tone: 'bg-[#3B82F6]/10 text-[#3B82F6]',
            title: `${b.passenger_name ?? 'A passenger'} booked a ride`,
            href: '/admin/bookings',
        })),
        ...(complaints ?? []).map((c) => ({
            id: `c-${c.id}`,
            at: c.created_at,
            icon: MessageSquareWarning,
            tone: 'bg-m-red/10 text-m-red',
            title: `New report: ${c.complaint_category}`,
            href: `/admin/complaints/${c.id}`,
        })),
    ]
        .filter((f) => !Number.isNaN(Date.parse(f.at)))
        .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
        .slice(0, 6);

    const approvedRate =
        stats.riders && stats.riders.total > 0
            ? Math.round((stats.riders.approved / stats.riders.total) * 100)
            : null;

    return (
        <AdminLayout title="Dashboard">
            <section
                className={`relative mb-4 min-h-32 overflow-hidden rounded-2xl border border-m-line px-5 py-4 shadow-sm ${isOperations ? '' : `bg-linear-to-br ${theme.banner}`}`}
            >
                {isOperations ? (
                    <>
                        {/* Operations Admin banner artwork, full-width. Light: public/img/opa.png · dark: public/img/opa-D.png. Pinned right; narrower screens crop the scenery on the left. */}
                        <img
                            src="/img/opa.png"
                            alt=""
                            aria-hidden
                            draggable={false}
                            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right select-none dark:hidden"
                        />
                        <img
                            src="/img/opa-D.png"
                            alt=""
                            aria-hidden
                            draggable={false}
                            className="pointer-events-none absolute inset-0 hidden h-full w-full object-cover object-right select-none dark:block"
                        />
                    </>
                ) : (
                    <>
                        {/* Administrator banner artwork, full-width. Light: public/img/admin.png · dark: public/img/admin-D.png. */}
                        <img
                            src="/img/admin.png"
                            alt=""
                            aria-hidden
                            draggable={false}
                            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right select-none dark:hidden"
                        />
                        <img
                            src="/img/admin-D.png"
                            alt=""
                            aria-hidden
                            draggable={false}
                            className="pointer-events-none absolute inset-0 hidden h-full w-full object-cover object-right select-none dark:block"
                        />
                    </>
                )}

                {/* Readability scrim: soft fade behind the greeting text so it stays legible over the artwork. */}
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 dark:hidden"
                    style={{
                        backgroundImage:
                            'linear-gradient(to right, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.84) 30%, rgba(255,255,255,0.45) 50%, rgba(255,255,255,0) 70%)',
                    }}
                />
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 hidden dark:block"
                    style={{
                        backgroundImage:
                            'linear-gradient(to right, rgba(2,14,12,0.85) 0%, rgba(2,14,12,0.75) 30%, rgba(2,14,12,0.4) 50%, rgba(2,14,12,0) 70%)',
                    }}
                />

                <RainOverlay />
                <div className="relative flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h2
                            className={`text-xl font-extrabold ${theme.bannerTitle}`}
                        >
                            {theme.greeting}
                        </h2>
                        <p className="mt-0.5 text-sm text-m-body2">
                            {theme.tagline}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-3">
                            <p className="inline-flex items-center gap-2 text-sm font-semibold text-m-ink">
                                <CalendarDays className="size-4 text-m-accent" />
                                {today}
                            </p>
                            <WeatherChip pill />
                        </div>
                        {attention.length > 0 && (
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                                {attention.map((a) => (
                                    <Link
                                        key={a.label}
                                        href={a.href}
                                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold shadow-sm backdrop-blur transition hover:-translate-y-0.5 ${a.tone}`}
                                    >
                                        <span className="font-extrabold">
                                            {a.count}
                                        </span>{' '}
                                        {a.label}
                                        <ArrowUpRight className="size-3.5" />
                                    </Link>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </section>

            {/* KPI row: every card links to its page */}
            <div className="mb-3 grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
                <Kpi
                    icon={Bike}
                    label="Total Riders"
                    sub={
                        approvedRate != null
                            ? `${approvedRate}% approved`
                            : 'Registered Riders'
                    }
                    value={stats.riders?.total}
                    href="/admin/riders"
                    accent="bg-m-forest"
                    tone="bg-m-mint text-m-accent"
                    progress={approvedRate}
                />
                <Kpi
                    icon={ClipboardCheck}
                    label="Pending Applications"
                    sub="Awaiting Approval"
                    value={stats.riders?.pending}
                    href="/admin/riders"
                    accent="bg-[#F59E0B]"
                    tone="bg-[#F59E0B]/15 text-[#F59E0B]"
                />
                <Kpi
                    icon={Users}
                    label="Total Passengers"
                    sub="Registered Passengers"
                    value={stats.passengers}
                    href="/admin/passengers"
                    accent="bg-[#3B82F6]"
                    tone="bg-[#3B82F6]/10 text-[#3B82F6]"
                />
                <Kpi
                    icon={MessageSquareWarning}
                    label="Open Reports"
                    sub="Needs Attention"
                    value={stats.openComplaints}
                    href="/admin/complaints"
                    accent="bg-m-red"
                    tone="bg-m-red/10 text-m-red"
                />
            </div>

            <div className="mb-3">
                <WeatherCard />
            </div>

            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
                <div className="min-w-0 space-y-4">
                    {/* Main: one tabbed panel instead of three stacked tables */}
                    <section className="overflow-hidden rounded-2xl border border-m-line bg-m-card shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-m-line px-4 py-3">
                            <div
                                role="tablist"
                                aria-label="Recent activity"
                                className="flex flex-wrap gap-1.5"
                            >
                                {tabs.map((t) => {
                                    const on = t.key === tab;
                                    return (
                                        <button
                                            key={t.key}
                                            type="button"
                                            role="tab"
                                            aria-selected={on}
                                            onClick={() => setTab(t.key)}
                                            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                                                on
                                                    ? 'bg-m-forest text-white shadow-sm'
                                                    : 'text-m-body hover:bg-m-mint'
                                            }`}
                                        >
                                            <t.icon className="size-4" />
                                            {t.label}
                                            {t.count != null && (
                                                <span
                                                    className={`rounded-full px-1.5 text-[10px] font-bold ${on ? 'bg-white/20' : 'bg-m-soft text-m-muted'}`}
                                                >
                                                    {t.count}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                            <Link
                                href={current.href}
                                className="inline-flex items-center gap-1.5 rounded-full border border-m-accent px-3 py-1 text-xs font-semibold text-m-accent transition hover:bg-m-mint"
                            >
                                {current.linkText}{' '}
                                <ArrowRight className="size-3.5" />
                            </Link>
                        </div>

                        {tab === 'riders' && (
                            <DataTable
                                cols={[
                                    'Rider Name',
                                    'Email Address',
                                    'Contact Number',
                                    'Date Applied',
                                    'Application Status',
                                    'Action',
                                ]}
                                rows={riders}
                                empty="No rider applications yet."
                                render={(r) => (
                                    <tr
                                        key={r.id}
                                        className="transition hover:bg-m-mint/40"
                                    >
                                        <td className={`${td} font-medium`}>
                                            <span className="flex items-center gap-3">
                                                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-m-mint text-[10px] font-bold text-m-accent ring-1 ring-m-line">
                                                    {initialsOf(r.full_name)}
                                                </span>
                                                {r.full_name}
                                            </span>
                                        </td>
                                        <td className={td}>{r.email}</td>
                                        <td className={td}>{r.phone}</td>
                                        <td
                                            className={`${td} whitespace-nowrap`}
                                        >
                                            {formatDate(r.created_at)}
                                        </td>
                                        <td className={td}>
                                            <Badge s={r.application_status} />
                                        </td>
                                        <td className={td}>
                                            <Link
                                                href={`/admin/riders/${r.id}`}
                                                className={action}
                                            >
                                                View Details
                                            </Link>
                                        </td>
                                    </tr>
                                )}
                            />
                        )}

                        {tab === 'bookings' && (
                            <DataTable
                                cols={[
                                    'Booking ID',
                                    'Passenger Name',
                                    'Rider Name',
                                    'Pickup Location',
                                    'Destination',
                                    'Booking Date',
                                    'Booking Status',
                                ]}
                                rows={bookings}
                                empty="No bookings recorded yet."
                                emptyHint="New bookings will appear here once customers book a ride."
                                render={(b) => (
                                    <tr
                                        key={b.id}
                                        className="transition hover:bg-m-mint/40"
                                    >
                                        <td
                                            className={`${td} font-mono text-xs`}
                                        >
                                            {shortId(b.id)}
                                        </td>
                                        <td className={td}>
                                            {b.passenger_name ?? '—'}
                                        </td>
                                        <td className={td}>
                                            {b.rider_name ?? 'Unassigned'}
                                        </td>
                                        <td className={td}>
                                            {b.pickup_location}
                                        </td>
                                        <td className={td}>{b.destination}</td>
                                        <td
                                            className={`${td} whitespace-nowrap`}
                                        >
                                            {formatDate(b.booked_at, true)}
                                        </td>
                                        <td className={td}>
                                            <Badge s={b.booking_status} />
                                        </td>
                                    </tr>
                                )}
                            />
                        )}

                        {tab === 'reports' && (
                            <DataTable
                                cols={[
                                    'Report ID',
                                    'Reported By',
                                    'Category',
                                    'Date Submitted',
                                    'Status',
                                    'Action',
                                ]}
                                rows={complaints}
                                empty="No reports submitted."
                                render={(c) => (
                                    <tr
                                        key={c.id}
                                        className="transition hover:bg-m-mint/40"
                                    >
                                        <td
                                            className={`${td} font-mono text-xs`}
                                        >
                                            {shortId(c.id)}
                                        </td>
                                        <td className={td}>
                                            {c.reporter_name ?? 'Unknown'}{' '}
                                            <span className="text-xs text-m-muted capitalize">
                                                ({c.reporter_type})
                                            </span>
                                        </td>
                                        <td className={td}>
                                            {c.complaint_category}
                                        </td>
                                        <td
                                            className={`${td} whitespace-nowrap`}
                                        >
                                            {formatDate(c.created_at)}
                                        </td>
                                        <td className={td}>
                                            <Badge s={c.complaint_status} />
                                        </td>
                                        <td className={td}>
                                            <Link
                                                href={`/admin/complaints/${c.id}`}
                                                className={action}
                                            >
                                                Review Report
                                            </Link>
                                        </td>
                                    </tr>
                                )}
                            />
                        )}
                    </section>

                    <Card title="Latest Activity" icon={Activity}>
                        {feed.length === 0 ? (
                            <p className="px-4 py-6 text-center text-xs text-m-muted">
                                No recent activity yet.
                            </p>
                        ) : (
                            <ul className="grid grid-cols-1 gap-x-6 px-4 py-2 md:grid-cols-2">
                                {feed.map((f) => (
                                    <li
                                        key={f.id}
                                        className="border-b border-m-line last:border-b-0 md:[&:nth-last-child(2):nth-child(odd)]:border-b-0"
                                    >
                                        <Link
                                            href={f.href}
                                            className="flex items-center gap-3 rounded-lg py-2.5 transition hover:bg-m-mint/40"
                                        >
                                            <span
                                                className={`flex size-8 shrink-0 items-center justify-center rounded-full ${f.tone}`}
                                            >
                                                <f.icon className="size-4" />
                                            </span>
                                            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-m-ink">
                                                {f.title}
                                            </span>
                                            <span className="shrink-0 text-[11px] text-m-muted">
                                                {timeAgo(f.at)}
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Card>
                </div>

                {/* Side column */}
                <aside className="space-y-4 xl:sticky xl:top-20">
                    <Card title="Quick Actions" icon={Zap}>
                        <div className="grid grid-cols-2 gap-2.5 p-3">
                            {quick.map(([label, href, Icon]) => (
                                <Link
                                    key={href}
                                    href={href}
                                    className="group flex flex-col items-center gap-2 rounded-xl border border-m-line bg-m-card px-2 py-3.5 text-center text-xs font-semibold text-m-ink transition hover:-translate-y-0.5 hover:border-m-accent hover:bg-m-mint/50 hover:shadow-md"
                                >
                                    <span className="flex size-10 items-center justify-center rounded-full bg-m-mint text-m-accent transition group-hover:bg-m-forest group-hover:text-white">
                                        <Icon className="size-5" />
                                    </span>
                                    {label}
                                </Link>
                            ))}
                        </div>
                    </Card>

                    {stats.riders && (
                        <Card title="Rider Applications" icon={ClipboardCheck}>
                            <RiderRing
                                total={stats.riders.total}
                                approved={stats.riders.approved}
                                pending={stats.riders.pending}
                            />
                        </Card>
                    )}
                </aside>
            </div>
        </AdminLayout>
    );
}
