import type { RouteInfo, TransitDataset } from "./transit";

/**
 * Schedule offset (in minutes) applied to simulated bus positions.
 * Set to 0 so displayed bus positions match the exact GTFS timetable with no
 * artificial delay. Can still be overridden per call via `SimulationOptions`.
 */
export const DEFAULT_SIM_OFFSET_MIN = 0;

export interface SimulatedBus {
  /** Stable per-trip key (`${patternIdx}:${tripStartMin}`). */
  id: string;
  routeIdx: number;
  route: RouteInfo;
  patternIdx: number;
  direction: number;
  headsign: string;
  tripStartMin: number;
  tripEndMin: number;
  lat: number;
  lon: number;
  /** Compass bearing in degrees (0 = North, 90 = East, 180 = South, 270 = West). */
  bearing: number;
  /** Index of prevStop inside pattern.s (0..pattern.s.length - 2). */
  segIdx: number;
  prevStopIdx: number;
  nextStopIdx: number;
  /** Progress between prevStop and nextStop (0..1). */
  segmentProgress: number;
  /** Overall progress across the full trip (0..1). */
  tripProgress: number;
  /** Estimated minutes until reaching nextStopIdx (relative to simMin). */
  nextStopEtaMin: number;
  /** Scheduled departure minute-of-day from prevStopIdx (0..1439). */
  prevDepMin: number;
  /** Minutes elapsed since departing prevStopIdx (relative to simMin). */
  prevDepAgoMin: number;
  /** Scheduled arrival minute-of-day at nextStopIdx (0..1439). */
  nextArrMin: number;
  /** Final stop index (destination bus stand / terminus) for this trip. */
  destStopIdx: number;
  /** Estimated minutes remaining to reach the final stop (relative to simMin). */
  destEtaMin: number;
  /** Scheduled arrival minute-of-day at the final stop (for display, e.g. 10:52 AM). */
  destArrivalMin: number;
  /** Fractional IST minute-of-day this position was computed for. */
  simMin: number;
}

export interface SimulationOptions {
  /** Minutes behind current clock time (default 2.5). */
  offsetMin?: number;
  /** Restrict output to specific route indices. */
  routeIndices?: ReadonlySet<number>;
  /** Restrict output to BRTS or RMTS only. */
  typeFilter?: "ALL" | "BRTS" | "RMTS";
}

const IST_HMS_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

/**
 * Returns the current Asia/Kolkata time as fractional minutes since midnight
 * (e.g. 10:30:30 IST -> 630.5) so simulated buses move smoothly between minutes.
 */
export function getIstNowFractionalMinutes(date: Date = new Date()): number {
  const parts = IST_HMS_FORMATTER.formatToParts(date);
  let hour = 0;
  let minute = 0;
  let second = 0;
  for (const p of parts) {
    if (p.type === "hour") hour = Number(p.value) % 24;
    else if (p.type === "minute") minute = Number(p.value);
    else if (p.type === "second") second = Number(p.value);
  }
  return hour * 60 + minute + second / 60;
}

/**
 * Computes initial compass bearing in degrees [0, 360) from point A to point B.
 */
export function computeBearing(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = Math.PI / 180;
  const phi1 = lat1 * toRad;
  const phi2 = lat2 * toRad;
  const dLon = (lon2 - lon1) * toRad;

  const y = Math.sin(dLon) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);

  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  return (deg + 360) % 360;
}

/**
 * Estimates which buses are currently on the road from the static GTFS timetable,
 * offset backward by `offsetMin` minutes (default 2.5 min).
 */
export function getActiveSimulatedBuses(
  dataset: TransitDataset,
  nowMin: number,
  options: SimulationOptions = {}
): SimulatedBus[] {
  const offsetMin = options.offsetMin ?? DEFAULT_SIM_OFFSET_MIN;
  const { routeIndices, typeFilter = "ALL" } = options;

  // Wrap smoothly into [0, 1440)
  const simMin = ((nowMin - offsetMin) % 1440 + 1440) % 1440;
  const buses: SimulatedBus[] = [];

  for (let pIdx = 0; pIdx < dataset.patterns.length; pIdx++) {
    const pat = dataset.patterns[pIdx];
    const route = dataset.routes[pat.r];
    if (!route) continue;
    if (routeIndices && !routeIndices.has(route.idx)) continue;
    if (typeFilter !== "ALL" && route.type !== typeFilter) continue;
    if (pat.s.length < 2 || pat.o.length < 2 || pat.t.length === 0) continue;

    const totalDur = pat.o[pat.o.length - 1];
    if (totalDur <= 0) continue;

    for (let ti = 0; ti < pat.t.length; ti++) {
      const tripStart = pat.t[ti];
      const tripEnd = tripStart + totalDur;

      // Support trips that run past midnight (e.g. start 1430, end 1470)
      let elapsed = -1;
      if (simMin >= tripStart && simMin <= tripEnd) {
        elapsed = simMin - tripStart;
      } else if (tripEnd >= 1440 && simMin + 1440 >= tripStart && simMin + 1440 <= tripEnd) {
        elapsed = simMin + 1440 - tripStart;
      } else {
        continue;
      }

      // Locate current stop-to-stop segment
      let segIdx = 0;
      for (let k = 0; k < pat.o.length - 1; k++) {
        if (elapsed >= pat.o[k] && elapsed <= pat.o[k + 1]) {
          segIdx = k;
          break;
        }
      }

      const prevStopIdx = pat.s[segIdx];
      const nextStopIdx = pat.s[segIdx + 1];
      const prevStop = dataset.stops[prevStopIdx];
      const nextStop = dataset.stops[nextStopIdx];
      if (!prevStop || !nextStop) continue;

      const segStartOff = pat.o[segIdx];
      const segEndOff = pat.o[segIdx + 1];
      const segDur = segEndOff - segStartOff;
      const segProgress = segDur > 0 ? Math.max(0, Math.min(1, (elapsed - segStartOff) / segDur)) : 0;

      const lat = prevStop.lat + (nextStop.lat - prevStop.lat) * segProgress;
      const lon = prevStop.lon + (nextStop.lon - prevStop.lon) * segProgress;

      // If consecutive stops share exact coordinates, look ahead for a usable bearing
      let bearing = 0;
      if (prevStop.lat !== nextStop.lat || prevStop.lon !== nextStop.lon) {
        bearing = computeBearing(prevStop.lat, prevStop.lon, nextStop.lat, nextStop.lon);
      } else {
        for (let look = segIdx + 1; look < pat.s.length - 1; look++) {
          const a = dataset.stops[pat.s[look]];
          const b = dataset.stops[pat.s[look + 1]];
          if (a && b && (a.lat !== b.lat || a.lon !== b.lon)) {
            bearing = computeBearing(a.lat, a.lon, b.lat, b.lon);
            break;
          }
        }
      }

      buses.push({
        id: `${pIdx}:${tripStart}`,
        routeIdx: route.idx,
        route,
        patternIdx: pIdx,
        direction: pat.d,
        headsign: pat.h,
        tripStartMin: tripStart,
        tripEndMin: tripEnd,
        lat,
        lon,
        bearing,
        segIdx,
        prevStopIdx,
        nextStopIdx,
        segmentProgress: segProgress,
        tripProgress: Math.max(0, Math.min(1, elapsed / totalDur)),
        nextStopEtaMin: Math.max(0, Math.round(segEndOff - elapsed)),
        prevDepMin: (tripStart + segStartOff) % 1440,
        prevDepAgoMin: Math.max(0, Math.round(elapsed - segStartOff)),
        nextArrMin: (tripStart + segEndOff) % 1440,
        destStopIdx: pat.s[pat.s.length - 1],
        destEtaMin: Math.max(0, Math.round(totalDur - elapsed)),
        destArrivalMin: tripEnd % 1440,
        simMin,
      });
    }
  }

  return buses;
}

export type StopBusTiming =
  | { kind: "arrives"; etaMin: number; timeMin: number }
  | { kind: "departed"; agoMin: number; timeMin: number };

/**
 * Given a list of active buses on a route/direction and a stop's offset from
 * trip start (`stopOffsetMin`), returns when the nearest bus will arrive at or
 * already departed that stop.
 */
export function getStopBusTiming(
  buses: Iterable<SimulatedBus>,
  stopOffsetMin: number,
  filter?: { routeIdx: number; direction: number }
): StopBusTiming | null {
  let bestFuture: { etaMin: number; timeMin: number } | null = null;
  let bestPast: { agoMin: number; timeMin: number } | null = null;

  for (const bus of buses) {
    if (filter && (bus.routeIdx !== filter.routeIdx || bus.direction !== filter.direction)) {
      continue;
    }
    const busTimeAtStop = (bus.tripStartMin + stopOffsetMin) % 1440;
    const elapsed = bus.simMin - bus.tripStartMin;
    const diff = stopOffsetMin - elapsed;
    if (diff >= 0) {
      if (!bestFuture || diff < bestFuture.etaMin) {
        bestFuture = { etaMin: Math.round(diff), timeMin: busTimeAtStop };
      }
    } else {
      const ago = Math.round(-diff);
      if (!bestPast || ago < bestPast.agoMin) {
        bestPast = { agoMin: ago, timeMin: busTimeAtStop };
      }
    }
  }

  if (bestFuture) return { kind: "arrives", ...bestFuture };
  if (bestPast) return { kind: "departed", ...bestPast };
  return null;
}
