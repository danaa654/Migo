import { Link, usePage } from '@inertiajs/react';
import { Bike, UserRound, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type KeyboardEvent } from 'react';
import MigoAuthShell, { Notice } from '@/components/auth/migo-auth-shell';
import MigoCustomerLogin, {
    GoogleButton,
    LoginLegal,
    OrDivider,
} from '@/components/auth/migo-customer-login';
import MigoLoginForm from '@/components/auth/migo-login-form';

type Tab = 'customer' | 'rider';

const tabs: { key: Tab; label: string; icon: LucideIcon }[] = [
    { key: 'customer', label: 'Customer', icon: UserRound },
    { key: 'rider', label: 'Rider / Driver', icon: Bike },
];

// One easing and duration for the whole switch, so the pill and the two forms move as one.
// The card never changes height: both panes sit in the same grid cell, so the cell is as tall as the taller pane.
const css = `
.lg-wrap { --lg-ease: cubic-bezier(.65, 0, .35, 1); }
.lg-ind { transition: transform 450ms var(--lg-ease); }
.lg-wrap[data-tab=rider] .lg-ind { transform: translateX(100%); }
.lg-pane { transition: opacity 300ms ease, transform 450ms var(--lg-ease), visibility 0s linear 300ms; }
.lg-pane[data-on=true] { opacity: 1; transform: none; visibility: visible; transition-delay: 0s; }
.lg-pane[data-on=false] { opacity: 0; visibility: hidden; pointer-events: none; }
.lg-pane[data-on=false][data-side=customer] { transform: translateX(-28px); }
.lg-pane[data-on=false][data-side=rider] { transform: translateX(28px); }
.lg-pane > *:nth-child(1) { --i: 1; } .lg-pane > *:nth-child(2) { --i: 2; }
.lg-pane > *:nth-child(3) { --i: 3; } .lg-pane > *:nth-child(4) { --i: 4; }
.lg-pane > *:nth-child(5) { --i: 5; } .lg-pane > *:nth-child(6) { --i: 6; }
.lg-pane > *:nth-child(n+7) { --i: 7; }
.lg-pane[data-on=true] > * { animation: lg-rise 420ms var(--lg-ease) both; animation-delay: calc(120ms + var(--i, 0) * 45ms); }
@keyframes lg-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) {
    .lg-ind, .lg-pane { transition-duration: 1ms !important; transition-delay: 0s !important; }
    .lg-pane > * { animation: none !important; }
}
`;

/**
 * Public login (GET /login, rendered by Fortify).
 *  - Customer (default): Google or phone number + SMS code. No registration form.
 *  - Rider / Driver: email + password. The server decides the dashboard from the stored role.
 */
export default function Login({
    status,
    canResetPassword = true,
    tab: initialTab,
}: {
    status?: string;
    canResetPassword?: boolean;
    tab?: Tab;
}) {
    const { errors } = usePage().props as { errors?: Record<string, string> };
    // A status message ("application submitted", "password reset") is meant for riders, so open that option.
    const [tab, setTab] = useState<Tab>(
        initialTab === 'rider' || status ? 'rider' : 'customer',
    );

    // Move the cursor to the email box once the form has slid in.
    useEffect(() => {
        if (tab !== 'rider') return;
        const t = setTimeout(() => {
            // Keep the focus on the tab when the person is switching with the arrow keys.
            if (document.activeElement?.getAttribute('role') === 'tab') return;

            document.getElementById('email')?.focus();
        }, 480);

        return () => clearTimeout(t);
    }, [tab]);

    function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const next: Tab = tab === 'customer' ? 'rider' : 'customer';
        setTab(next);
        document.getElementById(`tab-${next}`)?.focus();
    }

    return (
        <MigoAuthShell
            title="Welcome Back"
            subtitle="Choose how you want to log in to MIGO."
        >
            <style>{css}</style>
            <div data-tab={tab} className="lg-wrap space-y-4">
                {errors?.google && (
                    <Notice kind="error">{errors.google}</Notice>
                )}

                <div
                    role="tablist"
                    aria-label="Uri ng login"
                    onKeyDown={onKeyDown}
                    className="relative grid grid-cols-2 rounded-full bg-m-page p-1 ring-1 ring-m-line"
                >
                    {/* the green pill slides between the two options */}
                    <span
                        aria-hidden
                        className="lg-ind absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-m-forest shadow"
                    />
                    {tabs.map(({ key, label, icon: Icon }) => {
                        const active = tab === key;

                        return (
                            <button
                                key={key}
                                id={`tab-${key}`}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                aria-controls={`panel-${key}`}
                                tabIndex={active ? 0 : -1}
                                onClick={() => setTab(key)}
                                className={`relative z-10 flex items-center justify-center gap-2 rounded-full px-3 py-2.5 text-sm font-semibold transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m-accent ${active ? 'text-white' : 'text-m-accent hover:text-m-accent-hover'}`}
                            >
                                <Icon className="size-4" aria-hidden /> {label}
                            </button>
                        );
                    })}
                </div>

                {/* Both forms share one grid cell: the card is always as tall as the taller form, so it never jumps. */}
                <div className="lg-body grid">
                    <div
                        id="panel-customer"
                        role="tabpanel"
                        aria-labelledby="tab-customer"
                        inert={tab !== 'customer'}
                        data-on={tab === 'customer'}
                        data-side="customer"
                        className="lg-pane col-start-1 row-start-1"
                    >
                        <MigoCustomerLogin showFooter={false} />
                    </div>
                    <div
                        id="panel-rider"
                        role="tabpanel"
                        aria-labelledby="tab-rider"
                        inert={tab !== 'rider'}
                        data-on={tab === 'rider'}
                        data-side="rider"
                        className="lg-pane col-start-1 row-start-1"
                    >
                        <div className="space-y-4">
                            {/* Rider Google sign-in only signs in an existing rider; it never creates an account. */}
                            <GoogleButton href="/auth/google/redirect?portal=rider" />
                            <OrDivider />
                            <MigoLoginForm
                                portal="public"
                                status={status}
                                canResetPassword={canResetPassword}
                                showApply={false}
                            />
                        </div>
                    </div>
                </div>

                {/* Shared footer: the same Terms note and one link line for both tabs, so the card ends at the same place. */}
                <LoginLegal rider={tab === 'rider'} />
                <p className="text-center text-sm">
                    {tab === 'customer' ? (
                        <Link
                            href="/book"
                            className="font-semibold text-m-accent underline-offset-2 hover:underline"
                        >
                            Continue as guest
                        </Link>
                    ) : (
                        <span className="text-m-muted">
                            Bagong rider o driver?{' '}
                            <Link
                                href="/register/biker"
                                className="font-semibold text-m-accent transition hover:text-m-accent-hover"
                            >
                                Mag-apply dito.
                            </Link>
                        </span>
                    )}
                </p>
            </div>
        </MigoAuthShell>
    );
}
