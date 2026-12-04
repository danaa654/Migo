import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    CalendarDays,
    ClipboardList,
    LayoutDashboard,
    LogIn,
    LogOut,
    MapPin,
    Menu,
    MessageSquareWarning,
    UserRound,
    X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { MigoBrand, TopBar, navPill, ring } from '@/components/shared/migo-bar';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { WeatherChip } from '@/components/booking/weather-card';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

type Item = {
    label: string;
    href?: string; // no href = built in a later phase, shown as "Soon"
    icon: LucideIcon;
    /** Extra paths that keep this item highlighted (e.g. the live ride page belongs to My Bookings). */
    also?: string[];
};

/** Customer navigation. Items without an href are built in later phases and shown as "Soon". */
const nav: Item[] = [
    { label: 'Dashboard', href: '/customer/dashboard', icon: LayoutDashboard },
    { label: 'Book a Ride', href: '/customer/book', icon: MapPin },
    {
        label: 'My Bookings',
        href: '/customer/bookings',
        icon: ClipboardList,
        also: ['/customer/ride/'],
    },
    {
        label: 'Support',
        href: '/customer/complaints',
        icon: MessageSquareWarning,
    },
    { label: 'Profile', href: '/customer/profile', icon: UserRound },
];

type ShellProps = {
    title: string;
    status?: string | null;
    /** Guest mode (public booking page): no customer navigation, a Login link instead of Logout. */
    guest?: boolean;
    /** Wider page (used by the booking page, which has side panels). */
    wide?: boolean;
    children: ReactNode;
};

const logout = () => router.post('/logout');
const COLLAPSE_KEY = 'migo.customerSidebarCollapsed';

/** Signed-in customers get the sidebar layout (same look as the Biker and Admin shells); guests keep the simple top bar. */
export default function CustomerShell(props: ShellProps) {
    return props.guest ? (
        <TopBarShell {...props} />
    ) : (
        <SidebarShell {...props} />
    );
}

function SidebarShell({ title, status, wide = false, children }: ShellProps) {
    const { url, props } = usePage();
    const path = url.split('?')[0];
    // Desktop only: the three-line button hides the sidebar. The choice is remembered per browser.
    const [collapsed, setCollapsed] = useState(false);
    useEffect(() => {
        try {
            setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1');
        } catch {
            /* storage blocked: start expanded */
        }
    }, []);
    // Phones and tablets: the three-line button opens the sidebar as a drawer over the page.
    const [drawer, setDrawer] = useState(false);
    useEffect(() => {
        if (!drawer) return;
        const onKey = (e: KeyboardEvent) =>
            e.key === 'Escape' && setDrawer(false);
        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [drawer]);
    const toggleSidebar = () => {
        if (window.innerWidth < 1024) {
            setDrawer((d) => !d);

            return;
        }
        setCollapsed((c) => {
            try {
                localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
            } catch {
                /* ignore */
            }

            return !c;
        });
    };
    const user = (
        props as unknown as {
            auth: { user: { name: string; email: string | null } };
        }
    ).auth.user;
    const name = user?.name ?? 'Customer';
    const initial = name.trim().charAt(0).toUpperCase() || 'C';
    // Photo the customer chose (HandleInertiaRequests "customerAvatar"); falls back to the initial.
    const avatar =
        (props as unknown as { customerAvatar?: string | null })
            .customerAvatar ?? null;
    const [avatarFailed, setAvatarFailed] = useState(false);
    useEffect(() => setAvatarFailed(false), [avatar]);
    const photo = avatar && !avatarFailed ? avatar : null;
    const isActive = (n: Item) =>
        !!n.href &&
        (path === n.href || !!n.also?.some((p) => path.startsWith(p)));
    const heading = nav.find(isActive)?.label ?? title;
    const today = new Date().toLocaleDateString('en-PH', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });

    return (
        <>
            <Head title={title} />
            <div
                className="min-h-screen overflow-x-clip bg-m-page text-m-body"
                style={{
                    fontFamily:
                        'Inter, Arial, ui-sans-serif, system-ui, sans-serif',
                }}
            >
                {drawer && (
                    <div
                        className="fixed inset-0 z-30 bg-m-solid/40 lg:hidden"
                        onClick={() => setDrawer(false)}
                        aria-hidden
                    />
                )}

                <aside
                    id="customer-sidebar"
                    className={`fixed inset-y-0 left-0 z-40 flex w-56 flex-col overflow-hidden border-r border-m-line bg-m-page2 shadow-xl transition-[width,transform] duration-200 lg:translate-x-0 lg:shadow-none ${drawer ? 'translate-x-0' : '-translate-x-full'} ${collapsed ? 'lg:w-16' : 'lg:w-56'}`}
                    aria-label="Customer sidebar"
                >
                    {/* Bus-stop artwork: day version (public/img/sidebar-P.png) in light mode, night version (sidebar-PD.png) in dark mode. */}
                    <img
                        src="/img/sidebar-P.png"
                        alt=""
                        aria-hidden
                        draggable={false}
                        className={`pointer-events-none absolute inset-0 size-full object-cover object-left-bottom select-none dark:hidden ${collapsed ? 'lg:hidden' : ''}`}
                    />
                    <img
                        src="/img/sidebar-PD.png"
                        alt=""
                        aria-hidden
                        draggable={false}
                        className={`pointer-events-none absolute inset-0 hidden size-full object-cover object-left-bottom select-none dark:block ${collapsed ? 'lg:hidden' : ''}`}
                    />
                    <div
                        aria-hidden
                        className={`pointer-events-none absolute inset-0 hidden bg-[#08100D]/35 dark:block ${collapsed ? 'lg:hidden' : ''}`}
                    />
                    <div className="relative z-10">
                        <button
                            type="button"
                            onClick={() => setDrawer(false)}
                            aria-label="Close menu"
                            className={`absolute top-1/2 right-3 z-10 -translate-y-1/2 rounded-md p-1 text-white/80 hover:text-white lg:hidden ${ring}`}
                        >
                            <X className="size-5" aria-hidden />
                        </button>
                        <Link
                            href="/customer/dashboard"
                            aria-label="Migo customer dashboard"
                            className={`flex items-center gap-3 rounded-br-[1.5rem] bg-linear-to-br from-[#1B5240] via-[#17483A] to-[#0F2F25] px-3 py-3 shadow-md ${ring} ${collapsed ? 'lg:justify-center lg:rounded-br-2xl lg:px-2' : ''}`}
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
                                    Customer
                                    <br />
                                    Dashboard
                                </span>
                            </span>
                        </Link>
                    </div>

                    <nav
                        aria-label="Customer menu"
                        className="relative z-10 flex-1 space-y-0.5 overflow-y-auto px-2.5 pt-3 pb-2"
                    >
                        {nav.map((n) => {
                            const Icon = n.icon;
                            if (!n.href) {
                                return (
                                    <span
                                        key={n.label}
                                        aria-disabled="true"
                                        title={`${n.label} (coming soon)`}
                                        className={`flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-semibold text-m-faint ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
                                    >
                                        <Icon
                                            className="size-4 shrink-0"
                                            aria-hidden
                                        />
                                        <span
                                            className={`flex-1 ${collapsed ? 'lg:hidden' : ''}`}
                                        >
                                            {n.label}
                                        </span>
                                        <span
                                            className={`rounded bg-m-soft px-1.5 py-0.5 text-[9px] font-semibold tracking-wide uppercase ${collapsed ? 'lg:hidden' : ''}`}
                                        >
                                            Soon
                                        </span>
                                    </span>
                                );
                            }
                            const on = isActive(n);
                            return (
                                <Link
                                    key={n.label}
                                    href={n.href}
                                    title={n.label}
                                    onClick={() => setDrawer(false)}
                                    aria-current={on ? 'page' : undefined}
                                    className={`relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors ${ring} ${collapsed ? 'lg:justify-center lg:px-0' : ''} ${
                                        on
                                            ? 'bg-m-mint/90 font-bold text-m-accent shadow-sm'
                                            : 'text-m-ink hover:bg-m-mint/60'
                                    }`}
                                >
                                    {on && (
                                        <span
                                            className="absolute inset-y-2 -left-2.5 w-1 rounded-r-full bg-m-forest"
                                            aria-hidden
                                        />
                                    )}
                                    <Icon
                                        className="size-4 shrink-0"
                                        aria-hidden
                                    />
                                    <span
                                        className={collapsed ? 'lg:hidden' : ''}
                                    >
                                        {n.label}
                                    </span>
                                </Link>
                            );
                        })}
                    </nav>

                    <div className="relative z-10 space-y-2.5 bg-gradient-to-t from-m-page2 via-m-page2/85 to-transparent p-3 pt-8 dark:from-[#08100D]/85 dark:via-[#08100D]/40">
                        <div
                            className={`flex items-center gap-3 ${collapsed ? 'lg:justify-center' : ''}`}
                            title={collapsed ? name : undefined}
                        >
                            {photo ? (
                                <img
                                    src={photo}
                                    alt=""
                                    onError={() => setAvatarFailed(true)}
                                    className="size-9 shrink-0 rounded-full object-cover ring-1 ring-m-line"
                                />
                            ) : (
                                <span
                                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-m-solid text-xs font-semibold text-white"
                                    aria-hidden
                                >
                                    {initial}
                                </span>
                            )}
                            <span
                                className={`min-w-0 leading-tight ${collapsed ? 'lg:hidden' : ''}`}
                            >
                                <span
                                    className="block truncate text-[13px] font-bold text-m-ink"
                                    title={name}
                                >
                                    {name}
                                </span>
                                <span
                                    className="block truncate text-[11px] text-m-muted"
                                    title={user?.email ?? ''}
                                >
                                    {user?.email ?? 'Customer'}
                                </span>
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={logout}
                            title="Logout"
                            className={`flex w-full items-center justify-center gap-2 rounded-lg border border-m-red/30 bg-m-page2/90 py-1.5 text-[13px] font-semibold text-m-red shadow-sm transition-colors hover:bg-m-red/5 dark:bg-[#08100D]/70 ${ring}`}
                        >
                            <LogOut className="size-3.5" aria-hidden />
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
                    className={`transition-[padding] duration-200 ${collapsed ? 'lg:pl-16' : 'lg:pl-56'}`}
                >
                    <header className="sticky top-0 z-30 border-b border-m-line bg-m-card/95 backdrop-blur">
                        <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
                            <div className="flex min-w-0 items-center gap-3">
                                <button
                                    type="button"
                                    onClick={toggleSidebar}
                                    aria-label="Toggle sidebar"
                                    aria-controls="customer-sidebar"
                                    aria-expanded={drawer || !collapsed}
                                    title="Menu"
                                    className={`flex size-9 items-center justify-center rounded-lg text-m-ink transition hover:bg-m-mint ${ring}`}
                                >
                                    <Menu className="size-5" aria-hidden />
                                </button>
                                <p className="truncate text-base font-bold text-m-ink">
                                    {heading}
                                </p>
                            </div>
                            <div className="flex items-center gap-2 sm:gap-3">
                                <WeatherChip />
                                <span
                                    aria-hidden
                                    className="hidden h-6 w-px bg-m-line md:block"
                                />
                                <span className="hidden items-center gap-2 text-xs font-medium text-m-body md:flex">
                                    <CalendarDays
                                        className="size-4 text-m-accent"
                                        aria-hidden
                                    />
                                    {today}
                                </span>
                                <span
                                    aria-hidden
                                    className="hidden h-6 w-px bg-m-line md:block"
                                />
                                <ThemeToggle className="size-8!" />
                            </div>
                        </div>
                    </header>

                    <main className="relative z-10 min-w-0 p-3 pb-6 sm:p-5 sm:pb-8">
                        <div
                            className={`mx-auto w-full space-y-4 ${wide ? 'max-w-[1700px]' : 'max-w-[1500px]'}`}
                        >
                            {status && (
                                <p
                                    role="status"
                                    className="rounded-md border border-m-green/30 bg-m-green/5 px-4 py-3 text-sm text-m-greentext"
                                >
                                    {status}
                                </p>
                            )}
                            {children}
                        </div>
                    </main>
                </div>
            </div>
        </>
    );
}

function TopBarShell({
    title,
    status,
    guest = false,
    wide = false,
    children,
}: {
    title: string;
    status?: string | null;
    /** Guest mode (public booking page): no customer navigation, a Login link instead of Logout. */
    guest?: boolean;
    /** Wider page (used by the booking page, which has side panels). */
    wide?: boolean;
    children: ReactNode;
}) {
    const { url } = usePage();
    const path = url.split('?')[0];

    return (
        <>
            <Head title={title} />
            <div
                className="flex min-h-screen flex-col bg-m-page text-m-body"
                style={{
                    fontFamily:
                        'Inter, Arial, ui-sans-serif, system-ui, sans-serif',
                }}
            >
                <TopBar
                    toggle={false}
                    width={wide ? 'max-w-[1760px]' : 'max-w-5xl'}
                    left={
                        <MigoBrand
                            href={guest ? '/' : '/customer/dashboard'}
                            label={
                                guest ? 'Migo home' : 'Migo customer dashboard'
                            }
                            subtitle={guest ? 'Guest' : 'Customer'}
                        />
                    }
                    right={
                        <>
                            <ThemeToggle />
                            {guest ? (
                                <Link
                                    href="/login"
                                    className={`inline-flex items-center gap-2 rounded-full border-2 border-m-accent px-4 py-2 text-sm font-semibold text-m-accent transition hover:bg-m-mint ${ring}`}
                                >
                                    <LogIn className="size-4" aria-hidden />{' '}
                                    Login
                                </Link>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => router.post('/logout')}
                                    className={`inline-flex items-center gap-2 rounded-full border border-m-line px-4 py-2 text-sm font-medium text-m-red transition hover:bg-m-red/10 ${ring}`}
                                >
                                    <LogOut className="size-4" aria-hidden />{' '}
                                    Logout
                                </button>
                            )}
                        </>
                    }
                    below={
                        guest ? undefined : (
                            <nav
                                aria-label="Customer"
                                className={`mx-auto flex gap-1 overflow-x-auto px-4 pb-3 sm:px-5 ${wide ? 'max-w-[1760px]' : 'max-w-5xl'}`}
                            >
                                {nav.map((n) =>
                                    n.href ? (
                                        <Link
                                            key={n.label}
                                            href={n.href}
                                            aria-current={
                                                path === n.href
                                                    ? 'page'
                                                    : undefined
                                            }
                                            className={navPill(path === n.href)}
                                        >
                                            {n.label}
                                        </Link>
                                    ) : (
                                        <span
                                            key={n.label}
                                            aria-disabled="true"
                                            title="Coming soon"
                                            className="flex cursor-not-allowed items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium whitespace-nowrap text-m-faint"
                                        >
                                            {n.label}
                                            <span className="rounded bg-m-soft px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase">
                                                Soon
                                            </span>
                                        </span>
                                    ),
                                )}
                            </nav>
                        )
                    }
                />

                <main
                    className={`mx-auto w-full flex-1 space-y-4 ${wide ? 'max-w-[1760px] px-3 py-4 sm:px-5 lg:py-5' : 'max-w-5xl px-5 py-8'}`}
                >
                    {status && (
                        <p
                            role="status"
                            className="rounded-md border border-m-green/30 bg-m-green/5 px-4 py-3 text-sm text-m-greentext"
                        >
                            {status}
                        </p>
                    )}
                    {children}
                </main>
            </div>
        </>
    );
}
