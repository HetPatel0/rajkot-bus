import {
  LIVE_VEHICLE_STALE_MS,
  MAX_LIVE_ROUTE_VARIANTS,
  mergeAndDedupeVehicles,
  normalizeAvlsBuses,
  normalizePisResponse,
  type LiveVehicle,
  type RouteBusesResponse,
  type StopArrivalsResponse,
} from "./live-transit";

const PIS_BASE = (process.env.CHARTR_PIS_BASE_URL ?? "https://prod-rrl-pis.chartr.in").replace(/\/+$/, "");
const LIVE_BASE = (process.env.CHARTR_LIVE_BASE_URL ?? "https://prod-rrl-live-data-api.chartr.in").replace(/\/+$/, "");
const API_KEY = process.env.CHARTR_API_KEY ?? "test";

const PIS_TTL_MS = 10_000;
const AVLS_TTL_MS = 12_000;
const ERROR_TTL_MS = 20_000;
const UPSTREAM_TIMEOUT_MS = 8_000;
const MAX_CACHE_ENTRIES = 600;

interface CacheEntry {
  expiresAt: number;
  value: unknown;
}

const valueCache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<unknown>>();

function readCache<T>(key: string): T | null {
  const entry = valueCache.get(key);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    valueCache.delete(key);
    return null;
  }
  return entry.value as T;
}

function writeCache(key: string, value: unknown, ttlMs: number) {
  if (valueCache.size >= MAX_CACHE_ENTRIES) {
    const now = Date.now();
    for (const [k, entry] of valueCache) {
      if (entry.expiresAt <= now) valueCache.delete(k);
    }
    while (valueCache.size >= MAX_CACHE_ENTRIES) {
      const oldest = valueCache.keys().next().value;
      if (oldest === undefined) break;
      valueCache.delete(oldest);
    }
  }
  valueCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function fetchCached<T>(key: string, loader: () => Promise<T>, ttlFor: (v: T) => number): Promise<T> {
  const cached = readCache<T>(key);
  if (cached !== null) return Promise.resolve(cached);
  const pending = inflight.get(key) as Promise<T> | undefined;
  if (pending) return pending;

  const promise = loader()
    .then((value) => {
      writeCache(key, value, ttlFor(value));
      return value;
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, promise);
  return promise;
}

export function fetchStopArrivals(
  stopId: string,
  lat: number,
  lon: number
): Promise<StopArrivalsResponse> {
  return fetchCached(
    `pis:${stopId}`,
    async (): Promise<StopArrivalsResponse> => {
      const baseFail = (): StopArrivalsResponse => ({
        ok: false,
        source: "chartr-pis",
        stopId,
        fetchedAt: Date.now(),
        updatedAt: null,
        refreshTimeMs: null,
        nextStopText: null,
        liveArrivals: [],
        headways: [],
      });

      try {
        const res = await fetch(`${PIS_BASE}/get_buses_eta`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json, text/plain, */*",
            "x-api-key": API_KEY,
          },
          body: JSON.stringify({
            device_id: "",
            source: "stops",
            stop_id: Number(stopId),
            user_lat: lat,
            user_lon: lon,
          }),
          cache: "no-store",
          signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        });

        if (!res.ok) {
          return { ...baseFail(), error: `upstream_http_${res.status}` };
        }

        // Chartr PIS sends JSON bodies with a text/html Content-Type header — parse text directly.
        const text = await res.text();
        const parsed: unknown = JSON.parse(text);
        return normalizePisResponse(parsed, { stopId, fetchedAt: Date.now() });
      } catch (err) {
        const isTimeout = err instanceof Error && err.name === "TimeoutError";
        return {
          ...baseFail(),
          error: isTimeout ? "upstream_timeout" : "upstream_unreachable",
        };
      }
    },
    (v) => (v.ok ? PIS_TTL_MS : ERROR_TTL_MS)
  );
}

interface AvlsVariantResult {
  ok: boolean;
  status: number | null;
  error?: string;
  vehicles: LiveVehicle[];
}

function loadVariant(longName: string): Promise<AvlsVariantResult> {
  return fetchCached(
    `avls:${longName}`,
    async (): Promise<AvlsVariantResult> => {
      try {
        const res = await fetch(`${LIVE_BASE}/buses-on-route`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json, text/plain, */*",
            "x-api-key": API_KEY,
          },
          body: JSON.stringify({ route_long_name: longName }),
          cache: "no-store",
          signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        });

        if (!res.ok) {
          return { ok: false, status: res.status, error: `upstream_http_${res.status}`, vehicles: [] };
        }

        const text = await res.text();
        const parsed: unknown = JSON.parse(text);
        const vehicles = normalizeAvlsBuses(parsed, longName, Date.now());
        const root = parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
        const statusStr = String(root.status ?? root.message ?? "success").toLowerCase();
        const ok = statusStr === "success" || Array.isArray(root.data);
        return {
          ok,
          status: res.status,
          ...(ok ? {} : { error: "upstream_unsuccessful" }),
          vehicles: ok ? vehicles : [],
        };
      } catch (err) {
        const isTimeout = err instanceof Error && err.name === "TimeoutError";
        return {
          ok: false,
          status: null,
          error: isTimeout ? "upstream_timeout" : "upstream_unreachable",
          vehicles: [],
        };
      }
    },
    (v) => (v.ok ? AVLS_TTL_MS : ERROR_TTL_MS)
  );
}

export async function fetchRouteBuses(longNames: string[]): Promise<RouteBusesResponse> {
  const queried = Array.from(new Set(longNames)).slice(0, MAX_LIVE_ROUTE_VARIANTS);
  if (queried.length === 0) {
    return {
      ok: false,
      source: "chartr-avls",
      fetchedAt: Date.now(),
      queriedRoutes: [],
      vehicles: [],
      error: "no_routes",
    };
  }

  const results = await Promise.all(queried.map((ln) => loadVariant(ln)));
  const now = Date.now();
  const successCount = results.filter((r) => r.ok).length;
  const merged = mergeAndDedupeVehicles(results.map((r) => r.vehicles)).map((v) => ({
    ...v,
    isStale: v.timestamp !== null ? now - v.timestamp > LIVE_VEHICLE_STALE_MS : false,
  }));

  const firstFailure = results.find((r) => !r.ok);

  return {
    ok: successCount > 0,
    ...(successCount > 0 && successCount < queried.length ? { partial: true } : {}),
    source: "chartr-avls",
    fetchedAt: now,
    queriedRoutes: queried,
    upstreamStatus: results[0]?.status ?? null,
    vehicles: successCount > 0 ? merged : [],
    ...(successCount === 0 ? { error: firstFailure?.error ?? "upstream_unavailable" } : {}),
  };
}
