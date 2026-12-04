import { Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    Bike,
    CalendarClock,
    CalendarDays,
    CircleCheck,
    Crown,
    Mail,
    MapPin,
    Phone,
    Share2,
    ShieldAlert,
    ShieldCheck,
    Star,
    UsersRound,
    Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import CustomerShell from '@/components/customer/customer-shell';
import MigoWeatherAlertBanner from '@/components/booking/migoweather-alert-banner';
import { useMigoWeatherAlert } from '@/hooks/use-migoweather-alert';
import WeatherCard, {
    RainOverlay,
    WeatherChip,
} from '@/components/booking/weather-card';
import { peso, statusOf, TRACKABLE, when } from '@/lib/booking-status';
import { serviceMeta } from '@/lib/services';

/* ───────────── Types ───────────── */

type Booking = {
    id: string;
    booking_reference: string | null;
    pickup_location: string;
    destination: string;
    booking_status: string;
    booking_date: string | null;
    estimated_fare: number | null;
    final_fare: number | null;
    created_at: string;
    service_type?: string | null;
};

type Bookings = {
    total: number;
    completed: number;
    spent: number;
    active: Booking | null;
    recent: Booking[];
};

type Props = {
    account: { name: string; email: string | null };
    profile: {
        phone: string | null;
        accountStatus: string;
        memberSince: string | null;
    };
    bookings: Bookings | null;
};

/* ───────────── Styles & helpers ───────────── */

const card = 'rounded-xl border border-m-line bg-m-card shadow-sm';
const ring =
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m-accent';
const btnPrimary = `inline-flex items-center gap-2 rounded-full bg-m-forest px-4 py-1.5 text-sm font-bold text-white shadow-sm transition hover:bg-m-forest-hover ${ring}`;
const btnOutline = `inline-flex items-center gap-1.5 rounded-full border border-m-forest font-semibold whitespace-nowrap text-m-forest transition dark:text-m-ink ${ring}`;
const heroImg =
    'pointer-events-none absolute inset-0 h-full w-full object-cover object-right select-none';

const isTrackable = (status: string) => TRACKABLE.includes(status);
const isCancelled = (status: string) => status.startsWith('cancelled');

/** Cancelled bookings are shown in red. */
const pillTone = (status: string) =>
    isCancelled(status) ? 'bg-m-red/10 text-m-redtext' : statusOf(status).tone;

/** Colour of the ticket's left edge, by how the booking ended. */
const edge = (status: string) => {
    if (isCancelled(status)) return 'border-l-m-red';
    if (status === 'completed') return 'border-l-m-green';
    if (
        isTrackable(status) ||
        status === 'pending' ||
        status === 'searching_for_rider'
    )
        return 'border-l-[#F59E0B]';
    return 'border-l-m-line2';
};

/* ───────────── Small building blocks ───────────── */

function Tile({
    icon: Icon,
    tone,
    label,
    value,
    sub,
}: {
    icon: LucideIcon;
    tone: string;
    label: string;
    value: string;
    sub?: ReactNode;
}) {
    return (
        <div className={`${card} flex items-center gap-3 p-3 sm:p-4`}>
            <span
                className={`flex size-11 shrink-0 items-center justify-center rounded-full ${tone}`}
            >
                <Icon className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
                <p className="text-xs font-medium text-m-muted">{label}</p>
                <p className="truncate text-xl leading-tight font-extrabold text-m-ink">
                    {value}
                </p>
                {sub && (
                    <p className="flex items-center gap-1 text-xs text-m-muted">
                        {sub}
                    </p>
                )}
            </div>
        </div>
    );
}

/** Simple pickup / destination list, used in the active booking card. */
function Route({ b }: { b: Booking }) {
    const rows = [
        {
            label: 'Pickup',
            text: b.pickup_location,
            icon: 'text-m-green',
            labelTone: 'text-m-greentext',
        },
        {
            label: 'Destination',
            text: b.destination,
            icon: 'text-m-red',
            labelTone: 'text-m-redtext',
        },
    ];

    return (
        <div className="min-w-0 space-y-2 text-sm">
            {rows.map((r) => (
                <div key={r.label} className="flex items-start gap-2">
                    <MapPin
                        className={`mt-0.5 size-4 shrink-0 ${r.icon}`}
                        aria-hidden
                    />
                    <div className="min-w-0">
                        <p
                            className={`text-[11px] font-semibold ${r.labelTone}`}
                        >
                            {r.label}
                        </p>
                        <p className="break-words text-m-ink">{r.text}</p>
                    </div>
                </div>
            ))}
        </div>
    );
}

/** Pickup -> destination drawn as a dotted route line, like the itinerary on a ticket. */
function TicketRoute({ b }: { b: Booking }) {
    return (
        <div className="relative min-w-0 space-y-2.5 pl-7 text-sm">
            <span
                aria-hidden
                className="absolute top-3 bottom-4 left-[9px] border-l-2 border-dashed border-m-line2"
            />
            <div className="relative">
                <span
                    aria-hidden
                    className="absolute top-0.5 -left-7 size-5 rounded-full border-[3px] border-m-green bg-m-card"
                />
                <p className="text-[10px] font-bold tracking-wider text-m-greentext uppercase">
                    Pickup
                </p>
                <p className="break-words text-m-ink">{b.pickup_location}</p>
            </div>
            <div className="relative">
                <MapPin
                    aria-hidden
                    className="absolute top-0 -left-7 size-5 fill-m-red/15 text-m-red"
                />
                <p className="text-[10px] font-bold tracking-wider text-m-redtext uppercase">
                    Destination
                </p>
                <p className="break-words text-m-ink">{b.destination}</p>
            </div>
        </div>
    );
}

/** One booking, drawn as a ticket with a torn-off stub on the right. */
function BookingTicket({ b }: { b: Booking }) {
    const service = serviceMeta(b.service_type);

    return (
        <li
            className={`relative grid grid-cols-1 overflow-hidden rounded-xl border border-l-4 border-m-line bg-m-page2/70 shadow-sm transition hover:shadow-md md:grid-cols-[minmax(0,1fr)_10rem] ${edge(b.booking_status)}`}
        >
            {/* Main part */}
            <div className="min-w-0 space-y-2 p-3 sm:p-4">
                <div className="flex flex-wrap items-center gap-2">
                    <span
                        className={`rounded-full px-3 py-0.5 text-xs font-bold ${pillTone(b.booking_status)}`}
                    >
                        {statusOf(b.booking_status).label}
                    </span>
                    <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${service.chip}`}
                    >
                        {service.name}
                    </span>
                    <span className="text-xs text-m-muted">{when(b)}</span>
                </div>
                <TicketRoute b={b} />
            </div>

            {/* Stub, torn off along a dashed line with a notch at each end */}
            <div className="relative flex items-center justify-between gap-3 border-t-2 border-dashed border-m-line2 p-3 sm:p-4 md:flex-col md:items-stretch md:justify-center md:border-t-0 md:border-l-2">
                <span
                    aria-hidden
                    className="absolute -top-2.5 -left-2.5 size-5 rounded-full border border-m-line bg-m-card"
                />
                <span
                    aria-hidden
                    className="absolute -top-2.5 -right-2.5 size-5 rounded-full border border-m-line bg-m-card md:top-auto md:right-auto md:-bottom-2.5 md:-left-2.5"
                />
                <div className="md:text-center">
                    {b.booking_reference && (
                        <p className="font-mono text-sm font-bold tracking-wider text-m-ink uppercase">
                            {b.booking_reference}
                        </p>
                    )}
                    <p className="text-[11px] text-m-muted">Fare</p>
                    <p className="text-xl leading-tight font-extrabold text-m-ink">
                        {peso(b.final_fare ?? b.estimated_fare)}
                    </p>
                </div>
                <Link
                    href={`/customer/ride/${b.id}`}
                    className={`${btnOutline} justify-center px-3 py-1 text-xs hover:bg-m-mint`}
                >
                    View Details <ArrowRight className="size-3.5" aria-hidden />
                </Link>
            </div>
        </li>
    );
}

/* ───────────── Sections ───────────── */

function Hero({
    firstName,
    suspended,
    active,
}: {
    firstName: string;
    suspended: boolean;
    active: Booking | null;
}) {
    const tracking =
        active && isTrackable(active.booking_status) ? active : null;

    return (
        <section className="relative overflow-hidden rounded-xl border border-m-line px-5 py-4 shadow-sm sm:px-6">
            {/* Light artwork: public/img/header-P.png · dark artwork: public/img/header-D.png. Image only, no overlay. */}
            <img
                src="/img/header-P.png"
                alt=""
                aria-hidden
                draggable={false}
                className={`${heroImg} dark:hidden`}
            />
            <img
                src="/img/header-D.png"
                alt=""
                aria-hidden
                draggable={false}
                className={`${heroImg} hidden dark:block`}
            />

            <RainOverlay />
            <div className="relative max-w-xl">
                <h1 className="text-xl font-extrabold tracking-tight text-m-forest dark:text-m-ink">
                    Welcome back, {firstName}!
                </h1>
                <p className="mt-0.5 text-sm text-m-body2">
                    Wherever you’re going, MIGO is here to get you there safely.
                </p>
                <div className="mt-2 flex">
                    <WeatherChip pill />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                    {suspended ? (
                        <span className="cursor-not-allowed rounded-full bg-m-forest/40 px-4 py-1.5 text-sm font-bold text-white">
                            Booking unavailable
                        </span>
                    ) : tracking ? (
                        <Link
                            href={`/customer/ride/${tracking.id}`}
                            className={btnPrimary}
                        >
                            <span
                                className="size-2 rounded-full bg-[#7CF0B6] motion-safe:animate-pulse"
                                aria-hidden
                            />
                            Track your ride
                        </Link>
                    ) : (
                        <Link href="/customer/book" className={btnPrimary}>
                            <MapPin className="size-4" aria-hidden /> Book a
                            ride
                        </Link>
                    )}
                    <Link
                        href="/customer/bookings"
                        className={`${btnOutline} bg-m-card/70 px-4 py-1.5 text-sm backdrop-blur hover:bg-m-card`}
                    >
                        My bookings
                    </Link>
                </div>
            </div>
        </section>
    );
}

function StatTiles({
    bookings,
    memberSince,
}: {
    bookings: Bookings;
    memberSince: string;
}) {
    return (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Tile
                icon={Bike}
                tone="bg-m-green/10 text-m-green"
                label="Total rides"
                value={String(bookings.total)}
                sub={`${bookings.completed} completed`}
            />
            <Tile
                icon={Wallet}
                tone="bg-[#7C3AED]/10 text-m-purple"
                label="Total spent"
                value={peso(bookings.spent)}
                sub="On completed rides"
            />
            <Tile
                icon={CalendarDays}
                tone="bg-[#2563EB]/10 text-[#2563EB]"
                label="Member since"
                value={memberSince}
                sub={
                    <>
                        <Star
                            className="size-3 fill-[#F59E0B] text-[#F59E0B]"
                            aria-hidden
                        />{' '}
                        Thank you for riding with MIGO!
                    </>
                }
            />
        </div>
    );
}

function ActiveBooking({ active }: { active: Booking }) {
    const { label, tone } = statusOf(active.booking_status);

    return (
        <section className="rounded-xl border border-m-accent/40 bg-m-forest/5 p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold text-m-ink">
                        Active booking
                    </h2>
                    <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}
                    >
                        {label}
                    </span>
                </div>
                <span className="text-base font-bold text-m-ink">
                    {peso(active.final_fare ?? active.estimated_fare)}
                </span>
            </div>
            <div className="mt-2">
                <Route b={active} />
            </div>
            {isTrackable(active.booking_status) && (
                <Link
                    href={`/customer/ride/${active.id}`}
                    className={`mt-3 inline-flex items-center gap-2 rounded-md bg-m-forest px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-m-forest-hover ${ring}`}
                >
                    Open live ride <ArrowRight className="size-4" aria-hidden />
                </Link>
            )}
        </section>
    );
}

function RecentBookings({
    bookings,
    suspended,
}: {
    bookings: Bookings | null;
    suspended: boolean;
}) {
    return (
        <section className={card}>
            <div className="flex items-center justify-between gap-3 border-b border-m-line px-4 py-3">
                <h2 className="flex items-center gap-2 text-base font-bold text-m-ink">
                    <CalendarClock
                        className="size-5 text-m-accent"
                        aria-hidden
                    />{' '}
                    Recent Bookings
                </h2>
                {bookings && bookings.total > 0 && (
                    <Link
                        href="/customer/bookings"
                        className={`inline-flex items-center gap-1 rounded text-sm font-semibold text-m-accent hover:underline ${ring}`}
                    >
                        View All <ArrowRight className="size-4" aria-hidden />
                    </Link>
                )}
            </div>

            {bookings === null ? (
                <p className="p-4 text-sm text-m-muted">
                    Booking data is not yet available.
                </p>
            ) : bookings.recent.length === 0 ? (
                <div className="flex flex-col items-center px-4 py-8 text-center">
                    <span className="flex size-12 items-center justify-center rounded-full bg-m-mint text-m-accent">
                        <MapPin className="size-6" aria-hidden />
                    </span>
                    <p className="mt-3 font-semibold text-m-ink">
                        No rides yet
                    </p>
                    <p className="mt-1 max-w-xs text-sm text-m-muted">
                        Your first booking will show up here.
                    </p>
                    {!suspended && (
                        <Link
                            href="/customer/book"
                            className={`mt-4 rounded-full bg-m-forest px-4 py-1.5 text-xs font-bold text-white hover:bg-m-forest-hover ${ring}`}
                        >
                            Book your first ride
                        </Link>
                    )}
                </div>
            ) : (
                <ul className="max-h-[22rem] space-y-2.5 overflow-y-auto overscroll-contain p-3">
                    {bookings.recent.map((b) => (
                        <BookingTicket key={b.id} b={b} />
                    ))}
                </ul>
            )}
        </section>
    );
}

/** SOS and live-trip sharing work from the ride page, so they unlock during a trip. */
function SafetyCenter({ liveRide }: { liveRide: Booking | null }) {
    const rideHref = liveRide ? `/customer/ride/${liveRide.id}` : null;
    const tools = [
        {
            label: 'SOS',
            icon: ShieldAlert,
            tone: 'bg-m-red/10 text-m-redtext',
            href: rideHref,
        },
        {
            label: 'Share Live Trip',
            icon: Share2,
            tone: 'bg-m-green/10 text-m-greentext',
            href: rideHref,
        },
        {
            label: 'Emergency Contacts',
            icon: UsersRound,
            tone: 'bg-[#F59E0B]/15 text-m-amber',
            href: '/customer/profile',
        },
    ];

    return (
        <section
            className={`${card} overflow-hidden`}
            aria-labelledby="cust-safety"
        >
            <div className="bg-gradient-to-br from-[#1B5240] via-[#17483A] to-[#0F2F25] px-4 py-2.5 text-white">
                <h2
                    id="cust-safety"
                    className="flex items-center gap-2 text-base font-bold"
                >
                    <ShieldCheck className="size-5" aria-hidden /> Safety Center
                </h2>
                <p className="text-xs text-white/80">
                    Your safety is our priority.
                </p>
            </div>

            <div className="grid grid-cols-3 gap-2 p-3">
                {tools.map(({ label, icon: Icon, tone, href }) => {
                    const inner = (
                        <>
                            <span
                                className={`flex size-9 items-center justify-center rounded-full ${tone}`}
                            >
                                <Icon className="size-4" aria-hidden />
                            </span>
                            <span className="text-center text-[11px] leading-tight font-semibold text-m-ink">
                                {label}
                            </span>
                        </>
                    );

                    return href ? (
                        <Link
                            key={label}
                            href={href}
                            className={`flex flex-col items-center gap-1 rounded-xl p-2 transition hover:bg-m-mint/60 ${ring}`}
                        >
                            {inner}
                        </Link>
                    ) : (
                        <span
                            key={label}
                            aria-disabled="true"
                            title="Available during an active trip"
                            className="flex cursor-not-allowed flex-col items-center gap-1 rounded-xl p-2 opacity-50"
                        >
                            {inner}
                        </span>
                    );
                })}
            </div>

            {!liveRide && (
                <p className="border-t border-m-line px-4 py-2 text-center text-[11px] text-m-muted">
                    SOS and Share Live Trip are available during an active trip.
                </p>
            )}
        </section>
    );
}

function AccountDetails({
    account,
    profile,
    avatar,
    suspended,
}: {
    account: Props['account'];
    profile: Props['profile'];
    avatar: string | null;
    suspended: boolean;
}) {
    const initial = account.name.trim().charAt(0).toUpperCase() || 'C';
    const status =
        profile.accountStatus.charAt(0).toUpperCase() +
        profile.accountStatus.slice(1);
    const row = 'flex items-center justify-between gap-3';
    const dt = 'flex items-center gap-2 text-m-muted';

    return (
        <section className={`${card} p-4`} aria-labelledby="cust-account">
            <div className="flex items-center justify-between gap-3">
                <h2
                    id="cust-account"
                    className="flex items-center gap-2 text-base font-bold text-m-ink"
                >
                    <ShieldCheck className="size-4 text-m-accent" aria-hidden />{' '}
                    Account Details
                </h2>
                <Link
                    href="/customer/profile"
                    className={`inline-flex items-center gap-1 rounded text-xs font-semibold text-m-accent hover:underline ${ring}`}
                >
                    Edit Profile <ArrowRight className="size-3.5" aria-hidden />
                </Link>
            </div>

            <div className="mt-3 flex items-center gap-3">
                {avatar ? (
                    <img
                        src={avatar}
                        alt=""
                        className="size-10 shrink-0 rounded-full object-cover ring-1 ring-m-line"
                    />
                ) : (
                    <span
                        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-m-forest text-base font-bold text-white"
                        aria-hidden
                    >
                        {initial}
                    </span>
                )}
                <div className="min-w-0">
                    <p className="truncate font-bold text-m-ink">
                        {account.name}
                    </p>
                    <p className="flex items-center gap-1.5 text-sm break-all text-m-muted">
                        <Mail className="size-3.5 shrink-0" aria-hidden />{' '}
                        {account.email ?? '—'}
                    </p>
                </div>
            </div>

            <dl className="mt-3 space-y-2 border-t border-m-line pt-3 text-sm">
                <div className={row}>
                    <dt className={dt}>
                        <Phone className="size-4" aria-hidden /> Contact number
                    </dt>
                    <dd className="font-medium text-m-ink">
                        {profile.phone ?? (
                            <Link
                                href="/customer/profile"
                                className="text-m-accent underline"
                            >
                                Add your number
                            </Link>
                        )}
                    </dd>
                </div>
                <div className={row}>
                    <dt className={dt}>
                        <CircleCheck className="size-4" aria-hidden /> Status
                    </dt>
                    <dd>
                        <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${suspended ? 'bg-m-red/10 text-m-redtext' : 'bg-m-green/10 text-m-greentext'}`}
                        >
                            {status}
                        </span>
                    </dd>
                </div>
                <div className={row}>
                    <dt className={dt}>
                        <Crown className="size-4" aria-hidden /> Membership
                    </dt>
                    <dd className="font-medium text-m-ink">MIGO Member</dd>
                </div>
            </dl>
        </section>
    );
}

/* ───────────── Page ───────────── */

export default function CustomerDashboard({
    account,
    profile,
    bookings,
}: Props) {
    // MigoWeather Alert: verified advisories for MIGO's service area (Cebu City centre), refreshed every 2 minutes.
    const migoWeather = useMigoWeatherAlert({ lat: 10.3157, lng: 123.8854 }, null, null);
    const shared = usePage().props as unknown as {
        customerAvatar?: string | null;
    };
    const avatar = shared.customerAvatar ?? null;
    const suspended = profile.accountStatus !== 'active';
    const firstName = account.name.trim().split(/\s+/)[0] || account.name;
    const active = bookings?.active ?? null;
    const liveRide =
        active && isTrackable(active.booking_status) ? active : null;
    const memberSince = profile.memberSince
        ? new Date(profile.memberSince).toLocaleDateString('en-PH', {
              month: 'long',
              year: 'numeric',
          })
        : '—';

    return (
        <CustomerShell title="Customer Dashboard">
            <Hero firstName={firstName} suspended={suspended} active={active} />

            {suspended && (
                <p
                    role="alert"
                    className="rounded-xl border border-m-red/30 bg-m-red/5 px-4 py-3 text-sm text-m-redtext"
                >
                    Your account is {profile.accountStatus}, so booking is
                    unavailable. Please contact an administrator if you have
                    questions.
                </p>
            )}

            <MigoWeatherAlertBanner data={migoWeather} />

            {bookings && (
                <StatTiles bookings={bookings} memberSince={memberSince} />
            )}
            {active && <ActiveBooking active={active} />}

            <div className="grid grid-cols-1 items-start gap-3 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
                <div className="space-y-3">
                    <WeatherCard />
                    <RecentBookings bookings={bookings} suspended={suspended} />
                </div>
                <div className="space-y-3">
                    <SafetyCenter liveRide={liveRide} />
                    <AccountDetails
                        account={account}
                        profile={profile}
                        avatar={avatar}
                        suspended={suspended}
                    />
                </div>
            </div>
        </CustomerShell>
    );
}
