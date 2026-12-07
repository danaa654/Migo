import { MigoBrand, TopBar, navPill } from '@/components/shared/migo-bar';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    Bell,
    Bike,
    ChevronRight,
    CalendarCheck,
    ClipboardList,
    Clock,
    CloudRain,
    FileText,
    Info,
    Headset,
    KeyRound,
    Mail,
    MapPin,
    MapPinned,
    Menu,
    MessageCircle,
    Share2,
    Send,
    ShieldCheck,
    Siren,
    Star,
    UserPlus,
    UserRound,
    Users,
    X,
    Zap,
    type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

// Placeholder contact address. Replace it with the project's real support email before going live.
const SUPPORT_EMAIL = 'support@migo.example';

// Each nav section is at least one screen tall (screen minus the sticky bar, matching scroll-mt-16) with its content centred,
// so clicking a tab shows that section filling the screen. Padding scales with the screen height.
const FIT_SCREEN: CSSProperties = {
    minHeight: 'calc(100svh - 4rem)',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    paddingTop: 'clamp(1.25rem, 4.5vh, 3.25rem)',
    paddingBottom: 'clamp(1.25rem, 4.5vh, 3.25rem)',
};

// Section backgrounds (optimised WebP in /public/img, 3-35 KB each). Swap a file here to change a section's background.
const SECTION_BG = {
    about: '/img/bg-sunrise-road.webp',
    guide: '/img/bg-city-mint.webp',
    rider: '/img/bg-mint-blobs.webp',
    support: '/img/bg-city-road.webp',
};

// Night versions of the same backgrounds, shown in dark mode (same dimensions as the originals, 12-49 KB each).
const SECTION_BG_DARK = {
    about: '/img/bg-sunrise-road-night.webp',
    guide: '/img/bg-city-mint-night.webp',
    rider: '/img/bg-mint-blobs-night.webp',
    support: '/img/bg-city-road-night.webp',
};

// Logo files in /public: favi.png (square icon) and welcome-logo.jpg (MIGO wordmark with the tagline).
const ICON = '/favi.png';
const WELCOME_LOGO = '/welcome-logo.jpg';
// Hero background in /public.
const HERO_BG = '/background.png';
// Dark mode uses its own artwork (public/bgD.png) instead of dimming the light one.
const HERO_BG_DARK = '/bgD.png';
// Optional: transparent PNG of the rider on the motorcycle. Put it in /public as rider.png. Hidden automatically if missing.
const HERO_RIDER = '/rider.png';

const links = [
    { id: 'home', label: 'Home' },
    { id: 'about', label: 'About' },
    { id: 'services', label: 'Services' },
    { id: 'passenger-guide', label: 'Passenger Guide' },
    { id: 'biker-information', label: 'Rider Information' },
    { id: 'support', label: 'Customer Support' },
];

type Item = { icon: LucideIcon; title: string; text: string };

const audiences: { icon: LucideIcon; title: string; points: string[] }[] = [
    {
        icon: UserRound,
        title: 'For Customers',
        points: [
            'Mag-book ng motorcycle o car ride, o magpadala ng parcel, sa ilang taps lang.',
            'Makita ang estimated fare bago mag-book, at i-track ang rider hanggang makarating.',
            'I-share ang live trip sa pamilya, mag-chat sa rider, at i-rate ang biyahe pagdating.',
        ],
    },
    {
        icon: Bike,
        title: 'For Riders & Drivers',
        points: [
            'Mag-apply online at tapusin ang accreditation: documents, orientation, at vehicle inspection.',
            'Mag-online para makatanggap ng nearby ride at padala requests, tapos i-accept o i-decline ang offers.',
            'May free trial ang mga bagong rider, at subscription plans para tuloy ang pagtanggap ng bookings.',
        ],
    },
    {
        icon: ShieldCheck,
        title: 'For Administrators & Staff',
        points: [
            'I-manage ang rider accreditation at passenger records.',
            'Bantayan ang live bookings at dispatch, at tumugon sa SOS alerts, complaints, at incident reports.',
            'Mag-post ng weather advisories, mag-verify ng road reports, at mag-generate ng reports.',
        ],
    },
];

// Service cards use the illustrations in /public/img (moto.png, cars.png, dala.png).
const serviceCards: {
    key: 'MIGOMOTO' | 'MIGOCARS' | 'MIGODALA';
    prefix: string;
    suffix: string;
    text: string;
    img: string;
    alt: string;
}[] = [
    {
        key: 'MIGOMOTO',
        prefix: 'Migo',
        suffix: 'Moto',
        text: 'Motorcycle ride para sa mabilis na biyahe.',
        img: '/img/moto.png',
        alt: 'MigoMoto rider on a motorcycle',
    },
    {
        key: 'MIGOCARS',
        prefix: 'Migo',
        suffix: 'Cars',
        text: 'Private car para sa mas komportableng biyahe.',
        img: '/img/cars.png',
        alt: 'MigoCars driver in a white car',
    },
    {
        key: 'MIGODALA',
        prefix: 'Migo',
        suffix: 'Dala',
        text: 'Padala ng packages, parcels, at documents.',
        img: '/img/dala.png',
        alt: 'MigoDala parcel on the road',
    },
];

const rideFeatures: { icon: LucideIcon; title: string; text: string; orange?: boolean }[] = [
    {
        icon: MapPinned,
        title: 'Live Tracking',
        text: 'Makita ang rider sa map habang papunta sa iyo at habang nasa biyahe.',
    },
    {
        icon: Share2,
        title: 'Trip Sharing',
        text: 'Magpadala ng tracking link sa pamilya o kaibigan.',
    },
    {
        icon: ShieldCheck,
        title: 'SOS at Safety',
        text: 'May SOS button habang may rider na sa trip mo.',
    },
    {
        icon: Bell,
        title: 'MigoWeather Alert',
        text: 'Alamin ang panahon bago bumiyahe.',
        orange: true,
    },
    {
        icon: MessageCircle,
        title: 'In-app Chat',
        text: 'Makipag-chat sa rider habang aktibo ang trip.',
    },
];

const steps: Item[] = [
    {
        icon: UserPlus,
        title: "Mag-login, walang registration form",
        text: "Mag-sign in gamit ang Google, phone number, o email. May one-time code para sa phone at email. Awtomatikong magagawa ang account mo sa unang login.",
    },
    {
        icon: MapPinned,
        title: "Piliin ang pickup at destination",
        text: "Itakda ang dalawang points sa map at makikita mo agad ang estimated fare, ride man o padala, kasama ang weather check para sa biyahe mo.",
    },
    {
        icon: Bike,
        title: "Ma-match sa rider o driver",
        text: "Ang pinakamalapit na available na accredited rider o driver ang makakatanggap ng request mo. Pwede kang mag-cancel habang hindi pa nagsisimula ang trip.",
    },
    {
        icon: Star,
        title: "Sumakay at mag-rate",
        text: "I-track ang rider live, mag-chat kung kailangan, i-share ang trip sa pamilya, at i-rate ang biyahe pagdating mo.",
    },
];

const bikerInfo: Item[] = [
    {
        icon: FileText,
        title: "Apply online",
        text: "Gumawa ng rider account at i-submit ang details at documents para ma-review.",
    },
    {
        icon: ClipboardList,
        title: "Basic requirements",
        text: "Driver's license, OR/CR ng motorcycle o car, official receipt, at NBI clearance. Magtanong sa Migo office para sa current list.",
    },
    {
        icon: ShieldCheck,
        title: "Accreditation steps",
        text: "Document check in person, orientation, vehicle inspection, at final na pag-grant ng accreditation ng administrator.",
    },
    {
        icon: Clock,
        title: "Free trial at subscription",
        text: "May free trial ang mga bagong accredited rider. Pagkatapos, mag-subscribe sa plan para tuloy ang pagtanggap ng bookings.",
    },
];

const supportTopics: Item[] = [
    {
        icon: CalendarCheck,
        title: "Booking help",
        text: "Hindi sigurado kung paano mag-book ng ride o padala? Gagabayan ka namin step by step.",
    },
    {
        icon: KeyRound,
        title: "Login issues",
        text: "Hindi makapag-sign in? Tutulungan ka naming ayusin ito.",
    },
    {
        icon: ShieldCheck,
        title: "Rider concerns",
        text: "Mga tanong tungkol sa application, accreditation, subscription, o ride at padala requests.",
    },
    {
        icon: Headset,
        title: "Report a concern",
        text: "May concern sa isang trip, padala, o rider/driver? I-report ito sa app o sabihin sa amin.",
    },
];

const focus =
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-m-accent';
const btnPrimary = `inline-flex items-center justify-center gap-2 rounded-full bg-m-forest px-6 py-3 text-sm font-semibold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-m-forest-hover hover:shadow-md active:scale-95 ${focus}`;
const btnOutline = `inline-flex items-center justify-center gap-2 rounded-full border-2 border-m-ink bg-m-card/70 px-6 py-3 text-sm font-semibold text-m-ink transition duration-200 hover:-translate-y-0.5 hover:bg-m-card hover:shadow-md active:scale-95 ${focus}`;
const btnAccent = `inline-flex items-center justify-center gap-2 rounded-full bg-[#F28C28] px-6 py-3 text-sm font-bold text-[#1A2B24] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-[#F59A3F] hover:shadow-md active:scale-95 ${focus}`;

function goTo(id: string) {
    document.getElementById(id)?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'auto'
            : 'smooth',
    });
}

/** Fades and slides content in once when it scrolls into view. */
function Reveal({
    children,
    delay = 0,
    as: Tag = 'div',
    className = '',
}: {
    children: ReactNode;
    delay?: number;
    as?: 'div' | 'li';
    className?: string;
}) {
    const ref = useRef<HTMLElement | null>(null);
    const [shown, setShown] = useState(false);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        if (
            window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
            !('IntersectionObserver' in window)
        ) {
            setShown(true);
            return;
        }
        const obs = new IntersectionObserver(
            ([e]) => {
                if (e.isIntersecting) {
                    setShown(true);
                    obs.disconnect();
                }
            },
            { threshold: 0.15 },
        );
        obs.observe(el);
        return () => obs.disconnect();
    }, []);

    return (
        <Tag
            ref={ref as never}
            style={{ transitionDelay: shown ? `${delay}ms` : '0ms' }}
            className={`transition duration-700 ease-out ${shown ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'} ${className}`}
        >
            {children}
        </Tag>
    );
}

/** Soft wave between two sections. `from` is the section above, `to` the section below. */
function WaveDivider({
    from,
    to,
    flip = false,
}: {
    from: string;
    to: string;
    flip?: boolean;
}) {
    return (
        <div
            aria-hidden
            style={{ backgroundColor: from }}
            className="-mb-px leading-none"
        >
            <svg
                viewBox="0 0 1440 80"
                preserveAspectRatio="none"
                className={`block w-full ${flip ? '[transform:scaleX(-1)]' : ''}`}
                style={{ height: 'clamp(1.25rem, 2.6vw, 2.25rem)' }}
            >
                <path
                    d="M0 40 C 240 90 480 0 720 40 C 960 80 1200 0 1440 40 V80 H0 Z"
                    style={{ fill: to }}
                />
            </svg>
        </div>
    );
}

// ---------- Ride map illustration (decorative, not live tracking) ----------
// The map tile is drawn flat and tilted with one affine matrix. Everything that should stand upright
// (trees, pin, rider, card) is drawn in screen space at projected positions.
const M = { a: 1.1, b: 0.02, c: -0.2, d: 0.7, e: 130, f: 100 };
const proj = ([x, y]: [number, number]): [number, number] => [
    M.a * x + M.c * y + M.e,
    M.b * x + M.d * y + M.f,
];
const n = (v: number) => v.toFixed(1);

const ROUTE_LOCAL: [number, number][] = [
    [70, 240],
    [200, 255],
    [205, 75],
    [330, 70],
];
const R = ROUTE_LOCAL.map(proj);
const ROUTE_D = `M${n(R[0][0])} ${n(R[0][1])} C${n(R[1][0])} ${n(R[1][1])} ${n(R[2][0])} ${n(R[2][1])} ${n(R[3][0])} ${n(R[3][1])}`;
const START = R[0];
const DEST = R[3];

function bezier(t: number): [number, number] {
    const u = 1 - t;
    const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    return [0, 1].map(
        (i) =>
            k[0] * R[0][i] + k[1] * R[1][i] + k[2] * R[2][i] + k[3] * R[3][i],
    ) as [number, number];
}

const TREES: [number, number][] = [
    [40, 50],
    [62, 62],
    [200, 38],
    [125, 172],
    [285, 168],
    [306, 196],
    [356, 140],
    [24, 150],
    [150, 100],
];
const STREETS_MAJOR = { h: [70, 150, 225], v: [90, 170, 250, 330] };
const STREETS_MINOR = { h: [30, 110, 187, 262], v: [50, 130, 210, 290, 360] };
const PARKS: [number, number, number, number][] = [
    [102, 158, 62, 50],
    [256, 148, 72, 58],
    [18, 24, 58, 42],
    [182, 18, 62, 38],
    [20, 232, 58, 40],
];
const SKYLINE: [number, number, number, number][] = [
    [400, 52, 30, 62],
    [434, 24, 38, 92],
    [476, 62, 30, 52],
    [510, 36, 28, 78],
    [542, 70, 24, 44],
];

function useReducedMotion() {
    const [reduced, setReduced] = useState(false);
    useEffect(
        () =>
            setReduced(
                window.matchMedia('(prefers-reduced-motion: reduce)').matches,
            ),
        [],
    );
    return reduced;
}

function Tree({ at }: { at: [number, number] }) {
    const [x, y] = proj(at);
    return (
        <g transform={`translate(${n(x)} ${n(y)})`}>
            <ellipse cx="0" cy="1" rx="8" ry="3" fill="#1A2B24" opacity=".12" />
            <rect
                x="-1.5"
                y="-12"
                width="3"
                height="12"
                rx="1"
                fill="#8B6B4A"
            />
            <circle cx="0" cy="-18" r="9" fill="#7CC795" />
            <circle cx="-3" cy="-21" r="4" fill="#9ADBAF" />
        </g>
    );
}

function Rider() {
    return (
        <g>
            <ellipse
                cx="0"
                cy="1"
                rx="28"
                ry="5"
                fill="#1A2B24"
                opacity=".18"
            />
            <circle cx="-17" cy="-8" r="8" fill="#1A2B24" />
            <circle cx="-17" cy="-8" r="3" fill="#E3DCC8" />
            <circle cx="18" cy="-8" r="8" fill="#1A2B24" />
            <circle cx="18" cy="-8" r="3" fill="#E3DCC8" />
            <path
                d="M-26 -14 Q-26 -26 -14 -26 L4 -26 Q10 -26 12 -18 L14 -10 L-24 -10 Q-26 -10 -26 -14 Z"
                fill="#1B5240"
            />
            <path
                d="M12 -12 L16 -34 Q18 -37 22 -35 L22 -30 L20 -12 Z"
                fill="#143D30"
            />
            <path
                d="M17 -35 L25 -37"
                stroke="#1A2B24"
                strokeWidth="3"
                strokeLinecap="round"
            />
            <circle cx="22" cy="-30" r="2.4" fill="#FFD43B" />
            <rect
                x="-40"
                y="-44"
                width="24"
                height="20"
                rx="3"
                fill="#1B5240"
                stroke="#F28C28"
                strokeWidth="1.5"
            />
            <text
                x="-28"
                y="-29"
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill="#FFFFFF"
                fontFamily="Inter, Arial, sans-serif"
            >
                M
            </text>
            <path
                d="M-8 -28 Q-10 -46 0 -48 Q8 -48 8 -38 L6 -28 Z"
                fill="#1A2B24"
            />
            <path
                d="M5 -42 L17 -36"
                stroke="#1A2B24"
                strokeWidth="4"
                strokeLinecap="round"
            />
            <path
                d="M-2 -28 L8 -18 L12 -12"
                stroke="#1A2B24"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
            />
            <circle cx="1" cy="-55" r="7" fill="#F28C28" />
            <rect
                x="3"
                y="-58"
                width="6"
                height="3.5"
                rx="1.7"
                fill="#FFFFFF"
                opacity=".9"
            />
        </g>
    );
}

const PIN_PATH =
    'M0 0 C-4 -9 -12 -16 -12 -24 A12 12 0 1 1 12 -24 C12 -16 4 -9 0 0 Z';

/** Tilted map tile with a rider heading to a destination pin. Decorative only. */
function RideMap({ still = false }: { still?: boolean }) {
    const moving = !useReducedMotion() && !still;
    const rest = bezier(0.55);
    const T = `matrix(${M.a} ${M.b} ${M.c} ${M.d} ${M.e} ${M.f})`;
    const dur = '9s';

    return (
        <figure>
            <svg
                viewBox="0 0 640 440"
                role="img"
                className="block w-full"
                aria-label="Illustration of a rider on a map traveling toward a destination pin"
            >
                <defs>
                    <clipPath id="rm-clip">
                        <rect x="10" y="10" width="380" height="280" rx="20" />
                    </clipPath>
                    <filter
                        id="rm-blur"
                        x="-20%"
                        y="-50%"
                        width="140%"
                        height="200%"
                    >
                        <feGaussianBlur stdDeviation="14" />
                    </filter>
                    <filter
                        id="rm-glow"
                        x="-20%"
                        y="-20%"
                        width="140%"
                        height="140%"
                    >
                        <feGaussianBlur stdDeviation="4" />
                    </filter>
                    <filter
                        id="rm-soft"
                        x="-20%"
                        y="-30%"
                        width="140%"
                        height="180%"
                    >
                        <feDropShadow
                            dx="0"
                            dy="6"
                            stdDeviation="8"
                            floodColor="#1B5240"
                            floodOpacity=".18"
                        />
                    </filter>
                </defs>

                {/* faint city skyline behind the tile */}
                <g fill="#CFE0D6" opacity=".6">
                    {SKYLINE.map(([x, y, w, h]) => (
                        <rect key={x} x={x} y={y} width={w} height={h} rx="2" />
                    ))}
                </g>

                {/* tile: soft shadow, edge thickness, top surface */}
                <ellipse
                    cx="320"
                    cy="350"
                    rx="250"
                    ry="30"
                    fill="#1B5240"
                    opacity=".16"
                    filter="url(#rm-blur)"
                />
                <g transform={`translate(0 14) ${T}`}>
                    <rect width="400" height="300" rx="26" fill="#D9D2BD" />
                </g>
                <g transform={T}>
                    <rect width="400" height="300" rx="26" fill="#FBF8EF" />
                    <g clipPath="url(#rm-clip)">
                        <rect
                            x="10"
                            y="10"
                            width="380"
                            height="280"
                            fill="#EFEBDD"
                        />
                        {PARKS.map(([x, y, w, h]) => (
                            <rect
                                key={`${x}-${y}`}
                                x={x}
                                y={y}
                                width={w}
                                height={h}
                                rx="10"
                                fill="#CDE8D3"
                            />
                        ))}
                        <path
                            d="M250 300 C300 250 330 230 410 160"
                            fill="none"
                            stroke="#BFD6C8"
                            strokeWidth="40"
                            strokeLinecap="round"
                        />
                        <path
                            d="M250 300 C300 250 330 230 410 160"
                            fill="none"
                            stroke="#CFE0D6"
                            strokeWidth="22"
                            strokeLinecap="round"
                        />
                        <g stroke="#FFFFFF" strokeLinecap="round">
                            <g strokeWidth="4">
                                {STREETS_MINOR.h.map((y) => (
                                    <path key={`h${y}`} d={`M10 ${y}H390`} />
                                ))}
                                {STREETS_MINOR.v.map((x) => (
                                    <path key={`v${x}`} d={`M${x} 10V290`} />
                                ))}
                            </g>
                            <g strokeWidth="9">
                                {STREETS_MAJOR.h.map((y) => (
                                    <path key={`H${y}`} d={`M10 ${y}H390`} />
                                ))}
                                {STREETS_MAJOR.v.map((x) => (
                                    <path key={`V${x}`} d={`M${x} 10V290`} />
                                ))}
                                <path d="M10 280 L210 140" strokeWidth="7" />
                            </g>
                        </g>
                    </g>
                </g>

                {/* trees, back to front */}
                {[...TREES]
                    .sort((p, q) => p[1] - q[1])
                    .map((t) => (
                        <Tree key={`${t[0]}-${t[1]}`} at={t} />
                    ))}

                {/* route: faint guide, glow, and a trail that draws as the rider moves */}
                <path
                    d={ROUTE_D}
                    fill="none"
                    stroke="#1B5240"
                    strokeOpacity=".25"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray="2 8"
                />
                <g>
                    {moving && (
                        <animate
                            attributeName="opacity"
                            values="1;1;0;0"
                            keyTimes="0;0.88;0.97;1"
                            dur={dur}
                            repeatCount="indefinite"
                        />
                    )}
                    <path
                        d={ROUTE_D}
                        pathLength="1"
                        fill="none"
                        stroke="#1B5240"
                        strokeOpacity=".35"
                        strokeWidth="10"
                        strokeLinecap="round"
                        filter="url(#rm-glow)"
                        strokeDasharray={moving ? '1 1' : '0.55 1'}
                        strokeDashoffset={moving ? 1 : 0}
                    >
                        {moving && (
                            <animate
                                attributeName="stroke-dashoffset"
                                values="1;0;0"
                                keyTimes="0;0.8;1"
                                dur={dur}
                                repeatCount="indefinite"
                            />
                        )}
                    </path>
                    <path
                        d={ROUTE_D}
                        pathLength="1"
                        fill="none"
                        stroke="#1B5240"
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        strokeDasharray={moving ? '1 1' : '0.55 1'}
                        strokeDashoffset={moving ? 1 : 0}
                    >
                        {moving && (
                            <animate
                                attributeName="stroke-dashoffset"
                                values="1;0;0"
                                keyTimes="0;0.8;1"
                                dur={dur}
                                repeatCount="indefinite"
                            />
                        )}
                    </path>
                </g>

                {/* start point */}
                <ellipse
                    cx={START[0]}
                    cy={START[1]}
                    rx="9"
                    ry="5"
                    fill="#FFFFFF"
                    stroke="#1B5240"
                    strokeWidth="2.5"
                />

                {/* destination: pulsing ripple and pin */}
                <ellipse
                    cx={DEST[0]}
                    cy={DEST[1]}
                    rx="26"
                    ry="10"
                    fill="#F28C28"
                    opacity=".15"
                />
                <ellipse
                    cx={DEST[0]}
                    cy={DEST[1]}
                    rx="16"
                    ry="6"
                    fill="#F28C28"
                    opacity=".25"
                >
                    {moving && (
                        <animate
                            attributeName="rx"
                            values="12;30"
                            dur="2s"
                            repeatCount="indefinite"
                        />
                    )}
                    {moving && (
                        <animate
                            attributeName="ry"
                            values="4.5;11"
                            dur="2s"
                            repeatCount="indefinite"
                        />
                    )}
                    {moving && (
                        <animate
                            attributeName="opacity"
                            values=".35;0"
                            dur="2s"
                            repeatCount="indefinite"
                        />
                    )}
                </ellipse>
                <ellipse
                    cx={DEST[0]}
                    cy={DEST[1]}
                    rx="5"
                    ry="2.2"
                    fill="#D9741A"
                />
                <g transform={`translate(${n(DEST[0])} ${n(DEST[1])})`}>
                    <g>
                        {moving && (
                            <animateTransform
                                attributeName="transform"
                                type="translate"
                                values="0 0;0 -4;0 0"
                                dur="1.6s"
                                repeatCount="indefinite"
                            />
                        )}
                        <path
                            d={PIN_PATH}
                            fill="#F28C28"
                            transform="translate(0 -4) scale(1.15)"
                        />
                        <circle cx="0" cy="-31.6" r="6" fill="#FFFFFF" />
                    </g>
                </g>

                {/* rider */}
                <g
                    transform={
                        moving
                            ? undefined
                            : `translate(${n(rest[0])} ${n(rest[1])})`
                    }
                >
                    {moving && (
                        <animateMotion
                            path={ROUTE_D}
                            dur={dur}
                            repeatCount="indefinite"
                            calcMode="linear"
                            keyPoints="0;1;1"
                            keyTimes="0;0.8;1"
                        />
                    )}
                    {moving && (
                        <animate
                            attributeName="opacity"
                            values="0;1;1;0;0"
                            keyTimes="0;0.04;0.88;0.97;1"
                            dur={dur}
                            repeatCount="indefinite"
                        />
                    )}
                    <g>
                        {moving && (
                            <animateTransform
                                attributeName="transform"
                                type="translate"
                                values="0 0;0 -1.5;0 0"
                                dur="0.5s"
                                repeatCount="indefinite"
                            />
                        )}
                        <Rider />
                    </g>
                </g>

                {/* floating status card */}
                <g transform="translate(40 24)">
                    {moving && (
                        <animateTransform
                            attributeName="transform"
                            type="translate"
                            values="40 24;40 19;40 24"
                            dur="5s"
                            repeatCount="indefinite"
                        />
                    )}
                    <rect
                        width="204"
                        height="58"
                        rx="18"
                        fill="#FFFFFF"
                        filter="url(#rm-soft)"
                    />
                    <path
                        d={PIN_PATH}
                        fill="#F28C28"
                        transform="translate(30 41) scale(.75)"
                    />
                    <circle cx="30" cy="23" r="4" fill="#FFFFFF" />
                    <text
                        x="54"
                        y="26"
                        fontSize="13"
                        fontWeight="700"
                        fill="#1A2B24"
                        fontFamily="Inter, Arial, sans-serif"
                    >
                        On the way...
                    </text>
                    <text
                        x="54"
                        y="43"
                        fontSize="10"
                        fill="#5F675D"
                        fontFamily="Inter, Arial, sans-serif"
                    >
                        Arriving in ~5 min
                    </text>
                    <path
                        d="M180 23 L186 29 L180 35"
                        fill="none"
                        stroke="#5F675D"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </g>
            </svg>
            <figcaption className="mx-auto mt-1 w-fit rounded-full bg-m-card/80 px-3 py-1 text-center text-[13px] text-m-body2">
                Illustration lang. Hindi live tracking.
            </figcaption>
        </figure>
    );
}

function Heading({ title, text }: { title: string; text?: string }) {
    return (
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
            <h2 className="text-2xl font-bold text-m-ink sm:text-3xl">
                {title}
            </h2>
            {text && (
                <p className="mt-3 leading-relaxed text-m-muted">{text}</p>
            )}
        </Reveal>
    );
}

const perks: { icon: LucideIcon; label: string }[] = [
    { icon: Zap, label: 'Mabilis Mag-book' },
    { icon: ShieldCheck, label: 'Ligtas ang Biyahe' },
    { icon: Users, label: 'Para sa Komunidad' },
];

const pointIcons: LucideIcon[][] = [
    [MapPinned, Share2, MessageCircle],
    [FileText, Zap, Clock],
    [ClipboardList, Siren, CloudRain],
];

function AudienceTabs() {
    const [active, setActive] = useState(0);
    return (
        <div className="mt-4 grid gap-4 sm:grid-cols-[11.5rem_1fr]">
            <div role="tablist" aria-label="Para kanino ang Migo" className="flex flex-wrap gap-1.5 sm:flex-col">
                {audiences.map(({ icon: Icon, title }, i) => (
                    <button
                        key={title}
                        type="button"
                        role="tab"
                        id={`aud-tab-${i}`}
                        aria-selected={i === active}
                        aria-controls={`aud-panel-${i}`}
                        onClick={() => setActive(i)}
                        className={`flex items-center gap-2.5 rounded-full px-3.5 py-2 text-left text-[13px] font-semibold shadow-sm transition-all duration-200 hover:-translate-y-0.5 active:scale-95 ${i === active ? 'bg-m-forest text-white' : 'bg-[#FBF3DF] text-m-ink hover:bg-[#F6E8C4] dark:bg-m-card dark:hover:bg-m-mint'} ${focus}`}
                    >
                        <Icon className="size-4 shrink-0" aria-hidden />
                        {title}
                    </button>
                ))}
            </div>
            {/* all three panels share one grid cell: the box is always as tall as the tallest panel, so switching tabs never resizes About */}
            <div className="grid">
                {audiences.map(({ title, points }, i) => (
                    <div
                        key={title}
                        id={`aud-panel-${i}`}
                        role="tabpanel"
                        aria-labelledby={`aud-tab-${i}`}
                        aria-hidden={i !== active}
                        inert={i !== active}
                        className={`col-start-1 row-start-1 border-l-4 border-[#F28C28] pl-5 transition-all duration-300 motion-reduce:transition-none ${i === active ? 'translate-y-0 opacity-100' : 'pointer-events-none invisible translate-y-2 opacity-0'}`}
                    >
                        <h3 className="mb-2 text-base font-extrabold text-m-ink">{title}</h3>
                        <ul className="space-y-2">
                            {points.map((p, j) => {
                                const PointIcon = pointIcons[i]?.[j] ?? Star;
                                return (
                                    <li key={p} className="group flex items-start gap-2.5 text-[13px] leading-snug text-m-body2">
                                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-m-mint text-m-accent transition duration-200 group-hover:scale-110 group-hover:bg-m-forest group-hover:text-white">
                                            <PointIcon className="size-3.5" aria-hidden />
                                        </span>
                                        <span className="pt-1.5">{p}</span>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                ))}
            </div>
        </div>
    );
}

/** Decoration on the right of About: a map pin, a dotted route and the rider. Hidden on small screens. */
type AboutChip = {
    icon: LucideIcon;
    title: string;
    text: string;
    orange?: boolean;
    pos: CSSProperties;
};

const aboutChips: AboutChip[] = [
    { icon: MapPinned, title: 'Live Tracking', text: 'Arriving in ~5 min', orange: true, pos: { top: '6%', left: '0%' } },
    { icon: ShieldCheck, title: 'SOS Button', text: 'Support team handa', pos: { top: '30%', right: '-2%' } },
    { icon: Zap, title: 'Malinaw na Fare', text: 'Bago ka mag-book', pos: { bottom: '14%', left: '-2%' } },
    { icon: Star, title: 'I-rate ang Biyahe', text: 'Pagdating mo', orange: true, pos: { bottom: '3%', right: '6%' } },
];

function AboutArt() {
    return (
        <div aria-hidden className="relative hidden lg:block" style={{ height: '23rem' }}>
            {/* soft gradient disc + dashed orbit behind the rider */}
            <div
                className="absolute rounded-full"
                style={{
                    top: '50%',
                    left: '50%',
                    width: '17rem',
                    height: '17rem',
                    transform: 'translate(-50%, -50%)',
                    background:
                        'linear-gradient(145deg, rgba(242,140,40,0.28) 0%, rgba(95,211,160,0.20) 55%, rgba(27,82,64,0.14) 100%)',
                }}
            />
            <div
                className="absolute rounded-full"
                style={{
                    top: '50%',
                    left: '50%',
                    width: '21rem',
                    height: '21rem',
                    transform: 'translate(-50%, -50%)',
                    border: '2px dashed rgba(27,82,64,0.28)',
                }}
            />
            <MapPin
                className="absolute text-[#F28C28]"
                style={{ top: '4%', right: '18%', width: '2rem', height: '2rem', fill: '#F28C28', color: '#F28C28' }}
            />
            <img
                src="/images/rider-splash.webp"
                alt=""
                className="absolute drop-shadow-xl"
                style={{ bottom: '3%', left: '50%', width: '12.5rem', transform: 'translateX(-50%)' }}
            />
            {aboutChips.map(({ icon: Icon, title, text, orange, pos }) => (
                <div
                    key={title}
                    className="absolute flex items-center gap-2.5 border border-m-line bg-m-card px-3 py-2"
                    style={{ ...pos, borderRadius: '0.9rem', boxShadow: '0 12px 30px -12px rgba(15,47,37,0.35)' }}
                >
                    <span
                        className="flex size-8 shrink-0 items-center justify-center rounded-full"
                        style={
                            orange
                                ? { backgroundColor: 'rgba(242,140,40,0.16)', color: '#F28C28' }
                                : { backgroundColor: 'var(--m-mint)', color: 'var(--m-accent)' }
                        }
                    >
                        <Icon className="size-4" />
                    </span>
                    <div className="leading-tight">
                        <p className="text-[13px] font-bold text-m-ink">{title}</p>
                        <p className="mt-0.5 text-[0.68rem] text-m-muted">{text}</p>
                    </div>
                </div>
            ))}
        </div>
    );
}

/** Small illustrations for the Passenger Guide steps. Built from /favi.png, /images/rider-splash.webp and inline SVG. */
function StepIllustration({ index }: { index: number }) {
    const sparks = (
        <svg aria-hidden viewBox="0 0 40 40" style={{ position: 'absolute', width: '2.2rem', height: '2.2rem' }} fill="none" stroke="#F28C28" strokeWidth="3.5" strokeLinecap="round">
            <path d="M6 30l8-3M10 14l7 5M24 6l-2 9" />
        </svg>
    );
    return (
        <div style={{ position: 'relative', width: '9.6rem', height: '6.5rem' }}>
          <div style={{ position: 'absolute', left: '50%', top: '50%', width: '12.5rem', height: '8.5rem', transform: 'translate(-50%, -50%) scale(0.76)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {/* soft blob behind the illustration */}
            <div
                aria-hidden
                style={{
                    position: 'absolute',
                    inset: '0.4rem 0.6rem',
                    borderRadius: '58% 42% 55% 45% / 52% 56% 44% 48%',
                    background: 'color-mix(in srgb, var(--m-card) 70%, transparent)',
                    border: '1px solid var(--m-line)',
                }}
            />
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {index === 0 && (
                    <>
                        <div
                            style={{
                                width: '4.2rem',
                                height: '6.6rem',
                                borderRadius: '1rem',
                                background: '#1B5240',
                                padding: '0.28rem',
                                transform: 'rotate(-12deg)',
                                boxShadow: '0 10px 22px -10px rgba(15,47,37,0.6)',
                            }}
                        >
                            <div style={{ width: '100%', height: '100%', borderRadius: '0.75rem', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <img src="/favi.png" alt="" width={252} height={256} style={{ width: '2.5rem', height: 'auto' }} />
                            </div>
                        </div>
                        <span style={{ position: 'absolute', left: '-2.6rem', top: '0.4rem' }}>{sparks}</span>
                    </>
                )}
                {index === 1 && (
                    <svg aria-hidden viewBox="0 0 160 112" style={{ width: '9.5rem', height: '6.8rem' }}>
                        <polygon points="8,64 56,50 56,100 8,110" fill="#BFE3D0" stroke="#fff" strokeWidth="2" />
                        <polygon points="56,50 104,64 104,110 56,100" fill="#F4ECD0" stroke="#fff" strokeWidth="2" />
                        <polygon points="104,64 152,50 152,100 104,110" fill="#CFE6F3" stroke="#fff" strokeWidth="2" />
                        <path d="M14 96 C 40 78, 66 92, 84 80 S 128 84, 146 72" fill="none" stroke="#F28C28" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 7" />
                        <path d="M80 6c-14 0-25 11-25 25 0 19 25 42 25 42s25-23 25-42C105 17 94 6 80 6z" fill="#1B7A52" />
                        <circle cx="80" cy="31" r="10" fill="#fff" />
                    </svg>
                )}
                {index === 2 && (
                    <>
                        <img src="/images/rider-splash.webp" alt="" width={384} height={512} style={{ height: '7.6rem', width: 'auto', filter: 'drop-shadow(0 8px 10px rgba(15,47,37,0.25))' }} />
                        <svg aria-hidden viewBox="0 0 40 30" style={{ position: 'absolute', left: '-2.4rem', bottom: '1.4rem', width: '2.4rem', height: '1.8rem' }} fill="none" stroke="#F28C28" strokeWidth="3" strokeLinecap="round">
                            <path d="M2 6h26M6 15h30M10 24h22" />
                        </svg>
                    </>
                )}
                {index === 3 && (
                    <svg aria-hidden viewBox="0 0 160 112" style={{ width: '9.5rem', height: '6.8rem' }}>
                        <rect x="24" y="82" width="5" height="14" fill="#7A5230" />
                        <circle cx="26" cy="72" r="16" fill="#2E8B57" />
                        <rect x="134" y="84" width="5" height="12" fill="#7A5230" />
                        <circle cx="136" cy="76" r="13" fill="#3A9B66" />
                        <rect x="56" y="60" width="56" height="38" fill="#F6E7C8" />
                        <polygon points="50,62 84,32 118,62" fill="#D98B4A" />
                        <rect x="78" y="74" width="14" height="24" fill="#1B5240" />
                        <rect x="62" y="68" width="12" height="12" fill="#BFE3D0" />
                        <rect x="96" y="68" width="10" height="12" fill="#BFE3D0" />
                        <path d="M120 8c-11 0-20 9-20 20 0 15 20 34 20 34s20-19 20-34c0-11-9-20-20-20z" fill="#1B7A52" />
                        <circle cx="120" cy="28" r="8" fill="#fff" />
                    </svg>
                )}
            </div>
          </div>
        </div>
    );
}

function PassengerGuideSection({ bookHref }: { bookHref?: string }) {
    return (
        <section
            id="passenger-guide"
            className="relative scroll-mt-16 overflow-hidden bg-m-mint"
            style={{
                ...FIT_SCREEN,
                // mint at the top and bottom edges (so the waves above/below blend in), lighter in the middle
                backgroundColor: 'var(--m-mint)',
            }}
        >
            <SectionBackdrop src={SECTION_BG.guide} srcDark={SECTION_BG_DARK.guide} edge="var(--m-mint)" tint="var(--m-mint)" wash={0.5} position="center 30%" />
            {/* decorative: city silhouette, pin and dashed route */}
            <svg aria-hidden viewBox="0 0 300 120" className="pointer-events-none absolute hidden lg:block" style={{ left: 0, bottom: 0, width: '19rem', height: '7.6rem', opacity: 0.1, fill: 'var(--m-forest)' }}>
                <rect x="10" y="60" width="30" height="60" /><rect x="46" y="36" width="34" height="84" /><rect x="86" y="70" width="26" height="50" />
                <rect x="118" y="22" width="36" height="98" /><rect x="160" y="54" width="30" height="66" /><rect x="196" y="74" width="28" height="46" /><rect x="230" y="44" width="34" height="76" />
            </svg>
            <svg aria-hidden viewBox="0 0 240 110" fill="none" className="pointer-events-none absolute hidden lg:block" style={{ right: '1.5rem', top: '1.5rem', width: '15rem', height: '6.9rem' }}>
                <path d="M4 20C60 4 120 26 170 54S226 74 232 70" stroke="#1B5240" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="5 6" strokeLinecap="round" />
                <path d="M214 4c-10 0-18 8-18 18 0 14 18 30 18 30s18-16 18-30c0-10-8-18-18-18z" fill="#F28C28" fillOpacity="0.85" />
                <circle cx="214" cy="22" r="6" fill="#fff" />
            </svg>

            <div className="relative mx-auto w-full max-w-7xl px-5 lg:px-8">
                <Reveal className="mx-auto mb-7 max-w-3xl text-center">
                    <span aria-hidden className="mx-auto mb-2 block h-1 w-12 rounded-full bg-[#F28C28]" />
                    <h2 className="text-3xl font-extrabold tracking-tight text-m-forest dark:text-m-ink sm:text-4xl">
                        Passenger <span className="text-[#F28C28]">Guide</span>
                    </h2>
                    <svg aria-hidden viewBox="0 0 200 12" className="mx-auto mt-1 block" style={{ width: '10rem', height: '0.6rem' }} fill="none" stroke="#F28C28" strokeWidth="3" strokeLinecap="round">
                        <path d="M4 8C50 2 120 2 196 7" />
                    </svg>
                    <p className="mt-2 text-base leading-relaxed text-m-muted dark:text-white/90 dark:[text-shadow:0_1px_8px_rgba(0,0,0,0.65)]">
                        Apat lang ang steps para makapag-book ng ride o padala. Kami na ang bahala sa pag-match sa rider.
                    </p>
                </Reveal>

                <div className="relative">
                    {/* dashed arrows between the step illustrations (desktop only) */}
                    {[1, 2, 3].map((k) => (
                        <svg
                            key={k}
                            aria-hidden
                            viewBox="0 0 80 40"
                            fill="none"
                            className="pointer-events-none absolute hidden lg:block"
                            style={{ left: `${k * 25}%`, top: '1.7rem', width: '3.8rem', height: '1.9rem', transform: 'translateX(-50%)' }}
                        >
                            <path d="M4 30C22 4 52 4 72 24" stroke="#1B5240" strokeOpacity="0.5" strokeWidth="2" strokeDasharray="4 5" strokeLinecap="round" />
                            <path d="M66 18l8 7-10 3" stroke="#1B5240" strokeOpacity="0.6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    ))}
                    <ol className="relative grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6" style={{ paddingTop: '1.1rem' }}>
                        {steps.map(({ title, text }, i) => (
                            <Reveal as="li" key={title} delay={i * 100} className="group flex flex-col items-center text-center">
                                <div style={{ position: 'relative' }} className="transition duration-300 group-hover:-translate-y-1">
                                    <span
                                        style={{
                                            position: 'absolute',
                                            top: '-1.1rem',
                                            left: '50%',
                                            transform: 'translateX(-50%)',
                                            zIndex: 10,
                                            width: '2.2rem',
                                            height: '2.2rem',
                                            borderRadius: '9999px',
                                            background: '#1B5240',
                                            color: '#fff',
                                            fontWeight: 800,
                                            fontSize: '1rem',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            boxShadow: '0 6px 14px -6px rgba(15,47,37,0.6)',
                                            border: '3px solid var(--m-mint)',
                                        }}
                                    >
                                        {i + 1}
                                    </span>
                                    <StepIllustration index={i} />
                                </div>
                                <h3 className="mt-2 text-base font-extrabold text-m-forest dark:text-m-accent dark:[text-shadow:0_1px_8px_rgba(0,0,0,0.65)]">{title}</h3>
                                <p className="mt-1 text-[13.5px] leading-relaxed text-m-muted dark:text-white/90 dark:[text-shadow:0_1px_8px_rgba(0,0,0,0.65)]" style={{ maxWidth: '17rem' }}>{text}</p>
                            </Reveal>
                        ))}
                    </ol>
                </div>

                {bookHref && (
                    <div className="mt-6 flex justify-center">
                        <Link href={bookHref} className={btnAccent} style={{ padding: '0.65rem 1.7rem', boxShadow: '0 10px 24px -10px rgba(242,140,40,0.8)' }}>
                            <Bike className="size-4" aria-hidden /> Book a Ride <ChevronRight className="size-4" aria-hidden />
                        </Link>
                    </div>
                )}
            </div>
        </section>
    );
}

function RiderInfoSection({
    showRegister,
    loginHref,
    loginLabel,
}: {
    showRegister: boolean;
    loginHref: string;
    loginLabel: string;
}) {
    return (
        <section
            id="biker-information"
            className="relative scroll-mt-16 overflow-hidden"
            style={{
                ...FIT_SCREEN,
                // page colour at the top and bottom edges so the waves blend in; soft glows in between
                backgroundColor: 'var(--m-page)',
            }}
        >
            <SectionBackdrop src={SECTION_BG.rider} srcDark={SECTION_BG_DARK.rider} edge="var(--m-page)" tint="var(--m-page)" wash={0.28} />
            {/* decorative pin + dashed route (top right) */}
            <svg aria-hidden viewBox="0 0 240 110" fill="none" className="pointer-events-none absolute hidden lg:block" style={{ right: '1.5rem', top: '1.5rem', width: '15rem', height: '6.9rem' }}>
                <path d="M4 22C60 6 120 28 170 56S226 76 232 72" stroke="#1B5240" strokeOpacity="0.3" strokeWidth="2" strokeDasharray="5 6" strokeLinecap="round" />
                <path d="M214 4c-10 0-18 8-18 18 0 14 18 30 18 30s18-16 18-30c0-10-8-18-18-18z" fill="#F28C28" fillOpacity="0.9" />
                <circle cx="214" cy="22" r="6" fill="#fff" />
            </svg>

            <div className="relative mx-auto w-full max-w-7xl px-5 lg:px-8">
                <Reveal className="mx-auto mb-5 max-w-2xl text-center">
                    <div className="flex items-center justify-center gap-3">
                        <span
                            aria-hidden
                            className="flex shrink-0 items-center justify-center"
                            style={{ width: '2.4rem', height: '2.4rem', borderRadius: '9999px', background: '#1B5240', color: '#fff', boxShadow: '0 8px 18px -8px rgba(15,47,37,0.6)' }}
                        >
                            <Bike className="size-5" />
                        </span>
                        <h2 className="text-3xl font-extrabold tracking-tight text-m-forest dark:text-m-ink sm:text-4xl">
                            Rider <span className="text-[#F28C28]">Information</span>
                        </h2>
                    </div>
                    <p className="mt-2 text-base leading-relaxed text-m-muted dark:text-white/90 dark:[text-shadow:0_1px_8px_rgba(0,0,0,0.65)]">
                        Gusto mong mag-drive with Migo? Narito ang kailangan mong malaman para{' '}
                        <span
                            style={{
                                backgroundImage: 'linear-gradient(#F28C28,#F28C28)',
                                backgroundSize: '100% 3px',
                                backgroundPosition: '0 100%',
                                backgroundRepeat: 'no-repeat',
                                paddingBottom: '3px',
                            }}
                        >
                            makapagsimula
                        </span>
                        .
                    </p>
                </Reveal>

                <div className="grid items-center gap-6 lg:grid-cols-5">
                    {/* mascot on a soft hill (desktop only) */}
                    <div aria-hidden className="relative hidden lg:col-span-2 lg:block" style={{ height: '19rem' }}>
                        <div
                            className="absolute"
                            style={{
                                left: '50%',
                                bottom: '0',
                                width: '16rem',
                                height: '16rem',
                                transform: 'translateX(-50%)',
                                borderRadius: '9999px',
                                background: 'linear-gradient(160deg, rgba(95,211,160,0.28) 0%, rgba(242,140,40,0.18) 100%)',
                            }}
                        />
                        <svg viewBox="0 0 300 120" className="absolute" style={{ left: '0', bottom: '0', width: '100%', height: '4.5rem', opacity: 0.1, fill: 'var(--m-forest)' }}>
                            <rect x="10" y="60" width="30" height="60" /><rect x="46" y="36" width="34" height="84" /><rect x="86" y="70" width="26" height="50" />
                            <rect x="118" y="22" width="36" height="98" /><rect x="160" y="54" width="30" height="66" /><rect x="196" y="74" width="28" height="46" /><rect x="230" y="44" width="34" height="84" />
                        </svg>
                        <MapPin className="absolute" style={{ left: '8%', top: '6%', width: '2.4rem', height: '2.4rem', fill: 'rgba(27,82,64,0.14)', color: 'transparent' }} />
                        <img
                            src="/images/rider-splash.webp"
                            alt=""
                            className="absolute"
                            style={{ left: '50%', bottom: '0.3rem', height: '17.5rem', width: 'auto', transform: 'translateX(-50%)', filter: 'drop-shadow(0 16px 18px rgba(15,47,37,0.25))' }}
                        />
                    </div>

                    {/* timeline cards */}
                    <ol className="relative lg:col-span-3" style={{ listStyle: 'none', margin: 0, paddingLeft: '1.8rem', display: 'grid', gap: '0.55rem' }}>
                        <span
                            aria-hidden
                            style={{ position: 'absolute', left: '0.3rem', top: '1.5rem', bottom: '1.5rem', borderLeft: '2px dotted rgba(27,82,64,0.45)' }}
                        />
                        {bikerInfo.map(({ icon: Icon, title, text }, i) => (
                            <Reveal as="li" key={title} delay={i * 100} className="group relative">
                                <span
                                    aria-hidden
                                    style={{
                                        position: 'absolute',
                                        left: '-1.75rem',
                                        top: '50%',
                                        width: '0.7rem',
                                        height: '0.7rem',
                                        transform: 'translateY(-50%)',
                                        borderRadius: '9999px',
                                        background: '#1B5240',
                                        boxShadow: '0 0 0 4px var(--m-page)',
                                    }}
                                />
                                <div
                                    className="flex items-center gap-3 border border-m-line bg-m-card transition duration-300 group-hover:-translate-y-0.5"
                                    style={{ borderRadius: '1rem', padding: '0.6rem 1rem', boxShadow: '0 8px 22px -14px rgba(15,47,37,0.35)' }}
                                >
                                    <span
                                        className="flex shrink-0 items-center justify-center text-m-forest transition duration-300 group-hover:scale-105 dark:text-m-accent"
                                        style={{ width: '2.6rem', height: '2.6rem', borderRadius: '9999px', background: 'var(--m-mint)' }}
                                    >
                                        <Icon className="size-5" aria-hidden />
                                    </span>
                                    <div className="min-w-0">
                                        <h3 className="text-[15px] font-extrabold text-m-forest dark:text-m-accent sm:text-base">{title}</h3>
                                        <p className="mt-0.5 text-[13px] leading-snug text-m-muted">{text}</p>
                                    </div>
                                </div>
                            </Reveal>
                        ))}
                    </ol>
                </div>

                <Reveal className="mx-auto mt-4 max-w-4xl">
                    <p
                        role="note"
                        className="flex items-center gap-3 border border-m-line bg-m-card text-[13px] text-m-muted"
                        style={{ borderRadius: '9999px', padding: '0.5rem 1.1rem', boxShadow: '0 8px 22px -14px rgba(15,47,37,0.35)' }}
                    >
                        <span
                            aria-hidden
                            className="flex shrink-0 items-center justify-center"
                            style={{ width: '1.8rem', height: '1.8rem', borderRadius: '9999px', background: '#F28C28', color: '#fff' }}
                        >
                            <Info className="size-4" />
                        </span>
                        <span>
                            Ang mga bagong rider account ay kailangang ma-approve ng administrator at makumpleto ang accreditation process
                            (document verification, orientation, vehicle inspection) bago makatanggap ng ride o padala requests.
                        </span>
                    </p>
                </Reveal>

                <div className="mt-4 flex flex-wrap justify-center gap-3">
                    {showRegister && (
                        <Link href="/register/biker" className={btnAccent} style={{ padding: '0.55rem 1.3rem' }}>
                            <Bike className="size-4" aria-hidden /> Become a Rider / Driver
                        </Link>
                    )}
                    <Link href={loginHref} className={showRegister ? btnOutline : btnPrimary} style={{ padding: '0.55rem 1.3rem' }}>
                        {loginLabel}
                    </Link>
                </div>
            </div>
        </section>
    );
}

/** Support staff picture. Drop the artwork at public/img/support-staff.png (transparent PNG works best); a headset illustration shows until it exists. */
const SUPPORT_STAFF_IMG = '/img/support-staff.png';

function SupportStaff() {
    const [failed, setFailed] = useState(false);
    return (
        <div aria-hidden className="relative hidden lg:col-span-2 lg:block" style={{ height: '16rem' }}>
            {failed ? (
                <div
                    className="absolute flex items-center justify-center"
                    style={{
                        left: '2rem',
                        bottom: '0',
                        width: '12rem',
                        height: '12rem',
                        borderRadius: '9999px',
                        background: 'linear-gradient(160deg, rgba(95,211,160,0.30) 0%, rgba(242,140,40,0.20) 100%)',
                    }}
                >
                    <Headset style={{ width: '5.5rem', height: '5.5rem', color: '#1B5240' }} strokeWidth={1.4} />
                </div>
            ) : (
                <img
                    src={SUPPORT_STAFF_IMG}
                    alt=""
                    onError={() => setFailed(true)}
                    style={{ position: 'absolute', left: 0, bottom: 0, height: '100%', width: 'auto', maxWidth: '100%', objectFit: 'contain', objectPosition: 'left bottom' }}
                />
            )}
            {/* speech bubble */}
            <div
                className="absolute border border-m-line bg-m-card text-center font-extrabold text-m-forest dark:text-m-accent"
                style={{ top: '0.2rem', left: '2rem', padding: '0.5rem 1rem', borderRadius: '1.1rem', boxShadow: '0 8px 20px -12px rgba(15,47,37,0.4)', fontSize: '0.9rem', lineHeight: 1.25 }}
            >
                We're here
                <br />
                to help!
                <span
                    style={{ position: 'absolute', bottom: '-0.4rem', left: '1.8rem', width: '0.75rem', height: '0.75rem', background: 'var(--m-card)', borderRight: '1px solid var(--m-line)', borderBottom: '1px solid var(--m-line)', transform: 'rotate(45deg)' }}
                />
            </div>
        </div>
    );
}

function SupportSection() {
    return (
        <section
            id="support"
            className="relative scroll-mt-16 overflow-hidden bg-m-card"
            style={{
                ...FIT_SCREEN,
                // card colour at the top/bottom edges so the waves blend in; soft glows between
                backgroundColor: 'var(--m-card)',
            }}
        >
            <SectionBackdrop src={SECTION_BG.support} srcDark={SECTION_BG_DARK.support} edge="var(--m-card)" tint="var(--m-card)" wash={0.84} position="center 58%" />
            <svg aria-hidden viewBox="0 0 240 110" fill="none" className="pointer-events-none absolute hidden lg:block" style={{ right: '1.5rem', top: '1.5rem', width: '15rem', height: '6.9rem' }}>
                <path d="M4 22C60 6 120 28 170 56S226 76 232 72" stroke="#1B5240" strokeOpacity="0.3" strokeWidth="2" strokeDasharray="5 6" strokeLinecap="round" />
                <path d="M214 4c-10 0-18 8-18 18 0 14 18 30 18 30s18-16 18-30c0-10-8-18-18-18z" fill="#F28C28" fillOpacity="0.9" />
                <circle cx="214" cy="22" r="6" fill="#fff" />
            </svg>
            <svg aria-hidden viewBox="0 0 300 120" className="pointer-events-none absolute hidden lg:block" style={{ right: 0, bottom: 0, width: '19rem', height: '7.6rem', opacity: 0.08, fill: 'var(--m-forest)' }}>
                <rect x="10" y="60" width="30" height="60" /><rect x="46" y="36" width="34" height="84" /><rect x="86" y="70" width="26" height="50" />
                <rect x="118" y="22" width="36" height="98" /><rect x="160" y="54" width="30" height="66" /><rect x="196" y="74" width="28" height="46" /><rect x="230" y="44" width="34" height="76" />
            </svg>

            <div className="relative mx-auto w-full max-w-7xl px-5 lg:px-8">
                <Reveal className="mx-auto mb-5 max-w-3xl text-center">
                    <div className="flex items-center justify-center gap-3">
                        <span
                            aria-hidden
                            className="flex shrink-0 items-center justify-center"
                            style={{ width: '2.4rem', height: '2.4rem', borderRadius: '9999px', background: '#1B5240', color: '#fff', boxShadow: '0 8px 18px -8px rgba(15,47,37,0.6)' }}
                        >
                            <MessageCircle className="size-5" />
                        </span>
                        <h2 className="text-3xl font-extrabold tracking-tight text-m-forest dark:text-m-ink sm:text-4xl">
                            Customer <span className="text-[#F28C28]">Support</span>
                        </h2>
                    </div>
                    <p className="mt-2 text-base leading-relaxed text-m-muted dark:text-white/90 dark:[text-shadow:0_1px_8px_rgba(0,0,0,0.65)]">
                        Kailangan ng tulong? Pwedeng makipag-ugnayan ang passengers, riders, at drivers sa Migo team sa pamamagitan ng email. Nandito kami para tumulong.
                    </p>
                </Reveal>

                <div className="grid items-end gap-5 lg:grid-cols-5">
                    <SupportStaff />
                    <ul className="grid gap-3 sm:grid-cols-2 lg:col-span-3" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                        {supportTopics.map(({ icon: Icon, title, text }, i) => {
                            const orange = i % 2 === 1;
                            return (
                                <Reveal as="li" key={title} delay={(i % 2) * 100}>
                                    <a
                                        href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(title)}`}
                                        aria-label={`Mag-email tungkol sa ${title}`}
                                        className={`group flex h-full items-center gap-3 border border-m-line bg-m-card transition duration-300 hover:-translate-y-1 ${focus}`}
                                        style={{
                                            borderRadius: '1rem',
                                            padding: '0.65rem 0.8rem',
                                            borderLeft: `4px solid ${orange ? '#F28C28' : '#1B5240'}`,
                                            boxShadow: '0 8px 22px -14px rgba(15,47,37,0.35)',
                                        }}
                                    >
                                        <span
                                            className="flex shrink-0 items-center justify-center transition duration-300 group-hover:scale-105"
                                            style={{
                                                width: '2.6rem',
                                                height: '2.6rem',
                                                borderRadius: '9999px',
                                                background: orange ? 'rgba(242,140,40,0.16)' : 'var(--m-mint)',
                                                color: orange ? '#F28C28' : 'var(--m-accent)',
                                            }}
                                        >
                                            <Icon className="size-5" aria-hidden />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-[15px] font-extrabold text-m-forest dark:text-m-accent">{title}</span>
                                            <span className="mt-0.5 block text-[13px] leading-snug text-m-muted">{text}</span>
                                        </span>
                                        <span
                                            aria-hidden
                                            className="flex shrink-0 items-center justify-center border border-m-line text-m-forest transition duration-300 group-hover:translate-x-1 group-hover:bg-m-forest group-hover:text-white dark:text-m-accent"
                                            style={{ width: '1.9rem', height: '1.9rem', borderRadius: '9999px' }}
                                        >
                                            <ArrowRight className="size-3.5" />
                                        </span>
                                    </a>
                                </Reveal>
                            );
                        })}
                    </ul>
                </div>

                <div className="mt-5 flex items-center justify-center gap-4">
                    <a
                        href={`mailto:${SUPPORT_EMAIL}`}
                        className={`inline-flex items-center gap-2.5 border border-m-line bg-m-card text-base font-extrabold text-m-forest transition duration-300 hover:-translate-y-0.5 hover:text-m-accent active:scale-95 sm:text-lg dark:text-m-ink ${focus}`}
                        style={{ borderRadius: '9999px', padding: '0.5rem 1.4rem', boxShadow: '0 10px 24px -14px rgba(15,47,37,0.4)' }}
                    >
                        <Mail className="size-5 text-m-forest dark:text-m-accent" aria-hidden /> {SUPPORT_EMAIL}
                    </a>
                    <Send aria-hidden className="hidden sm:block" style={{ width: '1.4rem', height: '1.4rem', color: '#1B7A52' }} />
                </div>
            </div>
        </section>
    );
}

/**
 * Dark-mode fireflies: small glowing dots that drift and pulse. Hidden in light mode, behind the section content
 * (pointer-events-none), and switched off for people who prefer reduced motion. Positions are fixed (no Math.random)
 * so server and client render the same markup.
 */
const FIREFLIES = Array.from({ length: 26 }, (_, i) => {
    const r = (n: number) => {
        const x = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453;
        return x - Math.floor(x);
    };
    return {
        left: `${Math.round(r(1) * 96 + 2)}%`,
        top: `${Math.round(r(2) * 90 + 4)}%`,
        size: Math.round((2.5 + r(3) * 3) * 10) / 10,
        dx: `${Math.round(r(4) * 90 - 45)}px`,
        dy: `${Math.round(r(5) * 70 - 35)}px`,
        drift: `${(9 + r(6) * 10).toFixed(1)}s`,
        glow: `${(2.6 + r(7) * 3).toFixed(1)}s`,
        delay: `-${(r(8) * 12).toFixed(1)}s`,
    };
});

function Fireflies() {
    return (
        <div aria-hidden className="pointer-events-none absolute inset-0 hidden overflow-hidden dark:block">
            {FIREFLIES.map((f, i) => (
                <span
                    key={i}
                    className="migo-firefly"
                    style={
                        {
                            left: f.left,
                            top: f.top,
                            width: f.size,
                            height: f.size,
                            '--dx': f.dx,
                            '--dy': f.dy,
                            animationDuration: `${f.drift}, ${f.glow}`,
                            animationDelay: `${f.delay}, ${f.delay}`,
                        } as CSSProperties
                    }
                />
            ))}
        </div>
    );
}

/**
 * Background picture for a section. A wash in the section's own colour (follows light/dark mode) keeps text readable,
 * and the top/bottom edges fade into `edge` so the wave dividers above/below blend in with no seam.
 */
function SectionBackdrop({
    src,
    srcDark,
    edge,
    tint,
    wash = 0.7,
    position = 'center',
    fadeTop = true,
}: {
    src: string;
    srcDark?: string;
    edge: string;
    tint: string;
    wash?: number;
    position?: string;
    fadeTop?: boolean;
}) {
    return (
        <>
            <div
                aria-hidden
                className={`pointer-events-none absolute inset-0 ${srcDark ? 'dark:hidden' : ''}`}
                style={{ backgroundImage: `url(${src})`, backgroundSize: 'cover', backgroundPosition: position, backgroundRepeat: 'no-repeat' }}
            />
            {srcDark && (
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 hidden dark:block"
                    style={{ backgroundImage: `url(${srcDark})`, backgroundSize: 'cover', backgroundPosition: position, backgroundRepeat: 'no-repeat' }}
                />
            )}
            <div
                aria-hidden
                className="pointer-events-none absolute inset-0"
                style={{
                    background: `linear-gradient(180deg, ${fadeTop ? edge : 'transparent'} 0%, transparent 22%, transparent 78%, ${edge} 100%), color-mix(in srgb, ${tint} ${Math.round(wash * 100)}%, transparent)`,
                }}
            />
            <Fireflies />
        </>
    );
}

function SectionTitle({ title, text }: { title: string; text: string }) {
    return (
        <Reveal className="mx-auto mb-4 max-w-3xl text-center">
            <span aria-hidden className="mx-auto mb-2 block h-1 w-12 rounded-full bg-[#F28C28]" />
            <h2 className="text-2xl font-extrabold tracking-tight text-m-forest dark:text-m-ink sm:text-3xl">
                {title}
            </h2>
            <p className="mt-1.5 text-[15px] leading-relaxed text-m-muted">{text}</p>
        </Reveal>
    );
}

function ServiceCard({
    card,
    href,
    delay,
}: {
    card: (typeof serviceCards)[number];
    href?: string;
    delay: number;
}) {
    const body = (
        <>
            <img
                src={card.img}
                alt={card.alt}
                width={1000}
                height={833}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 size-full object-cover object-right-bottom transition-transform duration-700 ease-out group-hover:scale-105"
            />
            <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-br from-m-card/95 via-m-card/60 to-transparent to-70%"
            />
            <div className="relative flex h-full flex-col justify-between p-4 sm:p-5">
                <div>
                    <h3 className="text-xl font-extrabold tracking-tight text-m-forest dark:text-m-accent sm:text-2xl">
                        {card.prefix}
                        <span className="text-[#F28C28]">{card.suffix}</span>
                    </h3>
                    <p className="mt-1.5 max-w-[12rem] text-[13px] leading-relaxed text-m-body2">{card.text}</p>
                </div>
                {href && (
                    <span className="flex size-9 items-center justify-center rounded-full bg-m-forest text-white shadow-md transition duration-300 group-hover:translate-x-1 group-hover:bg-[#F28C28] group-hover:text-[#1A2B24]">
                        <ArrowRight className="size-4" aria-hidden />
                    </span>
                )}
            </div>
        </>
    );

    const cardClass =
        'group relative block aspect-[16/10] overflow-hidden rounded-[1.5rem] border border-m-line bg-m-card shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl md:aspect-[4/3] lg:aspect-[16/10] xl:aspect-[2/1]';

    return (
        <Reveal delay={delay}>
            {href ? (
                <Link
                    href={`${href}?service=${card.key}`}
                    aria-label={`Mag-book ng ${card.prefix}${card.suffix}`}
                    className={`${cardClass} focus-visible:ring-2 focus-visible:ring-m-forest focus-visible:ring-offset-2 focus-visible:outline-none`}
                >
                    {body}
                </Link>
            ) : (
                <div className={cardClass}>{body}</div>
            )}
        </Reveal>
    );
}

function ServicesSection({ bookHref }: { bookHref?: string }) {
    return (
        <section id="services" className="relative scroll-mt-16 overflow-hidden" style={FIT_SCREEN}>
            <Fireflies />
            <MapPin aria-hidden className="pointer-events-none absolute top-24 -left-3 hidden size-20 fill-m-forest/10 text-transparent lg:block" />
            <MapPin aria-hidden className="pointer-events-none absolute top-16 -right-2 hidden size-16 fill-[#F28C28]/15 text-transparent lg:block" />
            <div className="relative mx-auto w-full max-w-7xl px-5 lg:px-8">
                <SectionTitle
                    title="Services"
                    text="Mula sa ride at padala hanggang sa safety features, ito ang kasama mo sa bawat biyahe sa Migo."
                />
                <div className="grid gap-4 md:grid-cols-3">
                    {serviceCards.map((card, i) => (
                        <ServiceCard key={card.key} card={card} href={bookHref} delay={i * 100} />
                    ))}
                </div>

                <div className="mt-7">
                    <SectionTitle
                        title="Kasama mo sa biyahe"
                        text="Live Tracking at iba pang features para sa mas ligtas at mas maayos na biyahe."
                    />
                    <div
                        className="relative rounded-[1.5rem] border border-m-line bg-m-mint/50 px-5 py-4 sm:px-6 xl:flex"
                        style={{ gap: '1.25rem' }}
                    >
                        <img
                            src="/images/rider-splash.webp"
                            alt=""
                            aria-hidden
                            width={384}
                            height={512}
                            loading="lazy"
                            decoding="async"
                            className="pointer-events-none hidden w-32 shrink-0 drop-shadow-lg xl:block"
                            style={{ alignSelf: 'center' }}
                        />
                        <div className="relative min-w-0 flex-1">
                            <span
                                aria-hidden
                                className="absolute top-5 right-[10%] left-[10%] hidden border-t-2 border-dashed border-m-forest/30 lg:block"
                            />
                            <ol className="relative grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
                                {rideFeatures.map(({ icon: Icon, title, text, orange }, i) => (
                                    <Reveal as="li" key={title} delay={i * 80} className="group flex flex-col items-center text-center">
                                        <span className="relative z-10 flex size-11 items-center justify-center rounded-full border border-m-line bg-m-card shadow-sm transition duration-300 group-hover:-translate-y-1 group-hover:scale-110">
                                            <Icon
                                                className={`size-5 ${orange ? 'text-[#F28C28]' : 'text-m-forest dark:text-m-accent'}`}
                                                aria-hidden
                                            />
                                        </span>
                                        <h4 className="mt-2.5 text-[15px] font-bold text-m-ink">{title}</h4>
                                        <p className="mt-0.5 max-w-[13rem] text-[13px] leading-relaxed text-m-muted">{text}</p>
                                    </Reveal>
                                ))}
                            </ol>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}

export default function Welcome() {
    // Signed-in users get a shortcut to the dashboard for their role (decided on the server). Everyone else sees "Login".
    const { dashboardUrl } = usePage().props as {
        dashboardUrl?: string | null;
    };
    const loginHref = dashboardUrl ?? '/login';
    const loginLabel = dashboardUrl ? 'Dashboard' : 'Login';
    // Registration is guest-only on the server, so the button is hidden for signed-in users.
    const showRegister = !dashboardUrl;
    // "Book a Ride" is for customers (their booking page) and guests (the public /book page; they sign in when they book). Bikers and admins don't book.
    const isCustomer = !!dashboardUrl && dashboardUrl.startsWith('/customer');
    const showBook = showRegister || isCustomer;
    const bookHref = isCustomer ? '/customer/book' : '/book';
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState('home');
    const [scrolled, setScrolled] = useState(false);

    // Thin scrollbar for this page only (the old setting is put back when you leave the page).
    useEffect(() => {
        const root = document.documentElement;
        const before = { width: root.style.scrollbarWidth, color: root.style.scrollbarColor };
        root.style.scrollbarWidth = 'thin';
        root.style.scrollbarColor = 'var(--m-forest) transparent';
        return () => {
            root.style.scrollbarWidth = before.width;
            root.style.scrollbarColor = before.color;
        };
    }, []);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 8);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    useEffect(() => {
        const obs = new IntersectionObserver(
            (entries) =>
                entries.forEach(
                    (e) => e.isIntersecting && setActive(e.target.id),
                ),
            { rootMargin: '-45% 0px -50% 0px' },
        );
        links.forEach((l) => {
            const el = document.getElementById(l.id);
            if (el) obs.observe(el);
        });
        return () => obs.disconnect();
    }, []);

    const nav = (id: string) => {
        setOpen(false);
        goTo(id);
    };

    return (
        <>
            <Head title="Welcome">
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link
                    rel="preconnect"
                    href="https://fonts.gstatic.com"
                    crossOrigin="anonymous"
                />
                <link
                    href="https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,700;1,900&display=swap"
                    rel="stylesheet"
                />
                <style>{`
                    html { scrollbar-width: none; }
                    html::-webkit-scrollbar { display: none; }
                    @media (prefers-reduced-motion: no-preference) {
                        html { scroll-behavior: smooth; }
                    }
                    .migo-firefly {
                        position: absolute;
                        border-radius: 9999px;
                        background: #f4ffb0;
                        box-shadow: 0 0 6px 2px rgba(214, 255, 110, 0.75), 0 0 16px 6px rgba(160, 255, 90, 0.35);
                        opacity: 0;
                        animation: migo-ff-drift 12s ease-in-out infinite, migo-ff-glow 4s ease-in-out infinite;
                    }
                    @keyframes migo-ff-drift {
                        0%, 100% { transform: translate(0, 0); }
                        25% { transform: translate(var(--dx), calc(var(--dy) * -0.6)); }
                        50% { transform: translate(calc(var(--dx) * -0.5), var(--dy)); }
                        75% { transform: translate(calc(var(--dx) * 0.7), calc(var(--dy) * 0.4)); }
                    }
                    @keyframes migo-ff-glow {
                        0%, 100% { opacity: 0.05; }
                        50% { opacity: 1; }
                    }
                    @media (prefers-reduced-motion: reduce) {
                        .migo-firefly { animation: none; opacity: 0.5; }
                    }
                `}</style>
            </Head>
            <div
                className="min-h-screen bg-m-page text-m-body"
                style={{
                    fontFamily:
                        'Inter, Arial, ui-sans-serif, system-ui, sans-serif',
                }}
            >
                <TopBar
                    toggle={false}
                    className={scrolled ? 'shadow-sm' : ''}
                    left={
                        <>
                            <MigoBrand
                                onClick={() => nav('home')}
                                subtitle="Your Ride. Your Buddy."
                            />
                            <span
                                className="hidden h-12 w-px shrink-0 bg-m-line xl:block"
                                aria-hidden
                            />
                            <nav
                                className="hidden items-center gap-0.5 xl:flex"
                                aria-label="Main"
                            >
                                {links.map((l) => (
                                    <button
                                        key={l.id}
                                        type="button"
                                        onClick={() => nav(l.id)}
                                        aria-current={
                                            active === l.id ? 'true' : undefined
                                        }
                                        className={navPill(active === l.id)}
                                    >
                                        {l.label}
                                    </button>
                                ))}
                            </nav>
                        </>
                    }
                    right={
                        <>
                            <div className="hidden items-center gap-2 xl:flex">
                                <Link
                                    href={loginHref}
                                    className={`inline-flex items-center gap-2 rounded-full border-2 border-m-accent px-4 py-2 text-sm font-semibold whitespace-nowrap text-m-accent transition hover:bg-m-mint ${focus}`}
                                >
                                    <UserRound className="size-4" aria-hidden />{' '}
                                    {loginLabel}
                                </Link>
                                {showRegister && (
                                    <Link
                                        href="/register/biker"
                                        className={`${btnAccent} !px-5 !py-2.5 whitespace-nowrap`}
                                    >
                                        <UserPlus
                                            className="size-4"
                                            aria-hidden
                                        />{' '}
                                        Become a Rider
                                    </Link>
                                )}
                            </div>
                            <ThemeToggle />
                            <button
                                type="button"
                                className={`rounded-md p-2 xl:hidden ${focus}`}
                                onClick={() => setOpen(!open)}
                                aria-expanded={open}
                                aria-label="Toggle menu"
                            >
                                {open ? (
                                    <X className="size-6" />
                                ) : (
                                    <Menu className="size-6" />
                                )}
                            </button>
                        </>
                    }
                    below={
                        open && (
                            <nav
                                className="flex flex-col gap-1 border-t border-m-line bg-m-card px-5 pt-3 pb-5 xl:hidden"
                                aria-label="Mobile"
                            >
                                {links.map((l) => (
                                    <button
                                        key={l.id}
                                        type="button"
                                        onClick={() => nav(l.id)}
                                        className={`rounded-md px-3 py-3 text-left text-sm font-medium hover:bg-m-mint hover:text-m-accent ${active === l.id ? 'text-m-accent' : ''}`}
                                    >
                                        {l.label}
                                    </button>
                                ))}
                                <Link
                                    href={loginHref}
                                    className={`${showRegister ? btnOutline : btnPrimary} mt-2`}
                                >
                                    {loginLabel}
                                </Link>
                                {showRegister && (
                                    <Link
                                        href="/register/biker"
                                        className={btnAccent}
                                    >
                                        Become a Rider / Driver
                                    </Link>
                                )}
                            </nav>
                        )
                    }
                />

                <main>
                    <section
                        id="home"
                        className="relative overflow-hidden bg-m-page2"
                    >
                        {/* background image: public/background.png in light mode, public/bgD.png in dark mode */}
                        <div
                            aria-hidden
                            className="absolute inset-0 bg-no-repeat dark:hidden"
                            style={{
                                backgroundImage: `url(${HERO_BG})`,
                                backgroundSize: '100% auto',
                                backgroundPosition: 'center bottom',
                            }}
                        />
                        <div
                            aria-hidden
                            className="absolute inset-0 hidden bg-no-repeat dark:block"
                            style={{
                                backgroundImage: `url(${HERO_BG_DARK})`,
                                backgroundSize: '100% auto',
                                backgroundPosition: 'center bottom',
                            }}
                        />
                        {/* blend the top edge of the image into the cream background */}
                        <div
                            aria-hidden
                            className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-m-page2 to-transparent"
                        />
                        {/* soft cream wash on the left so the text stays readable */}
                        <div
                            aria-hidden
                            className="absolute inset-0 bg-gradient-to-r from-m-page2/90 via-m-page2/55 to-transparent"
                        />
                        {/* fade the bottom into the white About section */}
                        <div
                            aria-hidden
                            className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-m-card to-transparent"
                        />
                        {/* green and orange wave, bottom left */}
                        <svg
                            aria-hidden
                            viewBox="0 0 900 220"
                            preserveAspectRatio="none"
                            className="absolute bottom-0 left-0 hidden h-36 w-[60%] lg:block"
                        >
                            <path
                                d="M0 70 C120 150 300 205 520 215 L520 220 L0 220 Z"
                                fill="#F28C28"
                            />
                            <path
                                d="M0 120 C140 175 330 195 560 190 C700 188 820 205 900 220 L0 220 Z"
                                fill="#1B5240"
                            />
                        </svg>
                        {/* optional rider image, bottom right (hidden if /public/rider.png does not exist) */}
                        <img
                            src={HERO_RIDER}
                            alt=""
                            aria-hidden
                            onError={(e) => {
                                e.currentTarget.style.display = 'none';
                            }}
                            className="pointer-events-none absolute right-4 bottom-0 hidden w-[28%] max-w-md lg:block"
                        />

                        <Fireflies />
                        <div className="relative mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-8 px-5 pt-8 pb-16 lg:min-h-[calc(100svh-73px)] lg:grid-cols-2 lg:gap-12 lg:px-8 lg:pt-8 lg:pb-10">
                            <div>
                                <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-m-mint px-4 py-2 text-sm font-semibold text-m-ink">
                                    <ShieldCheck
                                        className="size-5 text-m-accent"
                                        aria-hidden
                                    />{' '}
                                    Safe <span aria-hidden>&bull;</span>{' '}
                                    Reliable <span aria-hidden>&bull;</span> On
                                    Time
                                </p>
                                <h1 className="text-m-ink">
                                    <span className="block text-4xl font-extrabold sm:text-5xl">
                                        Welcome to
                                    </span>
                                    <span className="block">
                                        <img
                                            src={WELCOME_LOGO}
                                            alt="Migo. Your Ride. Your Buddy."
                                            className="mt-1 mb-3 -ml-2 h-auto w-full max-w-sm mix-blend-multiply dark:mix-blend-screen dark:hue-rotate-180 dark:invert"
                                        />
                                    </span>
                                </h1>
                                <p className="max-w-lg text-xl leading-relaxed text-m-body2 dark:text-white/90 dark:[text-shadow:0_1px_8px_rgba(0,0,0,0.65)]">
                                    Ride at padala na kasama mo araw-araw. Mas madali, mas ligtas, at panatag ang bawat biyahe kasama ang mga accredited na rider at driver ng Migo.
                                </p>
                                <div className="mt-5 flex flex-wrap gap-3">
                                    {showBook && (
                                        <Link
                                            href={bookHref}
                                            className={btnAccent}
                                        >
                                            <Bike
                                                className="size-4"
                                                aria-hidden
                                            />{' '}
                                            Book a Ride{' '}
                                            <ChevronRight
                                                className="size-4"
                                                aria-hidden
                                            />
                                        </Link>
                                    )}
                                    {showRegister && (
                                        <Link
                                            href="/register/biker"
                                            className={btnOutline}
                                        >
                                            <UserPlus
                                                className="size-4"
                                                aria-hidden
                                            />{' '}
                                            Become a Rider / Driver{' '}
                                            <ChevronRight
                                                className="size-4"
                                                aria-hidden
                                            />
                                        </Link>
                                    )}
                                    {!showBook && (
                                        <button
                                            type="button"
                                            onClick={() => goTo('about')}
                                            className={btnOutline}
                                        >
                                            Learn More{' '}
                                            <ChevronRight
                                                className="size-4"
                                                aria-hidden
                                            />
                                        </button>
                                    )}
                                </div>
                                <ul className="mt-6 inline-grid max-w-full grid-cols-1 gap-y-3 rounded-3xl bg-m-card/90 px-4 py-4 shadow-sm sm:grid-cols-[repeat(3,auto)] sm:rounded-[2rem] sm:px-3">
                                    {perks.map(({ icon: Icon, label }, i) => (
                                        <li
                                            key={label}
                                            className={`flex min-w-0 items-center gap-2.5 px-3 text-sm leading-tight font-medium text-m-ink sm:px-4 ${i > 0 ? 'sm:border-l sm:border-m-line' : ''}`}
                                        >
                                            <Icon
                                                className="size-6 shrink-0 text-m-accent"
                                                aria-hidden
                                            />{' '}
                                            {label}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                            <RideMap />
                        </div>
                    </section>

                    <section
                        id="about"
                        className="relative scroll-mt-16 overflow-hidden bg-m-page2"
                        /* plain gradient (follows light/dark theme); it ends on --m-page2 so the wave below blends in with no gap */
                        style={{
                            ...FIT_SCREEN,
                            backgroundColor: 'var(--m-page2)',
                        }}
                    >
                        <SectionBackdrop src={SECTION_BG.about} srcDark={SECTION_BG_DARK.about} edge="var(--m-page2)" tint="var(--m-page2)" wash={0.74} position="center 62%" fadeTop={false} />
                        <div className="relative mx-auto grid w-full max-w-7xl items-center gap-6 px-5 lg:grid-cols-2 lg:px-8">
                            <div>
                                <span aria-hidden className="mb-3 block h-1 w-12 rounded-full bg-[#F28C28]" />
                                <h2 className="relative inline-block text-3xl font-extrabold tracking-tight text-m-ink sm:text-4xl">
                                    About <span className="text-[#F28C28]">Migo</span>
                                    <svg
                                        aria-hidden
                                        viewBox="0 0 32 32"
                                        className="absolute -top-3 -right-9 size-9 text-[#F28C28]"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="3"
                                        strokeLinecap="round"
                                    >
                                        <path d="M5 21l6-3M13 9l2-7M22 13l7-5" />
                                    </svg>
                                </h2>
                                <p className="mt-3 max-w-lg text-base leading-relaxed text-m-body2 dark:text-white/90 dark:[text-shadow:0_1px_8px_rgba(0,0,0,0.65)]">
                                    Ang Migo ay ride at padala service na nag-uugnay sa mga pasahero at nagpapadala sa mga accredited na rider at driver, by motorcycle o by car. Inuuna namin ang kaligtasan: malinaw na fare bago mag-book, live tracking, SOS button, at support team na handang tumulong.
                                </p>
                                <AudienceTabs />
                            </div>
                            <AboutArt />
                        </div>
                    </section>
                    <WaveDivider from="var(--m-page2)" to="var(--m-page)" flip />

                    <ServicesSection bookHref={showBook ? bookHref : undefined} />
                    <WaveDivider from="var(--m-page)" to="var(--m-mint)" />

                    <PassengerGuideSection bookHref={showBook ? bookHref : undefined} />
                    <WaveDivider from="var(--m-mint)" to="var(--m-page)" flip />

                    <RiderInfoSection showRegister={showRegister} loginHref={loginHref} loginLabel={loginLabel} />
                    <WaveDivider from="var(--m-page)" to="var(--m-card)" />

                    <SupportSection />
                    <WaveDivider from="var(--m-card)" to="var(--m-deep)" flip />
                </main>

                <footer className="bg-m-deep py-10 text-sm text-white/75">
                    <div className="mx-auto max-w-7xl px-5 lg:px-8">
                        <div className="mb-6 flex items-center gap-3 text-white">
                            <img
                                src={ICON}
                                alt=""
                                className="size-9 rounded-lg object-contain"
                            />
                            <span className="text-base font-extrabold tracking-wide uppercase italic">
                                Migo
                            </span>
                        </div>
                        <nav
                            aria-label="Footer"
                            className="flex flex-wrap gap-x-6 gap-y-2"
                        >
                            <button
                                type="button"
                                onClick={() => goTo('about')}
                                className={`rounded hover:text-white ${focus}`}
                            >
                                About
                            </button>
                            <button
                                type="button"
                                onClick={() => goTo('support')}
                                className={`rounded hover:text-white ${focus}`}
                            >
                                Customer Support
                            </button>
                            <Link
                                href="/privacy"
                                className={`rounded hover:text-white ${focus}`}
                            >
                                Privacy Policy
                            </Link>
                            <Link
                                href="/terms"
                                className={`rounded hover:text-white ${focus}`}
                            >
                                Terms and Conditions
                            </Link>
                        </nav>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                            <p className="text-white/60">
                                © {new Date().getFullYear()} Migo . All rights
                                reserved.
                            </p>
                            <Link
                                href="/admin/login"
                                className={`rounded text-xs text-white/40 transition hover:text-white/80 ${focus}`}
                            >
                                Admin Login
                            </Link>
                        </div>
                    </div>
                </footer>
            </div>
        </>
    );
}