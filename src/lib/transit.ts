import { buildStopAliases, foldSpelling, matchesFuzzyTokens } from "./aliases";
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
  /** Spelling-folded normalized name (e.g. "kalawad" -> "kalavad", "150 ft" -> "150 feet"). */
  folded: string;
  /** Nicknames/shortcuts matched to this stop (e.g. "bus stand", "uni", "railway"). */
  aliases: string[];
  /** Combined token list for bounded typo matching. */
  searchTokens: string[];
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
  folded: string;
  aliases: string[];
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
  /** Map from normalized stop name -> canonical (highest-trip) stop */
  stopsByNorm: Map<string, Stop>;
  /** Stops sorted by daily trip count descending */
  popularStops: Stop[];
}

export interface PreparedQuery {
  rawLower: string;
  norm: string;
  folded: string;
  tokens: string[];
}

export interface JourneyServiceBounds {
  firstDepMin: number;
  lastDepMin: number;
  isTransferOnly: boolean;
}

export interface StopRouteEntry {
  route: RouteInfo;
  direction: number;
  pattern: Pattern;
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

export interface WalkInfo {
  fromStopIdx: number;
  toStopIdx: number;
  meters: number;
  minutes: number;
}

export interface UserLocation {
  lat: number;
  lon: number;
  accuracy?: number;
}

export type GeoStatus =
  | { kind: "none" }
  | { kind: "unsupported" }
  | { kind: "checking" }
  | { kind: "sorted-far"; meters: number }
  | { kind: "sorted-near" }
  | { kind: "denied" };

export type TripModeFilter = "all" | "direct" | "brts";
export type TripSortMode = "fastest" | "fewest_stops";

export interface PlanOptions {
  mode?: TripModeFilter;
  sort?: TripSortMode;
}

export const WALK_SPEED_M_PER_MIN = 80;
export const WALK_RADIUS_METERS = 350;
export const MIN_TRANSFER_WAIT_MIN = 3;
export const MAX_TRANSFER_WAIT_MIN = 35;

export function estimateWalkMinutes(meters: number): number {
  return Math.max(1, Math.ceil(meters / WALK_SPEED_M_PER_MIN));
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
  /** Non-null when rider should walk from requested origin to a nearby boarding stop. */
  walkFrom: WalkInfo | null;
  /** Non-null when rider should walk from alighting stop to requested destination. */
  walkTo: WalkInfo | null;
  /** Total bus stops ridden across all legs. */
  totalStops: number;
}

export interface JourneyServiceWindow {
  firstDepMin: number;
  lastDepMin: number;
  lastBusInMin: number;
  serviceEndedToday: boolean;
  isLastBusSoon: boolean;
  beforeFirstBus: boolean;
  isTransferOnly: boolean;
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
  const stops: Stop[] = raw.stops.map((s, idx) => {
    const norm = normalizeText(s[1]);
    const folded = foldSpelling(norm);
    const aliases = buildStopAliases(norm);
    const tokenSet = new Set<string>([
      ...norm.split(" "),
      ...folded.split(" "),
      ...aliases.flatMap((a) => a.split(" ")),
    ]);
    tokenSet.delete("");
    return {
      idx,
      id: s[0],
      name: s[1],
      nameGu: localizeStopName(s[1], "gu"),
      lat: s[2],
      lon: s[3],
      trips: s[4] ?? 0,
      norm,
      folded,
      aliases,
      searchTokens: Array.from(tokenSet),
    };
  });

  const routes: RouteInfo[] = raw.routes.map((r, idx) => {
    const longGu = localizeRouteLong(r.long, "gu");
    const headsignsGu = r.headsigns.map((h) => localizeStopName(h, "gu")).join(" ");
    const norm = normalizeText(`${r.short} ${r.long} ${r.headsigns.join(" ")}`);
    const folded = foldSpelling(norm);
    const aliases = buildStopAliases(norm);
    return {
      ...r,
      idx,
      longGu,
      norm,
      folded,
      aliases,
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

  const stopsByNorm = new Map<string, Stop>();
  for (const s of popularStops) {
    if (!stopsByNorm.has(s.norm)) {
      stopsByNorm.set(s.norm, s);
    }
  }

  return {
    meta: raw.meta,
    stops,
    routes,
    patterns: raw.patterns,
    stopPatterns,
    stopsByName,
    stopsByNorm,
    popularStops,
  };
}

const IST_TIME_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** Return current minutes since midnight in Asia/Kolkata (IST). */
export function getIstNowMinutes(): number {
  const parts = IST_TIME_FORMATTER.formatToParts(new Date());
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

/**
 * Find the last departure time <= maxDep in a sorted list of trip start times + offset.
 * Returns null if no trip departs at or before maxDep.
 */
function lastDepartureAtOrBefore(starts: number[], offset: number, maxDep: number): number | null {
  let lo = 0;
  let hi = starts.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (starts[mid] + offset <= maxDep) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans === -1 ? null : starts[ans] + offset;
}

/** Resolve a URL stop identifier (normalized name, exact id, or fuzzy/alias match). */
export function resolveStopParam(ds: TransitDataset, rawValue: string): Stop | null {
  const trimmed = rawValue.trim();
  if (!trimmed) return null;

  const byId = ds.stops.find((s) => s.id === trimmed);
  if (byId) return byId;

  const norm = normalizeText(trimmed);
  if (norm) {
    const canonical = ds.stopsByNorm.get(norm);
    if (canonical) return canonical;
  }

  const folded = foldSpelling(norm);
  if (folded) {
    const foldedMatch = ds.popularStops.find((s) => s.folded === folded);
    if (foldedMatch) return foldedMatch;
  }

  const guMatch = ds.popularStops.find(
    (s) => s.nameGu.toLowerCase() === trimmed.toLowerCase()
  );
  if (guMatch) return guMatch;

  return searchStops(ds, trimmed, 1)[0] ?? null;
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

/** Precompute normalized, spelling-folded, and tokenized query fields once per keystroke. */
export function prepareSearchQuery(query: string): PreparedQuery {
  const rawLower = query.trim().toLowerCase();
  if (!rawLower) {
    return { rawLower: "", norm: "", folded: "", tokens: [] };
  }
  const norm = normalizeText(query);
  const folded = foldSpelling(norm);
  return {
    rawLower,
    norm,
    folded,
    tokens: norm ? norm.split(" ") : [],
  };
}

/** Score a stop against a precomputed query (0 = no match, higher = better match). */
export function scoreStopMatchPrepared(stop: Stop, pq: PreparedQuery): number {
  const { rawLower: rawQ, norm: q, folded: qFolded } = pq;
  if (!rawQ) return 100;
  const nameGuLower = stop.nameGu.toLowerCase();

  if (q.length > 0 && stop.aliases.some((a) => a === q || a === qFolded)) {
    return 110;
  }

  if (
    (q.length > 0 && stop.norm.startsWith(q)) ||
    nameGuLower.startsWith(rawQ) ||
    (qFolded.length > 0 && stop.folded.startsWith(qFolded))
  ) {
    return 100;
  }

  if (
    (q.length > 0 && stop.norm.split(" ").some((w) => w.startsWith(q))) ||
    nameGuLower.split(/[\s/()-]+/).some((w) => w.startsWith(rawQ)) ||
    (qFolded.length > 0 && stop.folded.split(" ").some((w) => w.startsWith(qFolded)))
  ) {
    return 80;
  }

  if (
    q.length > 0 &&
    stop.aliases.some((a) => a.startsWith(q) || a.startsWith(qFolded))
  ) {
    return 70;
  }

  if (
    (q.length > 0 && stop.norm.includes(q)) ||
    nameGuLower.includes(rawQ) ||
    (qFolded.length > 0 && stop.folded.includes(qFolded))
  ) {
    return 50;
  }

  if (q.length > 0 && stop.aliases.some((a) => a.includes(q) || (qFolded.length > 0 && a.includes(qFolded)))) {
    return 40;
  }

  if (qFolded.length >= 4 && matchesFuzzyTokens(qFolded, stop.searchTokens)) {
    return 20;
  }

  return 0;
}

/** Score a stop against a user query (0 = no match, higher = better match). */
export function scoreStopMatch(stop: Stop, query: string): number {
  return scoreStopMatchPrepared(stop, prepareSearchQuery(query));
}

/** Check whether a route matches a precomputed query. */
export function matchesRouteQueryPrepared(route: RouteInfo, pq: PreparedQuery): boolean {
  const { rawLower: rawQ, norm: q, folded: qFolded } = pq;
  if (!rawQ) return true;

  if (q.length > 0 && route.norm.includes(q)) return true;
  if (qFolded.length > 0 && route.folded.includes(qFolded)) return true;
  if (route.searchGu.includes(rawQ)) return true;
  if (
    q.length > 0 &&
    route.aliases.some((a) => a.includes(q) || (qFolded.length > 0 && a.includes(qFolded)))
  ) {
    return true;
  }
  return false;
}

/** Check whether a route matches a query across English, Gujarati, spelling variants, and aliases. */
export function matchesRouteQuery(route: RouteInfo, query: string): boolean {
  return matchesRouteQueryPrepared(route, prepareSearchQuery(query));
}

/** Deduplicated stop list for autocomplete/search (ranked across prefix, alias, spelling, and typo fallback). */
export function searchStops(ds: TransitDataset, query: string, limit = 12): Stop[] {
  const pq = prepareSearchQuery(query);
  const seen = new Set<string>();

  if (!pq.rawLower) {
    const top: Stop[] = [];
    for (const s of ds.popularStops) {
      if (seen.has(s.norm)) continue;
      seen.add(s.norm);
      top.push(s);
      if (top.length >= limit) break;
    }
    return top;
  }

  const scored: Array<{ stop: Stop; score: number }> = [];
  for (const s of ds.popularStops) {
    if (seen.has(s.norm)) continue;
    const score = scoreStopMatchPrepared(s, pq);
    if (score === 0) continue;
    seen.add(s.norm);
    scored.push({ stop: s, score });
  }

  scored.sort((a, b) => b.score - a.score || b.stop.trips - a.stop.trips);
  return scored.slice(0, limit).map((item) => item.stop);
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

function makeWalkInfo(
  ds: TransitDataset,
  fromIdx: number,
  toIdx: number
): WalkInfo | null {
  if (fromIdx === toIdx) return null;
  const a = ds.stops[fromIdx];
  const b = ds.stops[toIdx];
  if (!a || !b) return null;
  const meters = haversineMeters(a.lat, a.lon, b.lat, b.lon);
  // Suppress tiny opposite-side hops between platforms that share the same stop name.
  if (a.norm === b.norm && meters < 80) return null;
  if (meters < 30) return null;
  return {
    fromStopIdx: fromIdx,
    toStopIdx: toIdx,
    meters: Math.round(meters),
    minutes: estimateWalkMinutes(meters),
  };
}

function getWalkPenalty(walkFrom: WalkInfo | null, walkTo: WalkInfo | null): number {
  return (
    (walkFrom ? 2 + walkFrom.minutes * 0.4 : 0) +
    (walkTo ? 2 + walkTo.minutes * 0.4 : 0)
  );
}

function isSaneWalkCombo(
  directDist: number,
  walkFrom: WalkInfo | null,
  walkTo: WalkInfo | null
): boolean {
  if (!walkFrom && !walkTo) return true;
  if (directDist >= 1200) return true;
  const totalWalk = (walkFrom?.meters ?? 0) + (walkTo?.meters ?? 0);
  return totalWalk < directDist * 0.85;
}

function resolvePlanGroups(
  ds: TransitDataset,
  fromStopIdx: number,
  toStopIdx: number
): { fromGroup: number[]; toGroup: number[]; directDist: number } | null {
  const origin = ds.stops[fromStopIdx];
  const dest = ds.stops[toStopIdx];
  if (!origin || !dest) return null;
  if (fromStopIdx === toStopIdx || origin.norm === dest.norm) return null;

  const directDist = haversineMeters(origin.lat, origin.lon, dest.lat, dest.lon);
  const walkRadius = directDist < 450 ? 100 : WALK_RADIUS_METERS;

  const fromGroup = expandStopGroup(ds, fromStopIdx, walkRadius).filter(
    (idx) => idx !== toStopIdx && ds.stops[idx]?.norm !== dest.norm
  );
  const toGroup = expandStopGroup(ds, toStopIdx, walkRadius).filter(
    (idx) => idx !== fromStopIdx && ds.stops[idx]?.norm !== origin.norm
  );

  if (!fromGroup.length || !toGroup.length) return null;
  return { fromGroup, toGroup, directDist };
}

function buildReachDestByStop(
  ds: TransitDataset,
  toGroup: number[],
  fromSet: Set<number>,
  routeAllowed: (route: RouteInfo) => boolean
): Map<number, Array<{ pIdx: number; midPos: number; toPos: number }>> {
  const destPatterns = new Map<number, Array<{ pIdx: number; toPos: number }>>();
  for (const dIdx of toGroup) {
    for (const { p: pIdx, pos: toPos } of ds.stopPatterns[dIdx] ?? []) {
      if (toPos === 0) continue;
      const pat = ds.patterns[pIdx];
      if (!routeAllowed(ds.routes[pat.r])) continue;
      const list = destPatterns.get(pIdx) ?? [];
      list.push({ pIdx, toPos });
      destPatterns.set(pIdx, list);
    }
  }

  const reachDestByStop = new Map<
    number,
    Array<{ pIdx: number; midPos: number; toPos: number }>
  >();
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
  return reachDestByStop;
}

interface TwoTransferLeg1State {
  sIdx: number;
  walkFrom: WalkInfo | null;
  p1Idx: number;
  fromPos: number;
  mid1Pos: number;
  route1Idx: number;
  dep1: number;
  arr1: number;
  wait1: number;
}

interface TwoTransferLeg2State {
  leg1: TwoTransferLeg1State;
  p2Idx: number;
  mid1Pos2: number;
  mid2Pos: number;
  mid1Idx: number;
  route2Idx: number;
  dep2: number;
  arr2: number;
  xferWait1: number;
}

function insertTopDistinctArr1(list: TwoTransferLeg1State[], cand: TwoTransferLeg1State, limit = 3) {
  const existingIdx = list.findIndex((item) => item.route1Idx === cand.route1Idx);
  if (existingIdx !== -1) {
    if (cand.arr1 < list[existingIdx].arr1) {
      list[existingIdx] = cand;
      list.sort((a, b) => a.arr1 - b.arr1 || a.wait1 - b.wait1);
    }
    return;
  }
  list.push(cand);
  list.sort((a, b) => a.arr1 - b.arr1 || a.wait1 - b.wait1);
  if (list.length > limit) list.length = limit;
}

function insertTopDistinctArr2(list: TwoTransferLeg2State[], cand: TwoTransferLeg2State, limit = 4) {
  const r1 = cand.leg1.route1Idx;
  const r2 = cand.route2Idx;
  const exactIdx = list.findIndex((item) => item.leg1.route1Idx === r1 && item.route2Idx === r2);
  if (exactIdx !== -1) {
    if (cand.arr2 < list[exactIdx].arr2) {
      list[exactIdx] = cand;
      list.sort((a, b) => a.arr2 - b.arr2);
    }
    return;
  }
  const sameR2Count = list.filter((item) => item.route2Idx === r2).length;
  if (sameR2Count >= 2) {
    const worstSameIdx = list.reduce(
      (worst, item, idx) =>
        item.route2Idx === r2 && (worst === -1 || item.arr2 > list[worst].arr2) ? idx : worst,
      -1
    );
    if (worstSameIdx !== -1 && cand.arr2 < list[worstSameIdx].arr2) {
      list[worstSameIdx] = cand;
      list.sort((a, b) => a.arr2 - b.arr2);
    }
    return;
  }
  list.push(cand);
  list.sort((a, b) => a.arr2 - b.arr2);
  if (list.length > limit) list.length = limit;
}

/**
 * Strict fallback: 3-leg (2-transfer) earliest-arrival search using 3 pruned rounds.
 * Only called when direct and 1-transfer return 0 itineraries.
 */
function collectTwoTransferDepart(
  ds: TransitDataset,
  fromGroup: number[],
  toSet: Set<number>,
  fromSet: Set<number>,
  walkFromMap: Map<number, WalkInfo | null>,
  walkToMap: Map<number, WalkInfo | null>,
  directDist: number,
  fromMin: number,
  routeAllowed: (route: RouteInfo) => boolean,
  reachDestByStop: Map<number, Array<{ pIdx: number; midPos: number; toPos: number }>>,
  allowNextDay: boolean,
  searchStartMin = allowNextDay ? 0 : fromMin
): Itinerary[] {
  // Round 1: earliest arrival per (mid1, distinct route1), capped at top 3 per stop
  const leg1ByMid1 = new Map<number, TwoTransferLeg1State[]>();
  for (const sIdx of fromGroup) {
    const walkFrom = walkFromMap.get(sIdx) ?? null;
    const walkFromMin = walkFrom?.minutes ?? 0;
    const queryMin = searchStartMin + walkFromMin;

    for (const { p: p1Idx, pos: fromPos } of ds.stopPatterns[sIdx] ?? []) {
      const pat1 = ds.patterns[p1Idx];
      const route1 = ds.routes[pat1.r];
      if (!routeAllowed(route1)) continue;

      const dep1 = firstDepartureAtOrAfter(pat1.t, pat1.o[fromPos], queryMin);
      if (dep1 === null) continue;
      const wait1 = allowNextDay ? 1440 - fromMin + dep1 : dep1 - fromMin;

      for (let mid1Pos = fromPos + 1; mid1Pos < pat1.s.length; mid1Pos++) {
        const mid1Idx = pat1.s[mid1Pos];
        if (fromSet.has(mid1Idx) || toSet.has(mid1Idx)) continue;
        const arr1 = dep1 + (pat1.o[mid1Pos] - pat1.o[fromPos]);
        let list = leg1ByMid1.get(mid1Idx);
        if (!list) {
          list = [];
          leg1ByMid1.set(mid1Idx, list);
        }
        insertTopDistinctArr1(list, {
          sIdx,
          walkFrom,
          p1Idx,
          fromPos,
          mid1Pos,
          route1Idx: route1.idx,
          dep1,
          arr1,
          wait1,
        });
      }
    }
  }

  // Round 2: extend reached mid1 stops to mid2 stops that can reach destination in 1 leg
  const leg2ByMid2 = new Map<number, TwoTransferLeg2State[]>();
  for (const [mid1Idx, leg1States] of leg1ByMid1) {
    const entries = ds.stopPatterns[mid1Idx] ?? [];
    for (const { p: p2Idx, pos: mid1Pos2 } of entries) {
      const pat2 = ds.patterns[p2Idx];
      if (mid1Pos2 >= pat2.s.length - 1) continue;
      const route2 = ds.routes[pat2.r];
      if (!routeAllowed(route2)) continue;

      let chosenLeg1: TwoTransferLeg1State | null = null;
      let dep2 = -1;
      let xferWait1 = -1;

      for (const l1 of leg1States) {
        if (l1.route1Idx === route2.idx) continue;
        const candDep2 = firstDepartureAtOrAfter(
          pat2.t,
          pat2.o[mid1Pos2],
          l1.arr1 + MIN_TRANSFER_WAIT_MIN
        );
        if (candDep2 === null) continue;
        let candWait = candDep2 - l1.arr1;
        let effectiveL1 = l1;

        // If the earliest bus 1 leaves too large a gap before bus 2, see if a later bus 1 closes the gap.
        if (candWait > MAX_TRANSFER_WAIT_MIN) {
          const pat1 = ds.patterns[l1.p1Idx];
          const laterArr1 = lastDepartureAtOrBefore(
            pat1.t,
            pat1.o[l1.mid1Pos],
            candDep2 - MIN_TRANSFER_WAIT_MIN
          );
          if (laterArr1 !== null && candDep2 - laterArr1 <= MAX_TRANSFER_WAIT_MIN) {
            const laterDep1 = laterArr1 - (pat1.o[l1.mid1Pos] - pat1.o[l1.fromPos]);
            const minDep1 = allowNextDay
              ? l1.walkFrom?.minutes ?? 0
              : fromMin + (l1.walkFrom?.minutes ?? 0);
            if (laterDep1 >= minDep1) {
              effectiveL1 = {
                ...l1,
                dep1: laterDep1,
                arr1: laterArr1,
                wait1: allowNextDay ? 1440 - fromMin + laterDep1 : laterDep1 - fromMin,
              };
              candWait = candDep2 - laterArr1;
            }
          }
        }

        if (candWait > MAX_TRANSFER_WAIT_MIN) continue;
        chosenLeg1 = effectiveL1;
        dep2 = candDep2;
        xferWait1 = candWait;
        break;
      }

      if (!chosenLeg1) continue;

      for (let mid2Pos = mid1Pos2 + 1; mid2Pos < pat2.s.length; mid2Pos++) {
        const mid2Idx = pat2.s[mid2Pos];
        if (fromSet.has(mid2Idx) || toSet.has(mid2Idx) || mid2Idx === mid1Idx) continue;
        if (!reachDestByStop.has(mid2Idx)) continue;
        const arr2 = dep2 + (pat2.o[mid2Pos] - pat2.o[mid1Pos2]);
        let list = leg2ByMid2.get(mid2Idx);
        if (!list) {
          list = [];
          leg2ByMid2.set(mid2Idx, list);
        }
        insertTopDistinctArr2(list, {
          leg1: chosenLeg1,
          p2Idx,
          mid1Pos2,
          mid2Pos,
          mid1Idx,
          route2Idx: route2.idx,
          dep2,
          arr2,
          xferWait1,
        });
      }
    }
  }

  // Round 3: connect reached mid2 stops to destination stop group
  const best = new Map<string, { it: Itinerary; score: number }>();
  for (const [mid2Idx, leg2States] of leg2ByMid2) {
    const leg3Options = reachDestByStop.get(mid2Idx);
    if (!leg3Options) continue;

    for (const { pIdx: p3Idx, midPos: mid2Pos3, toPos: to3Pos } of leg3Options) {
      const pat3 = ds.patterns[p3Idx];
      const route3 = ds.routes[pat3.r];
      const destIdx = pat3.s[to3Pos];
      const walkTo = walkToMap.get(destIdx) ?? null;

      for (const l2 of leg2States) {
        const l1 = l2.leg1;
        if (route3.idx === l1.route1Idx || route3.idx === l2.route2Idx) continue;
        if (!isSaneWalkCombo(directDist, l1.walkFrom, walkTo)) continue;

        const dep3 = firstDepartureAtOrAfter(
          pat3.t,
          pat3.o[mid2Pos3],
          l2.arr2 + MIN_TRANSFER_WAIT_MIN
        );
        if (dep3 === null) continue;
        const xferWait2 = dep3 - l2.arr2;
        if (xferWait2 > MAX_TRANSFER_WAIT_MIN) continue;

        const arr3 = dep3 + (pat3.o[to3Pos] - pat3.o[mid2Pos3]);
        const totalDuration = arr3 - l1.dep1;
        const score =
          l1.wait1 +
          totalDuration +
          (walkTo?.minutes ?? 0) +
          16 +
          getWalkPenalty(l1.walkFrom, walkTo);

        const tripleKey = `${l1.route1Idx}-${l2.route2Idx}-${route3.idx}`;
        const existing = best.get(tripleKey);
        if (existing && existing.score <= score) continue;

        const pat1 = ds.patterns[l1.p1Idx];
        const pat2 = ds.patterns[l2.p2Idx];
        const route1 = ds.routes[l1.route1Idx];
        const route2 = ds.routes[l2.route2Idx];
        const leg1Stops = l1.mid1Pos - l1.fromPos;
        const leg2Stops = l2.mid2Pos - l2.mid1Pos2;
        const leg3Stops = to3Pos - mid2Pos3;

        best.set(tripleKey, {
          score,
          it: {
            id: `T2-${route1.short}-${route2.short}-${route3.short}-${l1.dep1}-${arr3}-${l2.mid1Idx}-${mid2Idx}-${l1.sIdx}-${destIdx}`,
            kind: "transfer",
            legs: [
              {
                routeIdx: route1.idx,
                route: route1,
                patternIdx: l1.p1Idx,
                direction: pat1.d,
                headsign: pat1.h || route1.long,
                fromStopIdx: l1.sIdx,
                toStopIdx: l2.mid1Idx,
                depMin: l1.dep1,
                arrMin: l1.arr1,
                stopsCount: leg1Stops,
                stopIndices: pat1.s.slice(l1.fromPos, l1.mid1Pos + 1),
              },
              {
                routeIdx: route2.idx,
                route: route2,
                patternIdx: l2.p2Idx,
                direction: pat2.d,
                headsign: pat2.h || route2.long,
                fromStopIdx: l2.mid1Idx,
                toStopIdx: mid2Idx,
                depMin: l2.dep2,
                arrMin: l2.arr2,
                stopsCount: leg2Stops,
                stopIndices: pat2.s.slice(l2.mid1Pos2, l2.mid2Pos + 1),
              },
              {
                routeIdx: route3.idx,
                route: route3,
                patternIdx: p3Idx,
                direction: pat3.d,
                headsign: pat3.h || route3.long,
                fromStopIdx: mid2Idx,
                toStopIdx: destIdx,
                depMin: dep3,
                arrMin: arr3,
                stopsCount: leg3Stops,
                stopIndices: pat3.s.slice(mid2Pos3, to3Pos + 1),
              },
            ],
            depMin: l1.dep1,
            arrMin: arr3,
            durationMin: totalDuration,
            waitMin: l1.wait1,
            transferWaitMin: l2.xferWait1 + xferWait2,
            transferStopIdx: l2.mid1Idx,
            nextDay: allowNextDay,
            walkFrom: l1.walkFrom,
            walkTo,
            totalStops: leg1Stops + leg2Stops + leg3Stops,
          },
        });
      }
    }
  }

  return Array.from(best.values())
    .sort((a, b) => a.score - b.score)
    .map((entry) => entry.it);
}

interface ArriveByLeg3State {
  dIdx: number;
  walkTo: WalkInfo | null;
  p3Idx: number;
  mid2Pos: number;
  to3Pos: number;
  route3Idx: number;
  dep3: number;
  arr3: number;
}

interface ArriveByLeg2State {
  leg3: ArriveByLeg3State;
  p2Idx: number;
  mid1Pos: number;
  mid2Pos2: number;
  mid2Idx: number;
  route2Idx: number;
  dep2: number;
  arr2: number;
  xferWait2: number;
}

function insertTopDistinctDep3(list: ArriveByLeg3State[], cand: ArriveByLeg3State, limit = 3) {
  const existingIdx = list.findIndex((item) => item.route3Idx === cand.route3Idx);
  if (existingIdx !== -1) {
    if (cand.dep3 > list[existingIdx].dep3) {
      list[existingIdx] = cand;
      list.sort((a, b) => b.dep3 - a.dep3);
    }
    return;
  }
  list.push(cand);
  list.sort((a, b) => b.dep3 - a.dep3);
  if (list.length > limit) list.length = limit;
}

function insertTopDistinctDep2(list: ArriveByLeg2State[], cand: ArriveByLeg2State, limit = 4) {
  const r2 = cand.route2Idx;
  const r3 = cand.leg3.route3Idx;
  const exactIdx = list.findIndex((item) => item.route2Idx === r2 && item.leg3.route3Idx === r3);
  if (exactIdx !== -1) {
    if (cand.dep2 > list[exactIdx].dep2) {
      list[exactIdx] = cand;
      list.sort((a, b) => b.dep2 - a.dep2);
    }
    return;
  }
  const sameR2Count = list.filter((item) => item.route2Idx === r2).length;
  if (sameR2Count >= 2) {
    const worstSameIdx = list.reduce(
      (worst, item, idx) =>
        item.route2Idx === r2 && (worst === -1 || item.dep2 < list[worst].dep2) ? idx : worst,
      -1
    );
    if (worstSameIdx !== -1 && cand.dep2 > list[worstSameIdx].dep2) {
      list[worstSameIdx] = cand;
      list.sort((a, b) => b.dep2 - a.dep2);
    }
    return;
  }
  list.push(cand);
  list.sort((a, b) => b.dep2 - a.dep2);
  if (list.length > limit) list.length = limit;
}

/**
 * Strict fallback: 3-leg (2-transfer) latest-departure search arriving <= arriveByMin.
 * Only called when direct and 1-transfer return 0 itineraries.
 */
function collectTwoTransferArriveBy(
  ds: TransitDataset,
  fromGroup: number[],
  toGroup: number[],
  fromSet: Set<number>,
  toSet: Set<number>,
  walkFromMap: Map<number, WalkInfo | null>,
  walkToMap: Map<number, WalkInfo | null>,
  directDist: number,
  arriveByMin: number,
  nowMin: number,
  routeAllowed: (route: RouteInfo) => boolean
): Itinerary[] {
  // Index stops reachable from origin group in 1 leg
  const reachOriginByStop = new Map<
    number,
    Array<{ pIdx: number; fromPos: number; midPos: number; sIdx: number; walkFrom: WalkInfo | null }>
  >();
  for (const sIdx of fromGroup) {
    const walkFrom = walkFromMap.get(sIdx) ?? null;
    for (const { p: pIdx, pos: fromPos } of ds.stopPatterns[sIdx] ?? []) {
      const pat = ds.patterns[pIdx];
      if (!routeAllowed(ds.routes[pat.r])) continue;
      for (let midPos = fromPos + 1; midPos < pat.s.length; midPos++) {
        const mIdx = pat.s[midPos];
        if (fromSet.has(mIdx) || toSet.has(mIdx)) continue;
        const arr = reachOriginByStop.get(mIdx) ?? [];
        arr.push({ pIdx, fromPos, midPos, sIdx, walkFrom });
        reachOriginByStop.set(mIdx, arr);
      }
    }
  }

  // Backward Round 1: latest departure from mid2 reaching toGroup <= arriveByMin
  const leg3ByMid2 = new Map<number, ArriveByLeg3State[]>();
  for (const dIdx of toGroup) {
    const walkTo = walkToMap.get(dIdx) ?? null;
    const walkToMin = walkTo?.minutes ?? 0;

    for (const { p: p3Idx, pos: to3Pos } of ds.stopPatterns[dIdx] ?? []) {
      if (to3Pos === 0) continue;
      const pat3 = ds.patterns[p3Idx];
      const route3 = ds.routes[pat3.r];
      if (!routeAllowed(route3)) continue;

      const arr3 = lastDepartureAtOrBefore(pat3.t, pat3.o[to3Pos], arriveByMin - walkToMin);
      if (arr3 === null) continue;

      for (let mid2Pos = to3Pos - 1; mid2Pos >= 0; mid2Pos--) {
        const mid2Idx = pat3.s[mid2Pos];
        if (fromSet.has(mid2Idx) || toSet.has(mid2Idx)) continue;
        const dep3 = arr3 - (pat3.o[to3Pos] - pat3.o[mid2Pos]);
        let list = leg3ByMid2.get(mid2Idx);
        if (!list) {
          list = [];
          leg3ByMid2.set(mid2Idx, list);
        }
        insertTopDistinctDep3(list, {
          dIdx,
          walkTo,
          p3Idx,
          mid2Pos,
          to3Pos,
          route3Idx: route3.idx,
          dep3,
          arr3,
        });
      }
    }
  }

  // Backward Round 2: extend mid2 backwards to mid1 stops reachable from origin group
  const leg2ByMid1 = new Map<number, ArriveByLeg2State[]>();
  for (const [mid2Idx, leg3States] of leg3ByMid2) {
    for (const { p: p2Idx, pos: mid2Pos2 } of ds.stopPatterns[mid2Idx] ?? []) {
      if (mid2Pos2 === 0) continue;
      const pat2 = ds.patterns[p2Idx];
      const route2 = ds.routes[pat2.r];
      if (!routeAllowed(route2)) continue;

      let chosenLeg3: ArriveByLeg3State | null = null;
      let arr2 = -1;
      let xferWait2 = -1;

      for (const l3 of leg3States) {
        if (l3.route3Idx === route2.idx) continue;
        const candArr2 = lastDepartureAtOrBefore(
          pat2.t,
          pat2.o[mid2Pos2],
          l3.dep3 - MIN_TRANSFER_WAIT_MIN
        );
        if (candArr2 === null) continue;
        let candWait = l3.dep3 - candArr2;
        let effectiveL3 = l3;

        if (candWait > MAX_TRANSFER_WAIT_MIN) {
          const pat3 = ds.patterns[l3.p3Idx];
          const earlierDep3 = firstDepartureAtOrAfter(
            pat3.t,
            pat3.o[l3.mid2Pos],
            candArr2 + MIN_TRANSFER_WAIT_MIN
          );
          if (earlierDep3 !== null && earlierDep3 - candArr2 <= MAX_TRANSFER_WAIT_MIN) {
            const earlierArr3 = earlierDep3 + (pat3.o[l3.to3Pos] - pat3.o[l3.mid2Pos]);
            if (earlierArr3 + (l3.walkTo?.minutes ?? 0) <= arriveByMin) {
              effectiveL3 = { ...l3, dep3: earlierDep3, arr3: earlierArr3 };
              candWait = earlierDep3 - candArr2;
            }
          }
        }

        if (candWait > MAX_TRANSFER_WAIT_MIN) continue;
        chosenLeg3 = effectiveL3;
        arr2 = candArr2;
        xferWait2 = candWait;
        break;
      }

      if (!chosenLeg3) continue;

      for (let mid1Pos = mid2Pos2 - 1; mid1Pos >= 0; mid1Pos--) {
        const mid1Idx = pat2.s[mid1Pos];
        if (fromSet.has(mid1Idx) || toSet.has(mid1Idx) || mid1Idx === mid2Idx) continue;
        if (!reachOriginByStop.has(mid1Idx)) continue;
        const dep2 = arr2 - (pat2.o[mid2Pos2] - pat2.o[mid1Pos]);
        let list = leg2ByMid1.get(mid1Idx);
        if (!list) {
          list = [];
          leg2ByMid1.set(mid1Idx, list);
        }
        insertTopDistinctDep2(list, {
          leg3: chosenLeg3,
          p2Idx,
          mid1Pos,
          mid2Pos2,
          mid2Idx,
          route2Idx: route2.idx,
          dep2,
          arr2,
          xferWait2,
        });
      }
    }
  }

  // Backward Round 3: join origin-reaching leg1 patterns to leg2 states
  const best = new Map<string, { it: Itinerary; leaveMin: number; penalty: number }>();
  for (const [mid1Idx, leg2States] of leg2ByMid1) {
    const leg1Options = reachOriginByStop.get(mid1Idx);
    if (!leg1Options) continue;

    for (const l1 of leg1Options) {
      const pat1 = ds.patterns[l1.pIdx];
      const route1 = ds.routes[pat1.r];
      const dur1 = pat1.o[l1.midPos] - pat1.o[l1.fromPos];
      const walkFromMin = l1.walkFrom?.minutes ?? 0;

      for (const l2 of leg2States) {
        const l3 = l2.leg3;
        if (route1.idx === l2.route2Idx || route1.idx === l3.route3Idx) continue;
        if (!isSaneWalkCombo(directDist, l1.walkFrom, l3.walkTo)) continue;

        const dep1 = lastDepartureAtOrBefore(
          pat1.t,
          pat1.o[l1.fromPos],
          l2.dep2 - MIN_TRANSFER_WAIT_MIN - dur1
        );
        if (dep1 === null) continue;
        const arr1 = dep1 + dur1;
        const xferWait1 = l2.dep2 - arr1;
        if (xferWait1 > MAX_TRANSFER_WAIT_MIN) continue;

        const leaveMin = dep1 - walkFromMin;
        const penalty = getWalkPenalty(l1.walkFrom, l3.walkTo);
        const tripleKey = `${route1.idx}-${l2.route2Idx}-${l3.route3Idx}`;
        const existing = best.get(tripleKey);
        const totalDuration = l3.arr3 - dep1;

        if (
          existing &&
          !(
            leaveMin - penalty * 0.5 > existing.leaveMin - existing.penalty * 0.5 ||
            (leaveMin === existing.leaveMin && totalDuration < existing.it.durationMin)
          )
        ) {
          continue;
        }

        const pat2 = ds.patterns[l2.p2Idx];
        const pat3 = ds.patterns[l3.p3Idx];
        const route2 = ds.routes[l2.route2Idx];
        const route3 = ds.routes[l3.route3Idx];
        const leg1Stops = l1.midPos - l1.fromPos;
        const leg2Stops = l2.mid2Pos2 - l2.mid1Pos;
        const leg3Stops = l3.to3Pos - l3.mid2Pos;

        best.set(tripleKey, {
          leaveMin,
          penalty,
          it: {
            id: `AT2-${route1.short}-${route2.short}-${route3.short}-${dep1}-${l3.arr3}-${mid1Idx}-${l2.mid2Idx}-${l1.sIdx}-${l3.dIdx}`,
            kind: "transfer",
            legs: [
              {
                routeIdx: route1.idx,
                route: route1,
                patternIdx: l1.pIdx,
                direction: pat1.d,
                headsign: pat1.h || route1.long,
                fromStopIdx: l1.sIdx,
                toStopIdx: mid1Idx,
                depMin: dep1,
                arrMin: arr1,
                stopsCount: leg1Stops,
                stopIndices: pat1.s.slice(l1.fromPos, l1.midPos + 1),
              },
              {
                routeIdx: route2.idx,
                route: route2,
                patternIdx: l2.p2Idx,
                direction: pat2.d,
                headsign: pat2.h || route2.long,
                fromStopIdx: mid1Idx,
                toStopIdx: l2.mid2Idx,
                depMin: l2.dep2,
                arrMin: l2.arr2,
                stopsCount: leg2Stops,
                stopIndices: pat2.s.slice(l2.mid1Pos, l2.mid2Pos2 + 1),
              },
              {
                routeIdx: route3.idx,
                route: route3,
                patternIdx: l3.p3Idx,
                direction: pat3.d,
                headsign: pat3.h || route3.long,
                fromStopIdx: l2.mid2Idx,
                toStopIdx: l3.dIdx,
                depMin: l3.dep3,
                arrMin: l3.arr3,
                stopsCount: leg3Stops,
                stopIndices: pat3.s.slice(l3.mid2Pos, l3.to3Pos + 1),
              },
            ],
            depMin: dep1,
            arrMin: l3.arr3,
            durationMin: totalDuration,
            waitMin: dep1 - nowMin,
            transferWaitMin: xferWait1 + l2.xferWait2,
            transferStopIdx: mid1Idx,
            nextDay: false,
            walkFrom: l1.walkFrom,
            walkTo: l3.walkTo,
            totalStops: leg1Stops + leg2Stops + leg3Stops,
          },
        });
      }
    }
  }

  return Array.from(best.values()).map((e) => e.it);
}

/**
 * Find direct and 1-transfer itineraries between origin and destination stop groups,
 * falling back strictly to 2-transfer trips when 0 direct/1-transfer options exist.
 * Expands up to ~350 m around origin and destination so better buses from nearby stops
 * surface with explicit walk-time hints, while penalizing unnecessary walks.
 */
export function planJourneys(
  ds: TransitDataset,
  fromStopIdx: number,
  toStopIdx: number,
  fromMin: number,
  maxResults = 12,
  options: PlanOptions = {}
): Itinerary[] {
  const mode: TripModeFilter = options.mode ?? "all";
  const sort: TripSortMode = options.sort ?? "fastest";
  const groups = resolvePlanGroups(ds, fromStopIdx, toStopIdx);
  if (!groups) return [];

  const { fromGroup, toGroup, directDist } = groups;
  const fromSet = new Set(fromGroup);
  const toSet = new Set(toGroup);
  const routeAllowed = (route: RouteInfo) => mode !== "brts" || route.type === "BRTS";

  // Precompute walk info for each origin/destination candidate once.
  const walkFromMap = new Map<number, WalkInfo | null>();
  for (const sIdx of fromGroup) {
    walkFromMap.set(sIdx, makeWalkInfo(ds, fromStopIdx, sIdx));
  }
  const walkToMap = new Map<number, WalkInfo | null>();
  for (const dIdx of toGroup) {
    walkToMap.set(dIdx, makeWalkInfo(ds, dIdx, toStopIdx));
  }

  // 1) Direct itineraries
  const directBest = new Map<string, { it: Itinerary; score: number }>();

  const collectDirect = (allowNextDay: boolean) => {
    for (const sIdx of fromGroup) {
      const walkFrom = walkFromMap.get(sIdx) ?? null;
      const walkFromMin = walkFrom?.minutes ?? 0;
      const queryMin = allowNextDay ? walkFromMin : fromMin + walkFromMin;

      for (const { p: pIdx, pos: fromPos } of ds.stopPatterns[sIdx] ?? []) {
        const pat = ds.patterns[pIdx];
        const route = ds.routes[pat.r];
        if (!routeAllowed(route)) continue;

        for (let toPos = fromPos + 1; toPos < pat.s.length; toPos++) {
          const destIdx = pat.s[toPos];
          if (!toSet.has(destIdx) || destIdx === sIdx) continue;

          const walkTo = walkToMap.get(destIdx) ?? null;
          if (!isSaneWalkCombo(directDist, walkFrom, walkTo)) continue;

          const depOffset = pat.o[fromPos];
          const arrOffset = pat.o[toPos];
          const dep = firstDepartureAtOrAfter(pat.t, depOffset, queryMin);
          if (dep === null) continue;
          const arr = dep + (arrOffset - depOffset);
          const wait = allowNextDay ? 1440 - fromMin + dep : dep - fromMin;
          const routeKey = `${route.idx}:${pat.d}`;
          const stopsCount = toPos - fromPos;
          const score =
            wait + (arr - dep) + (walkTo?.minutes ?? 0) + getWalkPenalty(walkFrom, walkTo);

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
                stopsCount,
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
            walkFrom,
            walkTo,
            totalStops: stopsCount,
          };

          const existing = directBest.get(routeKey);
          if (!existing || score < existing.score) {
            directBest.set(routeKey, { it: cand, score });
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

  const directs = Array.from(directBest.values())
    .sort((a, b) => a.score - b.score)
    .map((entry) => entry.it);

  // 2) 1-transfer itineraries (skip when user picked "Direct only")
  const transferBest = new Map<string, { it: Itinerary; score: number }>();
  let reachDestByStop: Map<
    number,
    Array<{ pIdx: number; midPos: number; toPos: number }>
  > | null = null;

  if (mode !== "direct" && (directs.length < 5 || sort === "fewest_stops")) {
    const directRouteSet = new Set(directs.map((d) => d.legs[0].routeIdx));
    reachDestByStop = buildReachDestByStop(ds, toGroup, fromSet, routeAllowed);
    const destReachMap = reachDestByStop;

    const collectTransfers = (allowNextDay: boolean) => {
      for (const sIdx of fromGroup) {
        const walkFrom = walkFromMap.get(sIdx) ?? null;
        const walkFromMin = walkFrom?.minutes ?? 0;
        const queryMin = allowNextDay ? walkFromMin : fromMin + walkFromMin;

        for (const { p: p1Idx, pos: fromPos } of ds.stopPatterns[sIdx] ?? []) {
          const pat1 = ds.patterns[p1Idx];
          const route1 = ds.routes[pat1.r];
          if (!routeAllowed(route1)) continue;
          if (directRouteSet.has(route1.idx)) continue;

          const dep1 = firstDepartureAtOrAfter(pat1.t, pat1.o[fromPos], queryMin);
          if (dep1 === null) continue;
          const wait1 = allowNextDay ? 1440 - fromMin + dep1 : dep1 - fromMin;
          if (wait1 > 120 && directs.length >= 3 && sort !== "fewest_stops") continue;

          for (let mid1Pos = fromPos + 1; mid1Pos < pat1.s.length; mid1Pos++) {
            const midStopIdx = pat1.s[mid1Pos];
            if (toSet.has(midStopIdx)) break;
            const leg2Options = destReachMap.get(midStopIdx);
            if (!leg2Options) continue;

            const arr1 = dep1 + (pat1.o[mid1Pos] - pat1.o[fromPos]);
            for (const { pIdx: p2Idx, midPos: mid2Pos, toPos: to2Pos } of leg2Options) {
              const pat2 = ds.patterns[p2Idx];
              if (pat2.r === pat1.r) continue;
              const route2 = ds.routes[pat2.r];
              const destIdx = pat2.s[to2Pos];
              const walkTo = walkToMap.get(destIdx) ?? null;
              if (!isSaneWalkCombo(directDist, walkFrom, walkTo)) continue;

              const pairKey = `${route1.idx}-${route2.idx}`;

              const minTransferDep = arr1 + MIN_TRANSFER_WAIT_MIN;
              const dep2 = firstDepartureAtOrAfter(pat2.t, pat2.o[mid2Pos], minTransferDep);
              if (dep2 === null) continue;
              const xferWait = dep2 - arr1;
              if (xferWait > MAX_TRANSFER_WAIT_MIN) continue;

              const arr2 = dep2 + (pat2.o[to2Pos] - pat2.o[mid2Pos]);
              const totalDuration = arr2 - dep1;
              const score =
                wait1 +
                totalDuration +
                (walkTo?.minutes ?? 0) +
                8 +
                getWalkPenalty(walkFrom, walkTo);

              const existing = transferBest.get(pairKey);
              if (existing && existing.score <= score) continue;

              const leg1Stops = mid1Pos - fromPos;
              const leg2Stops = to2Pos - mid2Pos;
              transferBest.set(pairKey, {
                score,
                it: {
                  id: `T-${route1.short}-${route2.short}-${dep1}-${arr2}-${midStopIdx}-${sIdx}-${destIdx}`,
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
                      stopsCount: leg1Stops,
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
                      stopsCount: leg2Stops,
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
                  walkFrom,
                  walkTo,
                  totalStops: leg1Stops + leg2Stops,
                },
              });
            }
          }
        }
      }
    };

    if (directs.length < 5 || sort === "fewest_stops") {
      collectTransfers(false);
      if (directs.length === 0 && transferBest.size === 0) {
        collectTransfers(true);
      }
    }
  }

  const transfers = Array.from(transferBest.values())
    .sort((a, b) => a.score - b.score)
    .map((entry) => entry.it);

  // 3) Strict fallback: 2-transfer itineraries only when direct + 1-transfer return 0
  if (mode !== "direct" && directs.length === 0 && transfers.length === 0) {
    const destReachMap = reachDestByStop ?? buildReachDestByStop(ds, toGroup, fromSet, routeAllowed);
    // Advance across later origin departures if the first trip misses a low-frequency leg 3 window.
    const collectAcrossTimes = (allowNextDay: boolean): Itinerary[] => {
      const initialStart = allowNextDay ? 0 : fromMin;
      let res = collectTwoTransferDepart(
        ds,
        fromGroup,
        toSet,
        fromSet,
        walkFromMap,
        walkToMap,
        directDist,
        fromMin,
        routeAllowed,
        destReachMap,
        allowNextDay,
        initialStart
      );
      if (res.length > 0) return res;

      const startTimes = new Set<number>();
      for (const sIdx of fromGroup) {
        const walkFromMin = walkFromMap.get(sIdx)?.minutes ?? 0;
        const minDep = initialStart + walkFromMin;
        for (const { p: p1Idx, pos: fromPos } of ds.stopPatterns[sIdx] ?? []) {
          const pat1 = ds.patterns[p1Idx];
          if (!routeAllowed(ds.routes[pat1.r])) continue;
          const off = pat1.o[fromPos];
          for (const t0 of pat1.t) {
            const dep = t0 + off;
            if (dep > minDep) startTimes.add(dep - walkFromMin);
          }
        }
      }
      const sortedStarts = Array.from(startTimes).sort((a, b) => a - b);
      let lastChecked = initialStart;
      let attempts = 0;
      for (const candStart of sortedStarts) {
        if (candStart <= lastChecked + 5) continue;
        lastChecked = candStart;
        attempts++;
        res = collectTwoTransferDepart(
          ds,
          fromGroup,
          toSet,
          fromSet,
          walkFromMap,
          walkToMap,
          directDist,
          fromMin,
          routeAllowed,
          destReachMap,
          allowNextDay,
          candStart
        );
        if (res.length > 0 || attempts >= 8) break;
      }
      return res;
    };

    let twoTransfers = collectAcrossTimes(false);
    if (twoTransfers.length === 0) {
      twoTransfers = collectAcrossTimes(true);
    }
    if (sort === "fewest_stops") {
      return twoTransfers
        .sort(
          (a, b) =>
            a.totalStops - b.totalStops ||
            a.waitMin + a.durationMin + (a.walkTo?.minutes ?? 0) -
              (b.waitMin + b.durationMin + (b.walkTo?.minutes ?? 0))
        )
        .slice(0, maxResults);
    }
    return twoTransfers.slice(0, maxResults);
  }

  if (sort === "fewest_stops") {
    return [...directs, ...transfers]
      .sort(
        (a, b) =>
          a.totalStops - b.totalStops ||
          a.legs.length - b.legs.length ||
          a.waitMin + a.durationMin + (a.walkTo?.minutes ?? 0) -
            (b.waitMin + b.durationMin + (b.walkTo?.minutes ?? 0))
      )
      .slice(0, maxResults);
  }

  return [...directs.slice(0, maxResults), ...transfers.slice(0, Math.max(0, maxResults - directs.length))].slice(
    0,
    maxResults
  );
}

/**
 * Find direct and 1-transfer itineraries arriving on or before `arriveByMin`.
 * Accounts for walking to/from nearby stops within ~350 m and sorts by latest leave time.
 */
export function planJourneysArriveBy(
  ds: TransitDataset,
  fromStopIdx: number,
  toStopIdx: number,
  arriveByMin: number,
  maxResults = 12,
  nowMin = arriveByMin,
  options: PlanOptions = {}
): Itinerary[] {
  const mode: TripModeFilter = options.mode ?? "all";
  const sort: TripSortMode = options.sort ?? "fastest";
  const groups = resolvePlanGroups(ds, fromStopIdx, toStopIdx);
  if (!groups) return [];

  const { fromGroup, toGroup, directDist } = groups;
  const fromSet = new Set(fromGroup);
  const toSet = new Set(toGroup);
  const routeAllowed = (route: RouteInfo) => mode !== "brts" || route.type === "BRTS";

  const walkFromMap = new Map<number, WalkInfo | null>();
  for (const sIdx of fromGroup) {
    walkFromMap.set(sIdx, makeWalkInfo(ds, fromStopIdx, sIdx));
  }
  const walkToMap = new Map<number, WalkInfo | null>();
  for (const dIdx of toGroup) {
    walkToMap.set(dIdx, makeWalkInfo(ds, dIdx, toStopIdx));
  }

  // 1) Direct trips arriving <= arriveByMin (including walkTo)
  const directBest = new Map<string, { it: Itinerary; leaveMin: number; penalty: number }>();
  for (const sIdx of fromGroup) {
    const walkFrom = walkFromMap.get(sIdx) ?? null;
    const walkFromMin = walkFrom?.minutes ?? 0;

    for (const { p: pIdx, pos: fromPos } of ds.stopPatterns[sIdx] ?? []) {
      const pat = ds.patterns[pIdx];
      const route = ds.routes[pat.r];
      if (!routeAllowed(route)) continue;

      for (let toPos = fromPos + 1; toPos < pat.s.length; toPos++) {
        const destIdx = pat.s[toPos];
        if (!toSet.has(destIdx) || destIdx === sIdx) continue;

        const walkTo = walkToMap.get(destIdx) ?? null;
        if (!isSaneWalkCombo(directDist, walkFrom, walkTo)) continue;
        const walkToMin = walkTo?.minutes ?? 0;

        const depOffset = pat.o[fromPos];
        const duration = pat.o[toPos] - depOffset;
        const maxDep = arriveByMin - walkToMin - duration;
        const dep = lastDepartureAtOrBefore(pat.t, depOffset, maxDep);
        if (dep === null) break;

        const arr = dep + duration;
        const leaveMin = dep - walkFromMin;
        const penalty = getWalkPenalty(walkFrom, walkTo);
        const routeKey = `${route.idx}:${pat.d}`;
        const stopsCount = toPos - fromPos;

        const cand: Itinerary = {
          id: `AD-${route.short}-${dep}-${arr}-${sIdx}-${destIdx}`,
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
              stopsCount,
              stopIndices: pat.s.slice(fromPos, toPos + 1),
            },
          ],
          depMin: dep,
          arrMin: arr,
          durationMin: duration,
          waitMin: dep - nowMin,
          transferWaitMin: 0,
          transferStopIdx: null,
          nextDay: false,
          walkFrom,
          walkTo,
          totalStops: stopsCount,
        };

        const existing = directBest.get(routeKey);
        if (
          !existing ||
          leaveMin - penalty * 0.5 > existing.leaveMin - existing.penalty * 0.5 ||
          (leaveMin === existing.leaveMin && cand.durationMin < existing.it.durationMin)
        ) {
          directBest.set(routeKey, { it: cand, leaveMin, penalty });
        }
        break;
      }
    }
  }

  const directs = Array.from(directBest.values()).map((e) => e.it);

  // 2) 1-transfer trips arriving <= arriveByMin (including walkTo)
  const transferBest = new Map<string, { it: Itinerary; leaveMin: number; penalty: number }>();
  if (mode !== "direct" && (directs.length < 5 || sort === "fewest_stops")) {
    const directRouteSet = new Set(directs.map((d) => d.legs[0].routeIdx));
    const reachDestByStop = buildReachDestByStop(ds, toGroup, fromSet, routeAllowed);

    for (const sIdx of fromGroup) {
      const walkFrom = walkFromMap.get(sIdx) ?? null;
      const walkFromMin = walkFrom?.minutes ?? 0;

      for (const { p: p1Idx, pos: fromPos } of ds.stopPatterns[sIdx] ?? []) {
        const pat1 = ds.patterns[p1Idx];
        const route1 = ds.routes[pat1.r];
        if (!routeAllowed(route1)) continue;
        if (directRouteSet.has(route1.idx)) continue;

        for (let mid1Pos = fromPos + 1; mid1Pos < pat1.s.length; mid1Pos++) {
          const midStopIdx = pat1.s[mid1Pos];
          if (toSet.has(midStopIdx)) break;
          const leg2Options = reachDestByStop.get(midStopIdx);
          if (!leg2Options) continue;

          const dur1 = pat1.o[mid1Pos] - pat1.o[fromPos];
          for (const { pIdx: p2Idx, midPos: mid2Pos, toPos: to2Pos } of leg2Options) {
            const pat2 = ds.patterns[p2Idx];
            if (pat2.r === pat1.r) continue;
            const destIdx = pat2.s[to2Pos];
            const walkTo = walkToMap.get(destIdx) ?? null;
            if (!isSaneWalkCombo(directDist, walkFrom, walkTo)) continue;
            const walkToMin = walkTo?.minutes ?? 0;

            const dur2 = pat2.o[to2Pos] - pat2.o[mid2Pos];
            const dep2 = lastDepartureAtOrBefore(
              pat2.t,
              pat2.o[mid2Pos],
              arriveByMin - walkToMin - dur2
            );
            if (dep2 === null) continue;

            const maxDep1 = dep2 - MIN_TRANSFER_WAIT_MIN - dur1;
            const dep1 = lastDepartureAtOrBefore(pat1.t, pat1.o[fromPos], maxDep1);
            if (dep1 === null) continue;

            const arr1 = dep1 + dur1;
            const xferWait = dep2 - arr1;
            if (xferWait > MAX_TRANSFER_WAIT_MIN) continue;

            const arr2 = dep2 + dur2;
            const leaveMin = dep1 - walkFromMin;
            const penalty = getWalkPenalty(walkFrom, walkTo);
            const route2 = ds.routes[pat2.r];
            const pairKey = `${route1.idx}-${route2.idx}`;
            const leg1Stops = mid1Pos - fromPos;
            const leg2Stops = to2Pos - mid2Pos;

            const cand: Itinerary = {
              id: `AT-${route1.short}-${route2.short}-${dep1}-${arr2}-${midStopIdx}-${sIdx}-${destIdx}`,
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
                  stopsCount: leg1Stops,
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
                  stopsCount: leg2Stops,
                  stopIndices: pat2.s.slice(mid2Pos, to2Pos + 1),
                },
              ],
              depMin: dep1,
              arrMin: arr2,
              durationMin: arr2 - dep1,
              waitMin: dep1 - nowMin,
              transferWaitMin: xferWait,
              transferStopIdx: midStopIdx,
              nextDay: false,
              walkFrom,
              walkTo,
              totalStops: leg1Stops + leg2Stops,
            };

            const existing = transferBest.get(pairKey);
            if (
              !existing ||
              leaveMin - penalty * 0.5 > existing.leaveMin - existing.penalty * 0.5 ||
              (leaveMin === existing.leaveMin && cand.durationMin < existing.it.durationMin)
            ) {
              transferBest.set(pairKey, { it: cand, leaveMin, penalty });
            }
          }
        }
      }
    }
  }

  const transfers = Array.from(transferBest.values()).map((e) => e.it);
  let combined = [...directs, ...transfers];

  // 3) Strict fallback: 2-transfer trips arriving <= arriveByMin only when 0 direct/1-transfer exist
  if (mode !== "direct" && combined.length === 0) {
    combined = collectTwoTransferArriveBy(
      ds,
      fromGroup,
      toGroup,
      fromSet,
      toSet,
      walkFromMap,
      walkToMap,
      directDist,
      arriveByMin,
      nowMin,
      routeAllowed
    );
    // Step backward across earlier destination arrivals if the latest trip misses a low-frequency leg 1/2 window.
    if (combined.length === 0) {
      const arrivalTimes = new Set<number>();
      for (const dIdx of toGroup) {
        const walkToMin = walkToMap.get(dIdx)?.minutes ?? 0;
        const maxArr = arriveByMin - walkToMin;
        for (const { p: p3Idx, pos: to3Pos } of ds.stopPatterns[dIdx] ?? []) {
          if (to3Pos === 0) continue;
          const pat3 = ds.patterns[p3Idx];
          if (!routeAllowed(ds.routes[pat3.r])) continue;
          const off = pat3.o[to3Pos];
          for (const t0 of pat3.t) {
            const arr = t0 + off;
            if (arr < maxArr) arrivalTimes.add(arr + walkToMin);
          }
        }
      }
      const sortedArrs = Array.from(arrivalTimes).sort((a, b) => b - a);
      let lastChecked = arriveByMin;
      let attempts = 0;
      for (const candArr of sortedArrs) {
        if (candArr >= lastChecked - 5) continue;
        lastChecked = candArr;
        attempts++;
        combined = collectTwoTransferArriveBy(
          ds,
          fromGroup,
          toGroup,
          fromSet,
          toSet,
          walkFromMap,
          walkToMap,
          directDist,
          candArr,
          nowMin,
          routeAllowed
        );
        if (combined.length > 0 || attempts >= 8) break;
      }
    }
  }

  if (sort === "fewest_stops") {
    return combined
      .sort(
        (a, b) =>
          a.totalStops - b.totalStops ||
          a.legs.length - b.legs.length ||
          b.depMin - (b.walkFrom?.minutes ?? 0) - (a.depMin - (a.walkFrom?.minutes ?? 0))
      )
      .slice(0, maxResults);
  }

  return combined
    .sort(
      (a, b) =>
        b.depMin - (b.walkFrom?.minutes ?? 0) - (a.depMin - (a.walkFrom?.minutes ?? 0)) ||
        a.legs.length - b.legs.length ||
        a.durationMin - b.durationMin
    )
    .slice(0, maxResults);
}

/**
 * Compute static first and last scheduled departures for a journey pair (independent of `nowMin`).
 * Cache/memoize this on `(dataset, fromStopIdx, toStopIdx)` so 30s clock ticks don't re-search.
 */
export function getJourneyServiceBounds(
  ds: TransitDataset,
  fromStopIdx: number,
  toStopIdx: number
): JourneyServiceBounds | null {
  const groups = resolvePlanGroups(ds, fromStopIdx, toStopIdx);
  if (!groups) return null;
  const { fromGroup, toGroup } = groups;
  const toSet = new Set(toGroup);

  let firstDepMin = Infinity;
  let lastDepMin = -Infinity;
  let isTransferOnly = false;

  for (const sIdx of fromGroup) {
    for (const { p: pIdx, pos: fromPos } of ds.stopPatterns[sIdx] ?? []) {
      const pat = ds.patterns[pIdx];
      if (pat.t.length === 0) continue;
      for (let toPos = fromPos + 1; toPos < pat.s.length; toPos++) {
        if (!toSet.has(pat.s[toPos])) continue;
        const off = pat.o[fromPos];
        const first = pat.t[0] + off;
        const last = pat.t[pat.t.length - 1] + off;
        if (first < firstDepMin) firstDepMin = first;
        if (last > lastDepMin) lastDepMin = last;
        break;
      }
    }
  }

  // Fallback to 1-/2-transfer bounds when no direct route exists
  if (firstDepMin === Infinity) {
    const earliest = planJourneys(ds, fromStopIdx, toStopIdx, 0, 1);
    if (earliest.length === 0) return null;
    firstDepMin = earliest[0].depMin;
    const latest = planJourneysArriveBy(ds, fromStopIdx, toStopIdx, 1440 + 300, 1, 0);
    if (latest.length > 0) {
      lastDepMin = latest[0].depMin;
    } else {
      // Final safety net for sparse 2-transfer chains missed by backward pruning
      let lastFound = earliest[0].depMin;
      for (let step = 0; step < 6; step++) {
        const next = planJourneys(ds, fromStopIdx, toStopIdx, lastFound + 1, 1);
        if (!next.length || next[0].nextDay || next[0].depMin <= lastFound) break;
        lastFound = next[0].depMin;
      }
      lastDepMin = lastFound;
    }
    isTransferOnly = true;
  }

  return {
    firstDepMin,
    lastDepMin,
    isTransferOnly,
  };
}

/** Combine static journey service bounds with the current/reference minute. */
export function computeJourneyServiceWindow(
  bounds: JourneyServiceBounds | null,
  nowMin: number,
  lastBusWarnMin = 45
): JourneyServiceWindow | null {
  if (!bounds) return null;
  const lastBusInMin = bounds.lastDepMin - nowMin;
  return {
    firstDepMin: bounds.firstDepMin,
    lastDepMin: bounds.lastDepMin,
    lastBusInMin,
    serviceEndedToday: lastBusInMin < 0,
    isLastBusSoon: lastBusInMin >= 0 && lastBusInMin <= lastBusWarnMin,
    beforeFirstBus: nowMin < bounds.firstDepMin,
    isTransferOnly: bounds.isTransferOnly,
  };
}

/**
 * Compute first and last scheduled departures for a journey pair so the UI can
 * warn riders when the last bus is leaving soon or service has ended for today.
 */
export function getJourneyServiceWindow(
  ds: TransitDataset,
  fromStopIdx: number,
  toStopIdx: number,
  nowMin: number,
  lastBusWarnMin = 45
): JourneyServiceWindow | null {
  return computeJourneyServiceWindow(
    getJourneyServiceBounds(ds, fromStopIdx, toStopIdx),
    nowMin,
    lastBusWarnMin
  );
}

/** Estimate typical headway in minutes for a route across all patterns in the selected direction. */
export function estimateHeadway(
  ds: TransitDataset,
  route: RouteInfo,
  direction = 0
): number | null {
  const dirPatterns = route.patterns
    .map((pi) => ds.patterns[pi])
    .filter((p) => p.d === direction);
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

/** Return unique routes serving a stop (across same-name platforms), with each route's longest pattern. */
export function getRoutesThroughStop(ds: TransitDataset, stopIdx: number): StopRouteEntry[] {
  const group = expandStopGroup(ds, stopIdx, 0);
  const bestByRoute = new Map<number, StopRouteEntry>();

  for (const sIdx of group) {
    for (const { p: pIdx } of ds.stopPatterns[sIdx] ?? []) {
      const pat = ds.patterns[pIdx];
      const route = ds.routes[pat.r];
      const prev = bestByRoute.get(route.idx);
      if (
        !prev ||
        pat.s.length > prev.pattern.s.length ||
        (pat.s.length === prev.pattern.s.length && pat.t.length > prev.pattern.t.length)
      ) {
        bestByRoute.set(route.idx, {
          route,
          direction: pat.d,
          pattern: pat,
        });
      }
    }
  }

  return Array.from(bestByRoute.values()).sort((a, b) => {
    if (a.route.type !== b.route.type) return a.route.type === "BRTS" ? -1 : 1;
    return b.route.trips - a.route.trips || a.route.short.localeCompare(b.route.short);
  });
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
