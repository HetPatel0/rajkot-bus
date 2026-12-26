"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  ChevronRight,
  Clock,
  Map as MapIcon,
  Repeat,
  RotateCcw,
} from "lucide-react";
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
      {/* Form section */}
      <section className="px-4 pt-5 pb-4 sm:px-5 border-b border-line bg-white">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight text-ink">
            Plan a trip
          </h2>
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <Clock className="h-3.5 w-3.5 text-faint" />
            <label htmlFor="time-mode" className="sr-only">
              Departure time
            </label>
            <select
              id="time-mode"
              value={timeMode}
              onChange={(e) => setTimeMode(e.target.value as "now" | "custom")}
              className="bg-transparent font-medium text-ink focus:outline-none cursor-pointer"
            >
              <option value="now">Now · {formatMinutes(nowMin)}</option>
              <option value="custom">Set time</option>
            </select>
            {timeMode === "custom" && (
              <input
                type="time"
                value={customTime}
                onChange={(e) => setCustomTime(e.target.value)}
                aria-label="Custom departure time"
                className="rounded-md border border-line bg-surface-subtle px-1.5 py-0.5 text-xs font-medium tabular-nums text-ink focus:border-line-strong focus:outline-none"
              />
            )}
          </div>
        </div>

        <div className="grid grid-cols-[1fr_auto] items-center gap-2">
          <div className="flex flex-col gap-2 min-w-0">
            <StopAutocomplete
              id="from-stop"
              ariaLabel="Origin stop"
              placeholder="From stop"
              dataset={dataset}
              value={fromStop}
              inputRef={fromInputRef}
              onSelect={(s) => {
                onFromChange(s);
                if (s && toStop) onRecordPair(s.name, toStop.name);
                onSelectItinerary(null);
              }}
              dotColor="teal"
            />

            <StopAutocomplete
              id="to-stop"
              ariaLabel="Destination stop"
              placeholder="To stop"
              dataset={dataset}
              value={toStop}
              onSelect={(s) => {
                onToChange(s);
                if (fromStop && s) onRecordPair(fromStop.name, s.name);
                onSelectItinerary(null);
              }}
              dotColor="blue"
            />
          </div>

          <button
            type="button"
            onClick={handleSwap}
            title="Swap origin and destination"
            aria-label="Swap origin and destination"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface-subtle/60 text-muted transition hover:border-line-strong hover:bg-surface-subtle hover:text-ink"
          >
            <ArrowLeftRight className="h-4 w-4 rotate-90" />
          </button>
        </div>

        {/* Recent searches (if any) */}
        {recentPairs.length > 0 && !fromStop && !toStop && (
          <div className="mt-4 space-y-1">
            <p className="text-[11px] font-medium text-faint">Recent</p>
            {recentPairs.map((pair) => (
              <button
                key={`${pair.from}-${pair.to}`}
                type="button"
                onClick={() => applyPair(pair.from, pair.to)}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-ink transition hover:bg-surface-subtle"
              >
                <RotateCcw className="h-3 w-3 shrink-0 text-faint" />
                <span className="truncate">
                  {pair.from} <span className="text-faint">→</span> {pair.to}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Quick popular routes */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {POPULAR_PAIRS.map((pair) => (
            <button
              key={pair.label}
              type="button"
              onClick={() => applyPair(pair.from, pair.to)}
              className="rounded-full border border-line bg-canvas px-2.5 py-1 text-xs font-medium text-muted transition hover:border-line-strong hover:bg-surface-subtle hover:text-ink"
            >
              {pair.label}
            </button>
          ))}
        </div>
      </section>

      {/* Results list */}
      <section className="flex-1 bg-white">
        {!fromStop || !toStop ? (
          <div>
            <div className="border-b border-line bg-canvas px-4 py-2.5 sm:px-5">
              <span className="text-xs font-medium text-muted">
                Busiest hubs · tap for departures
              </span>
            </div>
            <div className="divide-y divide-line">
              {dataset.popularStops.slice(0, 6).map((hub) => (
                <button
                  key={hub.idx}
                  type="button"
                  onClick={() => onOpenStop(hub.idx)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-surface-subtle/60 sm:px-5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-ink">
                      {hub.name}
                    </div>
                    <div className="mt-0.5 text-xs tabular-nums text-faint">
                      {hub.trips} scheduled buses/day
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-faint" />
                </button>
              ))}
            </div>
          </div>
        ) : itineraries.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-medium text-ink">No direct or 1-transfer bus found</p>
            <p className="mt-1 text-xs text-muted">
              Try a major hub nearby such as Trikon Baug or Madhapar Chowk.
            </p>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between px-4 py-2.5 sm:px-5 border-b border-line bg-canvas">
              <span className="text-xs font-medium text-muted tabular-nums">
                {itineraries.length} option{itineraries.length === 1 ? "" : "s"}
              </span>
              {itineraries[0]?.nextDay && (
                <span className="rounded-full bg-amber-soft px-2 py-0.5 text-[11px] font-medium text-amber-ink">
                  Tomorrow&apos;s first buses
                </span>
              )}
            </div>

            <div className="divide-y divide-line bg-white">
              {itineraries.map((it) => {
                const isSelected = activeItinerary?.id === it.id;
                return (
                  <article
                    key={it.id}
                    onClick={() => onSelectItinerary(it)}
                    className={`cursor-pointer px-4 py-4 transition sm:px-5 ${
                      isSelected
                        ? "bg-brts-soft/45"
                        : "hover:bg-surface-subtle/60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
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
                              {it.transferWaitMin}m transfer
                            </span>
                          )}
                        </div>

                        <div className="mt-2 text-sm font-medium tabular-nums text-ink">
                          {formatMinutes(it.depMin)}
                          <span className="mx-1.5 text-faint">→</span>
                          {formatMinutes(it.arrMin)}
                          <span className="ml-2 text-xs font-normal text-muted">
                            {it.durationMin} min
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0 text-right tabular-nums">
                        <div
                          className={`text-base font-bold leading-tight ${
                            it.nextDay ? "text-amber-ink" : isSelected ? "text-brts" : "text-ink"
                          }`}
                        >
                          {it.nextDay ? "Next day" : formatCountdown(it.waitMin)}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenItineraryOnMap(it);
                          }}
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-brts lg:hidden"
                        >
                          <MapIcon className="h-3 w-3" />
                          Map
                        </button>
                      </div>
                    </div>

                    {/* Expanded minimal legs only for selected itinerary */}
                    {isSelected && (
                      <div className="mt-3 space-y-2 border-t border-line/70 pt-3">
                        {it.legs.map((leg, i) => {
                          const sFrom = dataset.stops[leg.fromStopIdx];
                          const sTo = dataset.stops[leg.toStopIdx];
                          return (
                            <div key={i} className="flex items-start justify-between gap-2 text-xs">
                              <div className="min-w-0">
                                <span className="font-medium text-ink">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onOpenStop(sFrom.idx);
                                    }}
                                    className="hover:underline"
                                  >
                                    {sFrom.name}
                                  </button>
                                  <span className="mx-1 text-faint">→</span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onOpenStop(sTo.idx);
                                    }}
                                    className="hover:underline"
                                  >
                                    {sTo.name}
                                  </button>
                                </span>
                                <div className="mt-0.5 text-muted">
                                  {leg.stopsCount} stops · Towards {leg.headsign}
                                </div>
                              </div>
                              <span className="shrink-0 tabular-nums text-muted">
                                {formatMinutes(leg.depMin)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
