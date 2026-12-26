"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowDownUp,
  ArrowRight,
  ChevronRight,
  Clock,
  Map as MapIcon,
  Repeat,
  RotateCcw,
} from "lucide-react";
import { getMessages, type Lang } from "@/lib/i18n";
import { localizeStopName } from "@/lib/stops-gu";
import {
  POPULAR_PAIRS,
  formatCountdown,
  formatMinutes,
  planJourneys,
  type Itinerary,
  type Stop,
  type TransitDataset,
} from "@/lib/transit";
import { RouteBadge } from "./RouteBadge";
import { StopAutocomplete } from "./StopAutocomplete";

interface PlanViewProps {
  dataset: TransitDataset;
  nowMin: number;
  lang: Lang;
  fromStop: Stop | null;
  toStop: Stop | null;
  selectedItineraryId: string | null;
  onFromChange: (s: Stop | null) => void;
  onToChange: (s: Stop | null) => void;
  onSelectItinerary: (it: Itinerary | null) => void;
  onOpenItineraryOnMap: (it: Itinerary) => void;
  onOpenStop: (stopIdx: number) => void;
  recentPairs: Array<{ from: string; to: string }>;
  onRecordPair: (from: string, to: string) => void;
}

export function PlanView({
  dataset,
  nowMin,
  lang,
  fromStop,
  toStop,
  selectedItineraryId,
  onFromChange,
  onToChange,
  onSelectItinerary,
  onOpenItineraryOnMap,
  onOpenStop,
  recentPairs,
  onRecordPair,
}: PlanViewProps) {
  const [timeMode, setTimeMode] = useState<"now" | "custom">("now");
  const [customTime, setCustomTime] = useState("09:00");
  const fromInputRef = useRef<HTMLInputElement>(null);
  const t = getMessages(lang).plan;

  const departMin = useMemo(() => {
    if (timeMode === "now") return nowMin;
    const [h, m] = customTime.split(":").map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return nowMin;
    return h * 60 + m;
  }, [timeMode, customTime, nowMin]);

  const itineraries = useMemo(() => {
    if (!fromStop || !toStop) return [];
    return planJourneys(dataset, fromStop.idx, toStop.idx, departMin, 12);
  }, [dataset, fromStop, toStop, departMin]);

  const activeItinerary = useMemo(() => {
    if (!itineraries.length) return null;
    return itineraries.find((i) => i.id === selectedItineraryId) ?? itineraries[0];
  }, [itineraries, selectedItineraryId]);

  function findStopByName(name: string): Stop | null {
    const key = name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    return dataset.popularStops.find((s) => s.norm === key) ?? null;
  }

  function applyPair(fromName: string, toName: string) {
    const f = findStopByName(fromName);
    const t = findStopByName(toName);
    onFromChange(f);
    onToChange(t);
    if (f && t) onRecordPair(f.name, t.name);
    onSelectItinerary(null);
  }

  function handleSwap() {
    const prevFrom = fromStop;
    const prevTo = toStop;
    onFromChange(prevTo);
    onToChange(prevFrom);
    if (prevTo && prevFrom) onRecordPair(prevTo.name, prevFrom.name);
    onSelectItinerary(null);
  }

  return (
    <div className="flex flex-col">
      {/* Unified journey composer */}
      <section className="px-4 pt-5 pb-4 sm:px-5 border-b border-line bg-surface">
        <div className="mb-3.5 flex items-center justify-between gap-3">
          <h1 className="text-[16px] font-semibold tracking-[-0.025em] text-ink">
            {t.title}
          </h1>

          <div className="flex items-center gap-1.5 text-[12px] text-muted">
            <Clock className="h-3.5 w-3.5 text-faint" strokeWidth={1.75} />
            <label htmlFor="time-mode" className="sr-only">
              {t.departureTimeLabel}
            </label>
            <select
              id="time-mode"
              value={timeMode}
              onChange={(e) => setTimeMode(e.target.value as "now" | "custom")}
              className="rounded-md bg-transparent py-0.5 font-medium text-ink-secondary tabular-nums transition hover:text-ink focus:outline-none cursor-pointer"
            >
              <option value="now">{t.leaveNow}</option>
              <option value="custom">{t.departAt}</option>
            </select>
            {timeMode === "custom" && (
              <input
                type="time"
                value={customTime}
                onChange={(e) => setCustomTime(e.target.value)}
                aria-label={t.customTimeAria}
                className="rounded-md border border-line bg-canvas px-1.5 py-0.5 font-mono text-[11.5px] font-medium tabular-nums text-ink focus:border-ink focus:outline-none"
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
              className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-md border border-line bg-surface text-muted transition hover:border-line-strong hover:bg-surface-subtle hover:text-ink"
            >
              <ArrowDownUp className="h-3.5 w-3.5" strokeWidth={1.75} />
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
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[13px] text-ink-secondary transition hover:bg-surface-subtle hover:text-ink sm:px-5"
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
                    className="group flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition hover:bg-surface-subtle sm:px-5"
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
                    className="group flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition hover:bg-surface-subtle sm:px-5"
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
        ) : itineraries.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-[13.5px] font-medium text-ink">
              {t.noRouteTitle}
            </p>
            <p className="mt-1 text-[12.5px] text-muted">
              {t.noRouteBody}
            </p>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between border-b border-line bg-canvas px-4 py-2 sm:px-5">
              <span className="text-[11.5px] font-medium text-muted tabular-nums">
                {t.optionsCount(itineraries.length)}
              </span>
              {itineraries[0]?.nextDay && (
                <span className="rounded-[4px] bg-amber-soft px-1.5 py-0.5 text-[11px] font-medium text-amber-ink">
                  {t.nextDay}
                </span>
              )}
            </div>

            <div className="divide-y divide-line bg-surface">
              {itineraries.map((it) => {
                const isSelected = activeItinerary?.id === it.id;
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
                      className="flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left sm:px-5"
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
                              {t.transferWait(it.transferWaitMin)}
                            </span>
                          )}
                        </div>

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
                      </div>
                    </button>

                    {/* Expanded minimal legs only for selected itinerary */}
                    {isSelected && (
                      <div className="border-t border-line/70 px-4 py-3 sm:px-5">
                        <div className="space-y-2.5">
                          {it.legs.map((leg, i) => {
                            const sFrom = dataset.stops[leg.fromStopIdx];
                            const sTo = dataset.stops[leg.toStopIdx];
                            return (
                              <div
                                key={i}
                                className="flex items-start justify-between gap-3 text-[12.5px]"
                              >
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
                                <span className="shrink-0 font-mono text-[11.5px] tabular-nums text-muted">
                                  {formatMinutes(leg.depMin)}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() => onOpenItineraryOnMap(it)}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1 text-[11.5px] font-medium text-ink transition hover:border-line-strong hover:bg-canvas lg:hidden"
                        >
                          <MapIcon className="h-3 w-3 text-brts-text" />
                          {t.viewOnMap}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
