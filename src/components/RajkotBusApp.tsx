"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Bus,
  List,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  WifiOff,
} from "lucide-react";
import {
  formatFeedDate,
  formatMinutes,
  getIstNowMinutes,
  hydrateDataset,
  type Itinerary,
  type RouteInfo,
  type Stop,
  type TransitDataset,
} from "@/lib/transit";
import { PlanView } from "./PlanView";
import { RoutesView } from "./RoutesView";
import { StopsView } from "./StopsView";
import type { MapSelection } from "./TransitMap";

const TransitMap = dynamic(
  () => import("./TransitMap").then((m) => m.TransitMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#f1f3f5] text-xs text-muted">
        Loading vector map…
      </div>
    ),
  }
);

type TabKey = "plan" | "stops" | "routes" | "map";

const FAV_STORAGE_KEY = "rajkot-bus:fav-stops:v1";
const RECENT_STORAGE_KEY = "rajkot-bus:recent-pairs:v1";

function SidebarSkeleton() {
  return (
    <div className="space-y-4 p-5 animate-pulse">
      <div className="h-5 w-32 rounded bg-surface-subtle" />
      <div className="space-y-2">
        <div className="h-11 w-full rounded-xl bg-surface-subtle" />
        <div className="h-11 w-full rounded-xl bg-surface-subtle" />
      </div>
      <div className="flex gap-2">
        <div className="h-7 w-24 rounded-full bg-surface-subtle" />
        <div className="h-7 w-28 rounded-full bg-surface-subtle" />
      </div>
      <div className="pt-4 space-y-3 border-t border-line">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 w-full rounded-xl bg-surface-subtle/80" />
        ))}
      </div>
    </div>
  );
}

export function RajkotBusApp() {
  const [dataset, setDataset] = useState<TransitDataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>("plan");
  const [nowMin, setNowMin] = useState<number>(() => getIstNowMinutes());
  const [isOffline, setIsOffline] = useState(false);

  // Shared state so desktop split map always reflects the current view
  const [fromStop, setFromStop] = useState<Stop | null>(null);
  const [toStop, setToStop] = useState<Stop | null>(null);
  const [selectedItinerary, setSelectedItinerary] = useState<Itinerary | null>(null);
  const [selectedStopIdx, setSelectedStopIdx] = useState<number | null>(null);
  const [selectedRouteIdx, setSelectedRouteIdx] = useState<number | null>(null);
  const [selectedDirection, setSelectedDirection] = useState<number>(0);
  const [explicitMapSelection, setExplicitMapSelection] = useState<MapSelection | null>(null);

  const [favorites, setFavorites] = useState<number[]>([]);
  const [recentPairs, setRecentPairs] = useState<Array<{ from: string; to: string }>>([]);

  useEffect(() => {
    try {
      const savedFav = localStorage.getItem(FAV_STORAGE_KEY);
      if (savedFav) setFavorites(JSON.parse(savedFav));
      const savedRecent = localStorage.getItem(RECENT_STORAGE_KEY);
      if (savedRecent) setRecentPairs(JSON.parse(savedRecent));
    } catch {
      // ignore storage errors
    }

    const updateOnline = () => setIsOffline(!navigator.onLine);
    updateOnline();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    fetch("/transit-data.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((raw) => {
        setDataset(hydrateDataset(raw));
      })
      .catch((err) => setError(`Could not load Rajkot bus data: ${err.message}`));

    const timer = setInterval(() => setNowMin(getIstNowMinutes()), 30_000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, []);

  // Subtle keyboard shortcut: press "/" to focus active search input
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
        e.preventDefault();
        const input = document.querySelector<HTMLInputElement>("main input[type='search'], main input[type='text']");
        input?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggleFavorite = useCallback((stopIdx: number) => {
    setFavorites((prev) => {
      const next = prev.includes(stopIdx)
        ? prev.filter((id) => id !== stopIdx)
        : [stopIdx, ...prev];
      try {
        localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const recordPair = useCallback((from: string, to: string) => {
    setRecentPairs((prev) => {
      const filtered = prev.filter((p) => !(p.from === from && p.to === to));
      const next = [{ from, to }, ...filtered].slice(0, 3);
      try {
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const openStop = useCallback((stopIdx: number) => {
    setSelectedStopIdx(stopIdx);
    setExplicitMapSelection(null);
    setTab("stops");
  }, []);

  const openRoute = useCallback((routeIdx: number, direction = 0) => {
    setSelectedRouteIdx(routeIdx);
    setSelectedDirection(direction);
    setExplicitMapSelection(null);
    setTab("routes");
  }, []);

  const openItineraryOnMap = useCallback((itinerary: Itinerary) => {
    setSelectedItinerary(itinerary);
    setExplicitMapSelection({ kind: "itinerary", itinerary });
    setTab("map");
  }, []);

  const openStopOnMap = useCallback((stopIdx: number) => {
    setExplicitMapSelection({ kind: "stop", stopIdx });
    setTab("map");
  }, []);

  const openRouteOnMap = useCallback((route: RouteInfo, direction: number) => {
    setExplicitMapSelection({ kind: "route", route, direction });
    setTab("map");
  }, []);

  // Derive the active map selection automatically from the active tab + selection
  const mapSelection: MapSelection = useMemo(() => {
    if (tab === "map" && explicitMapSelection) return explicitMapSelection;
    if (!dataset) return { kind: "none" };
    if (tab === "plan") {
      if (selectedItinerary) return { kind: "itinerary", itinerary: selectedItinerary };
      if (fromStop) return { kind: "stop", stopIdx: fromStop.idx };
      return { kind: "none" };
    }
    if (tab === "stops") {
      if (selectedStopIdx !== null) return { kind: "stop", stopIdx: selectedStopIdx };
      return { kind: "none" };
    }
    if (tab === "routes") {
      if (selectedRouteIdx !== null && dataset.routes[selectedRouteIdx]) {
        return {
          kind: "route",
          route: dataset.routes[selectedRouteIdx],
          direction: selectedDirection,
        };
      }
      return { kind: "none" };
    }
    return explicitMapSelection ?? { kind: "none" };
  }, [
    dataset,
    tab,
    explicitMapSelection,
    selectedItinerary,
    fromStop,
    selectedStopIdx,
    selectedRouteIdx,
    selectedDirection,
  ]);

  const mapCaption = useMemo(() => {
    if (!dataset) return "";
    if (mapSelection.kind === "itinerary") {
      return mapSelection.itinerary.legs.map((l) => l.route.short).join(" → ");
    }
    if (mapSelection.kind === "route") {
      return `${mapSelection.route.short} · ${mapSelection.route.long}`;
    }
    if (mapSelection.kind === "stop") {
      return dataset.stops[mapSelection.stopIdx]?.name ?? "";
    }
    return `${dataset.meta.stopCount} stops across Rajkot`;
  }, [dataset, mapSelection]);

  const navItems: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: "plan", label: "Plan", icon: <ArrowLeftRight className="h-4 w-4" /> },
    { key: "stops", label: "Stops", icon: <MapPin className="h-4 w-4" /> },
    { key: "routes", label: "Routes", icon: <List className="h-4 w-4" /> },
    { key: "map", label: "Map", icon: <MapIcon className="h-4 w-4" /> },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-canvas lg:h-dvh lg:overflow-hidden">
      {/* Slim minimalist header */}
      <header className="sticky top-0 z-40 h-14 shrink-0 border-b border-line bg-white/95 backdrop-blur-sm">
        <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-5">
          <button
            type="button"
            onClick={() => {
              setTab("plan");
              setExplicitMapSelection(null);
            }}
            className="flex items-center gap-2 text-left"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brts text-white">
              <Bus className="h-4 w-4" />
            </span>
            <h1 className="text-[15px] font-bold tracking-tight text-ink">
              Rajkot Bus
            </h1>
          </button>

          {/* Desktop segmented tabs */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-0.5 rounded-lg bg-surface-subtle p-1"
          >
            {navItems.map((item) => {
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setTab(item.key);
                    if (item.key !== "map") setExplicitMapSelection(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition duration-150 ${
                    active
                      ? "bg-white text-ink shadow-xs"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Minimal status clock */}
          <div className="flex items-center gap-2 text-xs tabular-nums">
            {isOffline && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-soft px-2 py-0.5 font-medium text-amber-ink">
                <WifiOff className="h-3 w-3" />
                Offline
              </span>
            )}
            <span className="hidden sm:inline text-faint">Static schedules</span>
            <span className="font-semibold text-ink">{formatMinutes(nowMin)}</span>
          </div>
        </div>
      </header>

      {/* Main workspace: split screen on PC, focused single view on mobile */}
      <div className="flex flex-1 min-h-0">
        {/* Left rail (Plan / Stops / Routes) */}
        <main
          className={`flex flex-col w-full bg-white lg:border-r lg:border-line lg:overflow-y-auto pb-20 md:pb-0 ${
            tab === "map" ? "lg:hidden" : "lg:w-[420px] xl:w-[450px] lg:shrink-0"
          }`}
        >
          {error ? (
            <div className="p-6 text-center text-sm text-red-700">{error}</div>
          ) : !dataset ? (
            <SidebarSkeleton />
          ) : (
            <div className="flex-1">
              {tab === "plan" && (
                <PlanView
                  dataset={dataset}
                  nowMin={nowMin}
                  fromStop={fromStop}
                  toStop={toStop}
                  selectedItineraryId={selectedItinerary?.id ?? null}
                  onFromChange={setFromStop}
                  onToChange={setToStop}
                  onSelectItinerary={setSelectedItinerary}
                  onOpenItineraryOnMap={openItineraryOnMap}
                  onOpenStop={openStop}
                  recentPairs={recentPairs}
                  onRecordPair={recordPair}
                />
              )}

              {tab === "stops" && (
                <StopsView
                  dataset={dataset}
                  nowMin={nowMin}
                  selectedStopIdx={selectedStopIdx}
                  onSelectStop={setSelectedStopIdx}
                  favorites={favorites}
                  onToggleFavorite={toggleFavorite}
                  onOpenStopOnMap={openStopOnMap}
                  onPlanFrom={(s) => {
                    setFromStop(s);
                    setSelectedItinerary(null);
                    setTab("plan");
                  }}
                  onPlanTo={(s) => {
                    setToStop(s);
                    setSelectedItinerary(null);
                    setTab("plan");
                  }}
                  onOpenRoute={openRoute}
                />
              )}

              {tab === "routes" && (
                <RoutesView
                  dataset={dataset}
                  nowMin={nowMin}
                  selectedRouteIdx={selectedRouteIdx}
                  selectedDirection={selectedDirection}
                  onSelectRoute={(idx, dir) => {
                    setSelectedRouteIdx(idx);
                    setSelectedDirection(dir);
                  }}
                  onOpenRouteOnMap={openRouteOnMap}
                  onOpenStop={openStop}
                />
              )}

              {/* Full-bleed map tab on mobile */}
              {tab === "map" && (
                <div className="relative h-[calc(100dvh-3.5rem-4rem)] w-full lg:hidden">
                  <TransitMap
                    dataset={dataset}
                    selection={mapSelection}
                    onSelectStop={(s) => openStop(s.idx)}
                  />
                  {mapCaption && (
                    <div className="pointer-events-none absolute left-3 top-3 z-10 flex max-w-[68%] items-center gap-2 rounded-full border border-line bg-white/95 px-3 py-1.5 text-xs font-medium text-ink shadow-xs backdrop-blur-sm">
                      <span className="truncate">{mapCaption}</span>
                      {mapSelection.kind !== "none" && (
                        <button
                          type="button"
                          onClick={() => setExplicitMapSelection({ kind: "none" })}
                          aria-label="Reset map view"
                          className="pointer-events-auto text-muted hover:text-ink"
                        >
                          <RotateCcw className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Quiet attribution footer inside the rail on desktop */}
          {dataset && tab !== "map" && (
            <footer className="mt-auto border-t border-line bg-canvas px-4 py-3 text-[11px] text-faint sm:px-5">
              <span>
                Static GTFS ({formatFeedDate(dataset.meta.feedStart)}) · No live GPS ·{" "}
                <a
                  href="https://github.com/croyla/rrl-gtfs"
                  target="_blank"
                  rel="noreferrer"
                  className="text-muted hover:text-ink underline"
                >
                  rrl-gtfs
                </a>
              </span>
            </footer>
          )}
        </main>

        {/* Right persistent vector map on desktop (and full view when tab === "map") */}
        <section
          className={`relative hidden lg:block lg:flex-1 min-w-0 ${
            tab === "map" ? "lg:h-full" : ""
          }`}
        >
          {dataset ? (
            <>
              <TransitMap
                dataset={dataset}
                selection={mapSelection}
                onSelectStop={(s) => openStop(s.idx)}
              />
              <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-2 rounded-full border border-line bg-white/95 px-3 py-1.5 text-xs font-medium text-ink shadow-xs backdrop-blur-sm max-w-[65%]">
                <span className="truncate">{mapCaption}</span>
                {mapSelection.kind !== "none" && (
                  <button
                    type="button"
                    onClick={() => {
                      setExplicitMapSelection({ kind: "none" });
                      if (tab === "plan") setSelectedItinerary(null);
                      if (tab === "stops") setSelectedStopIdx(null);
                      if (tab === "routes") setSelectedRouteIdx(null);
                    }}
                    aria-label="Reset map view"
                    className="pointer-events-auto text-muted transition hover:text-ink"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#f1f3f5] text-xs text-muted">
              Loading map…
            </div>
          )}
        </section>
      </div>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-4 border-t border-line bg-white/95 backdrop-blur-md pb-safe md:hidden"
      >
        {navItems.map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setTab(item.key);
                if (item.key !== "map") setExplicitMapSelection(null);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition ${
                active ? "text-brts" : "text-faint"
              }`}
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full transition ${
                  active ? "bg-brts-soft text-brts" : ""
                }`}
              >
                {item.icon}
              </span>
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
