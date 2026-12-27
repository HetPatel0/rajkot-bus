import type { Stop } from "./transit";

export type LngLat = [number, number];

const MAX_MEMORY_ENTRIES = 80;
const MAX_STORAGE_ENTRIES = 40;
const OSRM_STORAGE_KEY = "rajkot-bus:osrm-cache:v1";

const geometryCache = new Map<string, LngLat[]>();
let storageHydrated = false;

function hydrateGeometryCache(): void {
  if (storageHydrated || typeof window === "undefined") return;
  storageHydrated = true;
  try {
    const raw = localStorage.getItem(OSRM_STORAGE_KEY);
    if (!raw) return;
    const entries = JSON.parse(raw) as Array<[string, LngLat[]]>;
    if (!Array.isArray(entries)) return;
    for (const entry of entries) {
      if (
        Array.isArray(entry) &&
        typeof entry[0] === "string" &&
        Array.isArray(entry[1]) &&
        entry[1].length >= 2
      ) {
        geometryCache.set(entry[0], entry[1]);
      }
    }
  } catch {
    // ignore corrupt or unavailable storage
  }
}

function touchCache(key: string, coords: LngLat[]): void {
  geometryCache.delete(key);
  geometryCache.set(key, coords);
  while (geometryCache.size > MAX_MEMORY_ENTRIES) {
    const oldest = geometryCache.keys().next().value;
    if (oldest === undefined) break;
    geometryCache.delete(oldest);
  }
}

function persistGeometryCache(): void {
  if (typeof window === "undefined") return;
  try {
    // Keep only the most recently used entries with rounded coordinates to save quota
    const entries = Array.from(geometryCache.entries()).slice(-MAX_STORAGE_ENTRIES);
    const compact = entries.map(([k, coords]) => [
      k,
      coords.map(([lon, lat]) => [Number(lon.toFixed(5)), Number(lat.toFixed(5))] as LngLat),
    ]);
    localStorage.setItem(OSRM_STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // Storage quota exceeded or disabled — keep in-memory cache only
  }
}

/**
 * Downsample intermediate coordinates when a leg has many stops so OSRM stays
 * fast and under URL limits, while always preserving start and end stops.
 */
function sampleStops(stops: Stop[], maxPoints = 22): Stop[] {
  if (stops.length <= maxPoints) return stops;
  const result: Stop[] = [stops[0]];
  const step = (stops.length - 1) / (maxPoints - 1);
  for (let i = 1; i < maxPoints - 1; i++) {
    result.push(stops[Math.round(i * step)]);
  }
  result.push(stops[stops.length - 1]);
  return result;
}

export function straightLineCoords(stops: Stop[]): LngLat[] {
  return stops.map((s) => [s.lon, s.lat]);
}

/**
 * Fetch road-following geometry from the public OSRM demo server.
 * Persists a small LRU cache in localStorage for instant road-snapped lines
 * across reloads and offline sessions, and falls back to straight lines on error.
 */
export async function fetchRoadGeometry(
  cacheKey: string,
  stops: Stop[],
  signal?: AbortSignal
): Promise<LngLat[]> {
  if (stops.length < 2) return straightLineCoords(stops);
  hydrateGeometryCache();
  const cached = geometryCache.get(cacheKey);
  if (cached) {
    touchCache(cacheKey, cached);
    return cached;
  }

  const sampled = sampleStops(stops, 22);
  const coordsParam = sampled
    .map((s) => `${s.lon.toFixed(5)},${s.lat.toFixed(5)}`)
    .join(";");

  const url = `https://router.project-osrm.org/route/v1/driving/${coordsParam}?overview=full&geometries=geojson`;

  const timeoutCtrl = new AbortController();
  const timeoutId = setTimeout(() => timeoutCtrl.abort(), 5000);
  const onParentAbort = () => timeoutCtrl.abort();
  signal?.addEventListener("abort", onParentAbort, { once: true });

  try {
    const res = await fetch(url, { signal: timeoutCtrl.signal });
    if (!res.ok) throw new Error(`OSRM ${res.status}`);
    const data = await res.json();
    const coords: LngLat[] | undefined = data?.routes?.[0]?.geometry?.coordinates;
    if (Array.isArray(coords) && coords.length >= 2) {
      touchCache(cacheKey, coords);
      persistGeometryCache();
      return coords;
    }
  } catch {
    // Graceful fallback to straight line
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener("abort", onParentAbort);
  }

  return straightLineCoords(stops);
}
