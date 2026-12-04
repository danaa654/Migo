import { Check, Copy, MessageSquare, Phone, ShieldAlert } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import ConfirmDialog from '@/components/shared/confirm-dialog';
import { useClipboard } from '@/hooks/use-clipboard';
import { postJson } from '@/lib/post-json';

type Sos = {
    id: number;
    status: string;
    pressed_at: string;
    location_source: 'passenger' | 'rider_phone' | 'rider' | 'pickup' | 'none';
    tracking_url: string | null;
};
type Contact = { name: string; phone: string; display: string } | null;
type State = { sos: Sos | null; can_sos: boolean; contact: Contact };

/** How long the button must be held. Long enough that a pocket press or a stray tap never sends it. */
const HOLD_MS = 2000;

const clock = (iso: string) =>
    new Date(iso).toLocaleTimeString('en-PH', {
        hour: 'numeric',
        minute: '2-digit',
    });

/** The phone's GPS at the moment of the press. Never blocks the alert: after 6 seconds it is sent without a position. */
function position(): Promise<{
    lat: number;
    lng: number;
    accuracy: number;
} | null> {
    return new Promise((resolve) => {
        if (!('geolocation' in navigator)) return resolve(null);
        navigator.geolocation.getCurrentPosition(
            (p) =>
                resolve({
                    lat: p.coords.latitude,
                    lng: p.coords.longitude,
                    accuracy: p.coords.accuracy,
                }),
            () => resolve(null),
            { enableHighAccuracy: true, timeout: 6000, maximumAge: 10000 },
        );
    });
}

/** Press-and-hold: `progress` goes 0 to 1 while held; at 1 `onDone` runs once. Letting go early resets it. */
function useHold(onDone: () => void, disabled: boolean) {
    const [progress, setProgress] = useState(0);
    const frame = useRef<number | null>(null);
    const startedAt = useRef(0);
    const done = useRef(onDone);
    done.current = onDone;

    const cancel = useCallback(() => {
        if (frame.current !== null) {
            cancelAnimationFrame(frame.current);
            frame.current = null;
        }
        setProgress(0);
    }, []);

    const begin = useCallback(() => {
        if (disabled || frame.current !== null) return;
        startedAt.current = performance.now();
        const step = (now: number) => {
            const p = Math.min(1, (now - startedAt.current) / HOLD_MS);
            setProgress(p);
            if (p >= 1) {
                frame.current = null;
                setProgress(0);
                done.current();
            } else {
                frame.current = requestAnimationFrame(step);
            }
        };
        frame.current = requestAnimationFrame(step);
    }, [disabled]);

    useEffect(() => cancel, [cancel]);

    return { progress, begin, cancel };
}

/**
 * SOS button for the passenger's ride page and for the rider's active trip (role). You HOLD it for 2 seconds to send
 * (no accidental taps), and a bar fills while you hold. Sending alerts Migo Support with the trip and the phone's location.
 * The app sends no SMS: a passenger can text their saved emergency contact from their own phone with the "Text ..." button.
 * The server decides everything (whether SOS works, duplicates, who is alerted); this component only shows it.
 */
export default function SosButton({
    bookingId,
    role = 'passenger',
    compact = false,
}: {
    bookingId: string;
    role?: 'passenger' | 'rider';
    /** Slightly smaller button (still a comfortable tap size) for tight layouts such as the booking ticket. */
    compact?: boolean;
}) {
    const isRider = role === 'rider';
    const base = isRider
        ? `/biker/dispatch/bookings/${bookingId}/sos`
        : `/customer/ride/${bookingId}/sos`;
    const [state, setState] = useState<State | null>(null);
    const [confirmSafe, setConfirmSafe] = useState(false);
    const [busy, setBusy] = useState(false);
    const [hint, setHint] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [, copy] = useClipboard();

    const load = useCallback(async () => {
        try {
            const r = await fetch(base, {
                credentials: 'same-origin',
                headers: { Accept: 'application/json' },
            });
            if (r.ok) setState((await r.json()) as State);
        } catch {
            /* the next load will retry */
        }
    }, [base]);

    useEffect(() => {
        void load();
    }, [load]);

    const send = async () => {
        if (busy) return;
        setBusy(true);
        setError(null);
        setHint(false);
        navigator.vibrate?.(80);
        const pos = await position();
        const r = await postJson<{ sos?: Sos; contact?: Contact }>(
            base,
            pos ?? {},
        );
        if (r.ok) {
            setState((prev) => ({
                can_sos: true,
                sos: r.data.sos ?? null,
                contact: r.data.contact ?? prev?.contact ?? null,
            }));
        } else {
            setError(r.message);
        }
        setBusy(false);
    };

    const safe = async () => {
        setBusy(true);
        setError(null);
        const r = await postJson(`${base}/cancel`, {});
        if (r.ok) setState((prev) => (prev ? { ...prev, sos: null } : prev));
        else setError(r.message);
        setConfirmSafe(false);
        setBusy(false);
    };

    const { progress, begin, cancel } = useHold(send, busy);

    const sos = state?.sos ?? null;
    const contact = state?.contact ?? null;

    if (state && !state.can_sos && !sos) return null;

    if (sos) {
        const text = `Emergency po ito. Nasa Migo trip ako at kailangan ko ng tulong.${sos.tracking_url ? ` Sundan ang live location ko: ${sos.tracking_url}` : ''}`;
        const gps = sos.location_source;

        return (
            <div
                role="alert"
                className="w-full space-y-3 rounded-lg border-2 border-m-red bg-m-red/5 p-4"
            >
                <div className="flex items-center gap-2 text-m-redtext">
                    <ShieldAlert className="size-5" aria-hidden />
                    <h3 className="text-base font-semibold">
                        SOS sent to Migo Support at {clock(sos.pressed_at)}
                    </h3>
                </div>
                <p className="text-sm text-m-body">
                    Migo Support can see your trip
                    {gps === 'passenger' || gps === 'rider_phone'
                        ? ' and your phone location'
                        : gps === 'rider'
                          ? isRider
                              ? " and your last known location (your phone's location was not available)"
                              : " and your rider's location (your phone location was not available)"
                          : ''}
                    . Support Staff may not be online right now, so if you are
                    in danger, call 911 too.
                </p>

                <div className="flex flex-wrap gap-2">
                    <a
                        href="tel:911"
                        className="inline-flex items-center gap-2 rounded-md bg-m-red px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                    >
                        <Phone className="size-4" aria-hidden /> Call 911
                    </a>
                    {!isRider &&
                        (contact ? (
                            <a
                                href={`sms:${contact.phone}?body=${encodeURIComponent(text)}`}
                                className="inline-flex items-center gap-2 rounded-md border border-m-accent px-4 py-2 text-sm font-semibold text-m-accent transition hover:bg-m-forest/5"
                            >
                                <MessageSquare className="size-4" aria-hidden />{' '}
                                Text {contact.name}
                            </a>
                        ) : (
                            <a
                                href="/customer/profile"
                                className="inline-flex items-center gap-2 rounded-md border border-m-line px-4 py-2 text-sm font-semibold text-m-body transition hover:bg-m-page"
                            >
                                Add an emergency contact
                            </a>
                        ))}
                    {!isRider && sos.tracking_url && (
                        <button
                            type="button"
                            onClick={async () => {
                                if (await copy(sos.tracking_url!)) {
                                    setCopied(true);
                                    setTimeout(() => setCopied(false), 2000);
                                }
                            }}
                            className="inline-flex items-center gap-2 rounded-md border border-m-line px-4 py-2 text-sm font-semibold text-m-body transition hover:bg-m-page"
                        >
                            {copied ? (
                                <Check className="size-4" aria-hidden />
                            ) : (
                                <Copy className="size-4" aria-hidden />
                            )}{' '}
                            {copied ? 'Copied' : 'Copy tracking link'}
                        </button>
                    )}
                </div>

                <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmSafe(true)}
                    className="text-sm font-semibold text-m-muted underline underline-offset-2 hover:text-m-ink disabled:opacity-60"
                >
                    I&apos;m safe, cancel the SOS
                </button>
                {error && (
                    <p className="text-sm text-m-redtext" role="alert">
                        {error}
                    </p>
                )}

                <ConfirmDialog
                    open={confirmSafe}
                    title="Cancel the SOS?"
                    description="Migo Support will be told it was a false alarm. They may still contact you to make sure you are safe."
                    confirmLabel="Yes, I'm safe"
                    cancelLabel="Keep the SOS on"
                    busy={busy}
                    onConfirm={safe}
                    onCancel={() => setConfirmSafe(false)}
                />
            </div>
        );
    }

    const holding = progress > 0;

    return (
        <>
            <button
                type="button"
                disabled={busy}
                aria-label="SOS. Hold for two seconds to send an alert to Migo Support."
                aria-describedby={`sos-hint-${bookingId}`}
                onPointerDown={begin}
                onPointerUp={() => {
                    if (progress > 0 && progress < 1) setHint(true);
                    cancel();
                }}
                onPointerLeave={cancel}
                onPointerCancel={cancel}
                onContextMenu={(e) => e.preventDefault()}
                onKeyDown={(e) => {
                    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                        e.preventDefault();
                        begin();
                    }
                }}
                onKeyUp={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                        if (progress > 0 && progress < 1) setHint(true);
                        cancel();
                    }
                }}
                onBlur={cancel}
                className={`relative inline-flex touch-none items-center gap-2 overflow-hidden rounded-md border-2 border-m-red font-bold text-m-redtext transition select-none hover:bg-m-red/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m-red disabled:opacity-60 ${
                    isRider && !compact
                        ? 'px-5 py-3 text-base'
                        : compact
                          ? 'px-4 py-2.5 text-sm'
                          : 'px-4 py-2 text-sm'
                }`}
            >
                <span
                    aria-hidden
                    className="absolute inset-y-0 left-0 bg-m-red/30"
                    style={{ width: `${progress * 100}%` }}
                />
                <ShieldAlert className="relative size-4" aria-hidden />
                <span className="relative">
                    {busy
                        ? 'Sending…'
                        : holding
                          ? 'Keep holding…'
                          : 'Hold 2 sec for SOS'}
                </span>
            </button>
            <span id={`sos-hint-${bookingId}`} className="sr-only">
                Press and hold for two seconds. In immediate danger, call 911
                first.
            </span>
            {hint && (
                <p className="w-full text-sm text-m-muted" role="status">
                    Keep holding for 2 seconds to send the SOS. If you are in
                    immediate danger, call 911 first.
                </p>
            )}
            {error && (
                <p className="w-full text-sm text-m-redtext" role="alert">
                    {error}
                </p>
            )}
        </>
    );
}