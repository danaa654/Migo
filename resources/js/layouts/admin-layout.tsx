import { Head, Link, router, usePage } from '@inertiajs/react';
import SosAlarm from '@/components/admin/sos-alarm';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { WeatherChip } from '@/components/booking/weather-card';
import { adminRoleTheme } from '@/lib/admin-role-theme';
import {
    Bell,
    Bike,
    CalendarDays,
    ChartBar,
    CloudRain,
    CreditCard,
    LayoutDashboard,
    LogOut,
    Map,
    Menu,
    MessageSquareWarning,
    Settings,
    UserCog,
    UserRound,
    Users,
    X,
    type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

type Shared = {
    admin: {
        full_name: string;
        email: string;
        role: string;
        role_label?: string;
        areas?: string[];
        avatar_url?: string | null;
    } | null;
    dashboardUrl?: string | null;
    adminNotifications: {
        unread: number;
        latest: {
            id: string;
            title: string;
            message: string;
            is_read: boolean | number;
            created_at: string;
        }[];
    } | null;
};

/** Each item belongs to an area; the server decides which areas a staff role has (AdminProfile::AREAS). */
const nav: { label: string; href: string; icon: LucideIcon; area: string }[] = [
    {
        label: 'Dashboard',
        href: '/admin/dashboard',
        icon: LayoutDashboard,
        area: 'dashboard',
    },
    {
        label: 'Dashboard',
        href: '/admin/support/dashboard',
        icon: LayoutDashboard,
        area: 'support_dashboard',
    },
    {
        label: 'Rider Management',
        href: '/admin/riders',
        icon: Bike,
        area: 'riders',
    },
    {
        label: 'Subscription Management',
        href: '/admin/subscriptions',
        icon: CreditCard,
        area: 'subscriptions',
    },
    {
        label: 'Passenger Management',
        href: '/admin/passengers',
        icon: Users,
        area: 'passengers',
    },
    {
        label: 'Booking Management',
        href: '/admin/bookings',
        icon: Map,
        area: 'bookings',
    },
    {
        label: 'Support Center',
        href: '/admin/complaints',
        icon: MessageSquareWarning,
        area: 'support',
    },
    {
        label: 'MigoWeather Alert',
        href: '/admin/weather',
        icon: CloudRain,
        area: 'weather',
    },
    {
        label: 'Reports and Analytics',
        href: '/admin/reports',
        icon: ChartBar,
        area: 'reports',
    },
    {
        label: 'Notifications',
        href: '/admin/notifications',
        icon: Bell,
        area: 'notifications',
    },
    {
        label: 'Staff Accounts',
        href: '/admin/staff',
        icon: UserCog,
        area: 'staff',
    },
    {
        label: 'Admin Settings',
        href: '/admin/settings',
        icon: Settings,
        area: 'settings',
    },
    // Every staff role has its own profile (change password, profile photo): shown to everyone.
    { label: 'Profile', href: '/admin/profile', icon: UserRound, area: '*' },
];

export const formatDate = (s?: string | null, time = false) => {
    if (!s) return '—';
    const d = new Date(s.replace(' ', 'T') + (s.includes('T') ? '' : 'Z')); // DB timestamps are stored in UTC
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleString(
        'en-PH',
        time
            ? { dateStyle: 'medium', timeStyle: 'short' }
            : { dateStyle: 'medium' },
    );
};

function useDropdown() {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const click = (e: MouseEvent) => {
            if (!ref.current?.contains(e.target as Node)) setOpen(false);
        };
        const key = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', click);
        document.addEventListener('keydown', key);
        return () => {
            document.removeEventListener('mousedown', click);
            document.removeEventListener('keydown', key);
        };
    }, [open]);
    return { open, setOpen, ref };
}

const ring =
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m-accent';
const logout = () => router.post('/logout');

export default function AdminLayout({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    const { url, props } = usePage();
    const { admin, adminNotifications, dashboardUrl } =
        props as unknown as Shared;
    const roleTheme = adminRoleTheme(admin?.role);
    const visibleNav = nav.filter(
        ({ area }) => area === '*' || admin?.areas?.includes(area),
    );
    const [collapsed, setCollapsed] = useState(false);
    const [drawer, setDrawer] = useState(false);
    const bell = useDropdown();
    const path = url.split('?')[0];
    const initials = (admin?.full_name ?? 'A')
        .split(' ')
        .map((w) => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();
    const today = new Date().toLocaleDateString('en-PH', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });

    const toggle = () =>
        window.innerWidth < 1024
            ? setDrawer(!drawer)
            : setCollapsed(!collapsed);
    const active = (href: string) =>
        href === '/admin/dashboard'
            ? path === href
            : path === href || path.startsWith(href + '/');

    return (
        <>
            <Head title={title}>
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link
                    rel="preconnect"
                    href="https://fonts.gstatic.com"
                    crossOrigin="anonymous"
                />
                <link
                    href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
                    rel="stylesheet"
                />
            </Head>
            <div
                className="min-h-screen overflow-x-clip bg-m-page text-m-body"
                style={{ fontFamily: 'Inter, Arial, sans-serif' }}
            >
                {drawer && (
                    <div
                        className="fixed inset-0 z-30 bg-m-solid/40 lg:hidden"
                        onClick={() => setDrawer(false)}
                        aria-hidden
                    />
                )}

                <aside
                    className={`fixed inset-y-0 left-0 z-40 flex w-56 flex-col overflow-hidden border-r border-m-line bg-m-page2 shadow-xl transition-transform lg:translate-x-0 lg:shadow-none ${drawer ? 'translate-x-0' : '-translate-x-full'} ${collapsed ? 'lg:w-16' : 'lg:w-56'}`}
                    aria-label="Sidebar"
                >
                    {/* Sidebar artwork: public/img/side.png in light mode, public/img/sideD.png in dark mode. */}
                    <img
                        src="/img/side.png"
                        alt=""
                        aria-hidden
                        draggable={false}
                        className={`pointer-events-none absolute inset-0 size-full object-cover object-left select-none dark:hidden ${collapsed ? 'lg:hidden' : ''}`}
                    />
                    <img
                        src="/img/sideD.png"
                        alt=""
                        aria-hidden
                        draggable={false}
                        className={`pointer-events-none absolute inset-0 hidden size-full object-cover object-left select-none dark:block ${collapsed ? 'lg:hidden' : ''}`}
                    />

                    <div className="relative z-10 p-0">
                        <div
                            className={`flex items-center justify-between gap-2 rounded-br-[1.5rem] bg-linear-to-br ${roleTheme.sidebarHeader} px-3 py-3 shadow-md ${collapsed ? 'lg:justify-center lg:rounded-br-2xl lg:px-2' : ''}`}
                        >
                            <Link
                                href={dashboardUrl ?? '/admin/dashboard'}
                                aria-label="Migo admin home"
                                className={`flex min-w-0 items-center gap-3 rounded-lg text-left ${ring}`}
                            >
                                <img
                                    src="/favi.png"
                                    alt=""
                                    className="size-10 shrink-0 rounded-lg bg-white object-contain p-0.5 shadow-sm ring-2 ring-white/30"
                                />
                                <span
                                    className={`min-w-0 leading-tight ${collapsed ? 'lg:hidden' : ''}`}
                                >
                                    <span className="block text-base font-extrabold tracking-wider text-white">
                                        MIGO
                                    </span>
                                    <span className="block text-[8px] leading-snug font-medium tracking-wide text-white/80 uppercase">
                                        {roleTheme.label}
                                    </span>
                                </span>
                            </Link>
                            <button
                                type="button"
                                onClick={() => setDrawer(false)}
                                className={`rounded-md p-1 text-white/80 hover:text-white lg:hidden ${ring}`}
                                aria-label="Close menu"
                            >
                                <X className="size-5" />
                            </button>
                        </div>
                    </div>

                    <nav
                        className="relative z-10 flex-1 space-y-0.5 overflow-y-auto px-2.5 pt-3 pb-2"
                        aria-label="Admin navigation"
                    >
                        {visibleNav.map(({ label, href, icon: Icon }) => {
                            const on = active(href);
                            const badge =
                                href === '/admin/notifications'
                                    ? (adminNotifications?.unread ?? 0)
                                    : 0;

                            return (
                                <Link
                                    key={href}
                                    href={href}
                                    title={label}
                                    onClick={() => setDrawer(false)}
                                    aria-current={on ? 'page' : undefined}
                                    className={`relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors ${ring} ${on ? 'bg-m-mint/90 font-bold text-m-accent shadow-sm' : 'text-m-ink hover:bg-m-mint/60'} ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
                                >
                                    {on && (
                                        <span
                                            className="absolute inset-y-2 -left-2.5 w-1 rounded-r-full bg-m-forest"
                                            aria-hidden
                                        />
                                    )}
                                    <Icon className="size-4 shrink-0" />
                                    <span
                                        className={`flex-1 ${collapsed ? 'lg:hidden' : ''}`}
                                    >
                                        {label}
                                    </span>
                                    {badge > 0 && (
                                        <span
                                            className={`flex min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white ${collapsed ? 'lg:absolute lg:top-1 lg:right-2 lg:min-w-4 lg:px-1 lg:text-[9px]' : ''}`}
                                        >
                                            {badge > 99 ? '99+' : badge}
                                        </span>
                                    )}
                                </Link>
                            );
                        })}
                    </nav>

                    <div className="relative z-10 p-3 dark:bg-gradient-to-t dark:from-[#08100D]/70 dark:to-transparent">
                        <Link
                            href="/admin/profile"
                            title="My Profile"
                            aria-current={
                                path === '/admin/profile' ? 'page' : undefined
                            }
                            onClick={() => setDrawer(false)}
                            className={`-m-1 flex items-center gap-3 rounded-lg p-1 transition-colors hover:bg-m-mint/60 ${ring} ${path === '/admin/profile' ? 'bg-m-mint/90' : ''} ${collapsed ? 'lg:justify-center' : ''}`}
                        >
                            {admin?.avatar_url ? (
                                <img
                                    src={admin.avatar_url}
                                    alt=""
                                    className="size-9 shrink-0 rounded-full object-cover ring-2 ring-m-line"
                                />
                            ) : (
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-m-solid text-xs font-semibold text-white">
                                    {initials}
                                </span>
                            )}
                            <div
                                className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}
                            >
                                <p className="truncate text-[13px] font-bold text-m-ink">
                                    {admin?.full_name}
                                </p>
                                <p className="truncate text-[11px] text-m-muted">
                                    {admin?.email}
                                </p>
                            </div>
                        </Link>
                        <button
                            type="button"
                            onClick={logout}
                            title="Logout"
                            className={`mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg border border-m-red/30 bg-m-card/90 py-1.5 text-[13px] font-semibold text-m-red shadow-sm transition-colors hover:bg-m-red/5 ${ring}`}
                        >
                            <LogOut className="size-3.5" />
                            <span className={collapsed ? 'lg:hidden' : ''}>
                                Logout
                            </span>
                        </button>
                    </div>
                </aside>

                {/* Plain background: soft transparent circles */}
                <div
                    aria-hidden
                    className="pointer-events-none fixed inset-0 z-0 overflow-hidden dark:opacity-60"
                >
                    <span className="absolute top-[8%] left-[28%] size-72 rounded-full bg-m-forest/[0.07]" />
                    <span className="absolute top-[-4rem] right-[8%] size-96 rounded-full bg-[#F28C28]/[0.06]" />
                    <span className="absolute top-[42%] right-[-5rem] size-80 rounded-full bg-m-forest/[0.06]" />
                    <span className="absolute top-[58%] left-[22%] size-56 rounded-full bg-[#F28C28]/[0.05]" />
                    <span className="absolute bottom-[-6rem] left-[40%] size-96 rounded-full bg-m-forest/[0.07]" />
                    <span className="absolute right-[22%] bottom-[12%] size-40 rounded-full bg-m-forest/[0.05]" />
                    <span className="absolute top-[24%] left-[58%] size-24 rounded-full bg-[#F28C28]/[0.05]" />
                </div>

                <div
                    className={`transition-[padding] ${collapsed ? 'lg:pl-16' : 'lg:pl-56'}`}
                >
                    <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-m-line bg-m-card/95 px-4 backdrop-blur sm:px-6">
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={toggle}
                                className={`rounded-md p-2 text-m-body hover:bg-m-page ${ring}`}
                                aria-label="Toggle sidebar"
                            >
                                <Menu className="size-5" />
                            </button>
                            <h1 className="text-base font-bold text-m-ink">
                                {title}
                            </h1>
                        </div>
                        <div className="flex items-center gap-2 sm:gap-3">
                            <WeatherChip />
                            <span
                                aria-hidden
                                className="hidden h-6 w-px bg-m-line md:block"
                            />
                            <span className="hidden items-center gap-2 text-xs font-medium text-m-body md:flex">
                                <CalendarDays className="size-4 text-m-accent" />
                                {today}
                            </span>
                            <span
                                aria-hidden
                                className="hidden h-6 w-px bg-m-line md:block"
                            />

                            <ThemeToggle className="size-8!" />

                            <Link
                                href="/admin/profile"
                                title="My Profile"
                                aria-label="My Profile"
                                className={`flex size-8 items-center justify-center overflow-hidden rounded-full border border-m-line bg-m-solid text-[11px] font-semibold text-white transition hover:opacity-90 ${ring}`}
                            >
                                {admin?.avatar_url ? (
                                    <img
                                        src={admin.avatar_url}
                                        alt=""
                                        className="size-full object-cover"
                                    />
                                ) : (
                                    initials
                                )}
                            </Link>

                            <div ref={bell.ref} className="relative">
                                <button
                                    type="button"
                                    onClick={() => {
                                        bell.setOpen(!bell.open);
                                    }}
                                    className={`relative flex size-8 items-center justify-center rounded-full border border-m-line bg-m-card text-m-body transition hover:bg-m-mint ${ring}`}
                                    aria-label={`Notifications${adminNotifications?.unread ? `, ${adminNotifications.unread} unread` : ''}`}
                                    aria-expanded={bell.open}
                                >
                                    <Bell className="size-4" />
                                    {!!adminNotifications?.unread && (
                                        <span
                                            className="absolute top-1 right-1.5 size-2 rounded-full bg-[#DC2626] ring-2 ring-m-card"
                                            aria-hidden
                                        />
                                    )}
                                </button>
                                {bell.open && (
                                    <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-md border border-m-line bg-m-card shadow-md">
                                        <p className="border-b border-m-line px-4 py-3 text-sm font-semibold">
                                            Notifications
                                        </p>
                                        {adminNotifications === null ? (
                                            <p className="px-4 py-6 text-center text-sm text-m-muted">
                                                Data not yet available.
                                            </p>
                                        ) : adminNotifications.latest.length ===
                                          0 ? (
                                            <p className="px-4 py-6 text-center text-sm text-m-muted">
                                                No notifications.
                                            </p>
                                        ) : (
                                            <ul className="max-h-72 divide-y divide-m-line overflow-y-auto">
                                                {adminNotifications.latest.map(
                                                    (n) => (
                                                        <li
                                                            key={n.id}
                                                            className="px-4 py-3"
                                                        >
                                                            <p className="flex items-center gap-2 text-sm font-medium">
                                                                {!n.is_read && (
                                                                    <span
                                                                        className="size-2 rounded-full bg-m-forest"
                                                                        aria-label="Unread"
                                                                    />
                                                                )}
                                                                {n.title}
                                                            </p>
                                                            <p className="mt-0.5 line-clamp-2 text-xs text-m-muted">
                                                                {n.message}
                                                            </p>
                                                            <p className="mt-1 text-[11px] text-m-muted">
                                                                {formatDate(
                                                                    n.created_at,
                                                                    true,
                                                                )}
                                                            </p>
                                                        </li>
                                                    ),
                                                )}
                                            </ul>
                                        )}
                                        <Link
                                            href="/admin/notifications"
                                            onClick={() => bell.setOpen(false)}
                                            className="block border-t border-m-line px-4 py-3 text-center text-sm font-medium text-m-accent hover:bg-m-page"
                                        >
                                            View all notifications
                                        </Link>
                                    </div>
                                )}
                            </div>
                        </div>
                    </header>
                    {admin?.areas?.includes('support') && <SosAlarm />}
                    <main className="relative z-10 mx-auto max-w-[1400px] min-w-0 p-3 pb-20 sm:p-5 sm:pb-24">
                        {children}
                    </main>
                </div>
            </div>
        </>
    );
}
