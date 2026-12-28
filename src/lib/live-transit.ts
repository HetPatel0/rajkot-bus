import { CHARTR_PATTERN_MAP } from "./chartr-pattern-map";
import { normalizeText, type RouteInfo, type TransitDataset } from "./transit";

export interface LiveEtaItem {
  /** Minutes until arrival (0 means due / arriving now). */
  etaMin: number;
  /** Vehicle registration / fleet id when published by Chartr. */
  vehicleId: string | null;
}

export interface LiveArrivalGroup {
  /** Raw Chartr route_long_name from PIS (e.g. "B1DOWN" or bare "B1"). */
  routeLongName: string;
  /** Bare route short name (e.g. "B1", "R83"). */
  routeShort: string;
  terminalStop: string;
  /** Exact GTFS pattern index when route_long_name matched a known Chartr long_name. */
  patternIdx: number | null;
  direction: number | null;
  etas: LiveEtaItem[];
}

export interface StaticHeadway {
  routeShort: string;
  terminalStop: string;
  frequencyMin: number;
}

export interface StopArrivalsResponse {
  ok: boolean;
  source: "chartr-pis";
  stopId: string;
  fetchedAt: number;
  updatedAt: string | null;
  refreshTimeMs: number | null;
  nextStopText: string | null;
  liveArrivals: LiveArrivalGroup[];
  headways: StaticHeadway[];
  error?: string;
}

export interface LiveVehicle {
  id: string;
  lat: number;
  lng: number;
  bearing: number | null;
  ac: string | null;
  routeLongName: string;
  routeShort: string;
  patternIdx: number | null;
  direction: number | null;
  /** Epoch milliseconds of last AVLS position report, or null. */
  timestamp: number | null;
  isStale: boolean;
}

export interface RouteBusesResponse {
  ok: boolean;
  partial?: boolean;
  source: "chartr-avls";
  fetchedAt: number;
  queriedRoutes: string[];
  upstreamStatus?: number | null;
  vehicles: LiveVehicle[];
  error?: string;
}

export const LIVE_VEHICLE_STALE_MS = 3 * 60 * 1000;
export const MAX_LIVE_ROUTE_VARIANTS = 8;

/** Map of Chartr long_name (uppercase) -> GTFS pattern index. */
export const LONG_NAME_TO_PATTERN: ReadonlyMap<string, number> = (() => {
  const map = new Map<string, number>();
  CHARTR_PATTERN_MAP.forEach((entry, pIdx) => {
    if (entry) map.set(entry[0].toUpperCase(), pIdx);
  });
  return map;
})();

/** Map of canonical Chartr long_name (uppercase) -> exact casing. */
export const CANONICAL_LONG_NAME: ReadonlyMap<string, string> = (() => {
  const map = new Map<string, string>();
  CHARTR_PATTERN_MAP.forEach((entry) => {
    if (entry) map.set(entry[0].toUpperCase(), entry[0]);
  });
  return map;
})();

const ROUTE_SHORT_TO_LONG_NAMES: ReadonlyMap<string, string[]> = (() => {
  const map = new Map<string, string[]>();
  for (const entry of CHARTR_PATTERN_MAP) {
    if (!entry) continue;
    const short = shortFromLongName(entry[0]).toUpperCase();
    const list = map.get(short) ?? [];
    if (!list.includes(entry[0])) list.push(entry[0]);
    map.set(short, list);
  }
  return map;
})();

export function shortFromLongName(longName: string): string {
  const trimmed = longName.trim();
  const stripped = trimmed.replace(/[\s_-]*(UP|DOWN)$/i, "").trim();
  return stripped.length > 0 ? stripped : trimmed;
}

export function getLongNamesForRouteShort(routeShort: string): string[] {
  return ROUTE_SHORT_TO_LONG_NAMES.get(routeShort.trim().toUpperCase()) ?? [];
}

export function getLongNamesForPatternIndices(patternIndices: number[]): string[] {
  const out: string[] = [];
  for (const idx of patternIndices) {
    const entry = CHARTR_PATTERN_MAP[idx];
    if (entry && !out.includes(entry[0])) out.push(entry[0]);
  }
  return out.slice(0, MAX_LIVE_ROUTE_VARIANTS);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function parseEtaMinutes(value: unknown): number | null {
  let num: number;
  if (typeof value === "number") {
    num = value;
  } else if (typeof value === "string") {
    const parsed = Number.parseFloat(value.trim());
    num = parsed;
  } else {
    return null;
  }
  if (!Number.isFinite(num) || num < -5 || num > 180) return null;
  return Math.max(0, Math.round(num));
}

function toNonEmptyString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  return s.length > 0 && s.toLowerCase() !== "nan" ? s : null;
}

export function normalizePisResponse(
  raw: unknown,
  ctx: { stopId: string; fetchedAt: number }
): StopArrivalsResponse {
  const root = asRecord(raw) ?? {};
  const message = String(root.message ?? root.status ?? "").toLowerCase();
  const stopObj = asRecord(root.stop);
  const rawBuses = Array.isArray(root.buses) ? root.buses : [];
  const rawStatic = Array.isArray(root.static) ? root.static : [];
  const ok = message === "success" || (!("message" in root) && (rawBuses.length > 0 || rawStatic.length > 0));

  type GroupAcc = {
    routeLongName: string;
    routeShort: string;
    terminalStop: string;
    patternIdx: number | null;
    direction: number | null;
    byVehicle: Map<string, LiveEtaItem>;
    anon: LiveEtaItem[];
  };

  const groups = new Map<string, GroupAcc>();

  const pushEta = (
    routeLongNameRaw: string,
    terminalStopRaw: string,
    etaRaw: unknown,
    vehicleRaw: unknown
  ) => {
    const etaMin = parseEtaMinutes(etaRaw);
    if (etaMin === null) return;
    const routeLongName = routeLongNameRaw.trim();
    if (!routeLongName) return;
    const routeShort = shortFromLongName(routeLongName);
    const terminalStop = terminalStopRaw.trim();
    const patternIdx = LONG_NAME_TO_PATTERN.get(routeLongName.toUpperCase()) ?? null;
    const key = `${routeLongName.toUpperCase()}|${terminalStop.toLowerCase()}`;
    let acc = groups.get(key);
    if (!acc) {
      acc = {
        routeLongName,
        routeShort,
        terminalStop,
        patternIdx,
        direction: null,
        byVehicle: new Map(),
        anon: [],
      };
      groups.set(key, acc);
    }
    const vehicleId = toNonEmptyString(vehicleRaw);
    const item: LiveEtaItem = { etaMin, vehicleId };
    if (vehicleId) {
      const existing = acc.byVehicle.get(vehicleId);
      if (!existing || item.etaMin < existing.etaMin) {
        acc.byVehicle.set(vehicleId, item);
      }
    } else {
      acc.anon.push(item);
    }
  };

  for (const entry of rawBuses) {
    const b = asRecord(entry);
    if (!b) continue;
    const routeLongName = String(b.route_long_name ?? b.long_name ?? b.route ?? "").trim();
    const terminalStop = String(b.terminal_stop ?? b.destination ?? b.end ?? "").trim();
    if (Array.isArray(b.etas)) {
      for (const e of b.etas) {
        const et = asRecord(e);
        if (!et) continue;
        pushEta(
          routeLongName,
          terminalStop,
          et.eta ?? et.minutes ?? et.eta_min,
          et.vehicle_id ?? et.vehicle_number ?? et.bus_no
        );
      }
    } else {
      pushEta(
        routeLongName,
        terminalStop,
        b.eta ?? b.minutes ?? b.eta_min,
        b.vehicle_id ?? b.vehicle_number ?? b.bus_no
      );
    }
  }

  const liveArrivals: LiveArrivalGroup[] = Array.from(groups.values())
    .map((acc) => {
      const combined = [...Array.from(acc.byVehicle.values()), ...acc.anon].sort(
        (a, b) => a.etaMin - b.etaMin
      );
      return {
        routeLongName: acc.routeLongName,
        routeShort: acc.routeShort,
        terminalStop: acc.terminalStop,
        patternIdx: acc.patternIdx,
        direction: acc.direction,
        etas: combined,
      };
    })
    .filter((g) => g.etas.length > 0)
    .sort((a, b) => a.etas[0].etaMin - b.etas[0].etaMin);

  const headwaysMap = new Map<string, StaticHeadway>();
  for (const s of rawStatic) {
    const rec = asRecord(s);
    if (!rec) continue;
    const routeShort = String(rec.route_long_name ?? rec.route ?? "").trim();
    const terminalStop = String(rec.terminal_stop ?? "").trim();
    const frequencyMin = Number(rec.frequency);
    if (!routeShort || !Number.isFinite(frequencyMin) || frequencyMin <= 0 || frequencyMin > 600) continue;
    const key = `${routeShort.toUpperCase()}|${terminalStop.toLowerCase()}`;
    if (!headwaysMap.has(key)) {
      headwaysMap.set(key, { routeShort, terminalStop, frequencyMin: Math.round(frequencyMin) });
    }
  }

  const refreshTime = Number(stopObj?.refresh_time);

  return {
    ok,
    source: "chartr-pis",
    stopId: ctx.stopId,
    fetchedAt: ctx.fetchedAt,
    updatedAt: toNonEmptyString(stopObj?.updated_at ?? stopObj?.update_time),
    refreshTimeMs: Number.isFinite(refreshTime) && refreshTime > 0 ? refreshTime : null,
    nextStopText: toNonEmptyString(stopObj?.next_stop),
    liveArrivals,
    headways: Array.from(headwaysMap.values()),
  };
}

export function normalizeAvlsBuses(
  payload: unknown,
  queriedLongName: string,
  fetchedAt: number
): LiveVehicle[] {
  const root = asRecord(payload);
  const rawList = Array.isArray(root?.data)
    ? (root?.data as unknown[])
    : Array.isArray(payload)
    ? (payload as unknown[])
    : [];
  const patternIdx = LONG_NAME_TO_PATTERN.get(queriedLongName.toUpperCase()) ?? null;
  const routeShort = shortFromLongName(queriedLongName);
  const out: LiveVehicle[] = [];

  for (const item of rawList) {
    const v = asRecord(item);
    if (!v) continue;
    const lat = Number(v.lat);
    const lng = Number(v.lon ?? v.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    // Sanity check around Saurashtra / Gujarat (excludes 0,0 and garbage coordinates)
    if (lat < 20 || lat > 24.5 || lng < 68 || lng > 73) continue;

    const id =
      toNonEmptyString(v.id) ??
      toNonEmptyString(v.vehicle_id) ??
      toNonEmptyString(v.bus_no) ??
      toNonEmptyString(v.vehicle_number) ??
      `${lat.toFixed(4)},${lng.toFixed(4)}`;

    const bearingNum = Number(v.orientation ?? v.bearing ?? v.heading);
    const bearing = Number.isFinite(bearingNum) ? bearingNum : null;

    let timestamp: number | null = null;
    const tsRaw = Number(v.timestamp ?? v.ts ?? v.last_updated);
    if (Number.isFinite(tsRaw) && tsRaw > 0) {
      timestamp = tsRaw < 1e12 ? Math.round(tsRaw * 1000) : Math.round(tsRaw);
    }

    const isStale = timestamp !== null ? fetchedAt - timestamp > LIVE_VEHICLE_STALE_MS : false;

    out.push({
      id,
      lat,
      lng,
      bearing,
      ac: toNonEmptyString(v.ac),
      routeLongName: queriedLongName,
      routeShort,
      patternIdx,
      direction: null,
      timestamp,
      isStale,
    });
  }
  return out;
}

export function mergeAndDedupeVehicles(lists: LiveVehicle[][]): LiveVehicle[] {
  const byId = new Map<string, LiveVehicle>();
  for (const list of lists) {
    for (const v of list) {
      const existing = byId.get(v.id);
      if (!existing) {
        byId.set(v.id, v);
        continue;
      }
      const tNew = v.timestamp ?? 0;
      const tOld = existing.timestamp ?? 0;
      if (tNew >= tOld) byId.set(v.id, v);
    }
  }
  return Array.from(byId.values());
}

export interface EnrichedLiveArrival extends LiveArrivalGroup {
  route: RouteInfo | null;
  direction: number | null;
  /** Best display destination in English (localize via localizeStopName at render time). */
  destination: string;
}

function headsignMatchesTerminal(headsign: string, terminal: string): boolean {
  const h = normalizeText(headsign);
  const t = normalizeText(terminal);
  if (!h || !t) return false;
  if (h === t) return true;
  if (h.length >= 5 && t.includes(h)) return true;
  if (t.length >= 5 && h.includes(t)) return true;
  return false;
}

/**
 * Attach GTFS route, direction, and pattern context to PIS live arrival groups
 * so UI can filter by BRTS/RMTS and localize headsigns consistently.
 */
export function enrichLiveArrivals(
  dataset: TransitDataset,
  groups: LiveArrivalGroup[],
  stopIdx: number
): EnrichedLiveArrival[] {
  const entriesAtStop = dataset.stopPatterns[stopIdx] ?? [];
  const patternIdxsAtStop = Array.from(new Set(entriesAtStop.map((e) => e.p)));

  return groups.map((g) => {
    const routeShortUpper = g.routeShort.toUpperCase();
    const candidatePatterns = patternIdxsAtStop.filter((pIdx) => {
      const p = dataset.patterns[pIdx];
      const r = dataset.routes[p.r];
      return r && r.short.toUpperCase() === routeShortUpper;
    });

    let patternIdx: number | null =
      g.patternIdx !== null && dataset.patterns[g.patternIdx] ? g.patternIdx : null;

    if (patternIdx === null && candidatePatterns.length > 0) {
      const exactHeadsign = candidatePatterns.find((pIdx) =>
        headsignMatchesTerminal(dataset.patterns[pIdx].h, g.terminalStop)
      );
      if (exactHeadsign !== undefined) {
        patternIdx = exactHeadsign;
      } else if (candidatePatterns.length === 1) {
        patternIdx = candidatePatterns[0];
      }
    }

    const pattern = patternIdx !== null ? dataset.patterns[patternIdx] : null;
    const route =
      (pattern ? dataset.routes[pattern.r] : null) ??
      dataset.routes.find((r) => r.short.toUpperCase() === routeShortUpper) ??
      null;

    const destination = g.terminalStop || (pattern ? pattern.h : "") || g.routeLongName;

    return {
      ...g,
      patternIdx,
      route,
      direction: pattern ? pattern.d : null,
      destination,
    };
  });
}

export function liveDirectionMatchesDeparture(
  live: EnrichedLiveArrival,
  dep: { route: RouteInfo; direction: number }
): boolean {
  if (live.route) {
    if (live.route.idx !== dep.route.idx) return false;
  } else if (live.routeShort.toUpperCase() !== dep.route.short.toUpperCase()) {
    return false;
  }
  if (live.direction !== null && live.direction !== dep.direction) return false;
  return true;
}
