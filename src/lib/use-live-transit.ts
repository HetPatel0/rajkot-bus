"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MAX_LIVE_ROUTE_VARIANTS,
  type LiveVehicle,
  type RouteBusesResponse,
  type StopArrivalsResponse,
} from "./live-transit";
import type { Stop, UserLocation } from "./transit";

export type LiveGpsStatus = "idle" | "loading" | "live" | "empty" | "unavailable";

const POLL_INTERVAL_MS = 20_000;
const VISIBILITY_REFETCH_MS = 15_000;
const CLIENT_ARRIVALS_TTL_MS = 8_000;
const CLIENT_BUSES_TTL_MS = 12_000;
const CLIENT_FETCH_TIMEOUT_MS = 12_000;

interface TimedValue<T> {
  at: number;
  value: T;
}

const arrivalsCache = new Map<string, TimedValue<StopArrivalsResponse>>();
const arrivalsInflight = new Map<string, Promise<StopArrivalsResponse>>();

const busesCache = new Map<string, TimedValue<RouteBusesResponse>>();
const busesInflight = new Map<string, Promise<RouteBusesResponse>>();
const lastGoodVehicles = new Map<string, LiveVehicle[]>();

function getCached<T>(map: Map<string, TimedValue<T>>, key: string, ttl: number): T | null {
  const hit = map.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > ttl) {
    map.delete(key);
    return null;
  }
  return hit.value;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(CLIENT_FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

function requestStopArrivals(
  stopId: string,
  lat: number,
  lon: number,
  force: boolean
): Promise<StopArrivalsResponse> {
  if (!force) {
    const cached = getCached(arrivalsCache, stopId, CLIENT_ARRIVALS_TTL_MS);
    if (cached) return Promise.resolve(cached);
  }
  const pending = arrivalsInflight.get(stopId);
  if (pending) return pending;

  const url = `/api/transit/arrivals?stopId=${encodeURIComponent(stopId)}&lat=${encodeURIComponent(
    lat.toFixed(5)
  )}&lon=${encodeURIComponent(lon.toFixed(5))}`;

  const promise = fetchJson<StopArrivalsResponse>(url)
    .then((data) => {
      if (data.ok) {
        arrivalsCache.set(stopId, { at: Date.now(), value: data });
      }
      return data;
    })
    .finally(() => {
      arrivalsInflight.delete(stopId);
    });

  arrivalsInflight.set(stopId, promise);
  return promise;
}

export function useStopArrivals(
  stop: Stop | null,
  userPos: UserLocation | null = null,
  enabled = true
): {
  data: StopArrivalsResponse | null;
  isLoading: boolean;
  isRefreshing: boolean;
  refresh: () => void;
} {
  const stopId = stop ? stop.id : null;
  const stopLat = stop?.lat ?? 22.303;
  const stopLon = stop?.lon ?? 70.801;
  const userLat = userPos?.lat;
  const userLon = userPos?.lon;

  const [data, setData] = useState<StopArrivalsResponse | null>(null);
  const dataRef = useRef<StopArrivalsResponse | null>(data);
  dataRef.current = data;
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const lastFetchRef = useRef(0);
  const activeKeyRef = useRef<string | null>(null);
  const forceFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!enabled || !stopId) {
      activeKeyRef.current = null;
      forceFnRef.current = null;
      setData(null);
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }

    let active = true;
    activeKeyRef.current = stopId;

    const load = (force: boolean) => {
      lastFetchRef.current = Date.now();
      const hasDataForStop = dataRef.current?.stopId === stopId && dataRef.current.ok;
      if (force || hasDataForStop) setIsRefreshing(true);
      else setIsLoading(true);

      const lat = userLat ?? stopLat;
      const lon = userLon ?? stopLon;

      requestStopArrivals(stopId, lat, lon, force)
        .then((next) => {
          if (!active || activeKeyRef.current !== stopId) return;
          setData(next);
        })
        .catch(() => {
          if (!active || activeKeyRef.current !== stopId) return;
          setData({
            ok: false,
            source: "chartr-pis",
            stopId,
            fetchedAt: Date.now(),
            updatedAt: null,
            refreshTimeMs: null,
            nextStopText: null,
            liveArrivals: [],
            headways: [],
            error: "network",
          });
        })
        .finally(() => {
          if (!active || activeKeyRef.current !== stopId) return;
          setIsLoading(false);
          setIsRefreshing(false);
        });
    };

    forceFnRef.current = () => load(true);

    // Seed from cache if present
    const cached = getCached(arrivalsCache, stopId, CLIENT_ARRIVALS_TTL_MS);
    if (cached) {
      dataRef.current = cached;
      setData(cached);
      setIsLoading(false);
    } else {
      load(false);
    }

    const interval = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      load(false);
    }, POLL_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === "visible" && Date.now() - lastFetchRef.current > VISIBILITY_REFETCH_MS) {
        load(false);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopId, stopLat, stopLon, enabled]);

  const refresh = useCallback(() => {
    forceFnRef.current?.();
  }, []);

  const visibleData = data && stopId && data.stopId === stopId ? data : null;
  return { data: visibleData, isLoading, isRefreshing, refresh };
}

function requestRouteBuses(longNamesCsv: string, force: boolean): Promise<RouteBusesResponse> {
  if (!force) {
    const cached = getCached(busesCache, longNamesCsv, CLIENT_BUSES_TTL_MS);
    if (cached) return Promise.resolve(cached);
  }
  const pending = busesInflight.get(longNamesCsv);
  if (pending) return pending;

  const url = `/api/transit/route-buses?ln=${encodeURIComponent(longNamesCsv)}`;
  const promise = fetchJson<RouteBusesResponse>(url)
    .then((data) => {
      if (data.ok) {
        busesCache.set(longNamesCsv, { at: Date.now(), value: data });
        lastGoodVehicles.set(longNamesCsv, data.vehicles);
      }
      return data;
    })
    .finally(() => {
      busesInflight.delete(longNamesCsv);
    });

  busesInflight.set(longNamesCsv, promise);
  return promise;
}

export function useLiveRouteBuses(
  longNames: string[],
  enabled = true
): {
  vehicles: LiveVehicle[];
  status: LiveGpsStatus;
  isStaleData: boolean;
  lastUpdatedAt: number | null;
  refresh: () => void;
} {
  const joined = longNames.join(",");
  const canonical = useMemo(() => {
    return Array.from(new Set(joined.split(",").map((s) => s.trim()).filter(Boolean)))
      .sort()
      .slice(0, MAX_LIVE_ROUTE_VARIANTS)
      .join(",");
  }, [joined]);

  const [vehicles, setVehicles] = useState<LiveVehicle[]>([]);
  const [status, setStatus] = useState<LiveGpsStatus>("idle");
  const [isStaleData, setIsStaleData] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const activeKeyRef = useRef<string>("");
  const lastFetchRef = useRef(0);
  const forceFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!enabled || !canonical) {
      activeKeyRef.current = "";
      forceFnRef.current = null;
      setVehicles([]);
      setStatus("idle");
      setIsStaleData(false);
      setLastUpdatedAt(null);
      return;
    }

    let active = true;
    activeKeyRef.current = canonical;

    const applyResult = (res: RouteBusesResponse) => {
      if (res.ok) {
        setVehicles(res.vehicles);
        setStatus(res.vehicles.length > 0 ? "live" : "empty");
        setIsStaleData(false);
        setLastUpdatedAt(res.fetchedAt);
      } else {
        const prev = lastGoodVehicles.get(canonical) ?? [];
        setVehicles(prev);
        setStatus("unavailable");
        setIsStaleData(prev.length > 0);
        if (prev.length === 0) setLastUpdatedAt(null);
      }
    };

    const load = (force: boolean) => {
      lastFetchRef.current = Date.now();
      requestRouteBuses(canonical, force)
        .then((res) => {
          if (!active || activeKeyRef.current !== canonical) return;
          applyResult(res);
        })
        .catch(() => {
          if (!active || activeKeyRef.current !== canonical) return;
          applyResult({
            ok: false,
            source: "chartr-avls",
            fetchedAt: Date.now(),
            queriedRoutes: canonical.split(","),
            vehicles: [],
            error: "network",
          });
        });
    };

    forceFnRef.current = () => load(true);

    const cached = getCached(busesCache, canonical, CLIENT_BUSES_TTL_MS);
    if (cached) {
      applyResult(cached);
    } else {
      const prev = lastGoodVehicles.get(canonical) ?? [];
      setVehicles(prev);
      setStatus(prev.length > 0 ? "live" : "loading");
      setIsStaleData(false);
      load(false);
    }

    const interval = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      load(false);
    }, POLL_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === "visible" && Date.now() - lastFetchRef.current > VISIBILITY_REFETCH_MS) {
        load(false);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [canonical, enabled]);

  const refresh = useCallback(() => {
    forceFnRef.current?.();
  }, []);

  return { vehicles, status, isStaleData, lastUpdatedAt, refresh };
}
