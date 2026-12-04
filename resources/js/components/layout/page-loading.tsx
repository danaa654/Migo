import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Page-to-page loading feedback, so a tap on a tab never looks like the app hung.
 *
 * 1. A thin green progress line at the very top of the screen for every visible visit (page changes and form
 *    submits). It starts the moment the click happens, creeps forward while Laravel is answering, follows the
 *    real upload percentage when a form sends a file, and completes the moment the new page is on screen.
 * 2. A skeleton of the page content (header, cards, rows), drawn inside the shell's <main> so the sidebar and the
 *    top bar stay put. It only appears if the page takes longer than SKELETON_DELAY_MS, so quick pages never flash.
 *
 * Background visits (polling, prefetching, silent reloads) and visits that stay on the same URL show nothing.
 * Mounted once, in app.tsx. The built-in Inertia bar is switched off there (progress: false) so there is only one.
 */

const SKELETON_DELAY_MS = 150;
const SAFETY_RESET_MS = 30000;

type VisitLike = {
    url?: URL | string;
    method?: string;
    only?: string[];
    showProgress?: boolean;
    async?: boolean;
    prefetch?: boolean;
};

const isBackground = (v: VisitLike) =>
    v.showProgress === false || v.async === true || v.prefetch === true;

/** A page change = a GET to a different path, not a partial reload of the page we are already on. */
const isPageChange = (v: VisitLike) => {
    if ((v.method ?? 'get').toLowerCase() !== 'get') return false;
    if (v.only && v.only.length > 0) return false;
    try {
        const target = new URL(String(v.url), window.location.href);
        return target.pathname !== window.location.pathname;
    } catch {
        return false;
    }
};

/** The content area of a signed-in shell (customer, rider, admin, settings). Null on login / welcome pages. */
const findContentArea = (): HTMLElement | null => {
    if (!document.querySelector('aside')) return null;
    const main = document.querySelector<HTMLElement>('main');

    if (!main || getComputedStyle(main).position === 'static') return null;

    return main;
};

// The classic "creep": big steps at first, smaller and smaller, never past 90% until the page really arrives.
const trickleStep = (n: number) => (n < 20 ? 8 : n < 50 ? 4 : n < 80 ? 2 : 0.5);

const CSS = `
.pl-block{position:relative;overflow:hidden}
.pl-block::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);animation:pl-shimmer 1.4s infinite}
.dark .pl-block::after{background:linear-gradient(90deg,transparent,rgba(255,255,255,.07),transparent)}
.pl-in{animation:pl-fade .15s ease-out}
@keyframes pl-shimmer{100%{transform:translateX(100%)}}
@keyframes pl-fade{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion:reduce){.pl-block::after{animation:none}.pl-in{animation:none}}
`;

function Block({ className = '' }: { className?: string }) {
    return <div className={`pl-block rounded-lg bg-m-soft ${className}`} />;
}

function PageSkeleton() {
    return (
        <div
            role="status"
            aria-label="Loading page"
            className="pl-in absolute inset-0 z-30 bg-m-page"
        >
            <span className="sr-only">Loading…</span>
            {/* sticky: stays in view even if the old page was scrolled down when the tab was tapped */}
            <div className="sticky top-16 space-y-4 p-3 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                    <Block className="h-7 w-44 sm:w-56" />
                    <Block className="h-9 w-24 rounded-full" />
                </div>
                <Block className="h-4 w-2/3 max-w-md" />
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {[0, 1, 2, 3].map((i) => (
                        <div
                            key={i}
                            className="space-y-3 rounded-xl border border-m-line bg-m-card p-4"
                        >
                            <Block className="h-3 w-16" />
                            <Block className="h-7 w-20" />
                        </div>
                    ))}
                </div>
                <div className="space-y-3 rounded-xl border border-m-line bg-m-card p-4">
                    <Block className="h-5 w-40" />
                    <Block className="h-40 w-full sm:h-56" />
                </div>
                <div className="space-y-3 rounded-xl border border-m-line bg-m-card p-4">
                    {[0, 1, 2].map((i) => (
                        <div key={i} className="flex items-center gap-3">
                            <Block className="size-10 shrink-0 rounded-full" />
                            <div className="flex-1 space-y-2">
                                <Block className="h-3.5 w-1/2" />
                                <Block className="h-3 w-1/3" />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

export default function PageLoading() {
    const [value, setValue] = useState(0);
    const [visible, setVisible] = useState(false);
    const [area, setArea] = useState<HTMLElement | null>(null);

    // Bookkeeping that must not trigger renders.
    const active = useRef(0); // visits in flight that we are tracking
    const trickle = useRef<number | undefined>(undefined);
    const skeletonTimer = useRef<number | undefined>(undefined);
    const safetyTimer = useRef<number | undefined>(undefined);
    const endTimers = useRef<number[]>([]);

    useEffect(() => {
        const clearEnd = () => {
            endTimers.current.forEach(window.clearTimeout);
            endTimers.current = [];
        };

        const stopAll = () => {
            window.clearInterval(trickle.current);
            window.clearTimeout(skeletonTimer.current);
            window.clearTimeout(safetyTimer.current);
            trickle.current = undefined;
        };

        const complete = () => {
            stopAll();
            active.current = 0;
            setArea(null);
            setValue(100);
            endTimers.current.push(
                window.setTimeout(() => setVisible(false), 250),
                window.setTimeout(() => setValue(0), 500),
            );
        };

        const offStart = router.on('start', (event) => {
            const visit = event.detail.visit as unknown as VisitLike;

            if (isBackground(visit)) return;

            active.current += 1;
            clearEnd();

            if (active.current === 1) {
                setVisible(true);
                setValue(8); // the click registered, the request is on its way
                window.clearInterval(trickle.current);
                trickle.current = window.setInterval(
                    () => setValue((v) => Math.min(90, v + trickleStep(v))),
                    250,
                );
            }

            window.clearTimeout(safetyTimer.current);
            safetyTimer.current = window.setTimeout(complete, SAFETY_RESET_MS);

            if (isPageChange(visit)) {
                window.clearTimeout(skeletonTimer.current);
                skeletonTimer.current = window.setTimeout(
                    () => setArea(findContentArea()),
                    SKELETON_DELAY_MS,
                );
            }
        });

        // Real progress: only forms that upload a file report a percentage.
        const offProgress = router.on('progress', (event) => {
            const pct = event.detail.progress?.percentage;

            if (active.current > 0 && typeof pct === 'number') {
                setValue((v) => Math.max(v, Math.min(90, 10 + pct * 0.8)));
            }
        });

        // Fires for completed, cancelled and failed visits alike, so the bar can never get stuck.
        const offFinish = router.on('finish', (event) => {
            const visit = event.detail.visit as unknown as VisitLike;

            if (isBackground(visit) || active.current === 0) return;

            active.current -= 1;

            if (active.current === 0) complete();
        });

        return () => {
            offStart();
            offProgress();
            offFinish();
            stopAll();
            clearEnd();
        };
    }, []);

    return (
        <>
            <style>{CSS}</style>
            <div
                aria-hidden={!visible}
                className="pointer-events-none fixed inset-x-0 top-0 z-[99998] h-[3px]"
                style={{ opacity: visible ? 1 : 0, transition: 'opacity .2s ease' }}
            >
                <div
                    role="progressbar"
                    aria-label="Page loading"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(value)}
                    style={{
                        height: '100%',
                        width: '100%',
                        transformOrigin: 'left',
                        transform: `scaleX(${value / 100})`,
                        transition: value === 0 ? 'none' : 'transform .25s ease-out',
                        background: 'var(--m-green)',
                        boxShadow: '0 0 8px var(--m-green)',
                    }}
                />
            </div>
            {area && createPortal(<PageSkeleton />, area)}
        </>
    );
}