"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Bell,
  BellRing,
  ChevronRight,
  Clock,
  LocateFixed,
  Map as MapIcon,
  Navigation,
  RefreshCw,
  Route as RouteIcon,
  Search,
  Star,
} from "lucide-react";
import { trackStopView } from "@/lib/analytics";
import { getMessages, type Lang } from "@/lib/i18n";
import {
  buildReminderId,
  computeReminderLeadMin,
  type BusReminder,
} from "@/lib/reminders";
import {
  buildAbsoluteUrl,
  buildSearchString,
  buildStopShareText,
} from "@/lib/share";
import { localizeStopName } from "@/lib/stops-gu";
import { enrichLiveArrivals } from "@/lib/live-transit";
import { useStopArrivals } from "@/lib/use-live-transit";
import {
  estimateWalkMinutes,
  formatCountdown,
  formatDistance,
  formatMinutes,
  getRoutesThroughStop,
  getStopDepartures,
  haversineMeters,
  prepareSearchQuery,
  scoreStopMatchPrepared,
  type GeoStatus,
  type Stop,
  type TransitDataset,
  type UserLocation,
} from "@/lib/transit";
import { RouteBadge } from "./RouteBadge";
import { ShareMenu } from "./ShareMenu";

interface StopsViewProps {
  dataset: TransitDataset;
  nowMin: number;
  lang: Lang;
  selectedStopIdx: number | null;
  onSelectStop: (stopIdx: number | null) => void;
  favorites: number[];
  onToggleFavorite: (stopIdx: number) => void;
  onOpenStopOnMap: (stopIdx: number) => void;
  onOpenStopRoutesOnMap: (stopIdx: number) => void;
  showingStopRoutes: boolean;
  onPlanFrom: (stop: Stop) => void;
  onPlanTo: (stop: Stop) => void;
  onOpenRoute: (routeIdx: number, direction: number) => void;
  userPos: UserLocation | null;
  geoStatus: GeoStatus;
  locating: boolean;
  onRequestLocation: () => void;
  reminders: BusReminder[];
  onToggleReminder: (args: {
    routeShort: string;
    routeType: "BRTS" | "RMTS";
    stopIdx: number;
    stopName: string;
    headsign: string;
    depMin: number;
    waitMin: number;
  }) => void;
}

export function StopsView({
  dataset,
  nowMin,
  lang,
  selectedStopIdx,
  onSelectStop,
  favorites,
  onToggleFavorite,
  onOpenStopOnMap,
  onOpenStopRoutesOnMap,
  showingStopRoutes,
  onPlanFrom,
  onPlanTo,
  onOpenRoute,
  userPos,
  geoStatus,
  locating,
  onRequestLocation,
  reminders,
  onToggleReminder,
}: StopsViewProps) {
  const [query, setQuery] = useState("");
  const [depFilter, setDepFilter] = useState<"ALL" | "BRTS" | "RMTS">("ALL");
  const t = getMessages(lang).stops;
  const tl = getMessages(lang).live;

  // Sort stops by distance only when dataset or userPos changes — never on search keystrokes
  const stopsByDistance = useMemo(() => {
    if (!userPos) return null;
    return dataset.stops
      .map((stop) => ({
        stop,
        dist: haversineMeters(userPos.lat, userPos.lon, stop.lat, stop.lon),
      }))
      .sort((a, b) => a.dist - b.dist);
  }, [dataset, userPos]);

  const popularStopsFallback = useMemo(
    () => dataset.popularStops.map((stop) => ({ stop, dist: null as number | null })),
    [dataset]
  );

  const stopsList = useMemo(() => {
    const pq = prepareSearchQuery(query);
    const hasQuery = pq.rawLower.length > 0;
    const seen = new Set<string>();
    const scored: Array<{ stop: Stop; dist: number | null; score: number }> = [];

    const source = stopsByDistance ?? popularStopsFallback;

    for (const item of source) {
      if (seen.has(item.stop.norm)) continue;
      const score = hasQuery ? scoreStopMatchPrepared(item.stop, pq) : 100;
      if (score === 0) continue;
      seen.add(item.stop.norm);
      scored.push({ ...item, score });
      if (!hasQuery && scored.length >= 60) break;
    }

    if (hasQuery) {
      scored.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (a.dist !== null && b.dist !== null) return a.dist - b.dist;
        return b.stop.trips - a.stop.trips;
      });
    }

    return scored.slice(0, 60).map(({ stop, dist }) => ({ stop, dist }));
  }, [stopsByDistance, popularStopsFallback, query]);

  const activeStop = selectedStopIdx !== null ? dataset.stops[selectedStopIdx] : null;
  useEffect(() => {
    if (!activeStop) return;
    trackStopView({ name: activeStop.name });
  }, [activeStop]);

  const stopRoutes = useMemo(() => {
    if (!activeStop) return [];
    return getRoutesThroughStop(dataset, activeStop.idx);
  }, [dataset, activeStop]);

  const reminderIds = useMemo(
    () => new Set(reminders.map((r) => r.id)),
    [reminders]
  );

  const departures = useMemo(() => {
    if (!activeStop) return [];
    return getStopDepartures(dataset, activeStop.idx, nowMin, depFilter, 40);
  }, [dataset, activeStop, nowMin, depFilter]);

  const {
    data: arrivalsData,
    isLoading: liveLoading,
    isRefreshing: liveRefreshing,
    refresh: refreshLive,
  } = useStopArrivals(activeStop, userPos, Boolean(activeStop));

  const liveGroups = useMemo(() => {
    if (!activeStop || !arrivalsData?.ok) return [];
    const enriched = enrichLiveArrivals(dataset, arrivalsData.liveArrivals, activeStop.idx);
    if (depFilter === "ALL") return enriched;
    return enriched.filter((g) => (g.route ? g.route.type === depFilter : false));
  }, [dataset, arrivalsData, activeStop, depFilter]);

  const stopShareUrl = useMemo(() => {
    if (!activeStop) return "";
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const pathname = typeof window !== "undefined" ? window.location.pathname : "/";
    const search = buildSearchString({
      tab: "stops",
      selectedStop: activeStop,
      includeLang: lang,
    });
    return buildAbsoluteUrl(origin, pathname, search);
  }, [activeStop, lang]);

  const stopShareText = useMemo(() => {
    if (!activeStop) return "";
    return buildStopShareText({
      stop: activeStop,
      departures,
      url: stopShareUrl,
      lang,
    });
  }, [activeStop, departures, stopShareUrl, lang]);

  const activeStopDist = useMemo(() => {
    if (!activeStop || !userPos) return null;
    return haversineMeters(userPos.lat, userPos.lon, activeStop.lat, activeStop.lon);
  }, [activeStop, userPos]);

  const geoMsg =
    geoStatus.kind === "unsupported"
      ? t.geoUnsupported
      : geoStatus.kind === "checking"
      ? t.geoChecking
      : geoStatus.kind === "sorted-far"
      ? t.geoSortedFar(formatDistance(geoStatus.meters, lang))
      : geoStatus.kind === "sorted-near"
      ? t.geoSortedNear
      : geoStatus.kind === "denied"
      ? t.geoDenied
      : null;

  // Detail board when a stop is selected
  if (activeStop) {
    const isFav = favorites.includes(activeStop.idx);
    return (
      <div className="flex min-h-full flex-col bg-surface">
        <div className="border-b border-line px-4 py-4 sm:px-5">
          <button
            type="button"
            onClick={() => onSelectStop(null)}
            className="mb-2 lg:mb-3 -ml-1 px-1 lg:ml-0 lg:px-0 inline-flex min-h-[36px] lg:min-h-0 items-center gap-1 text-[12.5px] lg:text-[12px] font-medium text-muted transition hover:text-ink active:opacity-75"
          >
            <ArrowLeft className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
            {t.back}
          </button>

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-[17px] font-semibold tracking-[-0.025em] text-ink">
                {localizeStopName(activeStop.name, lang)}
              </h1>
              <p className="mt-0.5 font-mono text-[11.5px] tabular-nums text-muted">
                #{activeStop.id} · {activeStop.trips.toLocaleString()} {t.busesPerDay}
                {activeStopDist !== null && (
                  <>
                    {" · "}
                    <span className="text-brts-text">
                      {activeStopDist <= 25000
                        ? t.walkFromYou(
                            formatDistance(activeStopDist, lang),
                            estimateWalkMinutes(activeStopDist)
                          )
                        : formatDistance(activeStopDist, lang)}
                    </span>
                  </>
                )}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <ShareMenu url={stopShareUrl} text={stopShareText} lang={lang} iconOnly />
              <button
                type="button"
                onClick={() => onToggleFavorite(activeStop.idx)}
                aria-label={isFav ? t.removeSaved : t.saveStop}
                aria-pressed={isFav}
                className={`flex h-10 w-10 lg:h-8 lg:w-8 shrink-0 items-center justify-center rounded-md border transition active:opacity-80 ${
                  isFav
                    ? "border-amber-ink/30 bg-amber-soft text-amber-ink"
                    : "border-line text-muted hover:border-line-strong hover:text-ink"
                }`}
              >
                <Star className={`h-4 w-4 lg:h-3.5 lg:w-3.5 ${isFav ? "fill-amber-500 text-amber-500" : ""}`} />
              </button>
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap gap-2 lg:gap-1.5">
            <button
              type="button"
              onClick={() => onPlanFrom(activeStop)}
              className="inline-flex h-10 lg:h-8 items-center gap-1.5 rounded-md bg-ink px-3.5 lg:px-3 text-[12.5px] lg:text-[12px] font-medium text-surface transition hover:opacity-90 active:opacity-80"
            >
              <Navigation className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
              {t.fromHere}
            </button>
            <button
              type="button"
              onClick={() => onPlanTo(activeStop)}
              className="inline-flex h-10 lg:h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-3.5 lg:px-3 text-[12.5px] lg:text-[12px] font-medium text-ink transition hover:border-line-strong hover:bg-surface-subtle active:bg-surface-hover"
            >
              {t.toHere}
            </button>
            {stopRoutes.length > 0 && (
              <button
                type="button"
                aria-pressed={showingStopRoutes}
                onClick={() => onOpenStopRoutesOnMap(activeStop.idx)}
                className={`inline-flex h-10 lg:h-8 items-center gap-1.5 rounded-md border px-3 lg:px-2.5 text-[12.5px] lg:text-[12px] font-medium transition active:opacity-85 ${
                  showingStopRoutes
                    ? "border-brts bg-brts text-white"
                    : "border-line bg-surface text-ink transition hover:border-line-strong hover:bg-surface-subtle"
                }`}
              >
                <RouteIcon className={`h-3.5 w-3.5 lg:h-3 lg:w-3 ${showingStopRoutes ? "text-white" : "text-brts-text"}`} />
                {t.routesOnMap(stopRoutes.length)}
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenStopOnMap(activeStop.idx)}
              className="inline-flex h-10 items-center gap-1.5 rounded-md border border-line bg-surface px-3.5 text-[12.5px] font-medium text-ink transition hover:border-line-strong hover:bg-surface-subtle active:bg-surface-hover lg:hidden"
            >
              <MapIcon className="h-3.5 w-3.5 text-brts-text" />
              {t.map}
            </button>
          </div>

          {stopRoutes.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 lg:gap-1">
              {stopRoutes.slice(0, 10).map((entry) => (
                <button
                  key={entry.route.idx}
                  type="button"
                  onClick={() => onOpenRoute(entry.route.idx, entry.direction)}
                  className="py-0.5 lg:py-0 transition hover:opacity-80 active:opacity-70"
                >
                  <RouteBadge short={entry.route.short} type={entry.route.type} size="sm" />
                </button>
              ))}
              {stopRoutes.length > 10 && (
                <span className="px-1 font-mono text-[10.5px] tabular-nums text-faint">
                  +{stopRoutes.length - 10}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Hairline underline filter bar */}
        <div className="flex h-11 lg:h-10 items-center justify-between border-b border-line bg-canvas px-4 sm:px-5">
          <div className="flex h-full items-center gap-2 lg:gap-4">
            {(["ALL", "BRTS", "RMTS"] as const).map((depType) => {
              const active = depFilter === depType;
              return (
                <button
                  key={depType}
                  type="button"
                  onClick={() => setDepFilter(depType)}
                  className={`relative flex h-full min-w-[44px] lg:min-w-0 items-center justify-center px-1 lg:px-0 text-[12.5px] lg:text-[12px] transition ${
                    active ? "font-medium text-ink" : "text-muted hover:text-ink"
                  }`}
                >
                  {depType === "ALL" ? t.all : depType}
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
          <span className="font-mono text-[11px] tabular-nums text-faint">
            {formatMinutes(nowMin)}
          </span>
        </div>

        {/* Live PIS arrival status & ETAs (falls back gracefully to GTFS schedule) */}
        {liveLoading && !arrivalsData ? (
          <div className="flex items-center gap-2 border-b border-line bg-canvas px-4 py-2 text-[11.5px] text-muted sm:px-5">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted" aria-hidden="true" />
            <span>{tl.checkingLive}</span>
          </div>
        ) : arrivalsData && !arrivalsData.ok ? (
          <div
            role="status"
            className="flex items-center justify-between gap-2 border-b border-amber-ink/15 bg-amber-soft/60 px-4 py-2 text-[11.5px] text-amber-ink sm:px-5"
          >
            <span className="min-w-0">{tl.liveUnavailable}</span>
            <button
              type="button"
              onClick={refreshLive}
              disabled={liveRefreshing}
              className="inline-flex shrink-0 items-center gap-1 rounded border border-amber-ink/25 px-2 py-1 text-[11px] font-medium transition hover:bg-amber-soft disabled:opacity-60"
            >
              <RefreshCw className={`h-3 w-3 ${liveRefreshing ? "animate-spin" : ""}`} />
              {tl.retry}
            </button>
          </div>
        ) : arrivalsData?.ok ? (
          <div className="border-b border-line bg-surface px-4 py-2.5 sm:px-5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.02em] text-ink">
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full bg-emerald-500 ${liveGroups.length > 0 ? "animate-pulse" : ""}`}
                />
                {liveGroups.length > 0 ? tl.liveArrivalsTitle : tl.liveBadge}
              </span>
              <span className="flex shrink-0 items-center gap-2 font-mono text-[10.5px] tabular-nums text-faint">
                {arrivalsData.updatedAt ? tl.updatedAt(arrivalsData.updatedAt) : null}
                <button
                  type="button"
                  onClick={refreshLive}
                  disabled={liveRefreshing}
                  aria-label={tl.refreshAria}
                  title={tl.refreshAria}
                  className="inline-flex h-7 w-7 items-center justify-center rounded text-muted transition hover:bg-surface-subtle hover:text-ink disabled:opacity-60"
                >
                  <RefreshCw className={`h-3 w-3 ${liveRefreshing ? "animate-spin" : ""}`} />
                </button>
              </span>
            </div>

            {liveGroups.length > 0 ? (
              <div className="mt-2 divide-y divide-line/60">
                {liveGroups.map((g, gi) => (
                  <div
                    key={`${g.routeLongName}-${g.terminalStop}-${gi}`}
                    className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (g.route) onOpenRoute(g.route.idx, g.direction ?? 0);
                      }}
                      disabled={!g.route}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left enabled:hover:opacity-80 disabled:cursor-default"
                    >
                      <RouteBadge
                        short={g.route?.short ?? g.routeShort}
                        type={g.route?.type ?? (g.routeShort.startsWith("B") ? "BRTS" : "RMTS")}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-[12.5px] font-medium text-ink">
                          {localizeStopName(g.destination, lang)}
                        </div>
                        {g.etas[0]?.vehicleId && (
                          <div className="font-mono text-[10.5px] text-faint">
                            #{g.etas[0].vehicleId}
                          </div>
                        )}
                      </div>
                    </button>
                    <div className="flex shrink-0 flex-wrap justify-end gap-1">
                      {g.etas.slice(0, 3).map((eta, ei) => (
                        <span
                          key={`${eta.vehicleId ?? "na"}-${ei}`}
                          title={eta.vehicleId ? `#${eta.vehicleId}` : undefined}
                          className={`rounded-[4px] border px-1.5 py-0.5 font-mono text-[11.5px] font-semibold tabular-nums ${
                            eta.etaMin <= 2
                              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          }`}
                        >
                          {tl.etaMin(eta.etaMin)}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-[11.5px] leading-snug text-muted">{tl.liveNoBuses}</p>
            )}
          </div>
        ) : null}

        {/* Last bus / service ended banner */}
        {departures.length > 0 && departures.every((d) => d.nextDay) && (
          <div className="flex items-center gap-2 border-b border-amber-ink/15 bg-amber-soft px-4 py-2 text-[12px] font-medium text-amber-ink sm:px-5">
            <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
            <span>{t.serviceEnded(formatMinutes(departures[0].depMin))}</span>
          </div>
        )}

        {/* Departures */}
        <div className="flex items-center justify-between border-b border-line bg-canvas px-4 py-1.5 text-[11px] font-medium text-faint sm:px-5">
          <span>{tl.scheduledHeading}</span>
          <span className="font-mono tabular-nums">{departures.length}</span>
        </div>
        <div className="divide-y divide-line">
          {departures.length === 0 ? (
            <p className="px-5 py-10 text-center text-[13px] text-muted">
              {t.noDepartures(depFilter)}
            </p>
          ) : (
            departures.map((d, i) => {
              const remId = buildReminderId(d.route.short, activeStop.idx, d.depMin);
              const isReminded = reminderIds.has(remId);
              const leadMin = !d.nextDay ? computeReminderLeadMin(d.waitMin) : null;
              const canRemind = !d.nextDay && (isReminded || leadMin !== null);
              return (
                <div
                  key={`${d.route.idx}-${d.direction}-${d.depMin}-${i}`}
                  className="flex items-center justify-between gap-2 px-4 py-3 lg:py-2.5 transition hover:bg-surface-subtle/60 active:bg-surface-subtle sm:px-5"
                >
                  <button
                    type="button"
                    onClick={() => onOpenRoute(d.routeIdx, d.direction)}
                    className="flex min-w-0 flex-1 items-center justify-between gap-3 py-0.5 text-left"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <RouteBadge short={d.route.short} type={d.route.type} />
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-medium text-ink">
                          {localizeStopName(d.headsign, lang)}
                        </div>
                        <div className="text-[11.5px] text-muted tabular-nums">
                          {t.stopsLeft(d.stopsRemaining)}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <div
                        className={`text-[13.5px] font-semibold ${
                          d.nextDay
                            ? "text-amber-ink"
                            : d.waitMin <= 10
                            ? "text-brts-text"
                            : "text-ink"
                        }`}
                      >
                        {d.nextDay ? t.tomorrow : formatCountdown(d.waitMin, lang)}
                      </div>
                      <div className="font-mono text-[10.5px] text-faint">
                        {tl.scheduleTag} · {formatMinutes(d.depMin)}
                      </div>
                    </div>
                  </button>
                  {canRemind && (
                    <button
                      type="button"
                      onClick={() =>
                        onToggleReminder({
                          routeShort: d.route.short,
                          routeType: d.route.type,
                          stopIdx: activeStop.idx,
                          stopName: activeStop.name,
                          headsign: d.headsign,
                          depMin: d.depMin,
                          waitMin: d.waitMin,
                        })
                      }
                      aria-pressed={isReminded}
                      aria-label={
                        isReminded
                          ? t.cancelReminderAria(d.route.short)
                          : t.remindAria(d.route.short, leadMin!)
                      }
                      title={
                        isReminded
                          ? t.cancelReminderAria(d.route.short)
                          : t.remindAria(d.route.short, leadMin!)
                      }
                      className={`flex h-10 w-10 lg:h-7 lg:w-7 shrink-0 items-center justify-center rounded-md border transition active:bg-surface-hover ${
                        isReminded
                          ? "border-amber-ink/30 bg-amber-soft text-amber-ink"
                          : "border-transparent text-faint hover:border-line hover:bg-surface hover:text-ink"
                      }`}
                    >
                      {isReminded ? (
                        <BellRing className="h-4 w-4 lg:h-3.5 lg:w-3.5" strokeWidth={1.9} />
                      ) : (
                        <Bell className="h-4 w-4 lg:h-3.5 lg:w-3.5" strokeWidth={1.75} />
                      )}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // Stop directory view
  return (
    <div className="flex flex-col">
      <div className="border-b border-line bg-surface px-4 pt-5 pb-4 sm:px-5">
        <div className="mb-3.5 flex items-center justify-between gap-3">
          <h1 className="text-[16px] font-semibold tracking-[-0.025em] text-ink">
            {t.title}
          </h1>
          <button
            type="button"
            onClick={onRequestLocation}
            disabled={locating}
            className="inline-flex h-9 lg:h-7 items-center gap-1.5 rounded-md border border-line bg-surface px-3 lg:px-2.5 text-[12px] font-medium text-ink-secondary transition hover:border-line-strong hover:bg-surface-subtle hover:text-ink active:bg-surface-hover disabled:opacity-60"
          >
            <LocateFixed className="h-3.5 w-3.5 text-brts-text" />
            {locating ? t.locating : t.nearMe}
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder(dataset.meta.stopCount.toLocaleString())}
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

        {geoMsg && <p className="mt-2 text-[12px] text-muted">{geoMsg}</p>}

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
                  className="inline-flex min-h-[36px] lg:min-h-0 items-center gap-1.5 lg:gap-1 rounded-[5px] border border-amber-ink/25 bg-amber-soft px-2.5 lg:px-2 py-1.5 lg:py-0.5 text-[12px] lg:text-[11.5px] font-medium text-amber-ink transition hover:opacity-85 active:opacity-70"
                >
                  <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                  {localizeStopName(s.name, lang)}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-b border-line bg-canvas px-4 py-1.5 text-[11px] text-faint sm:px-5">
        <span>{userPos ? t.nearestStops : t.stopHeader}</span>
        <span>{userPos ? t.distanceHeader : t.busesPerDay}</span>
      </div>

      <div className="divide-y divide-line/70 bg-surface">
        {stopsList.map(({ stop, dist }) => (
          <button
            key={stop.idx}
            type="button"
            onClick={() => onSelectStop(stop.idx)}
            className="group flex min-h-[48px] lg:min-h-0 w-full items-center justify-between gap-3 px-4 py-3 lg:py-2.5 text-left transition hover:bg-surface-subtle active:bg-surface-hover sm:px-5"
          >
            <span className="flex min-w-0 items-center gap-1.5">
              {favorites.includes(stop.idx) && (
                <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-500" />
              )}
              <span className="truncate text-[13.5px] font-medium text-ink">
                {localizeStopName(stop.name, lang)}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-2 font-mono text-[12px] tabular-nums text-muted">
              {dist !== null ? formatDistance(dist, lang) : stop.trips.toLocaleString()}
              <ChevronRight className="h-3.5 w-3.5 text-faint transition group-hover:text-ink" />
            </span>
          </button>
        ))}
        {stopsList.length === 0 && (
          <div className="px-5 py-10 text-center text-[13px] text-muted">
            {t.noMatch(query)}
          </div>
        )}
      </div>
    </div>
  );
}
