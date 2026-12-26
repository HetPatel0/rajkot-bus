"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  LocateFixed,
  Map as MapIcon,
  Navigation,
  Search,
  Star,
} from "lucide-react";
import {
  formatCountdown,
  formatDistance,
  formatMinutes,
  getStopDepartures,
  haversineMeters,
  normalizeText,
  type Stop,
  type TransitDataset,
} from "@/lib/transit";
import { RouteBadge } from "./RouteBadge";

interface StopsViewProps {
  dataset: TransitDataset;
  nowMin: number;
  selectedStopIdx: number | null;
  onSelectStop: (stopIdx: number | null) => void;
  favorites: number[];
  onToggleFavorite: (stopIdx: number) => void;
  onOpenStopOnMap: (stopIdx: number) => void;
  onPlanFrom: (stop: Stop) => void;
  onPlanTo: (stop: Stop) => void;
  onOpenRoute: (routeIdx: number, direction: number) => void;
}

export function StopsView({
  dataset,
  nowMin,
  selectedStopIdx,
  onSelectStop,
  favorites,
  onToggleFavorite,
  onOpenStopOnMap,
  onPlanFrom,
  onPlanTo,
  onOpenRoute,
}: StopsViewProps) {
  const [query, setQuery] = useState("");
  const [depFilter, setDepFilter] = useState<"ALL" | "BRTS" | "RMTS">("ALL");
  const [userPos, setUserPos] = useState<{ lat: number; lon: number } | null>(null);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const stopsList = useMemo(() => {
    const q = normalizeText(query);
    const seen = new Set<string>();
    const items: Array<{ stop: Stop; dist: number | null }> = [];

    const source = userPos
      ? dataset.stops
          .map((stop) => ({
            stop,
            dist: haversineMeters(userPos.lat, userPos.lon, stop.lat, stop.lon),
          }))
          .sort((a, b) => a.dist - b.dist)
      : dataset.popularStops.map((stop) => ({ stop, dist: null as number | null }));

    for (const item of source) {
      if (q && !item.stop.norm.includes(q)) continue;
      if (seen.has(item.stop.norm)) continue;
      seen.add(item.stop.norm);
      items.push(item);
      if (items.length >= 60) break;
    }
    return items;
  }, [dataset, query, userPos]);

  const activeStop = selectedStopIdx !== null ? dataset.stops[selectedStopIdx] : null;

  const departures = useMemo(() => {
    if (!activeStop) return [];
    return getStopDepartures(dataset, activeStop.idx, nowMin, depFilter, 40);
  }, [dataset, activeStop, nowMin, depFilter]);

  function handleLocate() {
    if (!navigator.geolocation) {
      setGeoMsg("Geolocation isn't supported in this browser.");
      return;
    }
    setLocating(true);
    setGeoMsg("Checking your location…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserPos({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setLocating(false);
        const nearest = dataset.stops
          .map((s) => haversineMeters(pos.coords.latitude, pos.coords.longitude, s.lat, s.lon))
          .sort((a, b) => a - b)[0];
        setGeoMsg(
          nearest > 25000
            ? `Sorted by distance (nearest stop is ${formatDistance(nearest)} away).`
            : "Sorted by distance from you."
        );
      },
      () => {
        setLocating(false);
        setGeoMsg("Location access denied. Showing busiest stops.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  // Detail board when a stop is selected
  if (activeStop) {
    const isFav = favorites.includes(activeStop.idx);
    return (
      <div className="flex flex-col bg-white min-h-full">
        <div className="border-b border-line px-4 py-4 sm:px-5">
          <button
            type="button"
            onClick={() => onSelectStop(null)}
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-muted transition hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All stops
          </button>

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold tracking-tight text-ink">
                {activeStop.name}
              </h2>
              <p className="mt-0.5 text-xs tabular-nums text-muted">
                Stop #{activeStop.id} · {activeStop.trips} scheduled buses/day
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggleFavorite(activeStop.idx)}
              aria-label={isFav ? "Remove saved stop" : "Save stop"}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition ${
                isFav
                  ? "border-amber-300 bg-amber-soft text-amber-ink"
                  : "border-line text-muted hover:border-line-strong hover:text-ink"
              }`}
            >
              <Star className={`h-4 w-4 ${isFav ? "fill-amber-500 text-amber-500" : ""}`} />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onPlanFrom(activeStop)}
              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-xs font-medium text-white transition hover:bg-neutral-800"
            >
              <Navigation className="h-3 w-3" />
              From here
            </button>
            <button
              type="button"
              onClick={() => onPlanTo(activeStop)}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-surface-subtle"
            >
              To here
            </button>
            <button
              type="button"
              onClick={() => onOpenStopOnMap(activeStop.idx)}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-surface-subtle lg:hidden"
            >
              <MapIcon className="h-3 w-3" />
              Map
            </button>
          </div>
        </div>

        {/* Filter bar */}
        <div className="flex items-center justify-between border-b border-line bg-canvas px-4 py-2 sm:px-5">
          <div className="flex gap-1">
            {(["ALL", "BRTS", "RMTS"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setDepFilter(t)}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                  depFilter === t
                    ? "bg-white text-ink shadow-xs border border-line"
                    : "text-muted hover:text-ink"
                }`}
              >
                {t === "ALL" ? "All" : t}
              </button>
            ))}
          </div>
          <span className="text-[11px] tabular-nums text-faint">
            From {formatMinutes(nowMin)}
          </span>
        </div>

        {/* Departures */}
        <div className="divide-y divide-line">
          {departures.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted">
              No {depFilter === "ALL" ? "" : depFilter} departures listed.
            </p>
          ) : (
            departures.map((d, i) => (
              <button
                key={`${d.route.idx}-${d.direction}-${d.depMin}-${i}`}
                type="button"
                onClick={() => onOpenRoute(d.routeIdx, d.direction)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-surface-subtle/60 sm:px-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <RouteBadge short={d.route.short} type={d.route.type} />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-ink">
                      {d.headsign}
                    </div>
                    <div className="text-xs text-faint">
                      {d.stopsRemaining} stops left
                    </div>
                  </div>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <div
                    className={`text-sm font-bold ${
                      d.nextDay ? "text-amber-ink" : d.waitMin <= 10 ? "text-brts" : "text-ink"
                    }`}
                  >
                    {d.nextDay ? "Tomorrow" : formatCountdown(d.waitMin)}
                  </div>
                  <div className="text-[11px] text-faint">{formatMinutes(d.depMin)}</div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    );
  }

  // Stop directory view
  return (
    <div className="flex flex-col">
      <div className="border-b border-line bg-white px-4 pt-5 pb-4 sm:px-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight text-ink">Stops</h2>
          <button
            type="button"
            onClick={handleLocate}
            disabled={locating}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-surface-subtle disabled:opacity-60"
          >
            <LocateFixed className="h-3.5 w-3.5 text-brts" />
            {locating ? "Locating…" : "Near me"}
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 760 stops"
            aria-label="Search stops"
            className="h-11 w-full rounded-xl border border-line bg-surface-subtle/70 pl-10 pr-4 text-sm font-medium placeholder:text-faint transition focus:border-line-strong focus:bg-white focus:outline-none"
          />
        </div>

        {geoMsg && <p className="mt-2 text-xs text-muted">{geoMsg}</p>}

        {favorites.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {favorites.map((idx) => {
              const s = dataset.stops[idx];
              if (!s) return null;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSelectStop(idx)}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-soft px-2.5 py-1 text-xs font-medium text-amber-ink transition hover:opacity-85"
                >
                  <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                  {s.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="divide-y divide-line bg-white">
        {stopsList.map(({ stop, dist }) => (
          <button
            key={stop.idx}
            type="button"
            onClick={() => onSelectStop(stop.idx)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-surface-subtle/60 sm:px-5"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {favorites.includes(stop.idx) && (
                  <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-500" />
                )}
                <span className="truncate text-sm font-medium text-ink">{stop.name}</span>
              </div>
              <div className="mt-0.5 text-xs tabular-nums text-faint">
                {stop.trips} buses/day
              </div>
            </div>
            <span className="shrink-0 text-xs font-medium tabular-nums text-muted">
              {dist !== null ? formatDistance(dist) : "→"}
            </span>
          </button>
        ))}
        {stopsList.length === 0 && (
          <div className="px-5 py-10 text-center text-sm text-muted">
            No stops match &ldquo;{query}&rdquo;.
          </div>
        )}
      </div>
    </div>
  );
}
