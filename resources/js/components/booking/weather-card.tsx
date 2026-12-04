import {
    Cloud,
    CloudDrizzle,
    CloudFog,
    CloudLightning,
    CloudRain,
    CloudSnow,
    CloudSun,
    CloudMoon,
    Droplets,
    Moon,
    Sun,
    Wind,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

type Hour = {
    time: string;
    temp: number;
    rain: number;
    wind: number;
    code: number;
};
type Day = {
    date: string;
    code: number;
    max: number;
    min: number;
    rain: number;
};
type Weather = {
    location: string;
    current: {
        temp: number;
        humidity: number;
        wind: number;
        rain: number;
        code: number;
        isDay: boolean;
    };
    hourly: Hour[];
    daily: Day[];
    source: string;
    label: string;
};

type Tab = 'temp' | 'rain' | 'wind';

/** WMO weather code -> label, icon and colour. */
function describe(
    code: number,
    isDay = true,
): { label: string; Icon: LucideIcon; tone: string } {
    if (code === 0)
        return isDay
            ? { label: 'Sunny', Icon: Sun, tone: 'text-amber-500' }
            : { label: 'Clear', Icon: Moon, tone: 'text-indigo-400' };
    if (code <= 2)
        return {
            label: 'Partly cloudy',
            Icon: isDay ? CloudSun : CloudMoon,
            tone: 'text-amber-500',
        };
    if (code === 3)
        return { label: 'Cloudy', Icon: Cloud, tone: 'text-slate-400' };
    if (code <= 48)
        return { label: 'Foggy', Icon: CloudFog, tone: 'text-slate-400' };
    if (code <= 57)
        return { label: 'Drizzle', Icon: CloudDrizzle, tone: 'text-sky-500' };
    if (code <= 65)
        return {
            label: code >= 63 ? 'Rain' : 'Light rain',
            Icon: CloudRain,
            tone: 'text-sky-500',
        };
    if (code <= 77)
        return { label: 'Snow', Icon: CloudSnow, tone: 'text-sky-300' };
    if (code <= 82)
        return {
            label: code === 82 ? 'Violent rain showers' : 'Rain showers',
            Icon: CloudRain,
            tone: 'text-sky-500',
        };
    if (code <= 86)
        return { label: 'Snow showers', Icon: CloudSnow, tone: 'text-sky-300' };
    if (code === 95)
        return {
            label: 'Thunderstorms',
            Icon: CloudLightning,
            tone: 'text-amber-500',
        };
    return {
        label: 'Heavy thunderstorms',
        Icon: CloudLightning,
        tone: 'text-amber-500',
    };
}

const hourLabel = (iso: string) =>
    new Date(iso).toLocaleTimeString('en-PH', {
        hour: 'numeric',
        hour12: true,
    });
const dayLabel = (iso: string, i: number) =>
    i === 0
        ? 'Today'
        : new Date(iso + 'T00:00:00').toLocaleDateString('en-PH', {
              weekday: 'short',
          });

const TABS: { id: Tab; label: string }[] = [
    { id: 'temp', label: 'Temperature' },
    { id: 'rain', label: 'Precipitation' },
    { id: 'wind', label: 'Wind' },
];

/** One forecast request shared by the header chip and the card (cached for 5 minutes per page load). */
let shared: { at: number; promise: Promise<Weather | null> } | null = null;
function loadWeather(): Promise<Weather | null> {
    if (!shared || Date.now() - shared.at > 5 * 60_000) {
        const promise = fetch('/weather', {
            headers: { Accept: 'application/json' },
        })
            .then((r) => (r.ok ? r.json() : null))
            .then((j) => (j?.weather as Weather | undefined) ?? null)
            .catch(() => null);
        shared = { at: Date.now(), promise };
        promise.then((w) => {
            if (!w) shared = null; // a failed call is retried next time
        });
    }
    return shared.promise;
}

function useWeather() {
    const [data, setData] = useState<Weather | null>(null);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        let alive = true;
        loadWeather().then((w) => alive && (w ? setData(w) : setFailed(true)));
        return () => {
            alive = false;
        };
    }, []);
    return { data, failed };
}

const THEMES = {
    m: {
        card: 'border-m-line bg-m-card',
        skeleton: 'bg-m-page2',
        ink: 'text-m-ink',
        muted: 'text-m-muted',
        line: 'border-m-line',
        activeTab: 'border-m-accent text-m-ink',
        idleTab: 'border-transparent text-m-muted hover:text-m-ink',
        bar: 'bg-m-accent/30',
        track: 'bg-m-page2/60',
        today: 'bg-m-mint/60',
    },
    b: {
        card: 'border-[var(--b-line)] bg-[var(--b-card)]',
        skeleton: 'bg-[var(--b-mint)]/40',
        ink: 'text-[var(--b-ink)]',
        muted: 'text-[var(--b-muted)]',
        line: 'border-[var(--b-line)]',
        activeTab: 'border-[var(--b-forest)] text-[var(--b-ink)]',
        idleTab:
            'border-transparent text-[var(--b-muted)] hover:text-[var(--b-ink)]',
        bar: 'bg-[var(--b-forest)]/30',
        track: 'bg-[var(--b-mint)]/40',
        today: 'bg-[var(--b-mint)]/60',
    },
} as const;

/**
 * Weather card shared by every portal (customer, rider, admin, support). Loads after the page so a slow forecast never
 * delays the dashboard, and hides itself if the forecast cannot be loaded.
 * `theme="b"` is for the rider portal (--b-* colours); the default `m` fits the customer and admin portals.
 */
export default function WeatherCard({ theme = 'm' }: { theme?: 'm' | 'b' }) {
    const c = THEMES[theme];
    const { data, failed } = useWeather();
    const [tab, setTab] = useState<Tab>('temp');

    if (failed) return null;

    const shell = `rounded-xl border p-3 shadow-sm ${c.card}`;

    if (!data) {
        return (
            <section
                className={shell}
                aria-busy="true"
                aria-label="Weather forecast loading"
            >
                <div
                    className={`h-16 animate-pulse rounded-lg ${c.skeleton}`}
                />
            </section>
        );
    }

    const { current, hourly, daily } = data;
    const now = describe(current.code, current.isDay);
    const value = (h: Hour) =>
        tab === 'temp' ? h.temp : tab === 'rain' ? h.rain : h.wind;
    const unit = tab === 'temp' ? '°' : tab === 'rain' ? '%' : '';
    const vals = hourly.map(value);
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const pct = (v: number) =>
        hi === lo ? 55 : 25 + ((v - lo) / (hi - lo)) * 60;
    // Phones: the hourly and daily rows scroll sideways instead of wrapping. From sm up they become even grids.
    const scroller =
        'flex gap-1 overflow-x-auto pb-1 [scrollbar-width:thin] sm:grid sm:overflow-visible sm:pb-0';

    return (
        <section className={shell} aria-labelledby="portal-weather">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <div className="flex min-w-0 items-center gap-2.5">
                    <now.Icon
                        className={`size-9 shrink-0 ${now.tone}`}
                        aria-hidden
                    />
                    <p
                        className={`text-2xl leading-none font-extrabold ${c.ink}`}
                    >
                        {current.temp}
                        <span className={`text-sm font-semibold ${c.muted}`}>
                            °C
                        </span>
                    </p>
                    <dl
                        className={`flex flex-wrap gap-x-3 text-[11px] leading-snug ${c.muted} sm:block`}
                    >
                        <div className="flex items-center gap-1">
                            <Droplets className="size-3" aria-hidden /> Rain:{' '}
                            {current.rain}%
                        </div>
                        <div>Humidity: {current.humidity}%</div>
                        <div className="flex items-center gap-1">
                            <Wind className="size-3" aria-hidden />{' '}
                            {current.wind} km/h
                        </div>
                    </dl>
                </div>
                <div className="sm:text-right">
                    <h2
                        id="portal-weather"
                        className={`text-sm leading-tight font-bold ${c.ink}`}
                    >
                        Weather
                    </h2>
                    <p className={`text-[11px] ${c.muted}`}>{data.location}</p>
                    <p className={`text-xs font-semibold ${c.ink}`}>
                        {now.label}
                    </p>
                </div>
            </div>

            <div
                role="tablist"
                className={`mt-2 flex gap-3 border-b text-xs ${c.line}`}
            >
                {TABS.map((x) => (
                    <button
                        key={x.id}
                        role="tab"
                        aria-selected={tab === x.id}
                        onClick={() => setTab(x.id)}
                        className={`-mb-px border-b-2 px-0.5 pb-1 font-semibold transition ${tab === x.id ? c.activeTab : c.idleTab}`}
                    >
                        {x.label}
                    </button>
                ))}
            </div>

            <ol className={`mt-2 ${scroller} sm:grid-cols-8`}>
                {hourly.map((h) => (
                    <li
                        key={h.time}
                        className="flex min-w-[3.25rem] flex-1 flex-col items-center gap-0.5 text-center sm:min-w-0"
                    >
                        <span className={`text-[11px] font-semibold ${c.ink}`}>
                            {value(h)}
                            {unit}
                        </span>
                        <div
                            className={`flex h-8 w-full items-end justify-center rounded ${c.track}`}
                        >
                            <div
                                className={`w-full rounded ${c.bar}`}
                                style={{ height: `${pct(value(h))}%` }}
                                aria-hidden
                            />
                        </div>
                        <span className={`text-[10px] ${c.muted}`}>
                            {hourLabel(h.time)}
                        </span>
                    </li>
                ))}
            </ol>

            <ul className={`mt-1.5 ${scroller} sm:grid-cols-7`}>
                {daily.map((d, i) => {
                    const w = describe(d.code);
                    return (
                        <li
                            key={d.date}
                            className={`flex min-w-[3.5rem] flex-1 flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-center sm:min-w-0 ${i === 0 ? c.today : ''}`}
                            title={`${w.label} · ${d.rain}% chance of rain`}
                        >
                            <span
                                className={`text-[11px] font-semibold ${c.ink}`}
                            >
                                {dayLabel(d.date, i)}
                            </span>
                            <w.Icon
                                className={`size-5 ${w.tone}`}
                                aria-hidden
                            />
                            <span className={`text-[11px] ${c.ink}`}>
                                {d.max}°{' '}
                                <span className={c.muted}>{d.min}°</span>
                            </span>
                        </li>
                    );
                })}
            </ul>

            <p className={`mt-1 text-[10px] ${c.muted}`}>
                {data.label} · {data.source}
            </p>
        </section>
    );
}

/**
 * Today's weather for the page header: icon, temperature and condition. Small screens show icon + temperature only.
 * Renders nothing if the forecast is unavailable, so the header never shows an error.
 */
export function WeatherChip({
    theme = 'm',
    pill = false,
}: {
    theme?: 'm' | 'b';
    pill?: boolean;
}) {
    const c = THEMES[theme];
    const { data, failed } = useWeather();
    if (failed) return null;
    if (!data)
        return (
            <span
                className={`h-5 ${pill ? 'w-24' : 'w-14'} animate-pulse rounded-md ${c.skeleton}`}
                aria-hidden
            />
        );

    const { current, daily } = data;
    const w = describe(current.code, current.isDay);
    const today = daily[0];
    const hint = `${data.location}: ${w.label}, ${current.temp}°C now${today ? ` (high ${today.max}°, low ${today.min}°)` : ''}. ${data.label}`;

    // `pill` is the welcome-banner version: a rounded badge that always shows the condition.
    const box = pill
        ? `rounded-full border px-3 py-1.5 shadow-sm backdrop-blur ${c.card}/80`
        : '';

    return (
        <span
            className={`flex items-center gap-1.5 text-xs font-semibold ${c.ink} ${box}`}
            title={hint}
            aria-label={hint}
        >
            <w.Icon className={`size-5 shrink-0 ${w.tone}`} aria-hidden />
            <span>{current.temp}°C</span>
            <span
                className={`font-medium ${pill ? '' : 'hidden md:inline'} ${c.muted}`}
            >
                {w.label}
            </span>
        </span>
    );
}

/** WMO codes that mean rain, drizzle, showers or a thunderstorm. */
const isRainy = (code: number) =>
    (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;

const RAIN_CSS = `
@keyframes mw-fall { 0% { transform: translateY(-30px); opacity: 0 } 12% { opacity: .75 } 100% { transform: translateY(260px); opacity: .1 } }
@keyframes mw-flash { 0%, 62%, 100% { opacity: 0 } 63% { opacity: .55 } 64% { opacity: .08 } 65% { opacity: .5 } 68% { opacity: 0 } }
.mw-rain { position: absolute; inset: 0; overflow: hidden; pointer-events: none; border-radius: inherit; }
.mw-drop { position: absolute; top: 0; width: 1.5px; border-radius: 1px; opacity: 0;
  background: linear-gradient(to bottom, rgba(59,130,246,0), rgba(59,130,246,.65)); transform: rotate(8deg);
  animation: mw-fall linear infinite; }
.mw-flash { position: absolute; inset: 0; background: #fff; opacity: 0; animation: mw-flash 7s linear infinite; }
.mw-storm { position: absolute; inset: 0; background: rgba(15, 23, 42, .28); animation: mw-gloom 9s ease-in-out infinite; }
.mw-bolt { position: absolute; top: -4%; height: 112%; width: auto; opacity: 0; color: #fff;
  filter: drop-shadow(0 0 6px rgba(255,255,255,.95)) drop-shadow(0 0 16px rgba(147,197,253,.9));
  animation: mw-bolt 7s linear infinite; }
@keyframes mw-gloom { 0%, 100% { opacity: .75 } 50% { opacity: 1 } }
@keyframes mw-bolt { 0%, 62%, 100% { opacity: 0 } 63% { opacity: 1 } 64% { opacity: .15 } 65% { opacity: 1 } 67% { opacity: .5 } 69% { opacity: 0 } }
.mw-shake { animation: mw-shake 7s linear infinite; }
@keyframes mw-shake { 0%, 62%, 100% { transform: none } 63% { transform: translate(1px, -1px) } 65% { transform: translate(-1px, 1px) } 67% { transform: none } }
@media (prefers-reduced-motion: reduce) { .mw-rain { display: none } }
`;

/** A jagged lightning bolt that flickers once per storm cycle (each bolt has its own delay so they strike alternately). */
function Bolt({ left, delay }: { left: string; delay: string }) {
    return (
        <svg
            className="mw-bolt"
            style={{ left, animationDelay: delay }}
            viewBox="0 0 40 120"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
            strokeLinecap="round"
            aria-hidden
        >
            <path d="M24 0 L14 30 L22 32 L8 62 L17 64 L4 98 M14 30 L30 44 M22 32 L12 48 M8 62 L26 78" />
        </svg>
    );
}

/**
 * Falling-rain animation for a welcome banner. Shows only while the current weather is rainy: light for drizzle,
 * heavier for rain and showers, and a full thunderstorm (darker sky, heavy rain, lightning bolts and flashes) for thunder codes. Never intercepts clicks and is hidden
 * for people who prefer reduced motion. Put it inside a `relative overflow-hidden` banner, before the banner content.
 */
export function RainOverlay() {
    const { data } = useWeather();
    const code = data?.current.code ?? -1;
    const rainy = isRainy(code);
    const storm = code >= 95;
    const count = storm
        ? 120
        : code === 65 || code === 82
          ? 70
          : code >= 61
            ? 48
            : 28;
    const drops = useMemo(
        () =>
            Array.from({ length: count }, (_, i) => ({
                left: ((i * 37) % 100) + ((i * 13) % 7) / 10,
                delay: -((i * 29) % 17) / 10,
                duration: 0.7 + ((i * 11) % 6) / 10,
                height: 10 + ((i * 7) % 12),
            })),
        [count],
    );

    if (!rainy) return null;

    return (
        <div className="mw-rain" aria-hidden>
            <style>{RAIN_CSS}</style>
            {drops.map((d, i) => (
                <span
                    key={i}
                    className="mw-drop"
                    style={{
                        left: `${d.left}%`,
                        height: d.height,
                        animationDelay: `${d.delay}s`,
                        animationDuration: `${d.duration}s`,
                    }}
                />
            ))}
            {storm && (
                <>
                    <div className="mw-storm" />
                    <Bolt left="62%" delay="0s" />
                    <Bolt left="26%" delay="-3.4s" />
                    <div className="mw-flash" />
                </>
            )}
        </div>
    );
}
