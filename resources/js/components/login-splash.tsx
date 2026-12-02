import { router } from '@inertiajs/react';
import { useEffect, useState } from 'react';

const GUEST_KEY = 'migo:was-guest';
const SHOW_MS = 1800;

function readFlag(): boolean {
    try {
        return sessionStorage.getItem(GUEST_KEY) === '1';
    } catch {
        return false;
    }
}

function writeFlag(on: boolean): void {
    try {
        if (on) {
            sessionStorage.setItem(GUEST_KEY, '1');
        } else {
            sessionStorage.removeItem(GUEST_KEY);
        }
    } catch {
        // storage unavailable: splash simply won't show
    }
}

/**
 * Shows a rider splash right after a successful login (any method: password,
 * OTP, passkey, 2FA). A guest page sets a flag; the first authenticated page
 * after it consumes the flag and plays the splash. Works across full reloads.
 */
type AuthUser = { name?: string } | null;

// Initial page props are embedded by the server: either as a JSON script tag
// or as data-page on the root element, depending on the Inertia setup.
function initialUser(): AuthUser {
    try {
        const el =
            document.querySelector(
                'script[data-page][type="application/json"]',
            ) ?? document.getElementById('app');
        const raw =
            el instanceof HTMLScriptElement
                ? el.textContent
                : el?.getAttribute('data-page');

        return raw ? (JSON.parse(raw)?.props?.auth?.user ?? null) : null;
    } catch {
        return null;
    }
}

export default function LoginSplash() {
    const [user, setUser] = useState<AuthUser>(initialUser);
    const [phase, setPhase] = useState<'idle' | 'in' | 'out'>('idle');

    // Warm the cache while the person is still on the login page so the
    // splash appears instantly after sign-in.
    useEffect(() => {
        ['/images/rider-splash.webp', '/welcome-logo.png'].forEach((src) => {
            const img = new Image();
            img.src = src;
        });
    }, []);

    // Decide synchronously on every page visit (fires on initial load too) so
    // the splash covers the new page in the same render, with no flash.
    useEffect(() => {
        const handle = (next: AuthUser) => {
            setUser(next);

            if (!next) {
                writeFlag(true);

                return;
            }

            if (readFlag()) {
                writeFlag(false);
                setPhase('in');
            }
        };

        handle(initialUser());

        return router.on('navigate', (event) => {
            handle(
                (event.detail.page.props as { auth?: { user?: AuthUser } })
                    ?.auth?.user ?? null,
            );
        });
    }, []);

    useEffect(() => {
        if (phase === 'idle') {
            return;
        }

        const reduced = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;
        const t1 = window.setTimeout(
            () => setPhase('out'),
            reduced ? 900 : SHOW_MS,
        );
        const t2 = window.setTimeout(
            () => setPhase('idle'),
            (reduced ? 900 : SHOW_MS) + 500,
        );

        return () => {
            window.clearTimeout(t1);
            window.clearTimeout(t2);
        };
    }, [phase === 'in']); // eslint-disable-line react-hooks/exhaustive-deps

    if (phase === 'idle') {
        return null;
    }

    const firstName = String(user?.name ?? '').split(' ')[0];

    return (
        <div
            role="status"
            aria-live="polite"
            className={`login-splash fixed inset-0 z-[9999] flex flex-col items-center justify-center gap-4 bg-m-page px-4 transition-opacity duration-500 ${
                phase === 'out' ? 'opacity-0' : 'opacity-100'
            }`}
        >
            <div className="login-splash-road relative flex h-80 w-full max-w-3xl items-end justify-center overflow-hidden sm:h-[26rem] lg:h-[30rem]">
                <img
                    src="/images/rider-splash.webp"
                    alt=""
                    className="login-splash-rider h-72 w-auto select-none sm:h-96 lg:h-[28rem]"
                    draggable={false}
                />
                <span className="login-splash-line absolute bottom-3 left-0 h-0.5 w-full" />
            </div>
            <div className="login-splash-text flex flex-col items-center text-center">
                <img
                    src="/welcome-logo.png"
                    alt="MIGO – Your Ride. Your Buddy."
                    className="h-16 w-auto select-none sm:h-20 lg:h-24 dark:drop-shadow-[0_0_8px_rgba(255,255,255,0.35)]"
                    draggable={false}
                />
                <p className="mt-5 text-3xl font-semibold text-m-ink sm:text-4xl">
                    Welcome{firstName ? `, ${firstName}` : ''}!
                </p>
                <p className="mt-1.5 text-base text-m-muted sm:text-lg">
                    Getting things ready…
                </p>
            </div>
        </div>
    );
}
