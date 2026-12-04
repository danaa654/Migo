import {
    ArrowUp,
    ChevronDown,
    CornerUpLeft,
    CornerUpRight,
    Flag,
    MoveUpLeft,
    MoveUpRight,
    RotateCw,
    Undo2,
    Volume2,
    VolumeX,
    X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { NavState } from '@/hooks/use-navigation';

const BLUE = '#1A6BFF';
const TEAL = '#0AA699';

// ORS maneuver types -> arrow icon.
const icons: Record<number, LucideIcon> = {
    0: CornerUpLeft,
    1: CornerUpRight,
    2: CornerUpLeft,
    3: CornerUpRight,
    4: MoveUpLeft,
    5: MoveUpRight,
    6: ArrowUp,
    7: RotateCw,
    8: RotateCw,
    9: Undo2,
    10: Flag,
    11: ArrowUp,
    12: MoveUpLeft,
    13: MoveUpRight,
};

const dist = (m: number) =>
    m < 1000
        ? `${Math.max(10, Math.round(m / 10) * 10)} m`
        : `${(m / 1000).toFixed(1)} km`;

const clock = (afterSec: number) =>
    new Date(Date.now() + afterSec * 1000).toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
    });

const card = 'pointer-events-auto bg-white shadow-lg';

/**
 * Navigation UI over the live map, in the style of a modern car-navigation app:
 * - Blue turn banner (top-left; top-right is left free for the zoom and recenter buttons). The chevron shows the maneuver after it.
 * - A row above the trip card: current speed, name of the road you are on, and the voice button.
 * - Trip card: arrival time, time left, km left, a progress line with the rider's arrow, and the end button.
 *   Tap the small handle at the top of the card to hide the progress line (starts hidden on phones).
 * The card sits above the map credit, which must stay visible.
 */
export default function NavigationOverlay({
    nav,
    voice,
    onToggleVoice,
    onStop,
    speedKmh,
    variant = 'rider',
}: {
    nav: NavState;
    voice?: boolean;
    onToggleVoice?: () => void;
    onStop?: () => void;
    speedKmh?: number | null;
    /** rider: turn banner, voice and end buttons. passenger: only the road the rider is on and the trip card. */
    variant?: 'rider' | 'passenger';
}) {
    const passenger = variant === 'passenger';
    const [mini, setMini] = useState(
        () => typeof window !== 'undefined' && window.innerWidth < 640,
    );
    const [showThen, setShowThen] = useState(false);
    const Icon = icons[nav.next?.type ?? 6] ?? ArrowUp;
    const title = nav.arrived
        ? 'You have arrived'
        : nav.next?.name || nav.next?.instruction || 'Continue';

    const mins = Math.max(1, Math.round(nav.remainingSec / 60));
    const hours = Math.floor(mins / 60);
    const pct = Math.round(nav.progress * 100);

    return (
        <>
            {!passenger && (
            <div
                className="pointer-events-none absolute top-2 right-14 left-2 z-10 sm:top-3 sm:right-auto sm:left-3 sm:w-96"
                aria-live="polite"
            >
                <div
                    className="pointer-events-auto overflow-hidden rounded-xl text-white shadow-lg"
                    style={{ background: BLUE }}
                >
                    <div className="flex items-center gap-3 px-3 py-2.5">
                        <Icon className="size-8 shrink-0" aria-hidden />
                        <div className="min-w-0 flex-1">
                            {!nav.arrived && (
                                <p className="text-xl leading-tight font-bold">
                                    {dist(nav.distToNext)}
                                </p>
                            )}
                            <p className="truncate text-sm font-semibold">
                                {title}
                            </p>
                        </div>
                        {nav.then && !nav.arrived && (
                            <button
                                type="button"
                                onClick={() => setShowThen((v) => !v)}
                                aria-label={
                                    showThen
                                        ? 'Hide the next turn'
                                        : 'Show the turn after this one'
                                }
                                aria-expanded={showThen}
                                className="rounded-full p-1 hover:bg-white/15"
                            >
                                <ChevronDown
                                    className={`size-5 transition ${showThen ? 'rotate-180' : ''}`}
                                    aria-hidden
                                />
                            </button>
                        )}
                    </div>
                    {showThen && nav.then && nav.next && (
                        <p className="border-t border-white/25 bg-black/10 px-3 py-2 text-xs font-medium">
                            Then, {dist(nav.next.distance)} later:{' '}
                            {nav.then.name || nav.then.instruction}
                        </p>
                    )}
                </div>
            </div>
            )}

            <div className="pointer-events-none absolute right-2 bottom-7 left-2 z-10 flex flex-col gap-2 sm:right-auto sm:left-3 sm:w-[26rem]">
                <div className="flex items-center gap-2">
                    {speedKmh != null && (
                        <div
                            className={`${card} grid size-12 shrink-0 place-items-center rounded-full text-center leading-none`}
                            aria-label={`Speed ${Math.round(speedKmh)} kilometres per hour`}
                        >
                            <span>
                                <span className="block text-base font-bold text-[var(--b-ink)]">
                                    {Math.round(speedKmh)}
                                </span>
                                <span className="block text-[9px] text-[var(--b-muted)]">
                                    km/h
                                </span>
                            </span>
                        </div>
                    )}
                    {nav.current ? (
                        <p
                            className={`${card} min-w-0 truncate rounded-full px-4 py-2 text-sm font-medium text-[var(--b-ink)]`}
                        >
                            {passenger ? `Rider is on ${nav.current}` : nav.current}
                        </p>
                    ) : (
                        <span />
                    )}
                    {!passenger && (
                    <button
                        type="button"
                        onClick={onToggleVoice}
                        aria-label={
                            voice
                                ? 'Mute voice guidance'
                                : 'Turn on voice guidance'
                        }
                        aria-pressed={voice}
                        className={`${card} ml-auto grid size-10 shrink-0 place-items-center rounded-full text-[var(--b-ink)]`}
                    >
                        {voice ? (
                            <Volume2 className="size-5" aria-hidden />
                        ) : (
                            <VolumeX className="size-5" aria-hidden />
                        )}
                    </button>
                    )}
                </div>

                <div className={`${card} rounded-xl px-4 pt-1 pb-3`}>
                    <button
                        type="button"
                        onClick={() => setMini((v) => !v)}
                        aria-label={
                            mini ? 'Show trip progress' : 'Hide trip progress'
                        }
                        aria-expanded={!mini}
                        className="mx-auto mb-1 block h-4 w-12"
                    >
                        <span className="mx-auto mt-1.5 block h-1 w-8 rounded-full bg-black/15" />
                    </button>
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-start gap-5 text-[var(--b-ink)]">
                            <div>
                                <p className="text-lg leading-tight font-bold">
                                    {clock(nav.remainingSec)}
                                </p>
                                <p className="text-[11px] text-[var(--b-muted)]">
                                    arrival
                                </p>
                            </div>
                            <div>
                                <p className="text-lg leading-tight font-bold">
                                    {hours > 0 ? `${hours}  ${mins % 60}` : mins}
                                </p>
                                <p className="text-[11px] text-[var(--b-muted)]">
                                    {hours > 0 ? 'hrs min' : 'min'}
                                </p>
                            </div>
                            <div>
                                <p className="text-lg leading-tight font-bold">
                                    {(nav.remainingM / 1000).toFixed(1)}
                                </p>
                                <p className="text-[11px] text-[var(--b-muted)]">
                                    km
                                </p>
                            </div>
                        </div>
                        {!passenger && (
                        <button
                            type="button"
                            onClick={onStop}
                            aria-label="End navigation"
                            className="grid size-10 shrink-0 place-items-center rounded-full bg-black/8 text-[var(--b-ink)] hover:bg-black/15"
                        >
                            <X className="size-5" aria-hidden />
                        </button>
                        )}
                    </div>
                    {!mini && (
                        <div
                            className="relative mt-3 h-4"
                            role="progressbar"
                            aria-label="Trip progress"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={pct}
                        >
                            <span className="absolute top-1/2 left-0 size-2 -translate-y-1/2 rounded-full border border-black/30 bg-white" />
                            <span className="absolute top-1/2 right-1 left-1 h-0.5 -translate-y-1/2 rounded-full bg-black/10" />
                            <span
                                className="absolute top-1/2 right-1 h-1 -translate-y-1/2 rounded-full"
                                style={{ left: `${pct}%`, background: BLUE }}
                            />
                            <span
                                className="absolute top-1/2 right-0 size-2.5 -translate-y-1/2 rounded-full border-2 bg-white"
                                style={{ borderColor: BLUE }}
                            />
                            <svg
                                className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2"
                                style={{ left: `${Math.min(97, Math.max(3, pct))}%` }}
                                viewBox="0 0 16 16"
                                aria-hidden
                            >
                                <path
                                    d="M3 2 L14 8 L3 14 L5.5 8 Z"
                                    fill={TEAL}
                                    stroke="#fff"
                                    strokeWidth="1.2"
                                    strokeLinejoin="round"
                                />
                            </svg>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}
