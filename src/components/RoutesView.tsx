"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Map as MapIcon, Printer, Search } from "lucide-react";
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
  matchesRouteQueryPrepared,
  prepareSearchQuery,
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
    const pq = prepareSearchQuery(query);
    return dataset.routes.filter((r) => {
      if (filter === "BRTS" && r.type !== "BRTS") return false;
      if (filter === "RMTS" && r.type !== "RMTS") return false;
      if (filter === "FREQ" && r.trips < 40) return false;
      return matchesRouteQueryPrepared(r, pq);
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
    () =>
      activeRoute ? estimateHeadway(dataset, activeRoute, activePattern?.d ?? selectedDirection) : null,
    [dataset, activeRoute, activePattern, selectedDirection]
  );

  const hourlyDepartures = useMemo(() => {
    if (!activePattern) return [];
    const byHour = new Map<number, number[]>();
    const sorted = [...activePattern.t].sort((a, b) => a - b);
    for (const min of sorted) {
      const hour = Math.floor(min / 60);
      const list = byHour.get(hour) ?? [];
      list.push(min);
      byHour.set(hour, list);
    }
    return Array.from(byHour.entries()).sort((a, b) => a[0] - b[0]);
  }, [activePattern]);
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
        <div className="border-b border-line px-4 py-4 sm:px-5 print:hidden">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onSelectRoute(null, 0)}
              className="-ml-1 px-1 lg:ml-0 lg:px-0 inline-flex min-h-[36px] lg:min-h-0 items-center gap-1 text-[12.5px] lg:text-[12px] font-medium text-muted transition hover:text-ink active:opacity-75"
            >
              <ArrowLeft className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
              {t.back}
            </button>
            <div className="flex flex-wrap items-center gap-1.5 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                aria-label={t.printAria}
                title={t.printTitle}
                className="inline-flex h-9 lg:h-7 items-center gap-1.5 lg:gap-1 rounded-md border border-line bg-surface px-2.5 lg:px-2 text-[12px] lg:text-[11.5px] font-medium text-ink-secondary transition hover:border-line-strong hover:bg-surface-subtle hover:text-ink active:bg-surface-hover"
              >
                <Printer className="h-3.5 w-3.5 lg:h-3 lg:w-3" strokeWidth={1.75} />
                <span>{t.print}</span>
              </button>
              <ShareMenu url={routeShareUrl} text={routeShareText} lang={lang} />
              <button
                type="button"
                onClick={() => onOpenRouteOnMap(activeRoute, activePattern.d)}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-[12px] font-medium text-ink transition hover:border-line-strong hover:bg-surface-subtle active:bg-surface-hover lg:hidden"
              >
                <MapIcon className="h-3.5 w-3.5 text-brts-text" />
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
                    className={`min-h-[38px] lg:min-h-0 rounded-md border px-3 lg:px-2.5 py-1.5 lg:py-1 text-[12px] font-medium transition active:opacity-85 ${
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

        <div className="px-4 py-4 sm:px-5 print:hidden">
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
                <li key={`${sIdx}-${i}`} className="relative pb-3.5 lg:pb-2.5 last:pb-0">
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[25px] top-[9px] lg:top-[5px] h-[9px] w-[9px] rounded-full border-[1.75px] ${dotClass}`}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenStop(sIdx)}
                      className={`py-1 -my-1 lg:py-0 lg:my-0 text-left text-[13.5px] lg:text-[13px] transition hover:text-brts-text hover:underline active:text-brts-text ${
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

        {/* Dedicated offline printable timetable card (visible only when printing / saving PDF) */}
        <article className="print-timetable-card hidden print:block">
          <div className="flex items-start justify-between gap-4 border-b-2 border-black pb-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-600">
                {t.printTitle} · {activeRoute.type}
              </div>
              <h2 className="mt-1 text-[20px] font-bold leading-tight text-black">
                {activeRoute.short} — {lang === "gu" ? activeRoute.longGu : activeRoute.long}
              </h2>
              {activePattern.h && (
                <p className="mt-0.5 text-[12px] text-neutral-700">
                  {t.toDirection(localizeStopName(activePattern.h, lang))}
                </p>
              )}
            </div>
            <div className="shrink-0 text-right font-mono text-[11px] text-neutral-800">
              <div>{t.trips(activeRoute.trips)}</div>
              {headway && <div>{t.headway(headway)}</div>}
              {activeRoute.first !== null && activeRoute.last !== null && (
                <div>
                  {formatMinutes(activeRoute.first)}–{formatMinutes(activeRoute.last)}
                </div>
              )}
            </div>
          </div>

          {hourlyDepartures.length > 0 && (
            <section className="mt-4">
              <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-neutral-700">
                {t.printDeparturesHeading}
              </h3>
              <table className="w-full border-collapse text-[11px]">
                <thead>
                  <tr className="border-b border-neutral-400 text-left text-[10px] uppercase text-neutral-600">
                    <th className="py-1 pr-3 font-semibold">{t.printHourLabel}</th>
                    <th className="py-1 font-semibold">{t.printTimesLabel}</th>
                  </tr>
                </thead>
                <tbody>
                  {hourlyDepartures.map(([hour, times]) => {
                    const label12 = hour % 12 === 0 ? 12 : hour % 12;
                    const suffix = hour >= 12 ? "PM" : "AM";
                    return (
                      <tr key={hour} className="border-b border-neutral-200 align-top">
                        <td className="w-20 py-1 pr-3 font-mono font-semibold text-black whitespace-nowrap">
                          {label12} {suffix}
                        </td>
                        <td className="py-1 font-mono text-neutral-800">
                          {times.map((m) => `:${String(m % 60).padStart(2, "0")}`).join("  ")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          )}

          <section className="mt-4">
            <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-neutral-700">
              {t.printStopsHeading} ({t.stopsCount(activePattern.s.length)} ·{" "}
              {t.totalDuration(activePattern.o[activePattern.o.length - 1])})
            </h3>
            <ol className="columns-2 gap-6 text-[10.5px] leading-relaxed text-black">
              {activePattern.s.map((sIdx, i) => (
                <li
                  key={`print-${sIdx}-${i}`}
                  className="flex break-inside-avoid items-baseline justify-between gap-2 border-b border-dotted border-neutral-300 py-0.5"
                >
                  <span className="truncate">
                    <span className="mr-1 font-mono text-neutral-500">{i + 1}.</span>
                    {localizeStopName(dataset.stops[sIdx].name, lang)}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-neutral-600">
                    {t.offsetMin(activePattern.o[i])}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <footer className="mt-4 border-t border-neutral-300 pt-2 text-[10px] text-neutral-600">
            {t.printFooterNote}
          </footer>
        </article>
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
            className="h-11 lg:h-10 w-full rounded-lg border border-line bg-surface pl-9 pr-10 text-[13.5px] font-medium text-ink placeholder:font-normal placeholder:text-faint transition hover:border-line-strong focus:border-ink focus:outline-none"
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
        <div className="mt-3 flex h-11 lg:h-9 items-center gap-4 overflow-x-auto no-scrollbar">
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
                className={`relative flex h-full shrink-0 whitespace-nowrap items-center gap-1 text-[12.5px] lg:text-[12px] transition ${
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
            className="flex min-h-[52px] lg:min-h-0 w-full items-center gap-2.5 px-4 py-3 lg:py-2.5 text-left transition hover:bg-surface-subtle active:bg-surface-hover sm:px-5"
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
