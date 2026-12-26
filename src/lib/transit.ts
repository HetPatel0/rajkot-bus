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
    const exactIdxs = ds.stopsByName.get(norm);
    if (exactIdxs?.length) {
      return exactIdxs
        .map((i) => ds.stops[i])
        .sort((a, b) => b.trips - a.trips)[0];
    }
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

/** Score a stop against a user query (0 = no match, higher = better match). */
export function scoreStopMatch(stop: Stop, query: string): number {
  const rawQ = query.trim().toLowerCase();
  if (!rawQ) return 100;
  const q = normalizeText(query);
  const qFolded = foldSpelling(q);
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

/** Check whether a route matches a query across English, Gujarati, spelling variants, and aliases. */
export function matchesRouteQuery(route: RouteInfo, query: string): boolean {
  const rawQ = query.trim().toLowerCase();
  if (!rawQ) return true;
  const q = normalizeText(query);
  const qFolded = foldSpelling(q);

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

/** Deduplicated stop list for autocomplete/search (ranked across prefix, alias, spelling, and typo fallback). */
export function searchStops(ds: TransitDataset, query: string, limit = 12): Stop[] {
  const rawQ = query.trim();
  const seen = new Set<string>();

  if (!rawQ) {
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
    const score = scoreStopMatch(s, rawQ);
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

/**
 * Find direct and 1-transfer itineraries between origin and destination stop groups.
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

  if (mode !== "direct" && (directs.length < 5 || sort === "fewest_stops")) {
    const directRouteSet = new Set(directs.map((d) => d.legs[0].routeIdx));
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
            const leg2Options = reachDestByStop.get(midStopIdx);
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

              const minTransferDep = arr1 + 3; // 3-min transfer buffer
              const dep2 = firstDepartureAtOrAfter(pat2.t, pat2.o[mid2Pos], minTransferDep);
              if (dep2 === null) continue;
              const xferWait = dep2 - arr1;
              if (xferWait > 35) continue;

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
    const destPatterns = new Map<number, Array<{ pIdx: number; toPos: number }>>();
    for (const dIdx of toGroup) {
      for (const { p: pIdx, pos: toPos } of ds.stopPatterns[dIdx] ?? []) {
        if (toPos === 0) continue;
        if (!routeAllowed(ds.routes[ds.patterns[pIdx].r])) continue;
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

            const maxDep1 = dep2 - 3 - dur1; // 3-min transfer buffer
            const dep1 = lastDepartureAtOrBefore(pat1.t, pat1.o[fromPos], maxDep1);
            if (dep1 === null) continue;

            const arr1 = dep1 + dur1;
            const xferWait = dep2 - arr1;
            if (xferWait > 35) continue;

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
  const combined = [...directs, ...transfers];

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

  // Fallback to 1-transfer bounds when no direct route exists
  if (firstDepMin === Infinity) {
    const earliest = planJourneys(ds, fromStopIdx, toStopIdx, 0, 1);
    const latest = planJourneysArriveBy(ds, fromStopIdx, toStopIdx, 1440 + 300, 1, 0);
    if (earliest.length === 0 || latest.length === 0) return null;
    firstDepMin = earliest[0].depMin;
    lastDepMin = latest[0].depMin;
    isTransferOnly = true;
  }

  const lastBusInMin = lastDepMin - nowMin;
  return {
    firstDepMin,
    lastDepMin,
    lastBusInMin,
    serviceEndedToday: lastBusInMin < 0,
    isLastBusSoon: lastBusInMin >= 0 && lastBusInMin <= lastBusWarnMin,
    beforeFirstBus: nowMin < firstDepMin,
    isTransferOnly,
  };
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
