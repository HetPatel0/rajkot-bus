"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownUp,
  ArrowRight,
  Bell,
  BellOff,
  Bookmark,
  Briefcase,
  ChevronRight,
  Clock,
  Footprints,
  GraduationCap,
  Home,
  Map as MapIcon,
  Repeat,
  RotateCcw,
  X,
} from "lucide-react";
import { cancelPendingTripSearch, trackTripSearch } from "@/lib/analytics";
import { getMessages, type Lang } from "@/lib/i18n";
import {
  buildReminderId,
  computeReminderLeadMin,
  type BusReminder,
} from "@/lib/reminders";
import {
  buildAbsoluteUrl,
  buildSearchString,
  buildTripShareText,
  type PlanTimeMode,
} from "@/lib/share";
import { localizeStopName } from "@/lib/stops-gu";
import {
  POPULAR_PAIRS,
  computeJourneyServiceWindow,
  estimateWalkMinutes,
  formatCountdown,
  formatDistance,
  formatMinutes,
  getJourneyServiceBounds,
  haversineMeters,
  normalizeText,
  planJourneys,
  planJourneysArriveBy,
  type Itinerary,
  type Stop,
  type TransitDataset,
  type TripModeFilter,
  type TripSortMode,
  type UserLocation,
} from "@/lib/transit";
import { RouteBadge } from "./RouteBadge";
import { ShareMenu } from "./ShareMenu";
import { StopAutocomplete } from "./StopAutocomplete";

export type TripPresetLabel = "home" | "work" | "college" | "custom";

export interface SavedTrip {
  id: string;
  label: string;
  preset: TripPresetLabel;
  from: string;
  to: string;
}

interface PlanViewProps {
  dataset: TransitDataset;
  nowMin: number;
  lang: Lang;
  fromStop: Stop | null;
  toStop: Stop | null;
  timeMode: PlanTimeMode;
  customTime: string;
  onTimeModeChange: (mode: PlanTimeMode) => void;
  onCustomTimeChange: (time: string) => void;
  selectedItineraryId: string | null;
  onFromChange: (s: Stop | null) => void;
  onToChange: (s: Stop | null) => void;
  onSelectItinerary: (it: Itinerary | null) => void;
  onOpenItineraryOnMap: (it: Itinerary) => void;
  onOpenStop: (stopIdx: number) => void;
  recentPairs: Array<{ from: string; to: string }>;
  onRecordPair: (from: string, to: string) => void;
  savedTrips: SavedTrip[];
  onSaveTrip: (trip: Omit<SavedTrip, "id">) => void;
  onRemoveSavedTrip: (id: string) => void;
  userPos: UserLocation | null;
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

export function PlanView({
  dataset,
  nowMin,
  lang,
  fromStop,
  toStop,
  timeMode,
  customTime,
  onTimeModeChange,
  onCustomTimeChange,
  selectedItineraryId,
  onFromChange,
  onToChange,
  onSelectItinerary,
  onOpenItineraryOnMap,
  onOpenStop,
  recentPairs,
  onRecordPair,
  savedTrips,
  onSaveTrip,
  onRemoveSavedTrip,
  userPos,
  reminders,
  onToggleReminder,
}: PlanViewProps) {
  const [savePickerOpen, setSavePickerOpen] = useState(false);
  const [customLabel, setCustomLabel] = useState("");
  const [modeFilter, setModeFilter] = useState<TripModeFilter>("all");
  const [sortMode, setSortMode] = useState<TripSortMode>("fastest");
  const fromInputRef = useRef<HTMLInputElement>(null);
  const t = getMessages(lang).plan;

  const targetMin = useMemo(() => {
    if (timeMode === "now") return nowMin;
    const [h, m] = customTime.split(":").map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return nowMin;
    return h * 60 + m;
  }, [timeMode, customTime, nowMin]);

  const nowMinForPlan = timeMode === "depart" ? 0 : nowMin;

  const itineraries = useMemo(() => {
    if (!fromStop || !toStop) return [];
    const opts = { mode: modeFilter, sort: sortMode };
    if (timeMode === "arrive") {
      return planJourneysArriveBy(
        dataset,
        fromStop.idx,
        toStop.idx,
        targetMin,
        12,
        nowMinForPlan,
        opts
      );
    }
    return planJourneys(dataset, fromStop.idx, toStop.idx, targetMin, 12, opts);
  }, [dataset, fromStop, toStop, timeMode, targetMin, nowMinForPlan, modeFilter, sortMode]);

  useEffect(() => {
    if (!fromStop || !toStop) {
      cancelPendingTripSearch();
      return;
    }
    trackTripSearch({
      from: fromStop.name,
      to: toStop.name,
      mode: timeMode,
      filter: modeFilter,
      sort: sortMode,
      resultCount: itineraries.length,
      hasTwoTransfer: itineraries.some((it) => it.legs.length >= 3),
    });
    return () => cancelPendingTripSearch();
  }, [fromStop, toStop, timeMode, modeFilter, sortMode, itineraries]);

  // Cache static daily bounds per (from, to) so 30s clock ticks never re-search transfer pairs
  const serviceBounds = useMemo(() => {
    if (!fromStop || !toStop) return null;
    return getJourneyServiceBounds(dataset, fromStop.idx, toStop.idx);
  }, [dataset, fromStop, toStop]);

  const serviceWindow = useMemo(() => {
    if (!serviceBounds || timeMode === "arrive") return null;
    const refMin = timeMode === "now" ? nowMin : targetMin;
    return computeJourneyServiceWindow(serviceBounds, refMin);
  }, [serviceBounds, timeMode, nowMin, targetMin]);

  const activeItinerary = useMemo(() => {
    if (!itineraries.length) return null;
    return itineraries.find((i) => i.id === selectedItineraryId) ?? itineraries[0];
  }, [itineraries, selectedItineraryId]);

  const matchingSavedTrip = useMemo(() => {
    if (!fromStop || !toStop) return null;
    return (
      savedTrips.find((st) => st.from === fromStop.name && st.to === toStop.name) ?? null
    );
  }, [savedTrips, fromStop, toStop]);

  const findStopByName = (name: string): Stop | null =>
    dataset.stopsByNorm.get(normalizeText(name)) ?? null;

  const isDiscoveryVisible = !fromStop || !toStop;

  const savedTripPreviews = useMemo(() => {
    if (!isDiscoveryVisible || savedTrips.length === 0) return [];
    return savedTrips.map((trip) => {
      const f = dataset.stopsByNorm.get(normalizeText(trip.from)) ?? null;
      const dest = dataset.stopsByNorm.get(normalizeText(trip.to)) ?? null;
      const nextIt =
        f && dest ? planJourneys(dataset, f.idx, dest.idx, nowMin, 1)[0] ?? null : null;
      return { trip, nextIt };
    });
  }, [isDiscoveryVisible, savedTrips, dataset, nowMin]);

  const reminderById = useMemo(
    () => new Map(reminders.map((r) => [r.id, r])),
    [reminders]
  );

  function applyPair(fromName: string, toName: string) {
    const f = findStopByName(fromName);
    const dest = findStopByName(toName);
    onFromChange(f);
    onToChange(dest);
    if (f && dest) onRecordPair(f.name, dest.name);
    onSelectItinerary(null);
    setSavePickerOpen(false);
  }

  function handleSwap() {
    const prevFrom = fromStop;
    const prevTo = toStop;
    onFromChange(prevTo);
    onToChange(prevFrom);
    if (prevTo && prevFrom) onRecordPair(prevTo.name, prevFrom.name);
    onSelectItinerary(null);
    setSavePickerOpen(false);
  }

  function handleSavePreset(preset: TripPresetLabel, label: string) {
    if (!fromStop || !toStop) return;
    onSaveTrip({
      preset,
      label: label.trim() || t.presetHome,
      from: fromStop.name,
      to: toStop.name,
    });
    setCustomLabel("");
    setSavePickerOpen(false);
  }

  function renderPresetIcon(preset: TripPresetLabel) {
    if (preset === "home") return <Home className="h-3.5 w-3.5 shrink-0 text-brts-text" />;
    if (preset === "work") return <Briefcase className="h-3.5 w-3.5 shrink-0 text-rmts" />;
    if (preset === "college") return <GraduationCap className="h-3.5 w-3.5 shrink-0 text-amber-ink" />;
    return <Bookmark className="h-3.5 w-3.5 shrink-0 text-muted" />;
  }

  function getSavedTripDisplayLabel(trip: SavedTrip): string {
    if (trip.preset === "home") return t.presetHome;
    if (trip.preset === "work") return t.presetWork;
    if (trip.preset === "college") return t.presetCollege;
    return trip.label;
  }

  const shareUrl = useMemo(() => {
    if (!fromStop || !toStop) return "";
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const pathname = typeof window !== "undefined" ? window.location.pathname : "/";
    const search = buildSearchString({
      tab: "plan",
      fromStop,
      toStop,
      timeMode,
      customTime,
      includeLang: lang,
    });
    return buildAbsoluteUrl(origin, pathname, search);
  }, [fromStop, toStop, timeMode, customTime, lang]);

  const shareText = useMemo(() => {
    if (!fromStop || !toStop) return "";
    return buildTripShareText({
      from: fromStop,
      to: toStop,
      itinerary: activeItinerary,
      timeMode,
      targetMin,
      url: shareUrl,
      lang,
    });
  }, [fromStop, toStop, activeItinerary, timeMode, targetMin, shareUrl, lang]);

  const serviceBannerText = useMemo(() => {
    if (!serviceWindow) return null;
    const firstTime = formatMinutes(serviceWindow.firstDepMin);
    const lastTime = formatMinutes(serviceWindow.lastDepMin);

    if (timeMode === "arrive") return null;
    if (serviceWindow.serviceEndedToday || itineraries[0]?.nextDay) {
      return t.serviceEnded(firstTime);
    }
    if (serviceWindow.isLastBusSoon) {
      return t.lastBusSoon(formatCountdown(serviceWindow.lastBusInMin, lang), lastTime);
    }
    if (serviceWindow.beforeFirstBus) {
      return t.beforeFirstBus(firstTime);
    }
    return null;
  }, [serviceWindow, timeMode, itineraries, lang, t]);

  return (
    <div className="flex flex-col">
      {/* Unified journey composer */}
      <section className="px-4 pt-5 pb-4 sm:px-5 border-b border-line bg-surface">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <h1 className="text-[16px] font-semibold tracking-[-0.025em] text-ink">
            {t.title}
          </h1>

          <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
            <Clock className="h-3.5 w-3.5 text-faint shrink-0" strokeWidth={1.75} />
            <label htmlFor="time-mode" className="sr-only">
              {t.departureTimeLabel}
            </label>
            <select
              id="time-mode"
              value={timeMode}
              onChange={(e) => onTimeModeChange(e.target.value as PlanTimeMode)}
              className="min-h-[36px] lg:min-h-0 rounded-md bg-transparent px-1 py-0.5 font-medium text-ink-secondary tabular-nums transition hover:text-ink focus:outline-none cursor-pointer"
            >
              <option value="now">{t.leaveNow}</option>
              <option value="depart">{t.departAt}</option>
              <option value="arrive">{t.arriveBy}</option>
            </select>
            {timeMode !== "now" && (
              <input
                type="time"
                value={customTime}
                onChange={(e) => onCustomTimeChange(e.target.value)}
                aria-label={t.customTimeAria}
                className="h-9 lg:h-7 rounded-md border border-line bg-canvas px-2 lg:px-1.5 py-0.5 font-mono text-[12px] lg:text-[11.5px] font-medium tabular-nums text-ink focus:border-ink focus:outline-none"
              />
            )}
          </div>
        </div>

        {/* Single connected origin–destination vessel (Swiss timetable style) */}
        <div className="relative rounded-lg border border-line bg-surface transition focus-within:border-ink">
          {/* Hairline vertical track connecting origin & destination dots */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-[17px] top-[26px] bottom-[26px] w-px bg-line-strong"
          />

          <StopAutocomplete
            id="from-stop"
            ariaLabel={t.origin}
            placeholder={t.origin}
            dataset={dataset}
            value={fromStop}
            lang={lang}
            inputRef={fromInputRef}
            dotVariant="origin"
            showShortcutHint
            borderless
            onSelect={(s) => {
              onFromChange(s);
              if (s && toStop) onRecordPair(s.name, toStop.name);
              onSelectItinerary(null);
            }}
          />

          {/* Hairline divider with centered swap button */}
          <div className="relative flex items-center pl-8">
            <div className="h-px flex-1 bg-line" />
            <button
              type="button"
              onClick={handleSwap}
              title={t.swapAria}
              aria-label={t.swapAria}
              className="absolute right-1.5 lg:right-2 flex h-10 w-10 lg:h-7 lg:w-7 items-center justify-center rounded-md border border-line bg-surface text-muted transition hover:border-line-strong hover:bg-surface-subtle hover:text-ink active:bg-surface-hover"
            >
              <ArrowDownUp className="h-4 w-4 lg:h-3.5 lg:w-3.5" strokeWidth={1.75} />
            </button>
          </div>

          <StopAutocomplete
            id="to-stop"
            ariaLabel={t.destination}
            placeholder={t.destination}
            dataset={dataset}
            value={toStop}
            lang={lang}
            dotVariant="destination"
            borderless
            onSelect={(s) => {
              onToChange(s);
              if (fromStop && s) onRecordPair(fromStop.name, s.name);
              onSelectItinerary(null);
            }}
          />
        </div>
      </section>

      {/* Main body: either discovery lists or computed itineraries */}
      <section className="flex-1 bg-surface">
        {!fromStop || !toStop ? (
          <div>
            {/* Saved daily trips (Home / Work / College) */}
            {savedTripPreviews.length > 0 && (
              <div className="border-b border-line">
                <div className="px-4 pt-4 pb-1.5 sm:px-5">
                  <h2 className="text-[11.5px] font-medium text-faint">{t.savedTrips}</h2>
                </div>
                <div className="divide-y divide-line/60">
                  {savedTripPreviews.map(({ trip, nextIt }) => {
                    const displayLabel = getSavedTripDisplayLabel(trip);
                    return (
                      <div
                        key={trip.id}
                        className="flex items-center justify-between gap-2 px-4 py-2.5 transition hover:bg-surface-subtle sm:px-5"
                      >
                        <button
                          type="button"
                          onClick={() => applyPair(trip.from, trip.to)}
                          className="flex min-h-[44px] lg:min-h-0 min-w-0 flex-1 items-center lg:items-start gap-2.5 text-left active:opacity-80"
                        >
                          <span className="mt-0.5">{renderPresetIcon(trip.preset)}</span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-[13px] font-semibold text-ink">
                                {displayLabel}
                              </span>
                              {nextIt && (
                                <RouteBadge
                                  short={nextIt.legs[0].route.short}
                                  type={nextIt.legs[0].route.type}
                                  size="sm"
                                />
                              )}
                            </div>
                            <div className="mt-0.5 truncate text-[11.5px] text-muted">
                              {localizeStopName(trip.from, lang)}
                              <span className="mx-1 text-faint">→</span>
                              {localizeStopName(trip.to, lang)}
                            </div>
                          </div>
                        </button>
                        <div className="flex shrink-0 items-center gap-2">
                          {nextIt && (
                            <span
                              className={`text-[12px] font-semibold tabular-nums ${
                                nextIt.nextDay ? "text-amber-ink" : "text-brts-text"
                              }`}
                            >
                              {nextIt.nextDay
                                ? t.tomorrow
                                : formatCountdown(nextIt.waitMin, lang)}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onRemoveSavedTrip(trip.id)}
                            aria-label={t.removeSavedTrip(displayLabel)}
                            className="flex h-9 w-9 lg:h-6 lg:w-6 items-center justify-center rounded-md text-faint transition hover:bg-surface-hover hover:text-ink active:bg-surface-hover"
                          >
                            <X className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Recent searches */}
            {recentPairs.length > 0 && (
              <div className="border-b border-line">
                <div className="px-4 pt-4 pb-1.5 sm:px-5">
                  <h2 className="text-[11.5px] font-medium text-faint">{t.recent}</h2>
                </div>
                <div className="divide-y divide-line/60">
                  {recentPairs.map((pair) => (
                    <button
                      key={`${pair.from}-${pair.to}`}
                      type="button"
                      onClick={() => applyPair(pair.from, pair.to)}
                      className="flex min-h-[48px] lg:min-h-0 w-full items-center gap-2.5 px-4 py-3 lg:py-2.5 text-left text-[13px] text-ink-secondary transition hover:bg-surface-subtle hover:text-ink active:bg-surface-hover sm:px-5"
                    >
                      <RotateCcw className="h-3.5 w-3.5 shrink-0 text-faint" />
                      <span className="truncate font-medium">
                        {localizeStopName(pair.from, lang)}
                        <span className="mx-1.5 text-faint">→</span>
                        {localizeStopName(pair.to, lang)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Common routes */}
            <div className="border-b border-line">
              <div className="px-4 pt-4 pb-1.5 sm:px-5">
                <h2 className="text-[11.5px] font-medium text-faint">{t.commonTrips}</h2>
              </div>
              <div className="divide-y divide-line/60">
                {POPULAR_PAIRS.map((pair) => (
                  <button
                    key={pair.label}
                    type="button"
                    onClick={() => applyPair(pair.from, pair.to)}
                    className="group flex min-h-[48px] lg:min-h-0 w-full items-center justify-between gap-3 px-4 py-3 lg:py-2.5 text-left transition hover:bg-surface-subtle active:bg-surface-hover sm:px-5"
                  >
                    <span className="truncate text-[13px] font-medium text-ink">
                      {lang === "gu" ? pair.labelGu : pair.label}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-ink" />
                  </button>
                ))}
              </div>
            </div>

            {/* Busiest hubs */}
            <div>
              <div className="flex items-center justify-between px-4 pt-5 pb-1.5 sm:px-5">
                <h2 className="text-[11.5px] font-medium text-faint">{t.busiestStops}</h2>
                <span className="text-[11px] text-faint">{t.busesPerDay}</span>
              </div>
              <div className="divide-y divide-line/70">
                {dataset.popularStops.slice(0, 6).map((hub) => (
                  <button
                    key={hub.idx}
                    type="button"
                    onClick={() => onOpenStop(hub.idx)}
                    className="group flex min-h-[48px] lg:min-h-0 w-full items-center justify-between gap-3 px-4 py-3 lg:py-2.5 text-left transition hover:bg-surface-subtle active:bg-surface-hover sm:px-5"
                  >
                    <span className="truncate text-[13.5px] font-medium text-ink">
                      {localizeStopName(hub.name, lang)}
                    </span>
                    <span className="flex shrink-0 items-center gap-2 font-mono text-[12px] tabular-nums text-muted">
                      {hub.trips.toLocaleString()}
                      <ChevronRight className="h-3.5 w-3.5 text-faint transition group-hover:text-ink" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div>
            {/* Results toolbar with options count, Save daily trip, and Share */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas px-4 py-2 sm:px-5">
              <div className="flex min-w-0 items-center gap-2">
                <span className="text-[11.5px] font-medium text-muted tabular-nums">
                  {itineraries.length > 0 ? t.optionsCount(itineraries.length) : "0"}
                </span>
                {itineraries[0]?.nextDay && (
                  <span className="rounded-[4px] bg-amber-soft px-1.5 py-0.5 text-[11px] font-medium text-amber-ink">
                    {t.nextDay}
                  </span>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (matchingSavedTrip) {
                      onRemoveSavedTrip(matchingSavedTrip.id);
                    } else {
                      setSavePickerOpen((v) => !v);
                    }
                  }}
                  aria-pressed={Boolean(matchingSavedTrip)}
                  className={`inline-flex h-9 lg:h-7 items-center gap-1.5 lg:gap-1 rounded-md border px-2.5 lg:px-2 text-[12px] lg:text-[11.5px] font-medium transition active:bg-surface-hover ${
                    matchingSavedTrip
                      ? "border-amber-ink/30 bg-amber-soft text-amber-ink"
                      : "border-line bg-surface text-ink-secondary hover:border-line-strong hover:bg-surface-subtle hover:text-ink"
                  }`}
                >
                  <Bookmark
                    className={`h-3.5 w-3.5 lg:h-3 lg:w-3 ${matchingSavedTrip ? "fill-current" : ""}`}
                    strokeWidth={1.75}
                  />
                  <span>{matchingSavedTrip ? t.saved : t.saveTrip}</span>
                </button>
                <ShareMenu url={shareUrl} text={shareText} lang={lang} />
              </div>
            </div>

            {/* Inline save daily trip preset picker */}
            {savePickerOpen && !matchingSavedTrip && (
              <div className="animate-sheet-in border-b border-line bg-surface-subtle/60 px-4 py-3 sm:px-5">
                <div className="flex flex-wrap gap-2 lg:gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSavePreset("home", t.presetHome)}
                    className="inline-flex h-9 lg:h-7 items-center gap-1.5 lg:gap-1 rounded-md border border-line bg-surface px-3 lg:px-2.5 text-[12.5px] lg:text-[12px] font-medium text-ink transition hover:border-line-strong hover:bg-surface-subtle active:bg-surface-hover"
                  >
                    <Home className="h-3.5 w-3.5 lg:h-3 lg:w-3 text-brts-text" />
                    {t.presetHome}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSavePreset("work", t.presetWork)}
                    className="inline-flex h-9 lg:h-7 items-center gap-1.5 lg:gap-1 rounded-md border border-line bg-surface px-3 lg:px-2.5 text-[12.5px] lg:text-[12px] font-medium text-ink transition hover:border-line-strong hover:bg-surface-subtle active:bg-surface-hover"
                  >
                    <Briefcase className="h-3.5 w-3.5 lg:h-3 lg:w-3 text-rmts" />
                    {t.presetWork}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSavePreset("college", t.presetCollege)}
                    className="inline-flex h-9 lg:h-7 items-center gap-1.5 lg:gap-1 rounded-md border border-line bg-surface px-3 lg:px-2.5 text-[12.5px] lg:text-[12px] font-medium text-ink transition hover:border-line-strong hover:bg-surface-subtle active:bg-surface-hover"
                  >
                    <GraduationCap className="h-3.5 w-3.5 lg:h-3 lg:w-3 text-amber-ink" />
                    {t.presetCollege}
                  </button>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!customLabel.trim()) return;
                    handleSavePreset("custom", customLabel);
                  }}
                  className="mt-2.5 lg:mt-2 flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                    placeholder={t.customLabelPlaceholder}
                    className="h-10 lg:h-7 min-w-0 flex-1 rounded-md border border-line bg-surface px-2.5 lg:px-2 text-[13px] lg:text-[12px] text-ink placeholder:text-faint focus:border-ink focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!customLabel.trim()}
                    className="h-10 lg:h-7 rounded-md bg-ink px-3.5 lg:px-2.5 text-[12.5px] lg:text-[11.5px] font-medium text-surface transition hover:opacity-90 disabled:opacity-40"
                  >
                    {t.save}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSavePickerOpen(false);
                      setCustomLabel("");
                    }}
                    className="h-10 lg:h-7 rounded-md px-2.5 lg:px-2 text-[12.5px] lg:text-[11.5px] font-medium text-muted transition hover:text-ink"
                  >
                    {t.cancel}
                  </button>
                </form>
              </div>
            )}

            {/* Trip filters: All / Direct only / BRTS only + Fewest stops toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-2 sm:px-5">
              <div className="flex flex-wrap items-center gap-1.5 lg:gap-1" role="group" aria-label="Trip filter">
                {(
                  [
                    ["all", t.filterAll],
                    ["direct", t.filterDirect],
                    ["brts", t.filterBrts],
                  ] as const
                ).map(([key, label]) => {
                  const active = modeFilter === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setModeFilter(key);
                        onSelectItinerary(null);
                      }}
                      className={`min-h-[36px] lg:min-h-0 rounded-md border px-3 lg:px-2 py-1.5 lg:py-0.5 text-[12px] lg:text-[11.5px] font-medium transition active:opacity-85 ${
                        active
                          ? "border-ink bg-ink text-surface"
                          : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                aria-pressed={sortMode === "fewest_stops"}
                onClick={() => {
                  setSortMode((prev) => (prev === "fewest_stops" ? "fastest" : "fewest_stops"));
                  onSelectItinerary(null);
                }}
                className={`min-h-[36px] lg:min-h-0 rounded-md border px-3 lg:px-2 py-1.5 lg:py-0.5 text-[12px] lg:text-[11.5px] font-medium transition active:opacity-85 ${
                  sortMode === "fewest_stops"
                    ? "border-brts-text/40 bg-brts-soft text-brts-text"
                    : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink"
                }`}
              >
                {t.sortFewestStops}
              </button>
            </div>

            {/* First bus / last bus / service ended warning banner */}
            {serviceBannerText && (modeFilter === "all" || itineraries.length > 0) && (
              <div className="flex items-center gap-2 border-b border-amber-ink/15 bg-amber-soft px-4 py-2 text-[12px] font-medium text-amber-ink sm:px-5">
                <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
                <span>{serviceBannerText}</span>
              </div>
            )}

            {itineraries.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <p className="text-[13.5px] font-medium text-ink">
                  {modeFilter === "brts"
                    ? t.noBrtsTitle
                    : modeFilter === "direct"
                    ? t.noDirectTitle
                    : timeMode === "arrive"
                    ? t.noArriveByTitle
                    : t.noRouteTitle}
                </p>
                <p className="mt-1 text-[12.5px] text-muted">
                  {modeFilter === "brts"
                    ? t.noBrtsBody
                    : modeFilter === "direct"
                    ? t.noDirectBody
                    : timeMode === "arrive"
                    ? t.noArriveByBody(formatMinutes(targetMin))
                    : t.noRouteBody}
                </p>
                {modeFilter !== "all" && (
                  <button
                    type="button"
                    onClick={() => {
                      setModeFilter("all");
                      onSelectItinerary(null);
                    }}
                    className="mt-3 inline-flex h-10 lg:h-7 items-center rounded-md border border-line bg-surface px-4 lg:px-3 text-[12.5px] lg:text-[12px] font-medium text-ink transition hover:border-line-strong hover:bg-surface-subtle active:bg-surface-hover"
                  >
                    {t.showAllBuses}
                  </button>
                )}
              </div>
            ) : (
            <div className="divide-y divide-line bg-surface">
              {itineraries.map((it) => {
                const isSelected = activeItinerary?.id === it.id;
                const isLastBus =
                  timeMode !== "arrive" &&
                  Boolean(serviceWindow) &&
                  !it.nextDay &&
                  !serviceWindow!.serviceEndedToday &&
                  serviceWindow!.isLastBusSoon &&
                  it.depMin === serviceWindow!.lastDepMin;
                const arriveEarlyMin =
                  timeMode === "arrive"
                    ? targetMin - (it.arrMin + (it.walkTo?.minutes ?? 0))
                    : 0;
                const leaveByMin = it.depMin - (it.walkFrom?.minutes ?? 0);
                const alreadyPassed = timeMode === "arrive" && leaveByMin < nowMin;
                const boardStop = dataset.stops[it.legs[0].fromStopIdx];
                const distFromYou =
                  userPos && boardStop
                    ? haversineMeters(userPos.lat, userPos.lon, boardStop.lat, boardStop.lon)
                    : null;
                const nearUserDist = distFromYou !== null && distFromYou <= 25000 ? distFromYou : null;
                return (
                  <div
                    key={it.id}
                    className={`transition ${
                      isSelected ? "bg-surface-subtle/65" : "hover:bg-surface-subtle/40"
                    }`}
                  >
                    <button
                      type="button"
                      aria-expanded={isSelected}
                      onClick={() => onSelectItinerary(it)}
                      className="flex w-full items-start justify-between gap-3 px-4 py-4 lg:py-3.5 text-left active:bg-surface-subtle sm:px-5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {it.legs.map((leg, i) => (
                            <span key={i} className="inline-flex items-center gap-1">
                              {i > 0 && <ArrowRight className="h-3 w-3 text-faint" />}
                              <RouteBadge short={leg.route.short} type={leg.route.type} />
                            </span>
                          ))}
                          {it.kind === "transfer" && (
                            <span className="ml-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-amber-ink">
                              <Repeat className="h-3 w-3" />
                              {it.legs.length > 2
                                ? t.transfersWait(it.legs.length - 1, it.transferWaitMin)
                                : t.transferWait(it.transferWaitMin)}
                            </span>
                          )}
                          {isLastBus && (
                            <span className="rounded-[4px] bg-amber-soft px-1.5 py-0.5 text-[10.5px] font-medium text-amber-ink">
                              {t.lastBusBadge}
                            </span>
                          )}
                          {sortMode === "fewest_stops" && (
                            <span className="rounded-[4px] bg-surface-subtle px-1.5 py-0.5 text-[10.5px] font-medium tabular-nums text-ink-secondary">
                              {t.stopsCount(it.totalStops)}
                            </span>
                          )}
                        </div>

                        {(it.walkFrom || it.walkTo || nearUserDist !== null) && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] text-muted">
                            {it.walkFrom && (
                              <span className="inline-flex items-center gap-1 font-medium text-ink-secondary">
                                <Footprints className="h-3 w-3 shrink-0 text-brts-text" strokeWidth={1.8} />
                                {t.walkToStop(
                                  it.walkFrom.minutes,
                                  formatDistance(it.walkFrom.meters, lang),
                                  localizeStopName(dataset.stops[it.walkFrom.toStopIdx].name, lang)
                                )}
                              </span>
                            )}
                            {it.walkTo && (
                              <span className="inline-flex items-center gap-1 font-medium text-ink-secondary">
                                <Footprints className="h-3 w-3 shrink-0 text-brts-text" strokeWidth={1.8} />
                                {t.walkFromStop(
                                  it.walkTo.minutes,
                                  formatDistance(it.walkTo.meters, lang),
                                  localizeStopName(dataset.stops[it.walkTo.toStopIdx].name, lang)
                                )}
                              </span>
                            )}
                            {!it.walkFrom && nearUserDist !== null && (
                              <span className="inline-flex items-center gap-1 tabular-nums text-brts-text">
                                <Footprints className="h-3 w-3 shrink-0" strokeWidth={1.8} />
                                {t.fromYou(
                                  formatDistance(nearUserDist, lang),
                                  estimateWalkMinutes(nearUserDist)
                                )}
                              </span>
                            )}
                          </div>
                        )}

                        <div className="mt-2 font-mono text-[13px] font-medium tabular-nums text-ink">
                          {formatMinutes(it.depMin)}
                          <span className="mx-1.5 font-sans text-faint">→</span>
                          {formatMinutes(it.arrMin)}
                          <span className="ml-2 font-sans text-[12px] font-normal text-muted">
                            {t.durationMin(it.durationMin)}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0 text-right tabular-nums">
                        {timeMode === "arrive" ? (
                          <>
                            <div
                              className={`text-[13.5px] font-semibold leading-tight tracking-[-0.01em] ${
                                alreadyPassed
                                  ? "text-amber-ink"
                                  : isSelected
                                  ? "text-brts-text"
                                  : "text-ink"
                              }`}
                            >
                              {t.leaveByPrefix} {formatMinutes(leaveByMin)}
                            </div>
                            <div className="mt-0.5 text-[11px] text-faint">
                              {alreadyPassed
                                ? t.alreadyPassed
                                : arriveEarlyMin > 0
                                ? t.earlyBy(arriveEarlyMin)
                                : t.onTime}
                            </div>
                          </>
                        ) : (
                          <div
                            className={`text-[14.5px] font-semibold leading-tight tracking-[-0.01em] ${
                              it.nextDay
                                ? "text-amber-ink"
                                : isSelected
                                ? "text-brts-text"
                                : "text-ink"
                            }`}
                          >
                            {it.nextDay ? t.tomorrow : formatCountdown(it.waitMin, lang)}
                          </div>
                        )}
                      </div>
                    </button>

                    {/* Expanded minimal legs only for selected itinerary */}
                    {isSelected && (
                      <div className="border-t border-line/70 px-4 py-3 sm:px-5">
                        <div className="space-y-2.5">
                          {it.walkFrom && (
                            <div className="flex items-start justify-between gap-3 text-[12.5px]">
                              <div className="flex min-w-0 items-start gap-1.5 text-ink-secondary">
                                <Footprints className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brts-text" strokeWidth={1.8} />
                                <span>
                                  {t.walkToStop(
                                    it.walkFrom.minutes,
                                    formatDistance(it.walkFrom.meters, lang),
                                    localizeStopName(dataset.stops[it.walkFrom.toStopIdx].name, lang)
                                  )}
                                </span>
                              </div>
                              <span className="shrink-0 font-mono text-[11.5px] tabular-nums text-muted">
                                {formatMinutes(it.depMin - it.walkFrom.minutes)}
                              </span>
                            </div>
                          )}
                          {!it.walkFrom && nearUserDist !== null && (
                            <div className="flex items-center gap-1.5 text-[11.5px] text-brts-text tabular-nums">
                              <Footprints className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
                              <span>
                                {t.fromYou(
                                  formatDistance(nearUserDist, lang),
                                  estimateWalkMinutes(nearUserDist)
                                )}
                              </span>
                            </div>
                          )}
                          {it.legs.map((leg, i) => {
                            const sFrom = dataset.stops[leg.fromStopIdx];
                            const sTo = dataset.stops[leg.toStopIdx];
                            const nextLeg = it.legs[i + 1];
                            const xferWait = nextLeg ? nextLeg.depMin - leg.arrMin : 0;
                            return (
                              <div key={i} className="space-y-2.5">
                                <div className="flex items-start justify-between gap-3 text-[12.5px]">
                                  <div className="flex min-w-0 items-start gap-2">
                                    {it.legs.length > 1 && (
                                      <span className="mt-0.5 shrink-0">
                                        <RouteBadge
                                          short={leg.route.short}
                                          type={leg.route.type}
                                          size="sm"
                                        />
                                      </span>
                                    )}
                                    <div className="min-w-0">
                                      <div className="font-medium text-ink">
                                        <button
                                          type="button"
                                          onClick={() => onOpenStop(sFrom.idx)}
                                          className="hover:underline"
                                        >
                                          {localizeStopName(sFrom.name, lang)}
                                        </button>
                                        <span className="mx-1 text-faint">→</span>
                                        <button
                                          type="button"
                                          onClick={() => onOpenStop(sTo.idx)}
                                          className="hover:underline"
                                        >
                                          {localizeStopName(sTo.name, lang)}
                                        </button>
                                      </div>
                                      <div className="mt-0.5 text-[11.5px] text-muted">
                                        {t.stopsCount(leg.stopsCount)} · {localizeStopName(leg.headsign, lang)}
                                      </div>
                                    </div>
                                  </div>
                                  <span className="shrink-0 font-mono text-[11.5px] tabular-nums text-muted">
                                    {formatMinutes(leg.depMin)}
                                  </span>
                                </div>
                                {nextLeg && (
                                  <div className="flex items-center justify-between gap-3 rounded-md border border-amber-ink/15 bg-amber-soft/70 px-2.5 py-1.5 text-[11.5px] text-amber-ink">
                                    <span className="inline-flex min-w-0 items-center gap-1.5 font-medium">
                                      <Repeat className="h-3 w-3 shrink-0" strokeWidth={1.85} />
                                      <span className="truncate">
                                        {t.transferAtWait(localizeStopName(sTo.name, lang), xferWait)}
                                      </span>
                                    </span>
                                    <span className="shrink-0 font-mono text-[11px] tabular-nums">
                                      {formatMinutes(leg.arrMin)}
                                    </span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                          {it.walkTo && (
                            <div className="flex items-start justify-between gap-3 text-[12.5px]">
                              <div className="flex min-w-0 items-start gap-1.5 text-ink-secondary">
                                <Footprints className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brts-text" strokeWidth={1.8} />
                                <span>
                                  {t.walkFromStop(
                                    it.walkTo.minutes,
                                    formatDistance(it.walkTo.meters, lang),
                                    localizeStopName(dataset.stops[it.walkTo.toStopIdx].name, lang)
                                  )}
                                </span>
                              </div>
                              <span className="shrink-0 font-mono text-[11.5px] tabular-nums text-muted">
                                {formatMinutes(it.arrMin + it.walkTo.minutes)}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {(() => {
                            const firstLeg = it.legs[0];
                            const stopObj = dataset.stops[firstLeg.fromStopIdx];
                            const waitFromNow = it.depMin - nowMin;
                            const remId = buildReminderId(
                              firstLeg.route.short,
                              firstLeg.fromStopIdx,
                              it.depMin
                            );
                            const activeRem = reminderById.get(remId);
                            const leadMin = computeReminderLeadMin(waitFromNow);
                            if (it.nextDay || (!activeRem && leadMin === null)) return null;
                            return (
                              <button
                                type="button"
                                onClick={() =>
                                  onToggleReminder({
                                    routeShort: firstLeg.route.short,
                                    routeType: firstLeg.route.type,
                                    stopIdx: firstLeg.fromStopIdx,
                                    stopName: stopObj.name,
                                    headsign: firstLeg.headsign,
                                    depMin: it.depMin,
                                    waitMin: waitFromNow,
                                  })
                                }
                                aria-pressed={Boolean(activeRem)}
                                aria-label={
                                  activeRem ? t.reminderCancelAria : t.remindBefore(leadMin!)
                                }
                                className={`inline-flex min-h-[40px] lg:min-h-0 items-center gap-1.5 rounded-md border px-3.5 lg:px-2.5 py-2 lg:py-1 text-[12px] lg:text-[11.5px] font-medium transition active:opacity-85 ${
                                  activeRem
                                    ? "border-amber-ink/30 bg-amber-soft text-amber-ink"
                                    : "border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink"
                                }`}
                              >
                                {activeRem ? (
                                  <BellOff className="h-3 w-3" strokeWidth={1.85} />
                                ) : (
                                  <Bell className="h-3 w-3 text-brts-text" strokeWidth={1.85} />
                                )}
                                <span>
                                  {activeRem
                                    ? t.reminderSet(formatMinutes(activeRem.notifyAtMin))
                                    : t.remindBefore(leadMin!)}
                                </span>
                              </button>
                            );
                          })()}
                          <button
                            type="button"
                            onClick={() => onOpenItineraryOnMap(it)}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-line bg-surface px-3.5 py-2 text-[12px] font-medium text-ink transition hover:border-line-strong hover:bg-canvas active:bg-surface-hover lg:hidden"
                          >
                            <MapIcon className="h-3 w-3 text-brts-text" />
                            {t.viewOnMap}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
