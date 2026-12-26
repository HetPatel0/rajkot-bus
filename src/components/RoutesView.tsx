"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Map as MapIcon, Search } from "lucide-react";
import {
  estimateHeadway,
  formatMinutes,
  getMainPattern,
  normalizeText,
  type RouteInfo,
  type TransitDataset,
} from "@/lib/transit";
import { RouteBadge } from "./RouteBadge";

interface RoutesViewProps {
  dataset: TransitDataset;
  nowMin: number;
  selectedRouteIdx: number | null;
  selectedDirection: number;
  onSelectRoute: (routeIdx: number | null, direction: number) => void;
  onOpenRouteOnMap: (route: RouteInfo, direction: number) => void;
  onOpenStop: (stopIdx: number) => void;
}

export function RoutesView({
  dataset,
  nowMin,
  selectedRouteIdx,
  selectedDirection,
  onSelectRoute,
  onOpenRouteOnMap,
  onOpenStop,
}: RoutesViewProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"ALL" | "BRTS" | "RMTS" | "FREQ">("ALL");

  const counts = useMemo(
    () => ({
      ALL: dataset.routes.length,
      BRTS: dataset.routes.filter((r) => r.type === "BRTS").length,
      RMTS: dataset.routes.filter((r) => r.type === "RMTS").length,
      FREQ: dataset.routes.filter((r) => r.trips >= 40).length,
    }),
    [dataset]
  );

  const filteredRoutes = useMemo(() => {
    const q = normalizeText(query);
    return dataset.routes.filter((r) => {
      if (filter === "BRTS" && r.type !== "BRTS") return false;
      if (filter === "RMTS" && r.type !== "RMTS") return false;
      if (filter === "FREQ" && r.trips < 40) return false;
      if (q && !r.norm.includes(q)) return false;
      return true;
    });
  }, [dataset, query, filter]);

  const activeRoute = selectedRouteIdx !== null ? dataset.routes[selectedRouteIdx] : null;
  const activePattern = useMemo(
    () => (activeRoute ? getMainPattern(dataset, activeRoute, selectedDirection) : null),
    [dataset, activeRoute, selectedDirection]
  );
  const headway = useMemo(
    () => (activeRoute ? estimateHeadway(dataset, activeRoute) : null),
    [dataset, activeRoute]
  );
  const availableDirs = useMemo(() => {
    if (!activeRoute) return [0];
    const dirs = Array.from(
      new Set(activeRoute.patterns.map((pIdx) => dataset.patterns[pIdx].d))
    ).sort();
    return dirs.length ? dirs : [0];
  }, [dataset, activeRoute]);

  const nextDepartures = useMemo(() => {
    if (!activePattern) return null;
    const upcoming = activePattern.t.filter((t) => t >= nowMin).slice(0, 6);
    if (upcoming.length > 0) return { list: upcoming, nextDay: false };
    return { list: activePattern.t.slice(0, 6), nextDay: true };
  }, [activePattern, nowMin]);

  // Route detail view
  if (activeRoute && activePattern) {
    return (
      <div className="flex flex-col bg-white min-h-full">
        <div className="border-b border-line px-4 py-4 sm:px-5">
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => onSelectRoute(null, 0)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All routes
            </button>
            <button
              type="button"
              onClick={() => onOpenRouteOnMap(activeRoute, activePattern.d)}
              className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs font-medium text-ink transition hover:bg-surface-subtle lg:hidden"
            >
              <MapIcon className="h-3 w-3" />
              Map
            </button>
          </div>

          <div className="flex items-start gap-3">
            <RouteBadge short={activeRoute.short} type={activeRoute.type} size="lg" />
            <div className="min-w-0">
              <h2 className="text-base font-semibold leading-snug text-ink">
                {activeRoute.long}
              </h2>
              <p className="mt-1 text-xs tabular-nums text-muted">
                {activeRoute.trips} trips/day
                {headway ? ` · ~${headway} min freq` : ""}
                {activeRoute.first !== null && activeRoute.last !== null
                  ? ` · ${formatMinutes(activeRoute.first)} – ${formatMinutes(activeRoute.last)}`
                  : ""}
              </p>
            </div>
          </div>

          {availableDirs.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {availableDirs.map((dir) => {
                const pat = getMainPattern(dataset, activeRoute, dir);
                const isDir = activePattern.d === dir;
                return (
                  <button
                    key={dir}
                    type="button"
                    onClick={() => onSelectRoute(activeRoute.idx, dir)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                      isDir
                        ? "bg-ink text-white"
                        : "bg-surface-subtle text-muted hover:text-ink"
                    }`}
                  >
                    To {pat?.h || `Direction ${dir}`}
                  </button>
                );
              })}
            </div>
          )}

          {nextDepartures && nextDepartures.list.length > 0 && (
            <div className="mt-4">
              <div className="mb-1.5 text-[11px] font-medium text-faint">
                {nextDepartures.nextDay ? "Tomorrow's first trips" : "Next departures from terminus"}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {nextDepartures.list.map((t, i) => (
                  <span
                    key={`${t}-${i}`}
                    className="rounded-md bg-surface-subtle px-2 py-0.5 text-xs font-semibold tabular-nums text-ink"
                  >
                    {formatMinutes(t)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-4 py-4 sm:px-5">
          <div className="mb-3 flex items-center justify-between text-xs text-muted tabular-nums">
            <span>{activePattern.s.length} stops</span>
            <span>~{activePattern.o[activePattern.o.length - 1]} min end-to-end</span>
          </div>

          <ol className="relative ml-2 border-l border-line-strong pl-5 space-y-0">
            {activePattern.s.map((sIdx, i) => {
              const s = dataset.stops[sIdx];
              const isFirst = i === 0;
              const isLast = i === activePattern.s.length - 1;
              const dotClass = isFirst
                ? "bg-brts border-white ring-2 ring-brts/25"
                : isLast
                ? "bg-ink border-white ring-2 ring-ink/15"
                : activeRoute.type === "BRTS"
                ? "bg-white border-brts"
                : "bg-white border-rmts";
              return (
                <li key={`${sIdx}-${i}`} className="relative pb-3 last:pb-0">
                  <span
                    className={`absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 ${dotClass}`}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenStop(sIdx)}
                      className={`text-left text-sm transition hover:text-brts hover:underline ${
                        isFirst || isLast ? "font-semibold text-ink" : "text-ink/85"
                      }`}
                    >
                      {s.name}
                    </button>
                    <span className="shrink-0 text-[11px] tabular-nums text-faint">
                      +{activePattern.o[i]}m
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    );
  }

  // Routes list view
  return (
    <div className="flex flex-col">
      <div className="border-b border-line bg-white px-4 pt-5 pb-4 sm:px-5">
        <h2 className="mb-3 text-lg font-semibold tracking-tight text-ink">Routes</h2>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Route number or stop (e.g. B1, R83, Gondal)"
            aria-label="Search routes"
            className="h-11 w-full rounded-xl border border-line bg-surface-subtle/70 pl-10 pr-4 text-sm font-medium placeholder:text-faint transition focus:border-line-strong focus:bg-white focus:outline-none"
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {(
            [
              ["ALL", `All ${counts.ALL}`],
              ["BRTS", `BRTS ${counts.BRTS}`],
              ["RMTS", `RMTS ${counts.RMTS}`],
              ["FREQ", `Frequent ${counts.FREQ}`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                filter === key
                  ? "bg-ink text-white"
                  : "bg-surface-subtle text-muted hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-line bg-white">
        {filteredRoutes.map((r) => (
          <button
            key={r.idx}
            type="button"
            onClick={() => onSelectRoute(r.idx, 0)}
            className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-surface-subtle/60 sm:px-5"
          >
            <RouteBadge short={r.short} type={r.type} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-ink">{r.long}</div>
              <div className="mt-0.5 text-xs tabular-nums text-faint">
                {r.trips}/day
                {r.first !== null && r.last !== null
                  ? ` · ${formatMinutes(r.first)} – ${formatMinutes(r.last)}`
                  : ""}
              </div>
            </div>
          </button>
        ))}
        {filteredRoutes.length === 0 && (
          <div className="px-5 py-10 text-center text-sm text-muted">
            No routes match your search.
          </div>
        )}
      </div>
    </div>
  );
}
