"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import type { GlobeMethods, GlobeProps } from "react-globe.gl";
import { RotateCcw, Search, Snowflake, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { City } from "@/lib/cities";

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const Globe = dynamic(() => import("react-globe.gl"), {
  ssr: false,
  loading: () => (
    <div
      role="status"
      aria-label="Loading the globe"
      className="flex h-full w-full items-center justify-center"
    >
      <div className="relative h-12 w-12">
        <div className="absolute inset-0 animate-ping rounded-full bg-amber-300/30" />
        <div className="absolute inset-2 animate-pulse rounded-full bg-red-500/60" />
      </div>
    </div>
  ),
}) as React.ComponentType<
  GlobeProps & { ref?: React.Ref<GlobeMethods | undefined> }
>;

/** three-globe draws the globe with this radius, in scene units. */
const GLOBE_RADIUS = 100;
/** globe.gl's default camera field of view, in degrees. */
const CAMERA_FOV = 50;
/** Camera altitudes are in globe radii above the surface. */
const HOME_ALTITUDE = 2.3;
const CITY_ALTITUDE = 1.1;
const MIN_ALTITUDE = 0.12;
const MAX_ALTITUDE = 4;

/**
 * How many city names show at each zoom level. The list is checked top down
 * and the first tier whose minimum the camera is above wins.
 */
const ZOOM_TIERS = [
  { minAltitude: 1.6, maxRank: 0, hint: "Zoom in to see city names" },
  { minAltitude: 0.9, maxRank: 25, hint: "Names shown for the top 25" },
  { minAltitude: 0.45, maxRank: 100, hint: "Names shown for the top 100" },
  { minAltitude: 0, maxRank: Number.POSITIVE_INFINITY, hint: "All 200 names shown" },
] as const;

/** Marker radius on screen, in pixels. */
const MARKER_PX = { active: 4.5, top10: 4, top50: 3, rest: 2.2 } as const;
const RING_PX = 18;

const COLORS = {
  active: "#ffffff",
  top10: "#ff4d5a",
  rest: "#f6c453",
} as const;

/**
 * Altitude changes on every zoom frame. Rounding it to steps of 25% keeps
 * React from re-rendering the globe layers more than a dozen times per zoom.
 */
function quantizeAltitude(altitude: number) {
  const step = Math.round(Math.log(altitude) / Math.log(1.25));
  return Math.pow(1.25, step);
}

/** Degrees of arc covered by one screen pixel at the point under the camera. */
function degreesPerPixel(altitude: number, canvasPx: number) {
  const visibleUnits =
    2 * GLOBE_RADIUS * altitude * Math.tan(((CAMERA_FOV / 2) * Math.PI) / 180);
  const unitsPerDegree = (Math.PI * GLOBE_RADIUS) / 180;
  return visibleUnits / Math.max(canvasPx, 1) / unitsPerDegree;
}

function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
}

function filterCities(cities: City[], query: string) {
  const q = normalize(query.trim());
  if (!q) return cities;
  return cities.filter(
    (city) => normalize(city.name).includes(q) || normalize(city.country).includes(q),
  );
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeToReducedMotion(onChange: () => void) {
  const mq = window.matchMedia(REDUCED_MOTION_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function usePrefersReducedMotion() {
  return React.useSyncExternalStore(
    subscribeToReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  );
}

/**
 * The element's size. The globe canvas fills its whole area, so a zoomed-in
 * globe runs to the edges instead of being cut off by a square canvas.
 */
function useElementSize(ref: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = React.useState({ width: 420, height: 420 });

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const width = Math.max(200, el.clientWidth || 420);
      const height = Math.max(200, el.clientHeight || 420);
      setSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height },
      );
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return size;
}

function useElementHeight(ref: React.RefObject<HTMLElement | null>) {
  const [height, setHeight] = React.useState(600);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setHeight(el.clientHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return height;
}

const WIDE_QUERY = "(min-width: 768px)";

function subscribeToWide(onChange: () => void) {
  const mq = window.matchMedia(WIDE_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function useIsWide() {
  return React.useSyncExternalStore(
    subscribeToWide,
    () => window.matchMedia(WIDE_QUERY).matches,
    () => true,
  );
}

/**
 * Where the "current city" line sits in the list, as a share of its height.
 * Wide screens use the middle. Phones use a line near the top, so the list
 * starts right under the search box instead of below the fold.
 */
const LIST_ANCHOR = { wide: 0.5, narrow: 0.2 } as const;
const LIST_ITEM_HALF_HEIGHT = 28;

type CardState = {
  rank: number;
  x: number;
  y: number;
  side: "right" | "left";
  mobile: boolean;
};

const CARD_WIDTH = 320;

function cardPositionFor(el: HTMLElement | null | undefined): Omit<CardState, "rank"> {
  const mobile = window.innerWidth < 768;
  if (!el || mobile) return { x: 0, y: 0, side: "right", mobile };

  const rect = el.getBoundingClientRect();
  let side: CardState["side"] = "right";
  let x = rect.right + 16;
  if (x + CARD_WIDTH > window.innerWidth - 20) {
    side = "left";
    x = rect.left - CARD_WIDTH - 16;
  }
  const halfCard = 170;
  const y = Math.min(
    Math.max(rect.top + rect.height / 2, halfCard),
    window.innerHeight - halfCard,
  );
  return { x: Math.max(20, x), y, side, mobile };
}

export type InteractiveGlobeExplorerProps = {
  cities: City[];
  initialRank?: number;
  globeTextureUrl?: string;
  className?: string;
};

export function InteractiveGlobeExplorer({
  cities,
  initialRank = 1,
  globeTextureUrl = `${BASE_PATH}/textures/earth-night.jpg`,
  className,
}: InteractiveGlobeExplorerProps) {
  const reduceMotion = usePrefersReducedMotion();
  const globeRef = React.useRef<GlobeMethods | undefined>(undefined);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const cityRefs = React.useRef<Record<number, HTMLButtonElement | null>>({});
  const isScrollingProgrammatically = React.useRef(false);
  const scrollTimer = React.useRef<number | undefined>(undefined);
  const scrollFrame = React.useRef<number | null>(null);
  const activeRankRef = React.useRef(initialRank);
  const selectFromGlobeRef = React.useRef<(city: City) => void>(() => {});
  const globeSize = useElementSize(containerRef);
  const listHeight = useElementHeight(scrollContainerRef);
  const isWide = useIsWide();
  const listAnchor = isWide ? LIST_ANCHOR.wide : LIST_ANCHOR.narrow;

  const [query, setQuery] = React.useState("");
  const [activeRank, setActiveRank] = React.useState(initialRank);
  const [card, setCard] = React.useState<CardState | null>(null);
  const [altitude, setAltitude] = React.useState(() => quantizeAltitude(HOME_ALTITUDE));

  const byRank = React.useMemo(
    () => new Map(cities.map((city) => [city.rank, city])),
    [cities],
  );
  const visibleCities = React.useMemo(() => filterCities(cities, query), [cities, query]);
  const activeCity = byRank.get(activeRank);
  const cardCity = card ? byRank.get(card.rank) : undefined;
  const tier =
    ZOOM_TIERS.find((t) => altitude >= t.minAltitude) ?? ZOOM_TIERS[ZOOM_TIERS.length - 1];
  // The camera's field of view is vertical, so scale against the canvas height.
  const degPerPx = degreesPerPixel(altitude, globeSize.height);

  const activate = React.useCallback((rank: number) => {
    activeRankRef.current = rank;
    setActiveRank(rank);
  }, []);

  const stopRotation = React.useCallback(() => {
    const controls = globeRef.current?.controls();
    if (controls) controls.autoRotate = false;
  }, []);

  const focusGlobe = React.useCallback(
    (city: City, ms: number, altitudeCap?: number) => {
      const globe = globeRef.current;
      if (!globe) return;
      const current = globe.pointOfView().altitude;
      const nextAltitude = altitudeCap === undefined ? current : Math.min(current, altitudeCap);
      globe.pointOfView(
        { lat: city.lat, lng: city.lng, altitude: nextAltitude },
        reduceMotion ? 0 : ms,
      );
    },
    [reduceMotion],
  );

  const handleGlobeReady = React.useCallback(() => {
    const globe = globeRef.current;
    if (!globe) return;
    const start = byRank.get(initialRank) ?? cities[0];
    if (start) {
      globe.pointOfView(
        { lat: start.lat, lng: start.lng, altitude: HOME_ALTITUDE },
        reduceMotion ? 0 : 1000,
      );
    }
    const controls = globe.controls();
    controls.enableZoom = true;
    controls.minDistance = GLOBE_RADIUS * (1 + MIN_ALTITUDE);
    controls.maxDistance = GLOBE_RADIUS * (1 + MAX_ALTITUDE);
    controls.autoRotate = !reduceMotion;
    controls.autoRotateSpeed = 0.35;
    // Any drag or zoom hands the globe to the viewer.
    controls.addEventListener("start", stopRotation);
  }, [byRank, cities, initialRank, reduceMotion, stopRotation]);

  const handleZoom = React.useCallback((pov: { altitude: number }) => {
    const next = quantizeAltitude(pov.altitude);
    setAltitude((prev) => (prev === next ? prev : next));
  }, []);

  const selectFromList = React.useCallback(
    (city: City, event: React.MouseEvent<HTMLElement>) => {
      activate(city.rank);
      setCard({ rank: city.rank, ...cardPositionFor(event.currentTarget) });
      stopRotation();
      focusGlobe(city, 1000, CITY_ALTITUDE);
    },
    [activate, focusGlobe, stopRotation],
  );

  const selectFromGlobe = React.useCallback(
    (city: City) => {
      activate(city.rank);
      stopRotation();
      focusGlobe(city, 800, CITY_ALTITUDE);

      // Scroll only the list. scrollIntoView would also scroll the page and
      // every overflow-hidden ancestor, which knocks the layout out of place.
      const container = scrollContainerRef.current;
      const item = cityRefs.current[city.rank];
      if (container && item) {
        isScrollingProgrammatically.current = true;
        container.scrollTo({
          top: item.offsetTop + item.offsetHeight / 2 - container.clientHeight * listAnchor,
          behavior: reduceMotion ? "auto" : "smooth",
        });
      }
      window.clearTimeout(scrollTimer.current);
      scrollTimer.current = window.setTimeout(() => {
        isScrollingProgrammatically.current = false;
        setCard({ rank: city.rank, ...cardPositionFor(cityRefs.current[city.rank]) });
      }, reduceMotion ? 50 : 700);
    },
    [activate, focusGlobe, listAnchor, reduceMotion, stopRotation],
  );

  React.useEffect(() => {
    selectFromGlobeRef.current = selectFromGlobe;
  }, [selectFromGlobe]);

  const handleScroll = React.useCallback(() => {
    if (isScrollingProgrammatically.current || scrollFrame.current !== null) return;

    scrollFrame.current = window.requestAnimationFrame(() => {
      scrollFrame.current = null;
      const container = scrollContainerRef.current;
      if (!container) return;

      const containerRect = container.getBoundingClientRect();
      const anchorLine = container.clientHeight * listAnchor;
      let closest: City | null = null;
      let minDistance = Number.POSITIVE_INFINITY;

      for (const city of visibleCities) {
        const element = cityRefs.current[city.rank];
        if (!element) continue;
        const rect = element.getBoundingClientRect();
        const distance = Math.abs(rect.top - containerRect.top + rect.height / 2 - anchorLine);
        if (distance < minDistance) {
          minDistance = distance;
          closest = city;
        }
      }

      if (closest && closest.rank !== activeRankRef.current) {
        activate(closest.rank);
        setCard(null);
        stopRotation();
        focusGlobe(closest, 500);
      }
    });
  }, [activate, focusGlobe, listAnchor, stopRotation, visibleCities]);

  const handleQueryChange = React.useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const next = event.target.value;
      setQuery(next);
      setCard(null);
      const first = filterCities(cities, next)[0];
      if (first) {
        activate(first.rank);
        focusGlobe(first, 600);
      }
      scrollContainerRef.current?.scrollTo({ top: 0 });
    },
    [activate, cities, focusGlobe],
  );

  const resetView = React.useCallback(() => {
    setCard(null);
    const globe = globeRef.current;
    if (!globe) return;
    const { lat, lng } = globe.pointOfView();
    globe.pointOfView({ lat, lng, altitude: HOME_ALTITUDE }, reduceMotion ? 0 : 900);
  }, [reduceMotion]);

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCard(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  React.useEffect(
    () => () => {
      window.clearTimeout(scrollTimer.current);
      if (scrollFrame.current !== null) window.cancelAnimationFrame(scrollFrame.current);
    },
    [],
  );

  // Globe layers -------------------------------------------------------------

  const labelCities = React.useMemo(
    () =>
      visibleCities.filter((city) => city.rank <= tier.maxRank || city.rank === activeRank),
    [visibleCities, tier.maxRank, activeRank],
  );

  const ringData = React.useMemo(
    () => (activeCity && visibleCities.includes(activeCity) ? [activeCity] : []),
    [activeCity, visibleCities],
  );

  const pointColor = React.useCallback(
    (d: object) => {
      const city = d as City;
      if (city.rank === activeRank) return COLORS.active;
      return city.rank <= 10 ? COLORS.top10 : COLORS.rest;
    },
    [activeRank],
  );

  const pointRadius = React.useCallback(
    (d: object) => {
      const city = d as City;
      const px =
        city.rank === activeRank
          ? MARKER_PX.active
          : city.rank <= 10
            ? MARKER_PX.top10
            : city.rank <= 50
              ? MARKER_PX.top50
              : MARKER_PX.rest;
      return px * degPerPx;
    },
    [activeRank, degPerPx],
  );

  const pointLabel = React.useCallback((d: object) => {
    const city = d as City;
    return `<div class="globe-tip"><span class="globe-tip-rank">#${city.rank}</span> ${escapeHtml(
      city.name,
    )}<span class="globe-tip-country">${escapeHtml(city.country)}</span></div>`;
  }, []);

  const makeLabel = React.useCallback(
    (d: object) => {
      const city = d as City;
      const el = document.createElement("button");
      el.type = "button";
      el.className = "globe-label";
      el.dataset.rank = String(city.rank);
      el.dataset.active = String(city.rank === activeRank);
      el.dataset.top = String(city.rank <= 10);
      // The list on the left is the keyboard and screen reader path.
      el.tabIndex = -1;
      el.setAttribute("aria-hidden", "true");

      const text = document.createElement("span");
      text.className = "globe-label-text";
      const rank = document.createElement("span");
      rank.className = "globe-label-rank";
      rank.textContent = String(city.rank);
      text.append(rank, city.name);
      el.append(text);

      el.addEventListener("click", (event) => {
        event.stopPropagation();
        selectFromGlobeRef.current(city);
      });
      // Labels sit above the WebGL canvas, so pass wheel zoom through to it.
      el.addEventListener(
        "wheel",
        (event) => {
          const canvas = containerRef.current?.querySelector("canvas");
          if (!canvas) return;
          event.preventDefault();
          canvas.dispatchEvent(new WheelEvent("wheel", event));
        },
        { passive: false },
      );
      return el;
    },
    [activeRank],
  );

  const setLabelVisibility = React.useCallback((el: HTMLElement, isVisible: boolean) => {
    el.dataset.visible = String(isVisible);
    el.style.opacity = isVisible ? "1" : "0";
  }, []);

  // Hide a label when it overlaps one that outranks it. The active city wins,
  // then lower rank numbers. Runs every sixth frame while the page is open.
  React.useEffect(() => {
    let frame = 0;
    let tick = 0;
    const loop = () => {
      frame = window.requestAnimationFrame(loop);
      if (++tick % 6 !== 0) return;
      const root = containerRef.current;
      if (!root) return;

      const labels = [...root.querySelectorAll<HTMLElement>(".globe-label")]
        .map((el) => ({
          el,
          rank: Number(el.dataset.rank),
          active: el.dataset.active === "true",
          visible: el.dataset.visible !== "false",
          rect: (el.firstElementChild ?? el).getBoundingClientRect(),
        }))
        .sort((a, b) => Number(b.active) - Number(a.active) || a.rank - b.rank);

      const kept: DOMRect[] = [];
      const gap = 3;
      for (const label of labels) {
        const r = label.rect;
        const collides =
          label.visible &&
          kept.some(
            (k) =>
              r.left < k.right + gap &&
              r.right > k.left - gap &&
              r.top < k.bottom + gap &&
              r.bottom > k.top - gap,
          );
        label.el.dataset.collides = String(collides);
        if (label.visible && !collides) kept.push(r);
      }
    };
    frame = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const ringColor = React.useCallback(
    () => (t: number) => `rgba(246, 196, 83, ${Math.max(0, 1 - t).toFixed(3)})`,
    [],
  );

  const handlePointHover = React.useCallback((point: object | null) => {
    if (containerRef.current) containerRef.current.style.cursor = point ? "pointer" : "";
  }, []);

  const handlePointClick = React.useCallback((point: object) => {
    selectFromGlobeRef.current(point as City);
  }, []);

  return (
    <div
      className={cn(
        "relative flex h-[680px] w-full flex-col overflow-hidden rounded-3xl border border-amber-100/10 bg-[#07111d]/60 text-white shadow-[0_30px_120px_-70px_rgba(246,196,83,0.55)] md:flex-row",
        className,
      )}
    >
      {/* Phones stack the globe above the list; wider screens put the list on the left. */}
      <div className="relative z-10 order-2 flex min-h-0 w-full flex-1 flex-col md:order-1 md:w-[46%] md:max-w-[520px] md:min-w-[300px] md:flex-none">
        <div className="px-5 pt-4 sm:px-8 md:px-10 md:pt-5">
          <label htmlFor="city-search" className="sr-only">
            Search cities or countries
          </label>
          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-white/40"
            />
            <input
              id="city-search"
              type="search"
              value={query}
              onChange={handleQueryChange}
              placeholder="Search 200 cities or countries"
              autoComplete="off"
              className="h-10 w-full rounded-full border border-white/15 bg-white/5 pr-4 pl-9 text-sm text-white placeholder:text-white/40 focus-visible:border-amber-200/60 focus-visible:ring-2 focus-visible:ring-amber-200/30 focus-visible:outline-none"
            />
          </div>
          <p className="mt-2 text-xs text-white/40" aria-live="polite">
            {query
              ? `${visibleCities.length} of ${cities.length} cities match`
              : "Scroll the list to fly around the globe"}
          </p>
        </div>

        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="relative min-h-0 flex-1 overflow-y-auto px-5 [mask-image:linear-gradient(to_bottom,transparent,black_18%,black_82%,transparent)] [scrollbar-width:none] sm:px-8 md:px-10 [&::-webkit-scrollbar]:hidden"
          style={{
            paddingTop: `${Math.max(listHeight * listAnchor - LIST_ITEM_HALF_HEIGHT, 0)}px`,
            paddingBottom: `${Math.max(listHeight * (1 - listAnchor) - LIST_ITEM_HALF_HEIGHT, 0)}px`,
          }}
        >
          {visibleCities.length === 0 && (
            <p className="text-lg text-white/50">No cities match “{query}”.</p>
          )}
          {visibleCities.map((city) => {
            const isActive = activeRank === city.rank;
            const isOpen = card?.rank === city.rank;

            return (
              <button
                key={city.rank}
                ref={(el) => {
                  cityRefs.current[city.rank] = el;
                }}
                type="button"
                aria-pressed={isActive}
                onClick={(event) => selectFromList(city, event)}
                className={cn(
                  "relative flex items-baseline gap-3 py-1.5 text-left font-heading text-2xl font-medium tracking-tight transition-all duration-500 ease-out md:py-2 md:text-3xl lg:text-4xl",
                  isActive
                    ? "translate-x-1 text-amber-200"
                    : "text-white/25 hover:text-white/55",
                )}
              >
                <span
                  className={cn(
                    "w-8 shrink-0 text-right font-sans text-xs font-semibold tabular-nums md:text-sm",
                    isActive ? "text-red-400" : "text-white/25",
                  )}
                >
                  {city.rank}
                </span>
                <span className="flex items-center gap-3">
                  {city.name}
                  {isOpen && (
                    <span aria-hidden className="flex items-center text-amber-200">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M15 18l-6-6 6-6" />
                      </svg>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="-ml-3">
                        <path d="M15 18l-6-6 6-6" />
                      </svg>
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative order-1 flex h-[46%] w-full shrink-0 items-center justify-center overflow-hidden md:order-2 md:h-auto md:w-auto md:flex-1"
      >
        <div className="relative">
          <div className="absolute inset-0 -z-10 blur-3xl">
            <div className="absolute top-1/2 left-1/2 h-[80%] w-[80%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-400/10" />
          </div>
          <Globe
            ref={globeRef}
            width={globeSize.width}
            height={globeSize.height}
            globeImageUrl={globeTextureUrl}
            backgroundColor="rgba(0,0,0,0)"
            showAtmosphere
            atmosphereColor="#9cc9ff"
            atmosphereAltitude={0.18}
            pointsData={visibleCities}
            pointLat="lat"
            pointLng="lng"
            pointColor={pointColor}
            pointRadius={pointRadius}
            pointAltitude={0.004}
            pointResolution={16}
            pointsTransitionDuration={0}
            pointLabel={pointLabel}
            onPointClick={handlePointClick}
            onPointHover={handlePointHover}
            htmlElementsData={labelCities}
            htmlLat="lat"
            htmlLng="lng"
            htmlAltitude={0.006}
            htmlElement={makeLabel}
            htmlTransitionDuration={0}
            htmlElementVisibilityModifier={setLabelVisibility}
            ringsData={ringData}
            ringLat="lat"
            ringLng="lng"
            ringColor={ringColor}
            ringMaxRadius={RING_PX * degPerPx}
            ringPropagationSpeed={RING_PX * degPerPx * 1.4}
            ringRepeatPeriod={reduceMotion ? 0 : 1300}
            onZoom={handleZoom}
            onGlobeReady={handleGlobeReady}
            enablePointerInteraction
            animateIn={!reduceMotion}
          />
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={resetView}
          className="absolute top-4 right-4 z-10 border-white/15 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
        >
          <RotateCcw aria-hidden />
          Whole globe
        </Button>

        <p className="pointer-events-none absolute bottom-4 left-1/2 z-10 hidden -translate-x-1/2 text-center text-xs whitespace-nowrap text-white/45 md:block">
          <span className="text-amber-200/80">{tier.hint}.</span> Drag to spin, scroll or
          pinch to zoom.
        </p>
      </div>

      {card && cardCity && (
        <CityCard
          city={cardCity}
          card={card}
          onClose={() => setCard(null)}
        />
      )}
    </div>
  );
}

function CityCard({
  city,
  card,
  onClose,
}: {
  city: City;
  card: CardState;
  onClose: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-labelledby="city-card-title"
      className={cn(
        "fixed z-50 w-80 max-w-[calc(100vw-2.5rem)] rounded-2xl border border-amber-100/20 bg-[#0c1a2a]/95 text-white shadow-2xl shadow-black/50 backdrop-blur-md",
        card.mobile && "bottom-5 left-1/2",
      )}
      style={
        card.mobile
          ? { transform: "translateX(-50%)" }
          : { left: `${card.x}px`, top: `${card.y}px`, transform: "translateY(-50%)" }
      }
    >
      {!card.mobile && (
        <div
          aria-hidden
          className={cn(
            "absolute top-1/2 h-4 w-4 -translate-y-1/2 rotate-45 bg-[#0c1a2a]",
            card.side === "right"
              ? "-left-2 border-b border-l border-amber-100/20"
              : "-right-2 border-t border-r border-amber-100/20",
          )}
        />
      )}
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-full bg-red-500/90 px-2 py-0.5 font-semibold tabular-nums text-white">
              #{city.rank}
            </span>
            <span className="truncate text-white/50">{city.region}</span>
          </div>
          <h2 id="city-card-title" className="mt-2 font-heading text-2xl leading-tight text-amber-50">
            {city.name}
          </h2>
          <p className="text-sm text-white/60">{city.country}</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Close ${city.name} details`}
          onClick={onClose}
          className="-mr-1 shrink-0 text-white/60 hover:bg-white/10 hover:text-white"
        >
          <X aria-hidden />
        </Button>
      </div>

      <p className="px-4 pt-3 text-sm leading-relaxed text-white/85">{city.blurb}</p>

      <div className="mx-4 mt-3 mb-4 rounded-xl border border-white/5 bg-white/5 p-3">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-amber-200 uppercase">
          <Snowflake aria-hidden className="size-3.5" />
          In December
        </p>
        <p className="mt-1 text-sm leading-relaxed text-white/80">{city.december}</p>
      </div>

      {city.advisory && (
        <p className="flex items-start gap-2 border-t border-white/10 px-4 py-3 text-xs leading-relaxed text-amber-100/85">
          <TriangleAlert aria-hidden className="mt-px size-4 shrink-0 text-amber-300" />
          Check current government travel advisories before planning a trip.
        </p>
      )}
    </div>
  );
}

export default InteractiveGlobeExplorer;
