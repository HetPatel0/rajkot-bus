"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Layers, LocateFixed } from "lucide-react";
import { getMessages, type Lang, type Messages } from "@/lib/i18n";
import { localizeStopName } from "@/lib/stops-gu";
import positronStyleBase from "@/lib/map-styles/positron.json";
import { applyMinimalMapTheme, applyOverlayTheme } from "@/lib/map-theme";

if (typeof window !== "undefined") {
  maplibregl.setWorkerUrl(
    new URL("/maplibre/maplibre-gl-worker.mjs", window.location.origin).href
  );
}

import {
  estimateWalkMinutes,
  formatDistance,
  getMainPattern,
  getRoutesThroughStop,
  haversineMeters,
  type GeoStatus,
  type Itinerary,
  type RouteInfo,
  type Stop,
  type TransitDataset,
  type UserLocation,
} from "@/lib/transit";
import {
  fetchRoadGeometry,
  straightLineCoords,
  type LngLat,
} from "@/lib/routing-geometry";

export type MapSelection =
  | { kind: "none" }
  | { kind: "stop"; stopIdx: number }
  | { kind: "stop-routes"; stopIdx: number }
  | { kind: "route"; route: RouteInfo; direction: number }
  | { kind: "itinerary"; itinerary: Itinerary }
  | { kind: "brts-corridor" };

const STOP_ROUTE_RMTS_PALETTE = [
  "#1d4ed8",
  "#7c3aed",
  "#b45309",
  "#be123c",
  "#0369a1",
  "#4f46e5",
  "#0f766e",
  "#9333ea",
];

type MapStyleKey = "positron" | "liberty";

const DETAILED_STYLE_URLS: Record<"light" | "dark", string> = {
  light: "https://tiles.openfreemap.org/styles/liberty",
  dark: "https://tiles.openfreemap.org/styles/fiord",
};

const OFM_TILE_CACHE_KEY = "rajkot-bus:ofm-tile-url:v1";
const OFM_TILE_TTL_MS = 24 * 60 * 60 * 1000;

function getCachedTileUrl(): string | null {
  try {
    const raw = localStorage.getItem(OFM_TILE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { url?: string; ts?: number };
    return typeof parsed.url === "string" && parsed.url.startsWith("https://")
      ? parsed.url
      : null;
  } catch {
    return null;
  }
}

function getInlineMinimalStyle(tileUrlOverride?: string | null): maplibregl.StyleSpecification {
  const base = positronStyleBase as unknown as maplibregl.StyleSpecification;
  const cachedUrl = tileUrlOverride ?? (typeof window !== "undefined" ? getCachedTileUrl() : null);
  if (!cachedUrl) return base;
  const openmaptiles = base.sources.openmaptiles as maplibregl.VectorSourceSpecification;
  if (openmaptiles.tiles?.[0] === cachedUrl) return base;
  return {
    ...base,
    sources: {
      ...base.sources,
      openmaptiles: {
        ...openmaptiles,
        tiles: [cachedUrl],
      },
    },
  };
}

/**
 * Quietly refresh OpenFreeMap's weekly immutable tile URL at most once per 24h
 * so the inlined style never goes stale while keeping first load at zero extra RTT.
 */
async function refreshOfmTileUrl(force = false): Promise<string | null> {
  try {
    if (!force) {
      const raw = localStorage.getItem(OFM_TILE_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { url?: string; ts?: number };
        if (parsed.ts && Date.now() - parsed.ts < OFM_TILE_TTL_MS && parsed.url) {
          return parsed.url;
        }
      }
    }
    const res = await fetch("https://tiles.openfreemap.org/planet");
    if (!res.ok) return null;
    const data = (await res.json()) as { tiles?: string[] };
    const latest = data.tiles?.[0];
    if (typeof latest === "string" && latest.startsWith("https://")) {
      localStorage.setItem(
        OFM_TILE_CACHE_KEY,
        JSON.stringify({ url: latest, ts: Date.now() })
      );
      return latest;
    }
  } catch {
    // offline or transient failure; keep baked snapshot URL
  }
  return null;
}

const RAJKOT_CENTER: LngLat = [70.7995, 22.299];
// Generous bounds around Rajkot district so MapLibre never fetches far-off tiles
const RAJKOT_BOUNDS: [[number, number], [number, number]] = [
  [70.35, 21.95],
  [71.25, 22.65],
];

interface TransitMapProps {
  dataset: TransitDataset | null;
  selection: MapSelection;
  onSelectStop?: (stop: Stop) => void;
  className?: string;
  theme?: "light" | "dark";
  lang?: Lang;
  /** Registers an instant synchronous theme-paint handler so View Transitions capture the new map frame atomically. */
  themeApplyRef?: React.MutableRefObject<((next: "light" | "dark") => void) | null>;
  userPos?: UserLocation | null;
  geoStatus?: GeoStatus;
  locating?: boolean;
  locateTick?: number;
  onRequestLocation?: () => void;
  onToggleBrtsCorridor?: () => void;
  /** False when kept mounted inside a hidden mobile tab so ResizeObserver skips 0x0 frames. */
  visible?: boolean;
}

type GeoJsonFeature = {
  type: "Feature";
  geometry:
    | { type: "Point"; coordinates: [number, number] }
    | { type: "LineString"; coordinates: LngLat[] };
  properties: Record<string, string | number>;
};

type GeoJsonCollection = {
  type: "FeatureCollection";
  features: GeoJsonFeature[];
};

const EMPTY_FC: GeoJsonCollection = {
  type: "FeatureCollection",
  features: [],
};

function isInRajkotBounds(pos: UserLocation): boolean {
  return (
    pos.lon >= RAJKOT_BOUNDS[0][0] &&
    pos.lon <= RAJKOT_BOUNDS[1][0] &&
    pos.lat >= RAJKOT_BOUNDS[0][1] &&
    pos.lat <= RAJKOT_BOUNDS[1][1]
  );
}

function createPinElement(variant: "start" | "transfer" | "end" | "stop" | "walk"): HTMLDivElement {
  const el = document.createElement("div");
  const size = variant === "stop" ? 14 : variant === "walk" ? 11 : 13;
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.borderRadius = "9999px";
  el.style.border = variant === "walk" ? "2px solid #3f3f3c" : "2.5px solid #ffffff";
  el.style.boxShadow = "0 1px 6px rgba(17,17,16,0.28)";
  el.style.backgroundColor =
    variant === "start" || variant === "stop"
      ? "#0d736d"
      : variant === "transfer"
      ? "#8a4b00"
      : variant === "walk"
      ? "#ffffff"
      : "#111110";
  el.style.cursor = "pointer";
  return el;
}

function createUserLocationElement(): HTMLDivElement {
  const wrap = document.createElement("div");
  wrap.style.position = "relative";
  wrap.style.width = "18px";
  wrap.style.height = "18px";
  wrap.style.display = "flex";
  wrap.style.alignItems = "center";
  wrap.style.justifyContent = "center";

  const halo = document.createElement("div");
  halo.style.position = "absolute";
  halo.style.inset = "0";
  halo.style.borderRadius = "9999px";
  halo.style.backgroundColor = "rgba(29, 78, 216, 0.22)";

  const dot = document.createElement("div");
  dot.style.position = "relative";
  dot.style.width = "11px";
  dot.style.height = "11px";
  dot.style.borderRadius = "9999px";
  dot.style.backgroundColor = "#1d4ed8";
  dot.style.border = "2px solid #ffffff";
  dot.style.boxShadow = "0 1px 5px rgba(17,17,16,0.32)";

  wrap.appendChild(halo);
  wrap.appendChild(dot);
  return wrap;
}

function buildPopupNode(opts: {
  title: string;
  label?: string;
  subtitle?: string;
  stop?: Stop;
  viewDeparturesLabel?: string;
  onViewDepartures?: (stop: Stop) => void;
}): HTMLElement {
  const root = document.createElement("div");
  root.style.lineHeight = "1.3";

  const heading = document.createElement("div");
  heading.style.color = "var(--fg-ink)";
  if (opts.label) {
    const strong = document.createElement("strong");
    strong.textContent = `${opts.label} `;
    heading.appendChild(strong);
    heading.appendChild(document.createTextNode(opts.title));
  } else {
    heading.style.fontWeight = "600";
    heading.textContent = opts.title;
  }
  root.appendChild(heading);

  if (opts.subtitle) {
    const sub = document.createElement("div");
    sub.style.fontSize = "11px";
    sub.style.color = "var(--fg-muted)";
    sub.style.marginTop = "2px";
    sub.style.fontVariantNumeric = "tabular-nums";
    sub.textContent = opts.subtitle;
    root.appendChild(sub);
  }

  if (opts.stop && opts.viewDeparturesLabel && opts.onViewDepartures) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = `${opts.viewDeparturesLabel} →`;
    btn.style.marginTop = "6px";
    btn.style.display = "inline-flex";
    btn.style.alignItems = "center";
    btn.style.minHeight = "28px";
    btn.style.fontSize = "12px";
    btn.style.fontWeight = "600";
    btn.style.color = "var(--accent-brts-text)";
    btn.style.background = "transparent";
    btn.style.border = "0";
    btn.style.padding = "4px 0";
    btn.style.cursor = "pointer";
    const targetStop = opts.stop;
    const handler = opts.onViewDepartures;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      handler(targetStop);
    });
    root.appendChild(btn);
  }

  return root;
}

function formatWalkSubtitle(
  stop: Stop,
  userPos: UserLocation | null | undefined,
  mt: Messages["map"],
  lang: Lang
): string | null {
  if (!userPos) return null;
  const dist = haversineMeters(userPos.lat, userPos.lon, stop.lat, stop.lon);
  if (dist > 25000) return null;
  return mt.walkToStopPopup(estimateWalkMinutes(dist), formatDistance(dist, lang));
}

function buildStopsGeo(dataset: TransitDataset): GeoJsonCollection {
  return {
    type: "FeatureCollection",
    features: dataset.stops.map((s) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [s.lon, s.lat] },
      properties: {
        idx: s.idx,
        name: s.name,
        nameGu: s.nameGu,
        trips: s.trips,
        major: s.trips >= 300 ? 1 : 0,
      },
    })),
  };
}

export function TransitMap({
  dataset,
  selection,
  onSelectStop,
  className = "h-full w-full",
  theme = "light",
  lang = "en",
  themeApplyRef,
  userPos = null,
  geoStatus = { kind: "none" },
  locating = false,
  locateTick = 0,
  onRequestLocation,
  onToggleBrtsCorridor,
  visible = true,
}: TransitMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const userPopupRef = useRef<maplibregl.Popup | null>(null);
  const activePopupRef = useRef<maplibregl.Popup | null>(null);
  const popupRenderersRef = useRef<
    Array<{
      popup: maplibregl.Popup;
      usesUserPos: boolean;
      render: (m: Messages["map"], l: Lang, uPos: UserLocation | null) => HTMLElement;
    }>
  >([]);
  const onSelectStopRef = useRef(onSelectStop);
  onSelectStopRef.current = onSelectStop;
  const datasetRef = useRef(dataset);
  datasetRef.current = dataset;
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const langRef = useRef(lang);
  langRef.current = lang;
  const prevLangRef = useRef<Lang>(lang);
  const userPosRef = useRef<UserLocation | null>(userPos);
  userPosRef.current = userPos;
  const mapReadyRef = useRef(false);
  const appliedStyleModeRef = useRef<MapStyleKey>("positron");
  const appliedDetailedThemeRef = useRef<"light" | "dark" | null>(null);
  const hadSelectionRef = useRef(false);
  const selfHealedTileRef = useRef(false);
  const lastLocateTickRef = useRef(locateTick);
  const allStopsGeoRef = useRef<GeoJsonCollection>(EMPTY_FC);
  const allStopsDatasetRef = useRef<TransitDataset | null>(null);

  const [styleKey, setStyleKey] = useState<MapStyleKey>("positron");
  const [mapReady, setMapReady] = useState(false);
  const [snappedStatus, setSnappedStatus] = useState<"idle" | "snapping" | "road" | "direct">("idle");
  const [webglErrorKind, setWebglErrorKind] = useState<"webgl" | "generic" | null>(null);
  const [locateClickedHere, setLocateClickedHere] = useState(false);
  const t = getMessages(lang).map;

  function installLayers(map: maplibregl.Map) {
    const isDark = themeRef.current === "dark";
    const stroke = isDark ? "#111110" : "#ffffff";
    const labelColor = isDark ? "#e6e6e0" : "#1f2937";

    if (!map.getSource("all-stops")) {
      map.addSource("all-stops", {
        type: "geojson",
        data: allStopsGeoRef.current,
      });
    }

    if (!map.getLayer("all-stops-minor")) {
      map.addLayer({
        id: "all-stops-minor",
        type: "circle",
        source: "all-stops",
        filter: ["==", ["get", "major"], 0],
        minzoom: 12.2,
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 12.2, 2.2, 16, 5],
          "circle-color": isDark ? "#9e9e96" : "#6b7280",
          "circle-opacity": ["interpolate", ["linear"], ["zoom"], 12.2, 0.35, 14, 0.72],
          "circle-stroke-color": stroke,
          "circle-stroke-width": 1.1,
        },
      });
    }

    if (!map.getLayer("all-stops-major")) {
      map.addLayer({
        id: "all-stops-major",
        type: "circle",
        source: "all-stops",
        filter: ["==", ["get", "major"], 1],
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 10.5, 3, 15, 5.5],
          "circle-color": isDark ? "#14b8a6" : "#0d736d",
          "circle-opacity": 0.9,
          "circle-stroke-color": stroke,
          "circle-stroke-width": 1.5,
        },
      });
    }

    if (!map.getLayer("all-stops-labels")) {
      map.addLayer({
        id: "all-stops-labels",
        type: "symbol",
        source: "all-stops",
        filter: ["==", ["get", "major"], 1],
        minzoom: 13.4,
        layout: {
          "text-field": langRef.current === "gu" ? ["get", "nameGu"] : ["get", "name"],
          "text-size": 11,
          "text-offset": [0, 1.15],
          "text-anchor": "top",
          "text-max-width": 10,
        },
        paint: {
          "text-color": labelColor,
          "text-halo-color": stroke,
          "text-halo-width": 1.5,
        },
      });
    }

    if (!map.getSource("route-legs")) {
      map.addSource("route-legs", { type: "geojson", data: EMPTY_FC });
    }

    if (!map.getSource("walk-legs")) {
      map.addSource("walk-legs", { type: "geojson", data: EMPTY_FC });
    }

    if (!map.getLayer("walk-legs-line")) {
      map.addLayer({
        id: "walk-legs-line",
        type: "line",
        source: "walk-legs",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": isDark ? "#cfcfc8" : "#3f3f3c",
          "line-width": 3,
          "line-dasharray": [1.4, 1.4],
          "line-opacity": 0.9,
        },
      });
    }

    if (!map.getLayer("route-legs-casing")) {
      map.addLayer({
        id: "route-legs-casing",
        type: "line",
        source: "route-legs",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": stroke,
          "line-width": 8,
          "line-opacity": 0.92,
        },
      });
    }

    if (!map.getLayer("route-legs-line")) {
      map.addLayer({
        id: "route-legs-line",
        type: "line",
        source: "route-legs",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": [
            "match",
            ["get", "role"],
            "b1",
            isDark ? "#14b8a6" : "#0d736d",
            "b2",
            isDark ? "#38bdf8" : "#0369a1",
            ["get", "color"],
          ],
          "line-width": 4.2,
          "line-opacity": 0.95,
        },
      });
    }

    if (!map.getSource("route-stops")) {
      map.addSource("route-stops", { type: "geojson", data: EMPTY_FC });
    }

    if (!map.getLayer("route-stops-circle")) {
      map.addLayer({
        id: "route-stops-circle",
        type: "circle",
        source: "route-stops",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 2.8, 15, 4.5],
          "circle-color": stroke,
          "circle-stroke-color": [
            "match",
            ["get", "role"],
            "b1",
            isDark ? "#14b8a6" : "#0d736d",
            "b2",
            isDark ? "#38bdf8" : "#0369a1",
            ["get", "color"],
          ],
          "circle-stroke-width": 2,
        },
      });
    }
  }

  // Initialize MapLibre GL immediately (without waiting for transit-data.json!)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialTheme: "light" | "dark" =
      document.documentElement.classList.contains("dark") ? "dark" : themeRef.current;
    themeRef.current = initialTheme;
    appliedStyleModeRef.current = "positron";
    appliedDetailedThemeRef.current = null;

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: getInlineMinimalStyle(),
        center: RAJKOT_CENTER,
        zoom: 12.1,
        minZoom: 9.5,
        maxZoom: 17,
        maxBounds: RAJKOT_BOUNDS,
        renderWorldCopies: false,
        fadeDuration: 0,
        crossSourceCollisions: false,
        refreshExpiredTiles: false,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setWebglErrorKind(msg.toLowerCase().includes("webgl") ? "webgl" : "generic");
      return;
    }

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");

    const hoverPopup = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 10,
    });

    const handleStopEnter = (e: maplibregl.MapLayerMouseEvent) => {
      const f = e.features?.[0];
      if (!f || f.geometry.type !== "Point") return;
      map.getCanvas().style.cursor = "pointer";
      const [lng, lat] = f.geometry.coordinates as [number, number];
      const name = String(f.properties?.name ?? "");
      const trips = Number(f.properties?.trips ?? 0);
      const currentLang = langRef.current;
      const mt = getMessages(currentLang).map;
      hoverPopup
        .setLngLat([lng, lat])
        .setDOMContent(
          buildPopupNode({
            title: localizeStopName(name, currentLang),
            subtitle: trips ? mt.busesPerDay(trips.toLocaleString()) : undefined,
          })
        )
        .addTo(map);
    };

    const handleStopLeave = () => {
      map.getCanvas().style.cursor = "";
      hoverPopup.remove();
    };

    const handleStopClick = (e: maplibregl.MapLayerMouseEvent) => {
      const idx = Number(e.features?.[0]?.properties?.idx);
      const s = datasetRef.current?.stops[idx];
      if (s) onSelectStopRef.current?.(s);
    };

    map.on("style.load", () => {
      installLayers(map);
      if (appliedStyleModeRef.current === "positron") {
        applyMinimalMapTheme(map, themeRef.current);
      } else {
        applyOverlayTheme(map, themeRef.current);
      }
      mapReadyRef.current = true;
      setMapReady(true);
    });

    // Self-heal once if an old weekly OpenFreeMap snapshot ever returns 404
    map.on("error", (ev) => {
      const status = (ev.error as { status?: number } | undefined)?.status;
      if (status === 404 && !selfHealedTileRef.current) {
        selfHealedTileRef.current = true;
        refreshOfmTileUrl(true).then((latest) => {
          if (latest && mapRef.current) {
            mapReadyRef.current = false;
            setMapReady(false);
            mapRef.current.setStyle(getInlineMinimalStyle(latest));
          }
        });
      }
    });

    for (const layerId of ["all-stops-major", "all-stops-minor", "route-stops-circle"]) {
      map.on("mouseenter", layerId, handleStopEnter);
      map.on("mouseleave", layerId, handleStopLeave);
      map.on("click", layerId, handleStopClick);
    }

    let resizeRaf: number | null = null;
    const resizeEl = containerRef.current;
    const resizeObserver = new ResizeObserver(() => {
      if (!resizeEl || resizeEl.clientWidth === 0 || resizeEl.clientHeight === 0) return;
      if (resizeRaf !== null) return;
      resizeRaf = window.requestAnimationFrame(() => {
        resizeRaf = null;
        if (resizeEl.clientWidth > 0 && resizeEl.clientHeight > 0) {
          map.resize();
        }
      });
    });
    resizeObserver.observe(resizeEl);

    mapRef.current = map;

    // Non-blocking background check for newer weekly OpenFreeMap tile snapshot
    refreshOfmTileUrl(false);

    return () => {
      if (resizeRaf !== null) window.cancelAnimationFrame(resizeRaf);
      resizeObserver.disconnect();
      hoverPopup.remove();
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      userPopupRef.current?.remove();
      userPopupRef.current = null;
      activePopupRef.current?.remove();
      popupRenderersRef.current = [];
      map.remove();
      mapRef.current = null;
      mapReadyRef.current = false;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Resize cleanly when a kept-mounted mobile map tab becomes visible again
  useEffect(() => {
    if (!visible || !mapRef.current) return;
    const raf = window.requestAnimationFrame(() => {
      mapRef.current?.resize();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [visible]);

  // Push stop dots into the already-mounted map the instant transit-data.json arrives
  useEffect(() => {
    const map = mapRef.current;
    if (!dataset || !map || !mapReady) return;
    if (allStopsDatasetRef.current !== dataset) {
      allStopsDatasetRef.current = dataset;
      allStopsGeoRef.current = buildStopsGeo(dataset);
    }
    const src = map.getSource("all-stops") as maplibregl.GeoJSONSource | undefined;
    src?.setData(allStopsGeoRef.current);
  }, [dataset, mapReady]);

  // Keep major-hub map labels synced with the active UI language
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getLayer("all-stops-labels")) return;
    map.setLayoutProperty(
      "all-stops-labels",
      "text-field",
      lang === "gu" ? ["get", "nameGu"] : ["get", "name"]
    );
  }, [lang, mapReady]);

  // Register synchronous theme-paint handler for atomic View Transition snapshots
  useEffect(() => {
    if (!themeApplyRef) return;
    themeApplyRef.current = (next: "light" | "dark") => {
      const map = mapRef.current;
      themeRef.current = next;
      if (!map || appliedStyleModeRef.current !== "positron") return;
      applyMinimalMapTheme(map, next);
      map.triggerRepaint();
    };
    return () => {
      themeApplyRef.current = null;
    };
  }, [themeApplyRef]);

  // Instant zero-reload paint swap for theme toggles in Minimal mode;
  // only call setStyle when switching Minimal <-> Detailed (or Detailed light <-> dark).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (styleKey === "positron") {
      if (appliedStyleModeRef.current !== "positron") {
        appliedStyleModeRef.current = "positron";
        appliedDetailedThemeRef.current = null;
        mapReadyRef.current = false;
        setMapReady(false);
        map.setStyle(getInlineMinimalStyle());
        return;
      }
      if (mapReadyRef.current) {
        applyMinimalMapTheme(map, theme);
      }
      return;
    }

    // Detailed mode uses remote Liberty/Fiord styles
    if (appliedStyleModeRef.current !== "liberty" || appliedDetailedThemeRef.current !== theme) {
      appliedStyleModeRef.current = "liberty";
      appliedDetailedThemeRef.current = theme;
      mapReadyRef.current = false;
      setMapReady(false);
      map.setStyle(DETAILED_STYLE_URLS[theme]);
    }
  }, [styleKey, theme]);

  // Refresh active/attached popup copy when language or (only for distance-aware popups) user location changes
  useEffect(() => {
    const langChanged = prevLangRef.current !== lang;
    prevLangRef.current = lang;
    const mt = getMessages(lang).map;
    for (const entry of popupRenderersRef.current) {
      if (langChanged || entry.usesUserPos) {
        entry.popup.setDOMContent(entry.render(mt, lang, userPos));
      }
    }
    if (langChanged && userPopupRef.current) {
      userPopupRef.current.setText(mt.youAreHere);
    }
  }, [lang, userPos]);

  // Render user location marker inside Rajkot bounds and fly when user explicitly clicks "My location"
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    userMarkerRef.current?.remove();
    userMarkerRef.current = null;
    userPopupRef.current?.remove();
    userPopupRef.current = null;

    if (!userPos || !isInRajkotBounds(userPos)) return;

    const popup = new maplibregl.Popup({ offset: 12, closeButton: false }).setText(
      getMessages(langRef.current).map.youAreHere
    );
    const marker = new maplibregl.Marker({ element: createUserLocationElement() })
      .setLngLat([userPos.lon, userPos.lat])
      .setPopup(popup)
      .addTo(map);
    userMarkerRef.current = marker;
    userPopupRef.current = popup;

    if (locateTick > lastLocateTickRef.current) {
      lastLocateTickRef.current = locateTick;
      map.flyTo({
        center: [userPos.lon, userPos.lat],
        zoom: Math.max(map.getZoom(), 14.6),
        duration: 550,
      });
    }
  }, [userPos, locateTick, mapReady]);

  // Render active selection (stop / route / itinerary) + async OSRM road snapping
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const abortCtrl = new AbortController();
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    activePopupRef.current?.remove();
    activePopupRef.current = null;
    popupRenderersRef.current = [];

    const lineSrc = map.getSource("route-legs") as maplibregl.GeoJSONSource | undefined;
    const walkSrc = map.getSource("walk-legs") as maplibregl.GeoJSONSource | undefined;
    const stopSrc = map.getSource("route-stops") as maplibregl.GeoJSONSource | undefined;
    if (!lineSrc || !stopSrc) return;

    const clearOverlay = () => {
      lineSrc.setData(EMPTY_FC);
      walkSrc?.setData(EMPTY_FC);
      stopSrc.setData(EMPTY_FC);
      setSnappedStatus("idle");
    };

    const jumpToStop = (stop: Stop) => onSelectStopRef.current?.(stop);

    if (selection.kind === "none" || !dataset) {
      clearOverlay();
      // Only fly back to center when resetting from a prior selection — never on initial boot!
      if (hadSelectionRef.current && selection.kind === "none") {
        hadSelectionRef.current = false;
        map.flyTo({ center: RAJKOT_CENTER, zoom: 12.1, duration: 450 });
      }
      return () => abortCtrl.abort();
    }

    hadSelectionRef.current = true;

    if (selection.kind === "stop") {
      clearOverlay();
      const s = dataset.stops[selection.stopIdx];
      if (!s) return;

      const marker = new maplibregl.Marker({ element: createPinElement("stop") })
        .setLngLat([s.lon, s.lat])
        .addTo(map);
      markersRef.current.push(marker);

      const renderStopNode = (mt: Messages["map"], l: Lang, uPos: UserLocation | null) => {
        const walkLine = formatWalkSubtitle(s, uPos, mt, l);
        const base = mt.busesPerDay(s.trips.toLocaleString());
        return buildPopupNode({
          title: localizeStopName(s.name, l),
          subtitle: walkLine ? `${base} · ${walkLine}` : base,
          stop: s,
          viewDeparturesLabel: mt.viewDepartures,
          onViewDepartures: jumpToStop,
        });
      };
      const popup = new maplibregl.Popup({ offset: 14, closeButton: false })
        .setLngLat([s.lon, s.lat])
        .setDOMContent(
          renderStopNode(getMessages(langRef.current).map, langRef.current, userPosRef.current)
        )
        .addTo(map);
      popupRenderersRef.current.push({ popup, usesUserPos: true, render: renderStopNode });
      activePopupRef.current = popup;

      map.flyTo({ center: [s.lon, s.lat], zoom: 14.8, duration: 550 });
      return () => abortCtrl.abort();
    }

    const fitCoords = (coordsList: LngLat[]) => {
      if (!coordsList.length) return;
      const bounds = new maplibregl.LngLatBounds(coordsList[0], coordsList[0]);
      for (const c of coordsList) bounds.extend(c);
      const isNarrow = window.innerWidth < 640;
      map.fitBounds(bounds, {
        padding: isNarrow
          ? { top: 68, bottom: 52, left: 28, right: 28 }
          : { top: 56, bottom: 56, left: 48, right: 48 },
        maxZoom: 15,
        duration: 500,
      });
    };

    if (selection.kind === "stop-routes") {
      walkSrc?.setData(EMPTY_FC);
      const anchor = dataset.stops[selection.stopIdx];
      if (!anchor) {
        clearOverlay();
        return () => abortCtrl.abort();
      }
      const routeEntries = getRoutesThroughStop(dataset, selection.stopIdx);
      if (!routeEntries.length) {
        clearOverlay();
        return () => abortCtrl.abort();
      }

      const entries = routeEntries.map((entry, idx) => {
        const color =
          entry.route.type === "BRTS"
            ? "#0d736d"
            : STOP_ROUTE_RMTS_PALETTE[idx % STOP_ROUTE_RMTS_PALETTE.length];
        const stops = entry.pattern.s.map((sIdx) => dataset.stops[sIdx]);
        return { ...entry, color, stops };
      });

      const setLines = (coordsList: LngLat[][]) => {
        lineSrc.setData({
          type: "FeatureCollection",
          features: entries.map((entry, i) => ({
            type: "Feature",
            geometry: { type: "LineString", coordinates: coordsList[i] },
            properties: { color: entry.color, route: entry.route.short },
          })),
        });
      };

      const seenStops = new Set<number>([anchor.idx]);
      const stopFeatures: GeoJsonFeature[] = [];
      for (const entry of entries) {
        for (const s of entry.stops) {
          if (seenStops.has(s.idx)) continue;
          seenStops.add(s.idx);
          stopFeatures.push({
            type: "Feature",
            geometry: { type: "Point", coordinates: [s.lon, s.lat] },
            properties: {
              idx: s.idx,
              name: s.name,
              trips: s.trips,
              color: entry.color,
            },
          });
        }
      }
      stopSrc.setData({ type: "FeatureCollection", features: stopFeatures });

      const anchorMarker = new maplibregl.Marker({ element: createPinElement("stop") })
        .setLngLat([anchor.lon, anchor.lat])
        .addTo(map);
      markersRef.current.push(anchorMarker);

      const renderAnchor = (mt: Messages["map"], l: Lang, uPos: UserLocation | null) => {
        const walkLine = formatWalkSubtitle(anchor, uPos, mt, l);
        const routeSummary = mt.stopRoutesLegend(entries.length);
        return buildPopupNode({
          title: localizeStopName(anchor.name, l),
          subtitle: walkLine ? `${routeSummary} · ${walkLine}` : routeSummary,
          stop: anchor,
          viewDeparturesLabel: mt.viewDepartures,
          onViewDepartures: jumpToStop,
        });
      };
      const anchorPopup = new maplibregl.Popup({ offset: 14, closeButton: false })
        .setLngLat([anchor.lon, anchor.lat])
        .setDOMContent(
          renderAnchor(getMessages(langRef.current).map, langRef.current, userPosRef.current)
        )
        .addTo(map);
      popupRenderersRef.current.push({
        popup: anchorPopup,
        usesUserPos: true,
        render: renderAnchor,
      });
      activePopupRef.current = anchorPopup;

      const fallbackCoords = entries.map((e) => straightLineCoords(e.stops));
      setLines(fallbackCoords);
      fitCoords(fallbackCoords.flat());

      // Road-snap small sets via OSRM; keep large hubs (>6 routes) direct-line to avoid flooding OSRM
      if (entries.length <= 6) {
        setSnappedStatus("snapping");
        Promise.all(
          entries.map((entry) =>
            fetchRoadGeometry(
              `route:${entry.route.id}:${entry.direction}:${entry.pattern.s.length}`,
              entry.stops,
              abortCtrl.signal
            )
          )
        ).then((snapped) => {
          if (abortCtrl.signal.aborted) return;
          setLines(snapped);
          const didSnap = snapped.some((c, i) => c.length > entries[i].stops.length);
          setSnappedStatus(didSnap ? "road" : "direct");
        });
      } else {
        setSnappedStatus("direct");
      }

      return () => abortCtrl.abort();
    }

    if (selection.kind === "brts-corridor") {
      walkSrc?.setData(EMPTY_FC);
      const brtsRoutes = dataset.routes.filter((r) => r.type === "BRTS");
      const entries = brtsRoutes
        .map((route) => {
          const pat = getMainPattern(dataset, route, 0);
          if (!pat) return null;
          const role = route.short.toLowerCase() === "b2" ? "b2" : "b1";
          const color = role === "b2" ? "#0369a1" : "#0d736d";
          const stops = pat.s.map((idx) => dataset.stops[idx]);
          return { route, pat, role, color, stops };
        })
        .filter((e): e is NonNullable<typeof e> => e !== null);

      if (!entries.length) {
        clearOverlay();
        return;
      }

      const setCorridorLines = (coordsList: LngLat[][]) => {
        lineSrc.setData({
          type: "FeatureCollection",
          features: entries.map((entry, i) => ({
            type: "Feature",
            geometry: { type: "LineString", coordinates: coordsList[i] },
            properties: { color: entry.color, role: entry.role, route: entry.route.short },
          })),
        });
      };

      // Deduplicate all unique BRTS stops across B1 & B2 (49 unique stops)
      const seenStops = new Set<number>();
      const uniqueStopFeatures: GeoJsonFeature[] = [];
      for (const entry of entries) {
        for (const s of entry.stops) {
          if (seenStops.has(s.idx)) continue;
          seenStops.add(s.idx);
          uniqueStopFeatures.push({
            type: "Feature",
            geometry: { type: "Point", coordinates: [s.lon, s.lat] },
            properties: {
              idx: s.idx,
              name: s.name,
              trips: s.trips,
              color: entry.color,
              role: entry.role,
            },
          });
        }
      }
      stopSrc.setData({ type: "FeatureCollection", features: uniqueStopFeatures });

      const fallbackCoords = entries.map((entry) => straightLineCoords(entry.stops));
      setCorridorLines(fallbackCoords);
      fitCoords(fallbackCoords.flat());
      setSnappedStatus("snapping");

      Promise.all(
        entries.map((entry) =>
          fetchRoadGeometry(
            `route:${entry.route.id}:0:${entry.pat.s.length}`,
            entry.stops,
            abortCtrl.signal
          )
        )
      ).then((snapped) => {
        if (abortCtrl.signal.aborted) return;
        setCorridorLines(snapped);
        const didSnap = snapped.some((c, i) => c.length > entries[i].stops.length);
        setSnappedStatus(didSnap ? "road" : "direct");
      });

      return () => abortCtrl.abort();
    }

    if (selection.kind === "route") {
      walkSrc?.setData(EMPTY_FC);
      const pat = getMainPattern(dataset, selection.route, selection.direction);
      if (!pat) {
        clearOverlay();
        return;
      }
      const color = selection.route.type === "BRTS" ? "#0d736d" : "#1d4ed8";
      const stops = pat.s.map((idx) => dataset.stops[idx]);

      const setLines = (coords: LngLat[]) => {
        lineSrc.setData({
          type: "FeatureCollection",
          features: [
            {
              type: "Feature",
              geometry: { type: "LineString", coordinates: coords },
              properties: { color },
            },
          ],
        });
      };

      stopSrc.setData({
        type: "FeatureCollection",
        features: stops.slice(1, -1).map((s) => ({
          type: "Feature",
          geometry: { type: "Point", coordinates: [s.lon, s.lat] },
          properties: { idx: s.idx, name: s.name, trips: s.trips, color },
        })),
      });

      const start = stops[0];
      const end = stops[stops.length - 1];
      const mt = getMessages(langRef.current).map;
      const curLang = langRef.current;
      const curUser = userPosRef.current;
      const renderStart = (m: Messages["map"], l: Lang, uPos: UserLocation | null) =>
        buildPopupNode({
          label: m.startLabel,
          title: localizeStopName(start.name, l),
          subtitle: formatWalkSubtitle(start, uPos, m, l) ?? undefined,
          stop: start,
          viewDeparturesLabel: m.viewDepartures,
          onViewDepartures: jumpToStop,
        });
      const renderEnd = (m: Messages["map"], l: Lang) =>
        buildPopupNode({
          label: m.endLabel,
          title: localizeStopName(end.name, l),
          stop: end,
          viewDeparturesLabel: m.viewDepartures,
          onViewDepartures: jumpToStop,
        });
      const startPopup = new maplibregl.Popup({ offset: 12 }).setDOMContent(
        renderStart(mt, curLang, curUser)
      );
      const endPopup = new maplibregl.Popup({ offset: 12 }).setDOMContent(
        renderEnd(mt, curLang)
      );
      popupRenderersRef.current.push(
        { popup: startPopup, usesUserPos: true, render: renderStart },
        { popup: endPopup, usesUserPos: false, render: renderEnd }
      );
      markersRef.current.push(
        new maplibregl.Marker({ element: createPinElement("start") })
          .setLngLat([start.lon, start.lat])
          .setPopup(startPopup)
          .addTo(map),
        new maplibregl.Marker({ element: createPinElement("end") })
          .setLngLat([end.lon, end.lat])
          .setPopup(endPopup)
          .addTo(map)
      );

      const fallback = straightLineCoords(stops);
      setLines(fallback);
      fitCoords(fallback);
      setSnappedStatus("snapping");

      fetchRoadGeometry(`route:${selection.route.id}:${selection.direction}:${pat.s.length}`, stops, abortCtrl.signal).then(
        (coords) => {
          if (abortCtrl.signal.aborted) return;
          setLines(coords);
          setSnappedStatus(coords.length > stops.length ? "road" : "direct");
        }
      );

      return () => abortCtrl.abort();
    }

    if (selection.kind === "itinerary") {
      const { itinerary } = selection;
      const legStops = itinerary.legs.map((leg) => leg.stopIndices.map((idx) => dataset.stops[idx]));
      const legColors = itinerary.legs.map((leg) => (leg.route.type === "BRTS" ? "#0d736d" : "#1d4ed8"));

      const walkFeatures: GeoJsonFeature[] = [];
      const walkBounds: LngLat[] = [];
      if (itinerary.walkFrom) {
        const wFrom = dataset.stops[itinerary.walkFrom.fromStopIdx];
        const wTo = dataset.stops[itinerary.walkFrom.toStopIdx];
        if (wFrom && wTo) {
          walkFeatures.push({
            type: "Feature",
            geometry: {
              type: "LineString",
              coordinates: [
                [wFrom.lon, wFrom.lat],
                [wTo.lon, wTo.lat],
              ],
            },
            properties: {},
          });
          walkBounds.push([wFrom.lon, wFrom.lat], [wTo.lon, wTo.lat]);
          const wf = itinerary.walkFrom;
          const renderWalkFrom = (m: Messages["map"], l: Lang) =>
            buildPopupNode({
              title: localizeStopName(wFrom.name, l),
              subtitle: m.walkToBoardPopup(
                wf.minutes,
                formatDistance(wf.meters, l),
                localizeStopName(wTo.name, l)
              ),
              stop: wFrom,
              viewDeparturesLabel: m.viewDepartures,
              onViewDepartures: jumpToStop,
            });
          const walkPopup = new maplibregl.Popup({ offset: 10 }).setDOMContent(
            renderWalkFrom(getMessages(langRef.current).map, langRef.current)
          );
          popupRenderersRef.current.push({ popup: walkPopup, usesUserPos: false, render: renderWalkFrom });
          markersRef.current.push(
            new maplibregl.Marker({ element: createPinElement("walk") })
              .setLngLat([wFrom.lon, wFrom.lat])
              .setPopup(walkPopup)
              .addTo(map)
          );
        }
      }
      if (itinerary.walkTo) {
        const wFrom = dataset.stops[itinerary.walkTo.fromStopIdx];
        const wTo = dataset.stops[itinerary.walkTo.toStopIdx];
        if (wFrom && wTo) {
          walkFeatures.push({
            type: "Feature",
            geometry: {
              type: "LineString",
              coordinates: [
                [wFrom.lon, wFrom.lat],
                [wTo.lon, wTo.lat],
              ],
            },
            properties: {},
          });
          walkBounds.push([wFrom.lon, wFrom.lat], [wTo.lon, wTo.lat]);
          const renderWalkEnd = (m: Messages["map"], l: Lang) =>
            buildPopupNode({
              label: m.endLabel,
              title: localizeStopName(wTo.name, l),
              stop: wTo,
              viewDeparturesLabel: m.viewDepartures,
              onViewDepartures: jumpToStop,
            });
          const walkEndPopup = new maplibregl.Popup({ offset: 10 }).setDOMContent(
            renderWalkEnd(getMessages(langRef.current).map, langRef.current)
          );
          popupRenderersRef.current.push({ popup: walkEndPopup, usesUserPos: false, render: renderWalkEnd });
          markersRef.current.push(
            new maplibregl.Marker({ element: createPinElement("walk") })
              .setLngLat([wTo.lon, wTo.lat])
              .setPopup(walkEndPopup)
              .addTo(map)
          );
        }
      }
      walkSrc?.setData({ type: "FeatureCollection", features: walkFeatures });

      const updateLegs = (coordsPerLeg: LngLat[][]) => {
        lineSrc.setData({
          type: "FeatureCollection",
          features: coordsPerLeg.map((coords, i) => ({
            type: "Feature",
            geometry: { type: "LineString", coordinates: coords },
            properties: { color: legColors[i] },
          })),
        });
      };

      const midStopFeatures: GeoJsonFeature[] = [];
      legStops.forEach((stops, i) => {
        stops.slice(1, -1).forEach((s) => {
          midStopFeatures.push({
            type: "Feature",
            geometry: { type: "Point", coordinates: [s.lon, s.lat] },
            properties: { idx: s.idx, name: s.name, trips: s.trips, color: legColors[i] },
          });
        });
      });
      stopSrc.setData({ type: "FeatureCollection", features: midStopFeatures });

      const start = legStops[0][0];
      const lastArr = legStops[legStops.length - 1];
      const end = lastArr[lastArr.length - 1];

      const mt = getMessages(langRef.current).map;
      const curLang = langRef.current;
      const curUser = userPosRef.current;
      const renderBoard = (m: Messages["map"], l: Lang, uPos: UserLocation | null) =>
        buildPopupNode({
          label: m.boardLabel,
          title: localizeStopName(start.name, l),
          subtitle: formatWalkSubtitle(start, uPos, m, l) ?? undefined,
          stop: start,
          viewDeparturesLabel: m.viewDepartures,
          onViewDepartures: jumpToStop,
        });
      const renderAlight = (m: Messages["map"], l: Lang) =>
        buildPopupNode({
          label: m.alightLabel,
          title: localizeStopName(end.name, l),
          stop: end,
          viewDeparturesLabel: m.viewDepartures,
          onViewDepartures: jumpToStop,
        });
      const boardPopup = new maplibregl.Popup({ offset: 12 }).setDOMContent(
        renderBoard(mt, curLang, curUser)
      );
      const alightPopup = new maplibregl.Popup({ offset: 12 }).setDOMContent(
        renderAlight(mt, curLang)
      );
      popupRenderersRef.current.push(
        { popup: boardPopup, usesUserPos: true, render: renderBoard },
        { popup: alightPopup, usesUserPos: false, render: renderAlight }
      );

      markersRef.current.push(
        new maplibregl.Marker({ element: createPinElement("start") })
          .setLngLat([start.lon, start.lat])
          .setPopup(boardPopup)
          .addTo(map),
        new maplibregl.Marker({ element: createPinElement("end") })
          .setLngLat([end.lon, end.lat])
          .setPopup(alightPopup)
          .addTo(map)
      );

      for (let i = 0; i < itinerary.legs.length - 1; i++) {
        const prevLeg = itinerary.legs[i];
        const nextLeg = itinerary.legs[i + 1];
        const xfer = dataset.stops[prevLeg.toStopIdx];
        if (!xfer) continue;
        const waitAtStop = nextLeg.depMin - prevLeg.arrMin;
        const renderXfer = (m: Messages["map"], l: Lang) =>
          buildPopupNode({
            label: m.transferLabel,
            title: localizeStopName(xfer.name, l),
            subtitle: m.waitApprox(waitAtStop),
            stop: xfer,
            viewDeparturesLabel: m.viewDepartures,
            onViewDepartures: jumpToStop,
          });
        const xferPopup = new maplibregl.Popup({ offset: 12 }).setDOMContent(
          renderXfer(mt, curLang)
        );
        popupRenderersRef.current.push({ popup: xferPopup, usesUserPos: false, render: renderXfer });
        markersRef.current.push(
          new maplibregl.Marker({ element: createPinElement("transfer") })
            .setLngLat([xfer.lon, xfer.lat])
            .setPopup(xferPopup)
            .addTo(map)
        );
      }

      const fallbackLegs = legStops.map((s) => straightLineCoords(s));
      updateLegs(fallbackLegs);
      fitCoords([...fallbackLegs.flat(), ...walkBounds]);
      setSnappedStatus("snapping");

      Promise.all(
        itinerary.legs.map((leg, i) =>
          fetchRoadGeometry(
            `leg:${leg.route.id}:${leg.fromStopIdx}-${leg.toStopIdx}:${leg.stopIndices.length}`,
            legStops[i],
            abortCtrl.signal
          )
        )
      ).then((snappedLegs) => {
        if (abortCtrl.signal.aborted) return;
        updateLegs(snappedLegs);
        const didSnap = snappedLegs.some((c, i) => c.length > legStops[i].length);
        setSnappedStatus(didSnap ? "road" : "direct");
      });

      return () => abortCtrl.abort();
    }
  }, [dataset, selection, mapReady]);

  if (webglErrorKind) {
    return (
      <div className={`flex items-center justify-center bg-surface-subtle p-6 text-center text-sm text-muted ${className}`}>
        {webglErrorKind === "webgl" ? t.webglDisabled : t.initError}
      </div>
    );
  }

  return (
    <div className={`map-loading-grid relative overflow-hidden ${className}`}>
      <div ref={containerRef} className="h-full w-full" aria-label={t.ariaLabel} />

      {/* Swiss hairline map controls: BRTS corridor, My location, style toggle */}
      <div className="pointer-events-none absolute right-[max(0.75rem,env(safe-area-inset-right,0px))] top-3 z-10 flex flex-col items-end gap-1.5">
        <div className="flex items-center gap-1.5">
          {onToggleBrtsCorridor && (
            <button
              type="button"
              onClick={onToggleBrtsCorridor}
              aria-pressed={selection.kind === "brts-corridor"}
              aria-label={t.brtsCorridorAria}
              title={t.brtsCorridorTitle}
              className={`pointer-events-auto inline-flex h-10 lg:h-[30px] items-center gap-1 rounded-md border px-2.5 lg:px-2 font-mono text-[11.5px] lg:text-[11px] font-semibold tracking-[-0.01em] shadow-[0_1px_3px_rgb(0_0_0/0.08)] transition backdrop-blur-md active:opacity-85 ${
                selection.kind === "brts-corridor"
                  ? "border-brts bg-brts text-white"
                  : "border-line bg-surface/92 text-brts-text hover:bg-surface"
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  selection.kind === "brts-corridor" ? "bg-white" : "bg-brts"
                }`}
              />
              BRTS
            </button>
          )}
          {onRequestLocation && (
            <button
              type="button"
              onClick={() => {
                setLocateClickedHere(true);
                onRequestLocation();
              }}
              disabled={locating}
              aria-label={t.myLocationAria}
              title={t.myLocationTitle}
              className={`pointer-events-auto inline-flex h-10 w-10 lg:h-[30px] lg:w-[30px] items-center justify-center rounded-md border bg-surface/92 shadow-[0_1px_3px_rgb(0_0_0/0.08)] transition hover:bg-surface active:bg-surface-subtle backdrop-blur-md disabled:opacity-60 ${
                userPos && isInRajkotBounds(userPos)
                  ? "border-brts-text/40 text-brts-text"
                  : "border-line text-ink"
              }`}
            >
              <LocateFixed
                className={`h-4 w-4 lg:h-3.5 lg:w-3.5 ${locating ? "animate-pulse text-brts-text" : ""}`}
                strokeWidth={1.85}
              />
            </button>
          )}
          <button
            type="button"
            onClick={() => setStyleKey((k) => (k === "positron" ? "liberty" : "positron"))}
            className="pointer-events-auto inline-flex h-10 lg:h-[30px] items-center gap-1.5 rounded-md border border-line bg-surface/92 px-3 lg:px-2.5 text-[12px] lg:text-[11.5px] font-medium text-ink shadow-[0_1px_3px_rgb(0_0_0/0.08)] transition hover:bg-surface active:bg-surface-subtle backdrop-blur-md"
            title={t.switchDetailTitle}
          >
            <Layers className="h-4 w-4 lg:h-3.5 lg:w-3.5 text-muted" strokeWidth={1.75} />
            <span className="hidden sm:inline">{styleKey === "positron" ? t.minimal : t.detailed}</span>
          </button>
        </div>

        {snappedStatus !== "idle" && (
          <span className="rounded-md border border-line bg-surface/92 px-2 py-0.5 text-[11px] font-medium text-muted backdrop-blur-md">
            {snappedStatus === "snapping"
              ? t.snapping
              : snappedStatus === "road"
              ? t.roadPath
              : t.directLine}
          </span>
        )}

        {locateClickedHere && geoStatus.kind === "denied" && (
          <span className="rounded-md border border-amber-ink/25 bg-amber-soft px-2 py-1 text-[11px] font-medium text-amber-ink shadow-sm">
            {t.myLocationDenied}
          </span>
        )}
        {locateClickedHere && geoStatus.kind === "sorted-far" && (
          <span className="rounded-md border border-line bg-surface/92 px-2 py-1 text-[11px] font-medium text-muted shadow-sm backdrop-blur-md">
            {t.myLocationFar(formatDistance(geoStatus.meters, lang))}
          </span>
        )}
      </div>

      {/* Quiet bottom-left legend key */}
      <div className="pointer-events-none absolute bottom-3 left-[max(0.75rem,env(safe-area-inset-left,0px))] z-10 flex items-center gap-3 rounded-md border border-line bg-surface/90 px-2.5 py-1.5 text-[11px] font-medium text-muted shadow-[0_1px_3px_rgb(0_0_0/0.06)] backdrop-blur-md">
        {selection.kind === "brts-corridor" ? (
          <>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-[#0d736d] dark:bg-[#14b8a6]"
              />
              B1
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-[#0369a1] dark:bg-[#38bdf8]"
              />
              B2
            </span>
          </>
        ) : selection.kind === "stop-routes" && dataset ? (
          <span>{t.stopRoutesLegend(getRoutesThroughStop(dataset, selection.stopIdx).length)}</span>
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brts" />
              {selection.kind === "none" ? t.majorHub : "BRTS"}
            </span>
            {selection.kind === "none" ? (
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-muted" />
                {t.stop}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-rmts" />
                RMTS
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
}
