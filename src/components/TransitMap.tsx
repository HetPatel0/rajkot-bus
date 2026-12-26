"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import { Layers } from "lucide-react";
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
  getMainPattern,
  type Itinerary,
  type RouteInfo,
  type Stop,
  type TransitDataset,
} from "@/lib/transit";
import {
  fetchRoadGeometry,
  straightLineCoords,
  type LngLat,
} from "@/lib/routing-geometry";

export type MapSelection =
  | { kind: "none" }
  | { kind: "stop"; stopIdx: number }
  | { kind: "route"; route: RouteInfo; direction: number }
  | { kind: "itinerary"; itinerary: Itinerary };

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

function createPinElement(variant: "start" | "transfer" | "end" | "stop"): HTMLDivElement {
  const el = document.createElement("div");
  const size = variant === "stop" ? 14 : 13;
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.borderRadius = "9999px";
  el.style.border = "2.5px solid #ffffff";
  el.style.boxShadow = "0 1px 6px rgba(17,17,16,0.28)";
  el.style.backgroundColor =
    variant === "start" || variant === "stop"
      ? "#0d736d"
      : variant === "transfer"
      ? "#8a4b00"
      : "#111110";
  el.style.cursor = "pointer";
  return el;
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
}: TransitMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const activePopupRef = useRef<maplibregl.Popup | null>(null);
  const popupRenderersRef = useRef<
    Array<{ popup: maplibregl.Popup; render: (m: Messages["map"], l: Lang) => string }>
  >([]);
  const onSelectStopRef = useRef(onSelectStop);
  onSelectStopRef.current = onSelectStop;
  const datasetRef = useRef(dataset);
  datasetRef.current = dataset;
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const langRef = useRef(lang);
  langRef.current = lang;
  const appliedStyleModeRef = useRef<MapStyleKey>("positron");
  const appliedDetailedThemeRef = useRef<"light" | "dark" | null>(null);
  const hadSelectionRef = useRef(false);
  const selfHealedTileRef = useRef(false);
  const allStopsGeoRef = useRef<GeoJsonCollection>(EMPTY_FC);

  const [styleKey, setStyleKey] = useState<MapStyleKey>("positron");
  const [mapReady, setMapReady] = useState(false);
  const [snappedStatus, setSnappedStatus] = useState<"idle" | "snapping" | "road" | "direct">("idle");
  const [webglErrorKind, setWebglErrorKind] = useState<"webgl" | "generic" | null>(null);
  const t = getMessages(lang).map;

  if (dataset && allStopsGeoRef.current === EMPTY_FC) {
    allStopsGeoRef.current = buildStopsGeo(dataset);
  }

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
          "text-field": ["get", "name"],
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
          "line-color": ["get", "color"],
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
          "circle-stroke-color": ["get", "color"],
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
        .setHTML(
          `<div style="font-weight:600;line-height:1.25;color:var(--fg-ink)">${localizeStopName(name, currentLang)}</div>${
            trips
              ? `<div style="font-size:11px;color:var(--fg-muted);margin-top:2px;font-variant-numeric:tabular-nums">${mt.busesPerDay(trips.toLocaleString())}</div>`
              : ""
          }`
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
      setMapReady(true);
    });

    // Self-heal once if an old weekly OpenFreeMap snapshot ever returns 404
    map.on("error", (ev) => {
      const status = (ev.error as { status?: number } | undefined)?.status;
      if (status === 404 && !selfHealedTileRef.current) {
        selfHealedTileRef.current = true;
        refreshOfmTileUrl(true).then((latest) => {
          if (latest && mapRef.current) {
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

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(containerRef.current);

    mapRef.current = map;

    // Non-blocking background check for newer weekly OpenFreeMap tile snapshot
    refreshOfmTileUrl(false);

    return () => {
      resizeObserver.disconnect();
      hoverPopup.remove();
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      activePopupRef.current?.remove();
      popupRenderersRef.current = [];
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push stop dots into the already-mounted map the instant transit-data.json arrives
  useEffect(() => {
    const map = mapRef.current;
    if (!dataset || !map || !mapReady) return;
    if (allStopsGeoRef.current === EMPTY_FC) {
      allStopsGeoRef.current = buildStopsGeo(dataset);
    }
    const src = map.getSource("all-stops") as maplibregl.GeoJSONSource | undefined;
    src?.setData(allStopsGeoRef.current);
  }, [dataset, mapReady]);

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
        setMapReady(false);
        map.setStyle(getInlineMinimalStyle());
        return;
      }
      if (mapReady) {
        applyMinimalMapTheme(map, theme);
      }
      return;
    }

    // Detailed mode uses remote Liberty/Fiord styles
    if (appliedStyleModeRef.current !== "liberty" || appliedDetailedThemeRef.current !== theme) {
      appliedStyleModeRef.current = "liberty";
      appliedDetailedThemeRef.current = theme;
      setMapReady(false);
      map.setStyle(DETAILED_STYLE_URLS[theme]);
    }
  }, [styleKey, theme, mapReady]);

  // Refresh active/attached popup copy when language changes without re-flying the map
  useEffect(() => {
    const mt = getMessages(lang).map;
    for (const entry of popupRenderersRef.current) {
      entry.popup.setHTML(entry.render(mt, lang));
    }
  }, [lang]);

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
    const stopSrc = map.getSource("route-stops") as maplibregl.GeoJSONSource | undefined;
    if (!lineSrc || !stopSrc) return;

    const clearOverlay = () => {
      lineSrc.setData(EMPTY_FC);
      stopSrc.setData(EMPTY_FC);
      setSnappedStatus("idle");
    };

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

      const renderStopHtml = (mt: Messages["map"], l: Lang) =>
        `<div style="font-weight:600;color:var(--fg-ink)">${localizeStopName(s.name, l)}</div><div style="font-size:11px;color:var(--fg-muted);margin-top:2px;font-variant-numeric:tabular-nums">${mt.busesPerDay(s.trips.toLocaleString())}</div>`;
      const popup = new maplibregl.Popup({ offset: 14, closeButton: false })
        .setLngLat([s.lon, s.lat])
        .setHTML(renderStopHtml(getMessages(langRef.current).map, langRef.current))
        .addTo(map);
      popupRenderersRef.current.push({ popup, render: renderStopHtml });
      activePopupRef.current = popup;

      map.flyTo({ center: [s.lon, s.lat], zoom: 14.8, duration: 550 });
      return () => abortCtrl.abort();
    }

    const fitCoords = (coordsList: LngLat[]) => {
      if (!coordsList.length) return;
      const bounds = new maplibregl.LngLatBounds(coordsList[0], coordsList[0]);
      for (const c of coordsList) bounds.extend(c);
      map.fitBounds(bounds, {
        padding: { top: 56, bottom: 56, left: 48, right: 48 },
        maxZoom: 15,
        duration: 500,
      });
    };

    if (selection.kind === "route") {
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
      const renderStart = (m: Messages["map"], l: Lang) =>
        `<strong>${m.startLabel}</strong> ${localizeStopName(start.name, l)}`;
      const renderEnd = (m: Messages["map"], l: Lang) =>
        `<strong>${m.endLabel}</strong> ${localizeStopName(end.name, l)}`;
      const startPopup = new maplibregl.Popup({ offset: 12 }).setHTML(renderStart(mt, curLang));
      const endPopup = new maplibregl.Popup({ offset: 12 }).setHTML(renderEnd(mt, curLang));
      popupRenderersRef.current.push(
        { popup: startPopup, render: renderStart },
        { popup: endPopup, render: renderEnd }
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
      const renderBoard = (m: Messages["map"], l: Lang) =>
        `<strong>${m.boardLabel}</strong> ${localizeStopName(start.name, l)}`;
      const renderAlight = (m: Messages["map"], l: Lang) =>
        `<strong>${m.alightLabel}</strong> ${localizeStopName(end.name, l)}`;
      const boardPopup = new maplibregl.Popup({ offset: 12 }).setHTML(renderBoard(mt, curLang));
      const alightPopup = new maplibregl.Popup({ offset: 12 }).setHTML(renderAlight(mt, curLang));
      popupRenderersRef.current.push(
        { popup: boardPopup, render: renderBoard },
        { popup: alightPopup, render: renderAlight }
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

      if (itinerary.transferStopIdx !== null) {
        const xfer = dataset.stops[itinerary.transferStopIdx];
        const renderXfer = (m: Messages["map"], l: Lang) =>
          `<strong>${m.transferLabel}</strong> ${localizeStopName(xfer.name, l)}<br/><span style="font-size:11px;color:var(--fg-muted)">${m.waitApprox(itinerary.transferWaitMin)}</span>`;
        const xferPopup = new maplibregl.Popup({ offset: 12 }).setHTML(renderXfer(mt, curLang));
        popupRenderersRef.current.push({ popup: xferPopup, render: renderXfer });
        markersRef.current.push(
          new maplibregl.Marker({ element: createPinElement("transfer") })
            .setLngLat([xfer.lon, xfer.lat])
            .setPopup(xferPopup)
            .addTo(map)
        );
      }

      const fallbackLegs = legStops.map((s) => straightLineCoords(s));
      updateLegs(fallbackLegs);
      fitCoords(fallbackLegs.flat());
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

      {/* Swiss hairline map style toggle + road-snap indicator */}
      <div className="pointer-events-none absolute right-3 top-3 z-10 flex items-center gap-1.5">
        {snappedStatus !== "idle" && (
          <span className="rounded-md border border-line bg-surface/92 px-2 py-1 text-[11px] font-medium text-muted backdrop-blur-md">
            {snappedStatus === "snapping"
              ? t.snapping
              : snappedStatus === "road"
              ? t.roadPath
              : t.directLine}
          </span>
        )}
        <button
          type="button"
          onClick={() => setStyleKey((k) => (k === "positron" ? "liberty" : "positron"))}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md border border-line bg-surface/92 px-2.5 py-1.5 text-[11.5px] font-medium text-ink shadow-[0_1px_3px_rgb(0_0_0/0.08)] transition hover:bg-surface backdrop-blur-md"
          title={t.switchDetailTitle}
        >
          <Layers className="h-3.5 w-3.5 text-muted" strokeWidth={1.75} />
          {styleKey === "positron" ? t.minimal : t.detailed}
        </button>
      </div>

      {/* Quiet bottom-left legend key */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex items-center gap-3 rounded-md border border-line bg-surface/90 px-2.5 py-1.5 text-[11px] font-medium text-muted shadow-[0_1px_3px_rgb(0_0_0/0.06)] backdrop-blur-md">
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
      </div>
    </div>
  );
}
