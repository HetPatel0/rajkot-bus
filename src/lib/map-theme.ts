import type { Map as MapLibreMap } from "maplibre-gl";

type PaintValue = string | unknown[];
type PaintMap = Record<string, Record<string, PaintValue>>;

export const LIGHT_BASE_PAINT: PaintMap = {
  background: { "background-color": "rgb(242,243,240)" },
  park: { "fill-color": "rgb(230, 233, 229)" },
  water: { "fill-color": "rgb(194, 200, 202)" },
  landcover_ice_shelf: { "fill-color": "hsl(0,0%,98%)" },
  landcover_glacier: { "fill-color": "hsl(0,0%,98%)" },
  landuse_residential: { "fill-color": "rgb(234, 234, 230)" },
  landcover_wood: { "fill-color": "rgb(220,224,220)" },
  waterway: { "line-color": "hsl(195,17%,78%)" },
  building: { "fill-color": "rgb(234, 234, 229)", "fill-outline-color": "rgb(219, 219, 218)" },
  tunnel_motorway_casing: { "line-color": "rgb(213, 213, 213)" },
  tunnel_motorway_inner: { "line-color": "rgb(234,234,234)" },
  "aeroway-taxiway": { "line-color": "hsl(0,0%,88%)" },
  "aeroway-runway-casing": { "line-color": "hsl(0,0%,88%)" },
  "aeroway-area": { "fill-color": "rgba(255, 255, 255, 1)" },
  "aeroway-runway": { "line-color": "rgba(255, 255, 255, 1)" },
  road_area_pier: { "fill-color": "rgb(242,243,240)" },
  road_pier: { "line-color": "rgb(242,243,240)" },
  highway_path: { "line-color": "rgb(234, 234, 234)" },
  highway_minor: { "line-color": "hsl(0,0%,88%)" },
  highway_major_casing: { "line-color": "rgb(213, 213, 213)" },
  highway_major_inner: { "line-color": "#fff" },
  highway_major_subtle: { "line-color": "hsla(0,0%,85%,0.69)" },
  highway_motorway_casing: { "line-color": "rgb(213, 213, 213)" },
  highway_motorway_inner: {
    "line-color": ["interpolate", ["linear"], ["zoom"], 5.8, "hsla(0,0%,85%,0.53)", 6, "#fff"],
  },
  highway_motorway_subtle: { "line-color": "hsla(0,0%,85%,0.53)" },
  railway_transit: { "line-color": "#dddddd" },
  railway_transit_dashline: { "line-color": "#fafafa" },
  railway_service: { "line-color": "#dddddd" },
  railway_service_dashline: { "line-color": "#fafafa" },
  railway: { "line-color": "#dddddd" },
  railway_dashline: { "line-color": "#fafafa" },
  highway_motorway_bridge_casing: { "line-color": "rgb(213, 213, 213)" },
  highway_motorway_bridge_inner: {
    "line-color": ["interpolate", ["linear"], ["zoom"], 5.8, "hsla(0,0%,85%,0.53)", 6, "#fff"],
  },
  boundary_3: { "line-color": "hsl(0,0%,70%)" },
  boundary_2: { "line-color": "hsl(0,0%,70%)" },
  boundary_disputed: { "line-color": "hsl(0,0%,70%)" },
  waterway_line_label: { "text-color": "hsl(0,0%,66%)", "text-halo-color": "rgba(255,255,255,0.7)" },
  water_name_point_label: { "text-color": "#495e91", "text-halo-color": "rgba(255,255,255,0.7)" },
  water_name_line_label: { "text-color": "#495e91", "text-halo-color": "rgba(255,255,255,0.7)" },
  "highway-name-path": { "text-color": "hsl(30,0%,62%)", "text-halo-color": "#f8f4f0" },
  "highway-name-minor": { "text-color": "#666" },
  "highway-name-major": { "text-color": "#666" },
  label_other: { "text-color": "#333", "text-halo-color": "#fff" },
  label_village: { "text-color": "#000", "text-halo-color": "#fff" },
  label_town: { "text-color": "#000", "text-halo-color": "#fff" },
  label_state: { "text-color": "#333", "text-halo-color": "#fff" },
  label_city: { "text-color": "#000", "text-halo-color": "#fff" },
  label_city_capital: { "text-color": "#000", "text-halo-color": "#fff" },
  label_country_3: { "text-color": "#000", "text-halo-color": "#fff" },
  label_country_2: { "text-color": "#000", "text-halo-color": "#fff" },
  label_country_1: { "text-color": "#000", "text-halo-color": "#fff" },
};

export const DARK_BASE_PAINT: PaintMap = {
  background: { "background-color": "#0d0d0c" },
  park: { "fill-color": "#131915" },
  water: { "fill-color": "#101b24" },
  landcover_ice_shelf: { "fill-color": "#121211" },
  landcover_glacier: { "fill-color": "#121211" },
  landuse_residential: { "fill-color": "#111110" },
  landcover_wood: { "fill-color": "#121814" },
  waterway: { "line-color": "#182836" },
  building: { "fill-color": "#151513", "fill-outline-color": "#1c1c1a" },
  tunnel_motorway_casing: { "line-color": "#181816" },
  tunnel_motorway_inner: { "line-color": "#232320" },
  "aeroway-taxiway": { "line-color": "#1d1d1a" },
  "aeroway-runway-casing": { "line-color": "#1d1d1a" },
  "aeroway-area": { "fill-color": "#151513" },
  "aeroway-runway": { "line-color": "#232320" },
  road_area_pier: { "fill-color": "#0d0d0c" },
  road_pier: { "line-color": "#0d0d0c" },
  highway_path: { "line-color": "#1a1a18" },
  highway_minor: { "line-color": "#1f1f1c" },
  highway_major_casing: { "line-color": "#161614" },
  highway_major_inner: { "line-color": "#2a2a26" },
  highway_major_subtle: { "line-color": "rgba(42,42,38,0.8)" },
  highway_motorway_casing: { "line-color": "#141412" },
  highway_motorway_inner: {
    "line-color": ["interpolate", ["linear"], ["zoom"], 5.8, "rgba(46,46,42,0.75)", 6, "#34342f"],
  },
  highway_motorway_subtle: { "line-color": "rgba(46,46,42,0.75)" },
  railway_transit: { "line-color": "#22221f" },
  railway_transit_dashline: { "line-color": "#111110" },
  railway_service: { "line-color": "#22221f" },
  railway_service_dashline: { "line-color": "#111110" },
  railway: { "line-color": "#22221f" },
  railway_dashline: { "line-color": "#111110" },
  highway_motorway_bridge_casing: { "line-color": "#141412" },
  highway_motorway_bridge_inner: {
    "line-color": ["interpolate", ["linear"], ["zoom"], 5.8, "rgba(46,46,42,0.75)", 6, "#34342f"],
  },
  boundary_3: { "line-color": "#2e2e2a" },
  boundary_2: { "line-color": "#3a3a35" },
  boundary_disputed: { "line-color": "#3a3a35" },
  waterway_line_label: { "text-color": "#5f7a91", "text-halo-color": "rgba(13,13,12,0.8)" },
  water_name_point_label: { "text-color": "#6b88a3", "text-halo-color": "rgba(13,13,12,0.8)" },
  water_name_line_label: { "text-color": "#6b88a3", "text-halo-color": "rgba(13,13,12,0.8)" },
  "highway-name-path": { "text-color": "#6c6c66", "text-halo-color": "#0d0d0c" },
  "highway-name-minor": { "text-color": "#7c7c75" },
  "highway-name-major": { "text-color": "#9a9a92" },
  label_other: { "text-color": "#9e9e96", "text-halo-color": "#0d0d0c" },
  label_village: { "text-color": "#babab2", "text-halo-color": "#0d0d0c" },
  label_town: { "text-color": "#cfcfc8", "text-halo-color": "#0d0d0c" },
  label_state: { "text-color": "#9e9e96", "text-halo-color": "#0d0d0c" },
  label_city: { "text-color": "#e6e6e0", "text-halo-color": "#0d0d0c" },
  label_city_capital: { "text-color": "#f4f4f1", "text-halo-color": "#0d0d0c" },
  label_country_3: { "text-color": "#cfcfc8", "text-halo-color": "#0d0d0c" },
  label_country_2: { "text-color": "#d8d8d2", "text-halo-color": "#0d0d0c" },
  label_country_1: { "text-color": "#e6e6e0", "text-halo-color": "#0d0d0c" },
};

/**
 * Instantly recolor the live WebGL map in ~1–2 ms without tearing down layers,
 * re-fetching tiles, or destroying markers/routes.
 */
export function applyMinimalMapTheme(map: MapLibreMap, theme: "light" | "dark") {
  const palette = theme === "dark" ? DARK_BASE_PAINT : LIGHT_BASE_PAINT;
  for (const [layerId, props] of Object.entries(palette)) {
    if (!map.getLayer(layerId)) continue;
    for (const [prop, value] of Object.entries(props)) {
      map.setPaintProperty(
        layerId,
        prop as Parameters<MapLibreMap["setPaintProperty"]>[1],
        value as Parameters<MapLibreMap["setPaintProperty"]>[2]
      );
    }
  }
  applyOverlayTheme(map, theme);
}

/** Update custom transit overlay layer colors in-place for the active theme. */
export function applyOverlayTheme(map: MapLibreMap, theme: "light" | "dark") {
  const isDark = theme === "dark";
  const stroke = isDark ? "#111110" : "#ffffff";
  const labelColor = isDark ? "#e6e6e0" : "#1f2937";

  if (map.getLayer("all-stops-minor")) {
    map.setPaintProperty("all-stops-minor", "circle-color", isDark ? "#9e9e96" : "#6b7280");
    map.setPaintProperty("all-stops-minor", "circle-stroke-color", stroke);
  }
  if (map.getLayer("all-stops-major")) {
    map.setPaintProperty("all-stops-major", "circle-color", isDark ? "#14b8a6" : "#0d736d");
    map.setPaintProperty("all-stops-major", "circle-stroke-color", stroke);
  }
  if (map.getLayer("all-stops-labels")) {
    map.setPaintProperty("all-stops-labels", "text-color", labelColor);
    map.setPaintProperty("all-stops-labels", "text-halo-color", stroke);
  }
  if (map.getLayer("route-legs-casing")) {
    map.setPaintProperty("route-legs-casing", "line-color", stroke);
  }
  if (map.getLayer("route-legs-line")) {
    map.setPaintProperty("route-legs-line", "line-color", [
      "match",
      ["get", "role"],
      "b1",
      isDark ? "#14b8a6" : "#0d736d",
      "b2",
      isDark ? "#38bdf8" : "#0369a1",
      ["get", "color"],
    ]);
  }
  if (map.getLayer("route-stops-circle")) {
    map.setPaintProperty("route-stops-circle", "circle-color", stroke);
    map.setPaintProperty("route-stops-circle", "circle-stroke-color", [
      "match",
      ["get", "role"],
      "b1",
      isDark ? "#14b8a6" : "#0d736d",
      "b2",
      isDark ? "#38bdf8" : "#0369a1",
      ["get", "color"],
    ]);
  }
  if (map.getLayer("walk-legs-line")) {
    map.setPaintProperty("walk-legs-line", "line-color", isDark ? "#cfcfc8" : "#3f3f3c");
  }
  if (map.getLayer("sim-buses-body")) {
    map.setLayoutProperty("sim-buses-body", "icon-image", [
      "match",
      ["get", "type"],
      "BRTS",
      isDark ? "sim-bus-rect-brts-dark" : "sim-bus-rect-brts-light",
      isDark ? "sim-bus-rect-rmts-dark" : "sim-bus-rect-rmts-light",
    ]);
  }
  if (map.getLayer("sim-buses-label")) {
    map.setPaintProperty("sim-buses-label", "text-color", "#ffffff");
    map.setPaintProperty("sim-buses-label", "text-halo-color", "rgba(0,0,0,0.45)");
  }
  if (map.getLayer("live-buses-halo")) {
    map.setPaintProperty("live-buses-halo", "circle-color", [
      "case",
      ["==", ["get", "stale"], 1],
      "#f59e0b",
      isDark ? "#10b981" : "#059669",
    ]);
  }
  if (map.getLayer("live-buses-circle")) {
    map.setPaintProperty("live-buses-circle", "circle-color", [
      "case",
      ["==", ["get", "stale"], 1],
      "#f59e0b",
      isDark ? "#10b981" : "#059669",
    ]);
    map.setPaintProperty("live-buses-circle", "circle-stroke-color", stroke);
  }
  if (map.getLayer("live-buses-label")) {
    map.setPaintProperty("live-buses-label", "text-color", isDark ? "#6ee7b7" : "#047857");
    map.setPaintProperty("live-buses-label", "text-halo-color", stroke);
  }
}
