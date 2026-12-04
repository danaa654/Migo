import { Link, usePage } from '@inertiajs/react';
import { BellRing, ShieldAlert, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { usePolling } from '@/hooks/use-polling';
import { setSosFeed, useSosFeed, type SosFeed } from '@/lib/sos-feed';

const PREF = 'migo.sos.sound';
const TITLE_MARK = '🚨 SOS · ';

const readPref = () => {
    try {
        return localStorage.getItem(PREF) !== 'off';
    } catch {
        return true;
    }
};

type AudioCtor = typeof AudioContext;

/** Two-tone alarm (high, then low). Square waves are loud and cut through office noise without being painful. */
function playTones(c: AudioContext) {
    const t = c.currentTime;
    [
        [880, 0],
        [660, 0.24],
    ].forEach(([freq, delay]) => {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = 'square';
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, t + delay);
        g.gain.exponentialRampToValueAtTime(0.25, t + delay + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + delay + 0.22);
        o.connect(g).connect(c.destination);
        o.start(t + delay);
        o.stop(t + delay + 0.24);
    });
}

/**
 * Staff SOS alarm, mounted once in the admin layout for staff who have the Support Center (Administrator, Support Staff).
 *  - polls /admin/sos/feed every 5 seconds;
 *  - while an SOS is UNCLAIMED (nobody has started investigating it), shows a red bar on every admin page, flashes the
 *    browser tab title and beeps every ~1.6 seconds;
 *  - the beep stops when a staff member starts investigating (the server marks it claimed, for everyone), when this staff
 *    member opens that incident, or when they press "Mute 5 min";
 *  - browsers refuse sound until the page has been clicked once, so after a fresh load the bar says "click anywhere".
 * Sound can be turned off with the small switch at the bottom right (remembered in this browser).
 */
export default function SosAlarm() {
    const { url } = usePage();
    const feed = useSosFeed(null);
    const [soundOn, setSoundOn] = useState(true);
    const [blocked, setBlocked] = useState(false);
    const [muted, setMuted] = useState(false);
    const ctx = useRef<AudioContext | null>(null);

    const audio = () => {
        if (!ctx.current) {
            const C: AudioCtor | undefined =
                window.AudioContext ??
                (window as unknown as { webkitAudioContext?: AudioCtor })
                    .webkitAudioContext;
            if (!C) return null;
            ctx.current = new C();
        }

        return ctx.current;
    };

    useEffect(() => setSoundOn(readPref()), []);

    // Poll the live list. Never paused: an SOS must reach staff even when this tab is in the background.
    // One request at a time, and it backs off (at most 15 s) if the server is slow or failing.
    usePolling(
        async () => {
            try {
                const r = await fetch('/admin/sos/feed', {
                    credentials: 'same-origin',
                    headers: { Accept: 'application/json' },
                });

                if (!r.ok) return false;

                setSosFeed((await r.json()) as SosFeed);

                return true;
            } catch {
                /* the next poll will retry */

                return false;
            }
        },
        5000,
        { pauseWhenHidden: false, maxBackoffMs: 15_000 },
    );

    // The first click or key press anywhere unlocks sound (browser rule).
    useEffect(() => {
        const unlock = () => {
            const c = audio();
            if (c) void c.resume().then(() => setBlocked(false));
        };
        window.addEventListener('pointerdown', unlock, { once: true });
        window.addEventListener('keydown', unlock, { once: true });

        return () => {
            window.removeEventListener('pointerdown', unlock);
            window.removeEventListener('keydown', unlock);
        };
    }, []);

    // Alerts that still need a first responder and that this staff member is not already looking at.
    const attention = (feed?.alerts ?? []).filter(
        (a) => !a.false_alarm && !a.claimed && !url.includes(a.id),
    );
    const ringing = soundOn && !muted && attention.length > 0;

    useEffect(() => {
        if (!ringing) return;
        const play = () => {
            const c = audio();
            if (!c) return;
            if (c.state !== 'running') void c.resume();
            if (c.state !== 'running') {
                setBlocked(true);

                return;
            }
            setBlocked(false);
            playTones(c);
        };
        play();
        const t = setInterval(play, 1600);

        return () => clearInterval(t);
    }, [ringing]);

    // Flash the tab title so the alert is noticed from another tab.
    useEffect(() => {
        if (attention.length === 0) return;
        const t = setInterval(() => {
            document.title = document.title.startsWith(TITLE_MARK)
                ? document.title.slice(TITLE_MARK.length)
                : TITLE_MARK + document.title;
        }, 1000);

        return () => {
            clearInterval(t);
            if (document.title.startsWith(TITLE_MARK))
                document.title = document.title.slice(TITLE_MARK.length);
        };
    }, [attention.length]);

    const toggleSound = () => {
        const next = !soundOn;
        setSoundOn(next);
        try {
            localStorage.setItem(PREF, next ? 'on' : 'off');
        } catch {
            /* private mode: the choice just is not remembered */
        }
        if (next) {
            const c = audio();
            if (c) {
                void c.resume().then(() => {
                    setBlocked(false);
                    playTones(c); // short test beep so staff know it works
                });
            }
        }
    };

    const mute = () => {
        setMuted(true);
        setTimeout(() => setMuted(false), 5 * 60 * 1000);
    };

    const first = attention[0];

    return (
        <>
            {first && (
                <div
                    role="alert"
                    className="fixed inset-x-0 top-0 z-[70] flex flex-wrap items-center justify-center gap-x-4 gap-y-2 bg-m-red px-4 py-3 text-white shadow-lg"
                >
                    <span className="flex items-center gap-2 text-sm font-bold">
                        <ShieldAlert
                            className="size-5 animate-pulse"
                            aria-hidden
                        />
                        SOS ALERT:{' '}
                        {attention.length === 1
                            ? `${first.passenger_name} (${first.initiator}) needs help`
                            : `${attention.length} people need help`}
                    </span>
                    <span className="flex flex-wrap items-center gap-2">
                        <Link
                            href={`/admin/complaints/${first.id}`}
                            className="rounded-md bg-white px-3 py-1.5 text-sm font-bold text-m-redtext transition hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        >
                            Respond now
                        </Link>
                        {soundOn && ringing && (
                            <button
                                type="button"
                                onClick={mute}
                                className="rounded-md border border-white/70 px-3 py-1.5 text-sm font-semibold transition hover:bg-white/15"
                            >
                                Mute 5 min
                            </button>
                        )}
                    </span>
                    {soundOn && blocked && (
                        <span className="w-full text-center text-xs text-white/90">
                            Your browser is blocking the alarm sound. Click
                            anywhere on this page to turn it on.
                        </span>
                    )}
                    {muted && (
                        <span className="w-full text-center text-xs text-white/90">
                            Alarm muted for 5 minutes. The alert stays until
                            someone starts investigating it.
                        </span>
                    )}
                </div>
            )}

            <button
                type="button"
                onClick={toggleSound}
                aria-pressed={soundOn}
                title="Beep when a passenger presses SOS"
                className="fixed right-4 bottom-4 z-40 inline-flex items-center gap-2 rounded-full border border-m-line bg-m-card px-3 py-2 text-xs font-semibold text-m-body shadow-md transition hover:bg-m-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m-accent"
            >
                {soundOn ? (
                    <Volume2 className="size-4 text-m-green" aria-hidden />
                ) : (
                    <VolumeX className="size-4 text-m-muted" aria-hidden />
                )}
                <BellRing className="size-3.5 text-m-redtext" aria-hidden />
                SOS alarm {soundOn ? 'on' : 'off'}
            </button>
        </>
    );
}