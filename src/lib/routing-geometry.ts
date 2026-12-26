import type { Stop } from "./transit";

export type LngLat = [number, number];

const geometryCache = new Map<string, LngLat[]>();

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
 * Falls back gracefully to straight stop-to-stop coordinates on any error or timeout.
 */
export async function fetchRoadGeometry(
  cacheKey: string,
  stops: Stop[],
  signal?: AbortSignal
): Promise<LngLat[]> {
  if (stops.length < 2) return straightLineCoords(stops);
  const cached = geometryCache.get(cacheKey);
  if (cached) return cached;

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
      geometryCache.set(cacheKey, coords);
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
