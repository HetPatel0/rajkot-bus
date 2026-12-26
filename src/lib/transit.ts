import type { Lang } from "./i18n";
import { localizeRouteLong, localizeStopName } from "./stops-gu";

export interface TransitMeta {
  agency: string;
  agencyUrl: string;
  timezone: string;
  feedStart: string;
  feedEnd: string;
  routeCount: number;
  stopCount: number;
  tripCount: number;
  patternCount: number;
  source: string;
}

/** Tuple from transit-data.json: [stop_id, name, lat, lon, dailyTripCount] */
export type RawStop = [string, string, number, number, number];

export interface Stop {
  idx: number;
  id: string;
  name: string;
  nameGu: string;
  lat: number;
  lon: number;
  trips: number;
  norm: string;
}

export interface RouteInfo {
  idx: number;
  id: string;
  short: string;
  long: string;
  longGu: string;
  type: "BRTS" | "RMTS";
  trips: number;
  first: number | null;
  last: number | null;
  headsigns: string[];
  patterns: number[];
  norm: string;
  searchGu: string;
}

export interface Pattern {
  /** Route index */
  r: number;
  /** Direction (0 or 1) */
  d: number;
  /** Headsign */
  h: string;
  /** Ordered stop indices */
  s: number[];
  /** Minutes offset from trip start */
  o: number[];
  /** Trip start times in minutes since midnight */
  t: number[];
}

export interface TransitDataset {
  meta: TransitMeta;
  stops: Stop[];
  routes: RouteInfo[];
  patterns: Pattern[];
  /** Map from stopIdx -> array of { p: patternIdx, pos: indexInPattern } */
  stopPatterns: Array<Array<{ p: number; pos: number }>>;
  /** Map from lowercased stop name -> all platform stop indices */
  stopsByName: Map<string, number[]>;
  /** Stops sorted by daily trip count descending */
  popularStops: Stop[];
}

export interface Departure {
  routeIdx: number;
  route: RouteInfo;
  patternIdx: number;
  direction: number;
  headsign: string;
  depMin: number;
  waitMin: number;
  nextDay: boolean;
  stopsRemaining: number;
}

export interface JourneyLeg {
  routeIdx: number;
  route: RouteInfo;
  patternIdx: number;
  direction: number;
  headsign: string;
  fromStopIdx: number;
  toStopIdx: number;
  depMin: number;
  arrMin: number;
  stopsCount: number;
  /** Slice of stop indices for drawing on the map */
  stopIndices: number[];
}

export interface Itinerary {
  id: string;
  kind: "direct" | "transfer";
  legs: JourneyLeg[];
  depMin: number;
  arrMin: number;
  durationMin: number;
  waitMin: number;
  transferWaitMin: number;
  transferStopIdx: number | null;
  nextDay: boolean;
}

interface RawPayload {
  meta: TransitMeta;
  stops: RawStop[];
  routes: Array<Omit<RouteInfo, "idx" | "norm">>;
  patterns: Pattern[];
}

export const POPULAR_PAIRS = [
  { label: "Trikon Baug → AIIMS", labelGu: "ત્રિકોણ બાગ → એઈમ્સ", from: "Trikon Baug", to: "Aiims Hospital" },
  { label: "Madhapar → Gondal (BRTS)", labelGu: "માધાપર → ગોંડલ (BRTS)", from: "Madhapar Chowk", to: "Gondal Chowk (Brts)" },
  { label: "Station → University", labelGu: "સ્ટેશન → યુનિવર્સિટી", from: "Junction Railway Station", to: "Saurashtra University" },
  { label: "Aji Dam → Trikon Baug", labelGu: "આજી ડેમ → ત્રિકોણ બાગ", from: "Ajidam", to: "Trikon Baug" },
];

export function normalizeText(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function hydrateDataset(raw: RawPayload): TransitDataset {
  const stops: Stop[] = raw.stops.map((s, idx) => ({
    idx,
    id: s[0],
    name: s[1],
    nameGu: localizeStopName(s[1], "gu"),
    lat: s[2],
    lon: s[3],
    trips: s[4] ?? 0,
    norm: normalizeText(s[1]),
  }));

  const routes: RouteInfo[] = raw.routes.map((r, idx) => {
    const longGu = localizeRouteLong(r.long, "gu");
    const headsignsGu = r.headsigns.map((h) => localizeStopName(h, "gu")).join(" ");
    return {
      ...r,
      idx,
      longGu,
      norm: normalizeText(`${r.short} ${r.long} ${r.headsigns.join(" ")}`),
      searchGu: `${r.short} ${longGu} ${headsignsGu}`.toLowerCase(),
    };
  });

  const stopPatterns: Array<Array<{ p: number; pos: number }>> = Array.from(
    { length: stops.length },
    () => []
  );
  raw.patterns.forEach((pat, pIdx) => {
    pat.s.forEach((sIdx, pos) => {
      if (stopPatterns[sIdx]) {
        stopPatterns[sIdx].push({ p: pIdx, pos });
      }
    });
  });

  const stopsByName = new Map<string, number[]>();
  for (const s of stops) {
    const existing = stopsByName.get(s.norm) ?? [];
    existing.push(s.idx);
    stopsByName.set(s.norm, existing);
  }

  const popularStops = [...stops].sort((a, b) => b.trips - a.trips);

  return {
    meta: raw.meta,
    stops,
    routes,
    patterns: raw.patterns,
    stopPatterns,
    stopsByName,
    popularStops,
  };
}

/** Return current minutes since midnight in Asia/Kolkata (IST). */
export function getIstNowMinutes(): number {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(now);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

export function formatMinutes(totalMin: number): string {
  const wrapped = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatMinutesShort(totalMin: number): string {
  const wrapped = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatCountdown(waitMin: number, lang: Lang = "en"): string {
  if (lang === "gu") {
    if (waitMin <= 0) return "હમણાં";
    if (waitMin < 60) return `${waitMin} મિનિટ`;
    const h = Math.floor(waitMin / 60);
    const m = waitMin % 60;
    return m === 0 ? `${h} કલાક` : `${h} ક. ${m} મિ.`;
  }
  if (waitMin <= 0) return "Now";
  if (waitMin < 60) return `${waitMin} min`;
  const h = Math.floor(waitMin / 60);
  const m = waitMin % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function formatFeedDate(yyyymmdd: string, lang: Lang = "en"): string {
  if (yyyymmdd.length !== 8) return yyyymmdd;
  const y = yyyymmdd.slice(0, 4);
  const m = Number(yyyymmdd.slice(4, 6));
  const d = Number(yyyymmdd.slice(6, 8));
  const months =
    lang === "gu"
      ? ["જાન્યુ", "ફેબ્રુ", "માર્ચ", "એપ્રિલ", "મે", "જૂન", "જુલાઈ", "ઓગસ્ટ", "સપ્ટે", "ઓક્ટો", "નવે", "ડિસે"]
      : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${d} ${months[m - 1] ?? ""} ${y}`;
}

export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistance(meters: number, lang: Lang = "en"): string {
  if (lang === "gu") {
    if (meters < 1000) return `${Math.round(meters)} મી`;
    return `${(meters / 1000).toFixed(1)} કિમી`;
  }
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

/**
 * Find the first departure time >= minDep in a sorted list of trip start times + offset.
 * Returns null if no trip remains today.
 */
function firstDepartureAtOrAfter(starts: number[], offset: number, minDep: number): number | null {
  let lo = 0;
  let hi = starts.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (starts[mid] + offset >= minDep) {
      ans = mid;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }
  return ans === -1 ? null : starts[ans] + offset;
}

/** Get all platform stops that share the same normalized name (or are within 200m). */
export function expandStopGroup(ds: TransitDataset, stopIdx: number, radiusMeters = 180): number[] {
  const anchor = ds.stops[stopIdx];
  if (!anchor) return [stopIdx];
  const group = new Set<number>(ds.stopsByName.get(anchor.norm) ?? [stopIdx]);
  if (radiusMeters > 0) {
    for (const s of ds.stops) {
      if (Math.abs(s.lat - anchor.lat) > 0.0025 || Math.abs(s.lon - anchor.lon) > 0.0025) continue;
      if (haversineMeters(anchor.lat, anchor.lon, s.lat, s.lon) <= radiusMeters) {
        group.add(s.idx);
      }
    }
  }
  return Array.from(group);
}

/** Deduplicated stop list for autocomplete/search (keeps highest-trip representative per name). */
export function searchStops(ds: TransitDataset, query: string, limit = 12): Stop[] {
  const rawQ = query.trim().toLowerCase();
  const q = normalizeText(query);
  const hasQuery = rawQ.length > 0;
  const seen = new Set<string>();
  const exactPrefix: Stop[] = [];
  const wordPrefix: Stop[] = [];
  const substring: Stop[] = [];

  for (const s of ds.popularStops) {
    if (hasQuery) {
      const enMatch = q.length > 0 && s.norm.includes(q);
      const guMatch = s.nameGu.toLowerCase().includes(rawQ);
      if (!enMatch && !guMatch) continue;
    }
    if (seen.has(s.norm)) continue;
    seen.add(s.norm);
    if (
      !hasQuery ||
      (q.length > 0 && s.norm.startsWith(q)) ||
      s.nameGu.toLowerCase().startsWith(rawQ)
    ) {
      exactPrefix.push(s);
    } else if (
      (q.length > 0 && s.norm.split(" ").some((w) => w.startsWith(q))) ||
      s.nameGu.toLowerCase().split(/[\s/()-]+/).some((w) => w.startsWith(rawQ))
    ) {
      wordPrefix.push(s);
    } else {
      substring.push(s);
    }
    if (exactPrefix.length >= limit && !hasQuery) break;
  }

  return [...exactPrefix, ...wordPrefix, ...substring].slice(0, limit);
}

/** Find upcoming scheduled departures from a stop (or all same-name platforms if combineSameName). */
export function getStopDepartures(
  ds: TransitDataset,
  stopIdx: number,
  fromMin: number,
  filterType: "ALL" | "BRTS" | "RMTS" = "ALL",
  limit = 40
): Departure[] {
  const stopGroup = expandStopGroup(ds, stopIdx, 0); // same-name platforms
  const results: Departure[] = [];
  const seenKey = new Set<string>();

  for (const sIdx of stopGroup) {
    const entries = ds.stopPatterns[sIdx] ?? [];
    for (const { p: pIdx, pos } of entries) {
      const pat = ds.patterns[pIdx];
      if (pos >= pat.s.length - 1) continue; // terminus — arrivals only
      const route = ds.routes[pat.r];
      if (filterType !== "ALL" && route.type !== filterType) continue;
      const offset = pat.o[pos];
      // Show up to 2 departures today; if none left today, wrap to tomorrow's first trip
      let foundToday = 0;
      for (const start of pat.t) {
        const dep = start + offset;
        if (dep < fromMin) continue;
        const key = `${route.idx}:${pat.d}:${dep}`;
        if (seenKey.has(key)) continue;
        seenKey.add(key);
        results.push({
          routeIdx: route.idx,
          route,
          patternIdx: pIdx,
          direction: pat.d,
          headsign: pat.h || route.long,
          depMin: dep,
          waitMin: dep - fromMin,
          nextDay: false,
          stopsRemaining: pat.s.length - 1 - pos,
        });
        foundToday++;
        if (foundToday >= 2) break;
      }

      if (foundToday === 0 && pat.t.length > 0) {
        const dep = pat.t[0] + offset;
        const key = `${route.idx}:${pat.d}:next:${dep}`;
        if (!seenKey.has(key)) {
          seenKey.add(key);
          results.push({
            routeIdx: route.idx,
            route,
            patternIdx: pIdx,
            direction: pat.d,
            headsign: pat.h || route.long,
            depMin: dep,
            waitMin: 1440 - fromMin + dep,
            nextDay: true,
            stopsRemaining: pat.s.length - 1 - pos,
          });
        }
      }
    }
  }

  results.sort((a, b) => a.waitMin - b.waitMin || a.route.short.localeCompare(b.route.short));
  return results.slice(0, limit);
}

/**
 * Find direct and 1-transfer itineraries between origin and destination stop groups.
 * Automatically checks nearby same-name platforms within ~180m so opposite-side stops match.
 */
export function planJourneys(
  ds: TransitDataset,
  fromStopIdx: number,
  toStopIdx: number,
  fromMin: number,
  maxResults = 12
): Itinerary[] {
  const fromGroup = expandStopGroup(ds, fromStopIdx, 180);
  const toGroup = expandStopGroup(ds, toStopIdx, 180);
  const fromSet = new Set(fromGroup);
  const toSet = new Set(toGroup);

  if (fromGroup.some((s) => toSet.has(s))) return [];

  // 1) Direct itineraries
  const directBest = new Map<string, Itinerary>();

  const collectDirect = (allowNextDay: boolean) => {
    const queryMin = allowNextDay ? 0 : fromMin;
    for (const sIdx of fromGroup) {
      for (const { p: pIdx, pos: fromPos } of ds.stopPatterns[sIdx] ?? []) {
        const pat = ds.patterns[pIdx];
        for (let toPos = fromPos + 1; toPos < pat.s.length; toPos++) {
          const destIdx = pat.s[toPos];
          if (!toSet.has(destIdx)) continue;

          const depOffset = pat.o[fromPos];
          const arrOffset = pat.o[toPos];
          const dep = firstDepartureAtOrAfter(pat.t, depOffset, queryMin);
          if (dep === null) continue;
          const arr = dep + (arrOffset - depOffset);
          const wait = allowNextDay ? 1440 - fromMin + dep : dep - fromMin;
          const route = ds.routes[pat.r];
          const routeKey = `${route.idx}:${pat.d}`;

          const cand: Itinerary = {
            id: `D-${route.short}-${dep}-${arr}-${sIdx}-${destIdx}`,
            kind: "direct",
            legs: [
              {
                routeIdx: route.idx,
                route,
                patternIdx: pIdx,
                direction: pat.d,
                headsign: pat.h || route.long,
                fromStopIdx: sIdx,
                toStopIdx: destIdx,
                depMin: dep,
                arrMin: arr,
                stopsCount: toPos - fromPos,
                stopIndices: pat.s.slice(fromPos, toPos + 1),
              },
            ],
            depMin: dep,
            arrMin: arr,
            durationMin: arr - dep,
            waitMin: wait,
            transferWaitMin: 0,
            transferStopIdx: null,
            nextDay: allowNextDay,
          };

          const existing = directBest.get(routeKey);
          if (!existing || cand.waitMin + cand.durationMin < existing.waitMin + existing.durationMin) {
            directBest.set(routeKey, cand);
          }
          break; // earliest occurrence of destination along this pattern
        }
      }
    }
  };

  collectDirect(false);
  if (directBest.size === 0) {
    collectDirect(true);
  }

  const directs = Array.from(directBest.values()).sort(
    (a, b) => a.waitMin + a.durationMin - (b.waitMin + b.durationMin)
  );

  // 2) 1-transfer itineraries (pre-index patterns reaching destination)
  const destPatterns = new Map<number, Array<{ pIdx: number; toPos: number }>>();
  for (const dIdx of toGroup) {
    for (const { p: pIdx, pos: toPos } of ds.stopPatterns[dIdx] ?? []) {
      if (toPos === 0) continue;
      const list = destPatterns.get(pIdx) ?? [];
      list.push({ pIdx, toPos });
      destPatterns.set(pIdx, list);
    }
  }

  // Index earliest stop index along each destination-reaching pattern
  // Map transferStopIdx -> list of { pIdx, midPos, toPos }
  const reachDestByStop = new Map<number, Array<{ pIdx: number; midPos: number; toPos: number }>>();
  for (const entries of destPatterns.values()) {
    for (const { pIdx, toPos } of entries) {
      const pat = ds.patterns[pIdx];
      for (let midPos = 0; midPos < toPos; midPos++) {
        const sIdx = pat.s[midPos];
        if (fromSet.has(sIdx)) continue;
        const arr = reachDestByStop.get(sIdx) ?? [];
        arr.push({ pIdx, midPos, toPos });
        reachDestByStop.set(sIdx, arr);
      }
    }
  }

  const transferBest = new Map<string, Itinerary>();
  const directRouteSet = new Set(directs.map((d) => d.legs[0].routeIdx));

  const collectTransfers = (allowNextDay: boolean) => {
    const queryMin = allowNextDay ? 0 : fromMin;
    for (const sIdx of fromGroup) {
      for (const { p: p1Idx, pos: fromPos } of ds.stopPatterns[sIdx] ?? []) {
        const pat1 = ds.patterns[p1Idx];
        const route1 = ds.routes[pat1.r];
        if (directRouteSet.has(route1.idx)) continue;

        const dep1 = firstDepartureAtOrAfter(pat1.t, pat1.o[fromPos], queryMin);
        if (dep1 === null) continue;
        const wait1 = allowNextDay ? 1440 - fromMin + dep1 : dep1 - fromMin;
        if (wait1 > 120 && directs.length >= 3) continue;

        for (let mid1Pos = fromPos + 1; mid1Pos < pat1.s.length; mid1Pos++) {
          const midStopIdx = pat1.s[mid1Pos];
          if (toSet.has(midStopIdx)) break;
          const leg2Options = reachDestByStop.get(midStopIdx);
          if (!leg2Options) continue;

          const arr1 = dep1 + (pat1.o[mid1Pos] - pat1.o[fromPos]);
          for (const { pIdx: p2Idx, midPos: mid2Pos, toPos: to2Pos } of leg2Options) {
            const pat2 = ds.patterns[p2Idx];
            if (pat2.r === pat1.r) continue;
            const route2 = ds.routes[pat2.r];
            const pairKey = `${route1.idx}-${route2.idx}`;

            const minTransferDep = arr1 + 3; // 3-min transfer buffer
            const dep2 = firstDepartureAtOrAfter(pat2.t, pat2.o[mid2Pos], minTransferDep);
            if (dep2 === null) continue;
            const xferWait = dep2 - arr1;
            if (xferWait > 35) continue;

            const arr2 = dep2 + (pat2.o[to2Pos] - pat2.o[mid2Pos]);
            const totalDuration = arr2 - dep1;
            const score = wait1 + totalDuration + 8; // small transfer penalty

            const existing = transferBest.get(pairKey);
            if (existing && existing.waitMin + existing.durationMin + 8 <= score) continue;

            const destIdx = pat2.s[to2Pos];
            transferBest.set(pairKey, {
              id: `T-${route1.short}-${route2.short}-${dep1}-${arr2}-${midStopIdx}`,
              kind: "transfer",
              legs: [
                {
                  routeIdx: route1.idx,
                  route: route1,
                  patternIdx: p1Idx,
                  direction: pat1.d,
                  headsign: pat1.h || route1.long,
                  fromStopIdx: sIdx,
                  toStopIdx: midStopIdx,
                  depMin: dep1,
                  arrMin: arr1,
                  stopsCount: mid1Pos - fromPos,
                  stopIndices: pat1.s.slice(fromPos, mid1Pos + 1),
                },
                {
                  routeIdx: route2.idx,
                  route: route2,
                  patternIdx: p2Idx,
                  direction: pat2.d,
                  headsign: pat2.h || route2.long,
                  fromStopIdx: midStopIdx,
                  toStopIdx: destIdx,
                  depMin: dep2,
                  arrMin: arr2,
                  stopsCount: to2Pos - mid2Pos,
                  stopIndices: pat2.s.slice(mid2Pos, to2Pos + 1),
                },
              ],
              depMin: dep1,
              arrMin: arr2,
              durationMin: totalDuration,
              waitMin: wait1,
              transferWaitMin: xferWait,
              transferStopIdx: midStopIdx,
              nextDay: allowNextDay,
            });
          }
        }
      }
    }
  };

  if (directs.length < 5) {
    collectTransfers(false);
    if (directs.length === 0 && transferBest.size === 0) {
      collectTransfers(true);
    }
  }

  const transfers = Array.from(transferBest.values())
    .sort((a, b) => a.waitMin + a.durationMin - (b.waitMin + b.durationMin))
    .slice(0, Math.max(0, maxResults - directs.length));

  return [...directs.slice(0, maxResults), ...transfers].slice(0, maxResults);
}

/** Estimate typical headway in minutes for a route across all patterns in direction 0. */
export function estimateHeadway(ds: TransitDataset, route: RouteInfo): number | null {
  const dirPatterns = route.patterns
    .map((pi) => ds.patterns[pi])
    .filter((p) => p.d === 0);
  const pool = dirPatterns.length ? dirPatterns : route.patterns.map((pi) => ds.patterns[pi]);
  const times = pool.flatMap((p) => p.t).sort((a, b) => a - b);
  if (times.length < 3) return null;
  const diffs: number[] = [];
  for (let i = 1; i < times.length; i++) {
    const diff = times[i] - times[i - 1];
    if (diff > 0 && diff <= 120) diffs.push(diff);
  }
  if (!diffs.length) return null;
  diffs.sort((a, b) => a - b);
  return diffs[Math.floor(diffs.length / 2)];
}

/** Get the representative (longest) pattern for a route & direction. */
export function getMainPattern(ds: TransitDataset, route: RouteInfo, direction: number): Pattern | null {
  const candidates = route.patterns
    .map((pIdx) => ds.patterns[pIdx])
    .filter((p) => p.d === direction);
  if (!candidates.length) {
    return route.patterns.length ? ds.patterns[route.patterns[0]] : null;
  }
  candidates.sort((a, b) => b.s.length - a.s.length || b.t.length - a.t.length);
  return candidates[0];
}
