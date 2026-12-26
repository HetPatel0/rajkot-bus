"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Map as MapIcon, Search } from "lucide-react";
import { trackRouteView } from "@/lib/analytics";
import { getMessages, type Lang } from "@/lib/i18n";
import {
  buildAbsoluteUrl,
  buildRouteShareText,
  buildSearchString,
} from "@/lib/share";
import { localizeStopName } from "@/lib/stops-gu";
import {
  estimateHeadway,
  formatMinutes,
  getMainPattern,
  matchesRouteQuery,
  type RouteInfo,
  type TransitDataset,
} from "@/lib/transit";
import { RouteBadge } from "./RouteBadge";
import { ShareMenu } from "./ShareMenu";

interface RoutesViewProps {
  dataset: TransitDataset;
  nowMin: number;
  lang: Lang;
  selectedRouteIdx: number | null;
  selectedDirection: number;
  onSelectRoute: (routeIdx: number | null, direction: number) => void;
  onOpenRouteOnMap: (route: RouteInfo, direction: number) => void;
  onOpenStop: (stopIdx: number) => void;
}

export function RoutesView({
  dataset,
  nowMin,
  lang,
  selectedRouteIdx,
  selectedDirection,
  onSelectRoute,
  onOpenRouteOnMap,
  onOpenStop,
}: RoutesViewProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"ALL" | "BRTS" | "RMTS" | "FREQ">("ALL");
  const t = getMessages(lang).routes;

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
    return dataset.routes.filter((r) => {
      if (filter === "BRTS" && r.type !== "BRTS") return false;
      if (filter === "RMTS" && r.type !== "RMTS") return false;
      if (filter === "FREQ" && r.trips < 40) return false;
      return matchesRouteQuery(r, query);
    });
  }, [dataset, query, filter]);

  const activeRoute = selectedRouteIdx !== null ? dataset.routes[selectedRouteIdx] : null;
  useEffect(() => {
    if (!activeRoute) return;
    trackRouteView({ short: activeRoute.short, type: activeRoute.type });
  }, [activeRoute]);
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

  const routeShareUrl = useMemo(() => {
    if (!activeRoute) return "";
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const pathname = typeof window !== "undefined" ? window.location.pathname : "/";
    const search = buildSearchString({
      tab: "routes",
      selectedRoute: activeRoute,
      selectedDirection: activePattern?.d ?? 0,
      includeLang: lang,
    });
    return buildAbsoluteUrl(origin, pathname, search);
  }, [activeRoute, activePattern, lang]);

  const routeShareText = useMemo(() => {
    if (!activeRoute) return "";
    return buildRouteShareText({
      route: activeRoute,
      headway,
      url: routeShareUrl,
      lang,
    });
  }, [activeRoute, headway, routeShareUrl, lang]);

  // Route detail view
  if (activeRoute && activePattern) {
    return (
      <div className="flex min-h-full flex-col bg-surface">
        <div className="border-b border-line px-4 py-4 sm:px-5">
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => onSelectRoute(null, 0)}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-muted transition hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t.back}
            </button>
            <div className="flex items-center gap-1.5">
              <ShareMenu url={routeShareUrl} text={routeShareText} lang={lang} />
              <button
                type="button"
                onClick={() => onOpenRouteOnMap(activeRoute, activePattern.d)}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 text-[12px] font-medium text-ink transition hover:border-line-strong hover:bg-surface-subtle lg:hidden"
              >
                <MapIcon className="h-3 w-3 text-brts-text" />
                {t.map}
              </button>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <RouteBadge short={activeRoute.short} type={activeRoute.type} size="lg" />
            <div className="min-w-0">
              <h1 className="text-[15.5px] font-semibold leading-snug tracking-[-0.02em] text-ink">
                {lang === "gu" ? activeRoute.longGu : activeRoute.long}
              </h1>
              <p className="mt-1 font-mono text-[11.5px] tabular-nums text-muted">
                {t.trips(activeRoute.trips)}
                {headway ? ` · ${t.headway(headway)}` : ""}
                {activeRoute.first !== null && activeRoute.last !== null
                  ? ` · ${formatMinutes(activeRoute.first)}–${formatMinutes(activeRoute.last)}`
                  : ""}
              </p>
            </div>
          </div>

          {availableDirs.length > 1 && (
            <div className="mt-3.5 flex flex-wrap gap-1.5">
              {availableDirs.map((dir) => {
                const pat = getMainPattern(dataset, activeRoute, dir);
                const isDir = activePattern.d === dir;
                return (
                  <button
                    key={dir}
                    type="button"
                    onClick={() => onSelectRoute(activeRoute.idx, dir)}
                    className={`rounded-md border px-2.5 py-1 text-[12px] font-medium transition ${
                      isDir
                        ? "border-ink bg-ink text-surface"
                        : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink"
                    }`}
                  >
                    {t.toDirection(
                      pat?.h ? localizeStopName(pat.h, lang) : t.directionFallback(dir)
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {nextDepartures && nextDepartures.list.length > 0 && (
            <div className="mt-4 border-t border-line/70 pt-3">
              <div className="mb-1.5 text-[11px] font-medium text-faint">
                {nextDepartures.nextDay
                  ? t.tomorrowFirstTrips
                  : t.nextFromTerminus}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {nextDepartures.list.map((t, i) => (
                  <span
                    key={`${t}-${i}`}
                    className="rounded-[4px] border border-line bg-canvas px-1.5 py-0.5 font-mono text-[11.5px] font-medium tabular-nums text-ink"
                  >
                    {formatMinutes(t)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-4 py-4 sm:px-5">
          <div className="mb-3 flex items-center justify-between font-mono text-[11.5px] tabular-nums text-muted">
            <span>{t.stopsCount(activePattern.s.length)}</span>
            <span>{t.totalDuration(activePattern.o[activePattern.o.length - 1])}</span>
          </div>

          <ol className="relative ml-1.5 border-l border-line-strong pl-5">
            {activePattern.s.map((sIdx, i) => {
              const s = dataset.stops[sIdx];
              const isFirst = i === 0;
              const isLast = i === activePattern.s.length - 1;
              const dotClass = isFirst
                ? "bg-brts border-surface ring-1 ring-brts"
                : isLast
                ? "bg-ink border-surface ring-1 ring-ink"
                : activeRoute.type === "BRTS"
                ? "bg-surface border-brts"
                : "bg-surface border-rmts";
              return (
                <li key={`${sIdx}-${i}`} className="relative pb-2.5 last:pb-0">
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[25px] top-[5px] h-[9px] w-[9px] rounded-full border-[1.75px] ${dotClass}`}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenStop(sIdx)}
                      className={`text-left text-[13px] transition hover:text-brts-text hover:underline ${
                        isFirst || isLast ? "font-semibold text-ink" : "text-ink-secondary"
                      }`}
                    >
                      {localizeStopName(s.name, lang)}
                    </button>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-faint">
                      {t.offsetMin(activePattern.o[i])}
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
      <div className="border-b border-line bg-surface px-4 pt-5 pb-0 sm:px-5">
        <h1 className="mb-3.5 text-[16px] font-semibold tracking-[-0.025em] text-ink">
          {t.title}
        </h1>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchAria}
            className="h-10 w-full rounded-lg border border-line bg-surface pl-9 pr-10 text-[13.5px] font-medium text-ink placeholder:font-normal placeholder:text-faint transition hover:border-line-strong focus:border-ink focus:outline-none"
          />
          {!query && (
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 sm:inline-flex h-5 min-w-5 items-center justify-center rounded-[4px] border border-line bg-canvas px-1 font-mono text-[10px] font-medium text-faint"
            >
              /
            </kbd>
          )}
        </div>

        {/* Clean underline tabs */}
        <div className="mt-3 flex h-9 items-center gap-4">
          {(
            [
              ["ALL", t.all, counts.ALL],
              ["BRTS", "BRTS", counts.BRTS],
              ["RMTS", "RMTS", counts.RMTS],
              ["FREQ", t.frequent, counts.FREQ],
            ] as const
          ).map(([key, label, count]) => {
            const active = filter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`relative flex h-full items-center gap-1 text-[12px] transition ${
                  active ? "font-medium text-ink" : "text-muted hover:text-ink"
                }`}
              >
                {label}
                <span className="font-mono text-[10.5px] tabular-nums text-faint">
                  {count}
                </span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-[-1px] left-0 right-0 h-[1.5px] bg-ink"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="divide-y divide-line/70 bg-surface">
        {filteredRoutes.map((r) => (
          <button
            key={r.idx}
            type="button"
            onClick={() => onSelectRoute(r.idx, 0)}
            className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left transition hover:bg-surface-subtle sm:px-5"
          >
            <RouteBadge short={r.short} type={r.type} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium text-ink">
                {lang === "gu" ? r.longGu : r.long}
              </div>
              <div className="mt-0.5 font-mono text-[11px] tabular-nums text-faint">
                {t.perDay(r.trips)}
                {r.first !== null && r.last !== null
                  ? ` · ${formatMinutes(r.first)}–${formatMinutes(r.last)}`
                  : ""}
              </div>
            </div>
          </button>
        ))}
        {filteredRoutes.length === 0 && (
          <div className="px-5 py-10 text-center text-[13px] text-muted">
            {t.noMatch}
          </div>
        )}
      </div>
    </div>
  );
}
