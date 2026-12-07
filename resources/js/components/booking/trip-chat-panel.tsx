import { Loader2, Lock, MessageCircle, Send, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePolling } from '@/hooks/use-polling';
import { postJson } from '@/lib/post-json';

type Message = {
    id: number;
    mine: boolean;
    sender: 'passenger' | 'rider';
    body: string;
    quick: boolean;
    read: boolean;
    created_at: string | null;
};
type Thread = {
    open: boolean;
    messages: Message[];
    quick_replies: { key: string; text: string }[];
    unread: number;
    max_length: number;
};

const time = (iso: string | null) =>
    iso
        ? new Date(iso).toLocaleTimeString([], {
              hour: 'numeric',
              minute: '2-digit',
          })
        : '';

/**
 * Floating trip chat (Messenger style) for one trip: a round button at the bottom-right that opens a chat window.
 * Used on the passenger ride page and on the rider's active booking.
 * `baseUrl` is the chat endpoint for this side (passenger: /customer/ride/{id}/chat, rider: /biker/dispatch/bookings/{id}/chat).
 * The server decides whether the chat is open (trip assigned / arrived / in progress) and counts the unread messages;
 * this component only shows them. It polls every 3 seconds, also while collapsed, so the unread badge stays current.
 * Messages count as read only while the window is open.
 */
export default function TripChatPanel({
    baseUrl,
    otherLabel,
}: {
    baseUrl: string;
    otherLabel: string;
}) {
    const [expanded, setExpanded] = useState(false);
    const [thread, setThread] = useState<Thread | null>(null);
    const [messages, setMessages] = useState<Message[]>([]);
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const lastId = useRef(0);
    const box = useRef<HTMLDivElement>(null);

    const load = useCallback(async () => {
        try {
            const r = await fetch(
                `${baseUrl}?after=${lastId.current}${expanded ? '&seen=1' : ''}`,
                {
                    credentials: 'same-origin',
                    headers: { Accept: 'application/json' },
                },
            );
            if (!r.ok) return false;
            const data = (await r.json()) as Thread;
            setThread(data);
            if (data.messages.length) {
                lastId.current = data.messages[data.messages.length - 1].id;
                setMessages((prev) => {
                    const seen = new Set(prev.map((m) => m.id));

                    return [
                        ...prev,
                        ...data.messages.filter((m) => !seen.has(m.id)),
                    ];
                });
            }

            return true;
        } catch {
            /* the next poll will retry */

            return false;
        }
    }, [baseUrl, expanded]);

    // Open chat: every 3 s. Collapsed (only the unread badge needs updating): every 10 s. Paused while the screen is hidden.
    usePolling(load, expanded ? 3000 : 10_000);

    useEffect(() => {
        if (expanded) box.current?.scrollTo({ top: box.current.scrollHeight });
    }, [messages.length, expanded]);

    useEffect(() => {
        if (!expanded) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setExpanded(false);
        };
        document.addEventListener('keydown', onKey);

        return () => document.removeEventListener('keydown', onKey);
    }, [expanded]);

    const send = async (payload: { body?: string; quick?: string }) => {
        if (busy) return;
        setBusy(true);
        setError(null);
        const r = await postJson<{ sent?: Message }>(baseUrl, payload);
        if (r.ok) {
            setText('');
            await load();
        } else {
            setError(r.message);
        }
        setBusy(false);
    };

    const open = thread?.open ?? true;
    const unread = expanded ? 0 : (thread?.unread ?? 0);

    // Render on <body>: a parent with filter / mask / transform (like the rider's ticket card) would trap and clip a fixed element.
    if (typeof document === 'undefined') return null;

    if (!expanded)
        return createPortal(
            <button
                type="button"
                onClick={() => setExpanded(true)}
                aria-label={
                    unread > 0
                        ? `Open chat, ${unread} unread message${unread > 1 ? 's' : ''}`
                        : 'Open chat'
                }
                className="fixed right-4 bottom-4 z-[1100] flex size-14 items-center justify-center rounded-full bg-m-forest text-white shadow-lg transition hover:bg-m-forest-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m-accent"
            >
                <MessageCircle className="size-6" aria-hidden />
                {unread > 0 && (
                    <span className="absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full bg-[#DC2626] px-1 text-xs font-bold text-white ring-2 ring-white">
                        {unread > 9 ? '9+' : unread}
                    </span>
                )}
            </button>,
            document.body,
        );

    return createPortal(
        <section
            aria-label="Trip chat"
            className="fixed inset-x-0 bottom-0 z-[1100] flex h-[75dvh] flex-col rounded-t-2xl border border-m-line bg-m-card shadow-2xl sm:inset-x-auto sm:right-4 sm:bottom-4 sm:h-[30rem] sm:w-[22rem] sm:rounded-2xl"
        >
            <header className="flex items-center gap-2 rounded-t-2xl bg-m-forest px-4 py-3 text-white">
                <MessageCircle className="size-4 shrink-0" aria-hidden />
                <h3 className="min-w-0 flex-1 truncate text-sm font-semibold">
                    Chat with {otherLabel}
                </h3>
                {!open && (
                    <span className="inline-flex items-center gap-1 text-xs text-white/80">
                        <Lock className="size-3" aria-hidden /> Closed
                    </span>
                )}
                <button
                    type="button"
                    onClick={() => setExpanded(false)}
                    aria-label="Close chat"
                    className="rounded p-1 transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
                >
                    <X className="size-4" aria-hidden />
                </button>
            </header>

            <div
                ref={box}
                className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3"
                aria-live="polite"
            >
                {!thread && (
                    <p className="flex items-center gap-2 text-sm text-m-muted">
                        <Loader2 className="size-4 animate-spin" aria-hidden />{' '}
                        Loading chat…
                    </p>
                )}
                {thread && messages.length === 0 && (
                    <p className="text-sm text-m-muted">
                        No messages yet. Say hi or tap a quick reply below.
                    </p>
                )}
                {messages.map((m) => (
                    <div
                        key={m.id}
                        className={`flex ${m.mine ? 'justify-end' : 'justify-start'}`}
                    >
                        <div
                            className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm break-words whitespace-pre-line ${
                                m.mine
                                    ? 'bg-m-forest text-white'
                                    : 'bg-m-mint text-m-ink'
                            }`}
                        >
                            {m.body}
                            <span
                                className={`mt-1 block text-[10px] ${m.mine ? 'text-white/70' : 'text-m-muted'}`}
                            >
                                {time(m.created_at)}
                            </span>
                        </div>
                    </div>
                ))}
            </div>

            {open ? (
                <div className="space-y-2 border-t border-m-line p-3">
                    <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        {(thread?.quick_replies ?? []).map((q) => (
                            <button
                                key={q.key}
                                type="button"
                                disabled={busy}
                                onClick={() => send({ quick: q.key })}
                                className="shrink-0 rounded-full border border-m-accent px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-m-accent transition hover:bg-m-forest/5 disabled:opacity-60"
                            >
                                {q.text}
                            </button>
                        ))}
                    </div>
                    <form
                        className="flex gap-2"
                        onSubmit={(e) => {
                            e.preventDefault();
                            if (text.trim()) void send({ body: text });
                        }}
                    >
                        <input
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            maxLength={thread?.max_length ?? 500}
                            placeholder="Type a message…"
                            aria-label="Type a message"
                            className="min-w-0 flex-1 rounded-full border border-m-line bg-m-card px-4 py-2 text-sm text-m-ink"
                        />
                        <button
                            type="submit"
                            disabled={busy || !text.trim()}
                            aria-label="Send message"
                            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-m-forest text-white transition hover:bg-m-forest-hover disabled:opacity-60"
                        >
                            <Send className="size-4" aria-hidden />
                        </button>
                    </form>
                    {error && (
                        <p role="alert" className="text-xs text-m-redtext">
                            {error}
                        </p>
                    )}
                    <p className="text-[11px] text-m-muted">
                        Chats are saved and can be read by Migo Support if a
                        report is filed about this trip.
                    </p>
                </div>
            ) : (
                <p className="border-t border-m-line px-4 py-3 text-xs text-m-muted">
                    This chat is locked because the trip is no longer active.
                </p>
            )}
        </section>,
        document.body,
    );
}