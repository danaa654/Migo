import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Point } from '@/components/booking/location-picker';

const dot = (html: string, color: string) =>
    L.divIcon({
        className: '',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
        html: `<div style="width:30px;height:30px;border-radius:50%;background:${color};color:#fff;border:3px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;font:700 13px Inter,Arial,sans-serif">${html}</div>`,
    });

const TEAL = '#0AA699';

// Navigation look: teal arrow with a soft halo for the rider, rotated to the direction of travel.
const arrowIcon = () =>
    L.divIcon({
        className: '',
        iconSize: [64, 64],
        iconAnchor: [32, 32],
        html: `<div style="position:relative;width:64px;height:64px"><div style="position:absolute;inset:6px;border-radius:50%;background:rgba(10,166,153,.22)"></div><div class="mm-arrow" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;transition:transform .5s linear"><svg width="34" height="34" viewBox="0 0 34 34"><path d="M17 3 L29 29 L17 23 L5 29 Z" fill="${TEAL}" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/></svg></div></div>`,
    });

// Teal map pin with a white centre, for where the rider is heading.
const pinIcon = () =>
    L.divIcon({
        className: '',
        iconSize: [40, 52],
        iconAnchor: [20, 50],
        html: `<svg width="40" height="52" viewBox="0 0 40 52" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))"><path d="M20 2C11 2 4 9 4 18c0 12 16 30 16 30s16-18 16-30C36 9 29 2 20 2z" fill="${TEAL}" stroke="#067F75" stroke-width="2"/><circle cx="20" cy="18" r="6.5" fill="#fff"/></svg>`,
    });

const bearing = (a: Point, b: Point) => {
    const r = Math.PI / 180;
    const y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r);
    const x =
        Math.cos(a.lat * r) * Math.sin(b.lat * r) -
        Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r);
    return (Math.atan2(y, x) / r + 360) % 360;
};
const metersApart = (a: Point, b: Point) =>
    Math.hypot((a.lat - b.lat) * 111320, (a.lng - b.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180));

/** Map for an active ride: pickup (A), destination (B) and the rider's moving marker, updated without redrawing the map. */
export default function LiveRideMap({
    pickup,
    destination,
    rider,
    route = null,
    routeKey = null,
    routeIsTrip = false,
    follow = false,
    navStyle = false,
    zoomPosition = 'topleft',
    softTiles = false,
    heading = null,
    navTarget = 'pickup',
    wheelZoom = false,
    className = 'h-72 w-full',
}: {
    pickup: Point | null;
    destination: Point | null;
    rider: Point | null;
    /** Road line as [lat, lng] points (from the server). null: no line is drawn. */
    route?: [number, number][] | null;
    /** Changes when the booking or leg changes: the map re-fits to the new line only then, never on a simple re-route. */
    routeKey?: string | null;
    /** true: pickup -> destination leg (red); false: rider -> pickup leg (green). */
    routeIsTrip?: boolean;
    /** Navigation mode: the map stays centred on the rider. Dragging the map pauses it; a Recenter button resumes. */
    follow?: boolean;
    /** The navigation look (blue line, teal arrow, teal pin) without following the rider. Used on the passenger's screen. */
    navStyle?: boolean;
    /** Where the zoom +/- buttons sit. Navigation uses 'topright' so the turn banner never covers them. */
    zoomPosition?: 'topleft' | 'topright';
    /** Softer, lighter look for the OpenStreetMap tiles (colors toned down so the route line stands out). */
    softTiles?: boolean;
    /** Direction of travel in degrees (from the GPS). When missing, it is worked out from the last movement. */
    heading?: number | null;
    /** While navigating, only the place the rider is heading to gets a pin. */
    navTarget?: 'pickup' | 'destination';
    /** true: the mouse wheel always zooms the map (rider screens). false: wheel zoom turns on after a click (default). */
    wheelZoom?: boolean;
    /** Size classes of the map box (default: 18rem tall). Pass e.g. "h-full w-full" to fill a parent. */
    className?: string;
}) {
    const el = useRef<HTMLDivElement>(null);
    const map = useRef<L.Map | null>(null);
    const pins = useRef<L.LayerGroup | null>(null);
    const riderMarker = useRef<L.Marker | null>(null);
    const fitted = useRef(false);
    const routeLayer = useRef<L.LayerGroup | null>(null);
    const fittedRoute = useRef<string | null>(null);
    const followRef = useRef(false);
    const pausedRef = useRef(false);
    const followZoomed = useRef(false);
    const lookRef = useRef(false);
    const markerMode = useRef<'dot' | 'arrow'>('dot');
    const prevRider = useRef<Point | null>(null);
    const lastBearing = useRef<number | null>(null);
    const [paused, setPaused] = useState(false);
    // Declared before the other effects so the refs are current when they run.
    useEffect(() => {
        followRef.current = follow;
        lookRef.current = follow || navStyle;
    }, [follow, navStyle]);

    useEffect(() => {
        if (!el.current) return;
        const m = L.map(el.current, {
            scrollWheelZoom: wheelZoom,
            zoomControl: false,
        }).setView(
            pickup ? [pickup.lat, pickup.lng] : [10.2092, 123.7589],
            15,
        );
        L.control.zoom({ position: zoomPosition }).addTo(m);
        // Wheel zoom turns on after a click on the map and off when the mouse leaves, so scrolling the page never gets stuck on it.
        if (!wheelZoom) {
            m.on('click', () => m.scrollWheelZoom.enable());
            m.on('mouseout', () => m.scrollWheelZoom.disable());
        }
        const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        }).addTo(m);
        // Softer, lighter look without a second tile provider (the CARTO styles now need an API key). Same OpenStreetMap tiles,
        // just toned down so the blue route line stands out. OSM's own tile server is for light use; for heavy traffic use a tile provider with a key or your own server.
        if (softTiles)
            osm.getContainer()?.style.setProperty(
                'filter',
                'saturate(0.55) brightness(1.07) contrast(0.92)',
            );
        // In follow mode, the rider dragging the map to look ahead pauses auto-centering until Recenter is pressed.
        m.on('dragstart', () => {
            if (followRef.current) {
                pausedRef.current = true;
                setPaused(true);
            }
        });
        pins.current = L.layerGroup().addTo(m);
        map.current = m;
        const fix = setTimeout(() => m.invalidateSize(), 150);
        // Keep tiles correct when the box changes size (rotating a phone, resizing the window).
        const watch = new ResizeObserver(() => m.invalidateSize());
        watch.observe(el.current);

        return () => {
            clearTimeout(fix);
            watch.disconnect();
            m.remove();
            map.current = null;
            riderMarker.current = null;
            markerMode.current = 'dot';
            routeLayer.current = null;
            fitted.current = false;
            fittedRoute.current = null;
        };
    }, []);

    useEffect(() => {
        if (!pins.current) return;
        pins.current.clearLayers();
        if (follow || navStyle) {
            // Navigation look: one teal pin, at the place the rider is heading to.
            const t = navTarget === 'destination' ? destination : pickup;
            if (t)
                L.marker([t.lat, t.lng], {
                    icon: pinIcon(),
                    title: navTarget === 'destination' ? 'Destination' : 'Pickup',
                }).addTo(pins.current);
            return;
        }
        if (pickup)
            L.marker([pickup.lat, pickup.lng], {
                icon: dot('A', '#16A36A'),
                title: 'Pickup',
            }).addTo(pins.current);
        if (destination)
            L.marker([destination.lat, destination.lng], {
                icon: dot('B', '#DC2626'),
                title: 'Destination',
            }).addTo(pins.current);
    }, [pickup?.lat, pickup?.lng, destination?.lat, destination?.lng, follow, navStyle, navTarget]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        const m = map.current;
        if (!m) return;
        if (!rider) {
            riderMarker.current?.remove();
            riderMarker.current = null;
            return;
        }
        const mode = lookRef.current ? 'arrow' : 'dot';
        const icon = () =>
            mode === 'arrow' ? arrowIcon() : dot('🏍', '#1B5240');
        if (!riderMarker.current) {
            riderMarker.current = L.marker([rider.lat, rider.lng], {
                icon: icon(),
                title: 'Your rider',
                zIndexOffset: 1000,
            }).addTo(m);
            markerMode.current = mode;
        } else {
            if (markerMode.current !== mode) {
                riderMarker.current.setIcon(icon());
                markerMode.current = mode;
            }
            riderMarker.current.setLatLng([rider.lat, rider.lng]);
        }

        // Point the arrow the way the rider is moving: GPS heading if the phone gives one, otherwise from the last movement.
        if (mode === 'arrow') {
            const prev = prevRider.current;
            if (heading != null && !Number.isNaN(heading))
                lastBearing.current = heading;
            else if (prev && metersApart(prev, rider) > 5)
                lastBearing.current = bearing(prev, rider);
            const arrow = riderMarker.current
                .getElement()
                ?.querySelector<HTMLElement>('.mm-arrow');
            if (arrow)
                arrow.style.transform = `rotate(${lastBearing.current ?? 0}deg)`;
        }
        if (!prevRider.current || metersApart(prevRider.current, rider) > 5)
            prevRider.current = { lat: rider.lat, lng: rider.lng };

        if (followRef.current) {
            if (!followZoomed.current) {
                // First position after navigation starts: jump to street level (no animation, so later pans can't cancel it).
                followZoomed.current = true;
                m.setView([rider.lat, rider.lng], Math.max(m.getZoom(), 17), {
                    animate: false,
                });
            } else if (!pausedRef.current)
                m.panTo([rider.lat, rider.lng], { animate: true, duration: 0.8 });
            return;
        }

        if (!fitted.current) {
            fitted.current = true;
            const pts: L.LatLngExpression[] = [[rider.lat, rider.lng]];
            if (pickup) pts.push([pickup.lat, pickup.lng]);
            m.fitBounds(L.latLngBounds(pts), {
                padding: [50, 50],
                maxZoom: 17,
            });
        }
    }, [rider?.lat, rider?.lng, follow, navStyle]); // eslint-disable-line react-hooks/exhaustive-deps

    // Road line. A white casing under the coloured line keeps it readable on top of the busy OpenStreetMap roads.
    useEffect(() => {
        const m = map.current;
        if (!m) return;
        routeLayer.current?.remove();
        routeLayer.current = null;
        if (!route || route.length < 2) return;

        // Navigation: thick blue line like a navigation app. Otherwise green (to pickup) / red (trip), so the two legs differ.
        const blue = '#1A6BFF';
        routeLayer.current = L.layerGroup([
            L.polyline(route, {
                color: '#fff',
                weight: lookRef.current ? 13 : 9,
                opacity: 0.95,
                lineCap: 'round',
                lineJoin: 'round',
            }),
            L.polyline(route, {
                color: lookRef.current
                    ? blue
                    : routeIsTrip
                      ? '#DC2626'
                      : '#16A36A',
                weight: lookRef.current ? 8 : 5,
                opacity: 1,
                lineCap: 'round',
                lineJoin: 'round',
            }),
        ]).addTo(m);

        // Fit once per booking/leg, not on every re-route, so the rider's own panning and zooming is respected.
        if (routeKey && fittedRoute.current !== routeKey) {
            fittedRoute.current = routeKey;
            fitted.current = true; // this fit replaces the rider/pickup fit
            if (followRef.current) return; // navigating: stay on the rider, don't zoom out to the whole route
            const pts: L.LatLngExpression[] = [...route];
            if (rider) pts.push([rider.lat, rider.lng]);
            m.fitBounds(L.latLngBounds(pts), {
                padding: [40, 40],
                maxZoom: 17,
            });
        }
    }, [route, routeKey, routeIsTrip, follow, navStyle]); // eslint-disable-line react-hooks/exhaustive-deps

    // Starting navigation: zoom in on the rider. Ending it: back to normal.
    useEffect(() => {
        pausedRef.current = false;
        setPaused(false);
        followZoomed.current = false;
        const m = map.current;
        if (follow && m && rider) {
            followZoomed.current = true;
            m.setView([rider.lat, rider.lng], Math.max(m.getZoom(), 17), {
                animate: false,
            });
        }
    }, [follow]); // eslint-disable-line react-hooks/exhaustive-deps

    return (
        <div className={`relative ${className}`}>
            <div
                ref={el}
                className="isolate z-0 h-full w-full overflow-hidden rounded-md border border-m-line bg-m-mint"
                aria-label="Live map of your ride"
            />
            {follow && (
                <button
                    type="button"
                    onClick={() => {
                        pausedRef.current = false;
                        setPaused(false);
                        if (rider && map.current)
                            map.current.setView(
                                [rider.lat, rider.lng],
                                Math.max(map.current.getZoom(), 17),
                            );
                    }}
                    aria-label="Recenter on my location"
                    title="Recenter"
                    className={`absolute top-[84px] z-10 grid size-[34px] place-items-center rounded-sm border-2 border-black/20 bg-white shadow-sm ${zoomPosition === 'topright' ? 'right-[10px]' : 'left-[10px]'} ${paused ? 'text-[#1D5FD8]' : 'text-[var(--b-muted)]'}`}
                >
                    <LocateFixed className="size-4" aria-hidden />
                </button>
            )}
        </div>
    );
}
