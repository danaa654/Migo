import {
    Check,
    Copy,
    Eye,
    Loader2,
    MessageSquare,
    Share2,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useClipboard } from '@/hooks/use-clipboard';
import { postJson } from '@/lib/post-json';

type Share = {
    url: string;
    expires_at: string;
    views: number;
    last_viewed_at: string | null;
};

const SHARE_TEXT =
    'Sundan mo ang byahe ko sa Migo nang live. Buksan lang ang link, hindi na kailangan ng account:';

const btn =
    'inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition disabled:opacity-60';

/** "just now", "5 min ago", "2 h ago" */
function ago(iso: string | null): string {
    if (!iso) return '';
    const seconds = Math.max(
        0,
        Math.round((Date.now() - new Date(iso).getTime()) / 1000),
    );
    if (seconds < 60) return 'just now';
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `${minutes} min ago`;

    return `${Math.round(minutes / 60)} h ago`;
}

/**
 * "Share your trip" card shown on the ride page while a rider is on the way or the trip is running.
 * It creates a read-only tracking link (no account needed to open it) and lets the passenger send it
 * through the phone's share sheet (Messenger, Viber, SMS, ...), copy it, or stop sharing.
 */
export default function ShareTripPanel({ bookingId }: { bookingId: string }) {
    const [share, setShare] = useState<Share | null>(null);
    const [busy, setBusy] = useState(false);
    const [note, setNote] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [, copy] = useClipboard();
    const field = useRef<HTMLInputElement>(null);
    const base = `/customer/bookings/${bookingId}/share`;
    const sharing = share !== null;

    const refresh = useCallback(async () => {
        try {
            const r = await fetch(base, {
                credentials: 'same-origin',
                headers: { Accept: 'application/json' },
            });
            if (r.ok)
                setShare(((await r.json()) as { share: Share | null }).share);
        } catch {
            /* keep what is on screen; the next refresh tries again */
        }
    }, [base]);

    // Load the current state once (the page may have been reloaded while sharing was already on).
    useEffect(() => {
        void refresh();
    }, [refresh]);

    // While sharing, refresh now and then so "Opened N times" stays current.
    useEffect(() => {
        if (!sharing) return;
        const t = setInterval(refresh, 15000);

        return () => clearInterval(t);
    }, [sharing, refresh]);

    const start = async () => {
        setBusy(true);
        setNote(null);
        const r = await postJson<{ share: Share }>(base, {});
        setBusy(false);
        if (!r.ok) {
            setNote(r.message);

            return;
        }
        setShare(r.data.share);
    };

    const stop = async () => {
        if (
            !window.confirm(
                'Stop sharing? The link will stop working right away.',
            )
        )
            return;
        setBusy(true);
        const r = await postJson(`${base}/stop`, {});
        setBusy(false);
        if (!r.ok) {
            setNote(r.message);

            return;
        }
        setShare(null);
        setNote(null);
    };

    const copyLink = async (url: string) => {
        if (await copy(url)) {
            setCopied(true);
            setNote(null);
            setTimeout(() => setCopied(false), 2000);

            return;
        }
        // Plain-http pages (testing on the local network) have no clipboard API: select the link so it can be copied by hand.
        field.current?.select();
        setNote('Link selected. Press and hold it, then tap Copy.');
    };

    const shareLink = async (url: string) => {
        // Phones open their share sheet here, where Messenger, Viber and SMS are listed. Other browsers copy the link instead.
        if (!('share' in navigator)) return copyLink(url);
        try {
            await navigator.share({
                title: 'Live trip ko sa Migo',
                text: SHARE_TEXT,
                url,
            });
        } catch (e) {
            if ((e as DOMException).name !== 'AbortError') await copyLink(url);
        }
    };

    return (
        <section
            className="rounded-md border border-m-line bg-m-mint p-4"
            aria-label="Share your trip"
        >
            <div className="flex items-start gap-3">
                <Share2
                    className="mt-0.5 size-5 shrink-0 text-m-accent"
                    aria-hidden
                />
                <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-m-ink">
                        Share your trip
                    </h3>
                    <p className="mt-0.5 text-xs text-m-muted">
                        Family or friends can follow your ride live with a
                        link. They don't need a Migo account, and the link stops
                        working when your trip ends.
                    </p>
                </div>
            </div>

            {share ? (
                <div className="mt-3 space-y-3">
                    <input
                        ref={field}
                        readOnly
                        value={share.url}
                        onFocus={(e) => e.currentTarget.select()}
                        aria-label="Tracking link"
                        className="w-full rounded-md border border-m-line bg-m-card px-3 py-2 text-sm text-m-body"
                    />
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => void shareLink(share.url)}
                            className={`${btn} bg-m-forest text-white hover:bg-m-forest-hover`}
                        >
                            <Share2 className="size-4" aria-hidden /> Share
                        </button>
                        <button
                            type="button"
                            onClick={() => void copyLink(share.url)}
                            className={`${btn} border border-m-accent text-m-accent hover:bg-m-forest/5`}
                        >
                            {copied ? (
                                <Check className="size-4" aria-hidden />
                            ) : (
                                <Copy className="size-4" aria-hidden />
                            )}
                            {copied ? 'Copied' : 'Copy link'}
                        </button>
                        <a
                            href={`sms:?&body=${encodeURIComponent(`${SHARE_TEXT} ${share.url}`)}`}
                            className={`${btn} border border-m-accent text-m-accent hover:bg-m-forest/5`}
                        >
                            <MessageSquare className="size-4" aria-hidden />{' '}
                            Text message
                        </a>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => void stop()}
                            className={`${btn} border border-m-line text-m-red hover:bg-m-red/5`}
                        >
                            Stop sharing
                        </button>
                    </div>
                    <p className="flex items-center gap-1.5 text-xs text-m-muted">
                        <Eye className="size-3.5" aria-hidden />
                        {share.views === 0
                            ? 'Not opened yet'
                            : `Opened ${share.views} ${share.views === 1 ? 'time' : 'times'} · last ${ago(share.last_viewed_at)}`}
                    </p>
                </div>
            ) : (
                <button
                    type="button"
                    disabled={busy}
                    onClick={() => void start()}
                    className={`${btn} mt-3 bg-m-forest text-white hover:bg-m-forest-hover`}
                >
                    {busy ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden />
                    ) : (
                        <Share2 className="size-4" aria-hidden />
                    )}
                    Share live trip
                </button>
            )}

            {note && (
                <p role="status" className="mt-3 text-xs text-m-body">
                    {note}
                </p>
            )}
        </section>
    );
}