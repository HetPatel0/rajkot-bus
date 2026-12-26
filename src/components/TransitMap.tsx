"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import { Layers } from "lucide-react";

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

const STYLE_URLS: Record<MapStyleKey, string> = {
  positron: "https://tiles.openfreemap.org/styles/positron",
  liberty: "https://tiles.openfreemap.org/styles/liberty",
};

const RAJKOT_CENTER: LngLat = [70.7995, 22.299];

interface TransitMapProps {
  dataset: TransitDataset;
  selection: MapSelection;
  onSelectStop?: (stop: Stop) => void;
  className?: string;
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
  const size = variant === "stop" ? 16 : 15;
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.borderRadius = "9999px";
  el.style.border = "3px solid #ffffff";
  el.style.boxShadow = "0 2px 8px rgba(17,19,21,0.28)";
  el.style.backgroundColor =
    variant === "start" || variant === "stop"
      ? "#0b7a75"
      : variant === "transfer"
      ? "#b45309"
      : "#111315";
  el.style.cursor = "pointer";
  return el;
}

export function TransitMap({
  dataset,
  selection,
  onSelectStop,
  className = "h-full w-full",
}: TransitMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const activePopupRef = useRef<maplibregl.Popup | null>(null);
  const onSelectStopRef = useRef(onSelectStop);
  onSelectStopRef.current = onSelectStop;

  const [styleKey, setStyleKey] = useState<MapStyleKey>("positron");
  const [mapReady, setMapReady] = useState(false);
  const [snappedStatus, setSnappedStatus] = useState<"idle" | "snapping" | "road" | "direct">("idle");
  const [webglError, setWebglError] = useState<string | null>(null);

  // Build static GeoJSON of all 760 stops once
  const allStopsGeoRef = useRef<GeoJsonCollection | null>(null);
  if (!allStopsGeoRef.current) {
    allStopsGeoRef.current = {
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

  function installLayers(map: maplibregl.Map) {
    if (!map.getSource("all-stops")) {
      map.addSource("all-stops", {
        type: "geojson",
        data: allStopsGeoRef.current ?? EMPTY_FC,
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
          "circle-color": "#6b7280",
          "circle-opacity": ["interpolate", ["linear"], ["zoom"], 12.2, 0.35, 14, 0.72],
          "circle-stroke-color": "#ffffff",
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
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 10.5, 3, 15, 6],
          "circle-color": "#0b7a75",
          "circle-opacity": 0.88,
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 1.6,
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
          "text-color": "#1f2937",
          "text-halo-color": "#ffffff",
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
          "line-color": "#ffffff",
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
          "circle-color": "#ffffff",
          "circle-stroke-color": ["get", "color"],
          "circle-stroke-width": 2,
        },
      });
    }
  }

  // Initialize MapLibre GL once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: STYLE_URLS.positron,
        center: RAJKOT_CENTER,
        zoom: 12.1,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setWebglError(
        msg.toLowerCase().includes("webgl")
          ? "WebGL is disabled in this browser. Search, stops, and schedules still work normally."
          : "Map couldn't initialize here. Search, stops, and schedules still work normally."
      );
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
      hoverPopup
        .setLngLat([lng, lat])
        .setHTML(
          `<div style="font-weight:600;line-height:1.25">${name}</div>${
            trips ? `<div style="font-size:11px;color:#59606b;margin-top:2px">${trips} scheduled buses/day</div>` : ""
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
      const s = dataset.stops[idx];
      if (s) onSelectStopRef.current?.(s);
    };

    map.on("style.load", () => {
      installLayers(map);
      setMapReady(true);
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

    return () => {
      resizeObserver.disconnect();
      hoverPopup.remove();
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      activePopupRef.current?.remove();
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataset]);

  // Switch between Positron (minimal) and Liberty (detailed)
  const initialStyleRef = useRef(true);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (initialStyleRef.current) {
      initialStyleRef.current = false;
      return;
    }
    setMapReady(false);
    map.setStyle(STYLE_URLS[styleKey]);
  }, [styleKey]);

  // Render active selection (stop / route / itinerary) + async OSRM road snapping
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const abortCtrl = new AbortController();
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    activePopupRef.current?.remove();
    activePopupRef.current = null;

    const lineSrc = map.getSource("route-legs") as maplibregl.GeoJSONSource | undefined;
    const stopSrc = map.getSource("route-stops") as maplibregl.GeoJSONSource | undefined;
    if (!lineSrc || !stopSrc) return;

    const clearOverlay = () => {
      lineSrc.setData(EMPTY_FC);
      stopSrc.setData(EMPTY_FC);
      setSnappedStatus("idle");
    };

    if (selection.kind === "none") {
      clearOverlay();
      map.flyTo({ center: RAJKOT_CENTER, zoom: 12.1, duration: 500 });
      return () => abortCtrl.abort();
    }

    if (selection.kind === "stop") {
      clearOverlay();
      const s = dataset.stops[selection.stopIdx];
      if (!s) return;

      const marker = new maplibregl.Marker({ element: createPinElement("stop") })
        .setLngLat([s.lon, s.lat])
        .addTo(map);
      markersRef.current.push(marker);

      const popup = new maplibregl.Popup({ offset: 14, closeButton: false })
        .setLngLat([s.lon, s.lat])
        .setHTML(
          `<div style="font-weight:700">${s.name}</div><div style="font-size:11px;color:#59606b;margin-top:2px">${s.trips} scheduled buses/day</div>`
        )
        .addTo(map);
      activePopupRef.current = popup;

      map.flyTo({ center: [s.lon, s.lat], zoom: 14.8, duration: 600 });
      return () => abortCtrl.abort();
    }

    const fitCoords = (coordsList: LngLat[]) => {
      if (!coordsList.length) return;
      const bounds = new maplibregl.LngLatBounds(coordsList[0], coordsList[0]);
      for (const c of coordsList) bounds.extend(c);
      map.fitBounds(bounds, { padding: { top: 56, bottom: 56, left: 48, right: 48 }, maxZoom: 15, duration: 550 });
    };

    if (selection.kind === "route") {
      const pat = getMainPattern(dataset, selection.route, selection.direction);
      if (!pat) {
        clearOverlay();
        return;
      }
      const color = selection.route.type === "BRTS" ? "#0b7a75" : "#1a56db";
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
      markersRef.current.push(
        new maplibregl.Marker({ element: createPinElement("start") })
          .setLngLat([start.lon, start.lat])
          .setPopup(new maplibregl.Popup({ offset: 12 }).setHTML(`<strong>Start:</strong> ${start.name}`))
          .addTo(map),
        new maplibregl.Marker({ element: createPinElement("end") })
          .setLngLat([end.lon, end.lat])
          .setPopup(new maplibregl.Popup({ offset: 12 }).setHTML(`<strong>End:</strong> ${end.name}`))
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
      const legColors = itinerary.legs.map((leg) => (leg.route.type === "BRTS" ? "#0b7a75" : "#1a56db"));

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

      markersRef.current.push(
        new maplibregl.Marker({ element: createPinElement("start") })
          .setLngLat([start.lon, start.lat])
          .setPopup(new maplibregl.Popup({ offset: 12 }).setHTML(`<strong>Board:</strong> ${start.name}`))
          .addTo(map),
        new maplibregl.Marker({ element: createPinElement("end") })
          .setLngLat([end.lon, end.lat])
          .setPopup(new maplibregl.Popup({ offset: 12 }).setHTML(`<strong>Alight:</strong> ${end.name}`))
          .addTo(map)
      );

      if (itinerary.transferStopIdx !== null) {
        const xfer = dataset.stops[itinerary.transferStopIdx];
        markersRef.current.push(
          new maplibregl.Marker({ element: createPinElement("transfer") })
            .setLngLat([xfer.lon, xfer.lat])
            .setPopup(
              new maplibregl.Popup({ offset: 12 }).setHTML(
                `<strong>Transfer:</strong> ${xfer.name}<br/><span style="font-size:11px;color:#59606b">Wait ~${itinerary.transferWaitMin} min</span>`
              )
            )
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

  if (webglError) {
    return (
      <div className={`flex items-center justify-center bg-surface-subtle p-6 text-center text-sm text-muted ${className}`}>
        {webglError}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#f1f3f5] ${className}`}>
      <div ref={containerRef} className="h-full w-full" aria-label="Rajkot bus stops and routes map" />

      {/* Minimal map style toggle + road-snap indicator */}
      <div className="pointer-events-none absolute right-3 top-3 z-10 flex items-center gap-2">
        {snappedStatus !== "idle" && (
          <span className="rounded-full border border-line bg-white/90 px-2.5 py-1 text-[11px] font-medium text-muted backdrop-blur-sm">
            {snappedStatus === "snapping"
              ? "Snapping to roads…"
              : snappedStatus === "road"
              ? "Road path"
              : "Direct line"}
          </span>
        )}
        <button
          type="button"
          onClick={() => setStyleKey((k) => (k === "positron" ? "liberty" : "positron"))}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-line bg-white/95 px-3 py-1.5 text-xs font-medium text-ink shadow-xs transition hover:bg-surface-subtle backdrop-blur-sm"
          title="Switch map detail"
        >
          <Layers className="h-3.5 w-3.5 text-muted" />
          {styleKey === "positron" ? "Minimal" : "Detailed"}
        </button>
      </div>
    </div>
  );
}
