import type { Lang } from "./i18n";
import { localizeRouteLong, localizeStopName } from "./stops-gu";
import {
  formatCountdown,
  formatMinutes,
  type Departure,
  type Itinerary,
  type RouteInfo,
  type Stop,
} from "./transit";

export type PlanTimeMode = "now" | "depart" | "arrive";

export interface ParsedShareParams {
  lang?: Lang;
  route?: string;
  dir?: number;
  stop?: string;
  from?: string;
  to?: string;
  mode?: PlanTimeMode;
  time?: string;
}

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseShareParams(search: string): ParsedShareParams {
  const params = new URLSearchParams(search);
  const out: ParsedShareParams = {};

  const lang = params.get("lang");
  if (lang === "en" || lang === "gu") out.lang = lang;

  const route = params.get("route")?.trim();
  if (route) out.route = route;

  const dir = params.get("dir");
  if (dir === "0" || dir === "1") out.dir = Number(dir);

  const stop = params.get("stop")?.trim();
  if (stop) out.stop = stop;

  const from = params.get("from")?.trim();
  if (from) out.from = from;

  const to = params.get("to")?.trim();
  if (to) out.to = to;

  const mode = params.get("mode");
  if (mode === "now" || mode === "depart" || mode === "arrive") {
    out.mode = mode;
  }

  const time = params.get("time")?.trim();
  if (time && TIME_RE.test(time)) out.time = time;

  return out;
}

export function buildSearchString(state: {
  tab: "plan" | "stops" | "routes" | "map";
  fromStop?: Stop | null;
  toStop?: Stop | null;
  timeMode?: PlanTimeMode;
  customTime?: string;
  selectedStop?: Stop | null;
  selectedRoute?: RouteInfo | null;
  selectedDirection?: number;
  /** Include lang query param (e.g. when sharing a Gujarati link explicitly). */
  includeLang?: Lang;
}): string {
  const params = new URLSearchParams();

  if (state.tab === "routes" && state.selectedRoute) {
    params.set("route", state.selectedRoute.short);
    if (state.selectedDirection === 1) params.set("dir", "1");
  } else if (state.tab === "stops" && state.selectedStop) {
    params.set("stop", state.selectedStop.name);
  } else if (state.fromStop || state.toStop) {
    if (state.fromStop) params.set("from", state.fromStop.name);
    if (state.toStop) params.set("to", state.toStop.name);
    if (state.timeMode && state.timeMode !== "now") {
      params.set("mode", state.timeMode);
      if (state.customTime && TIME_RE.test(state.customTime)) {
        params.set("time", state.customTime);
      }
    }
  }

  if (state.includeLang === "gu") {
    params.set("lang", "gu");
  }

  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function buildAbsoluteUrl(origin: string, pathname: string, search: string): string {
  const base = `${origin.replace(/\/$/, "")}${pathname || "/"}`;
  return `${base}${search}`;
}

export function buildWhatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildTwitterShareUrl(text: string, url: string): string {
  const cleanText = text.replace(url, "").trim();
  const params = new URLSearchParams();
  if (cleanText) params.set("text", cleanText);
  if (url) params.set("url", url);
  return `https://twitter.com/intent/tweet?${params.toString()}`;
}

export function buildFacebookShareUrl(url: string, quote?: string): string {
  const params = new URLSearchParams();
  if (url) params.set("u", url);
  if (quote) {
    const cleanQuote = quote.replace(url, "").trim();
    if (cleanQuote) params.set("quote", cleanQuote);
  }
  return `https://www.facebook.com/sharer/sharer.php?${params.toString()}`;
}

export function buildTripShareText(args: {
  from: Stop;
  to: Stop;
  itinerary: Itinerary | null;
  timeMode: PlanTimeMode;
  targetMin: number;
  url: string;
  lang: Lang;
}): string {
  const { from, to, itinerary, timeMode, targetMin, url, lang } = args;
  const fromLabel = localizeStopName(from.name, lang);
  const toLabel = localizeStopName(to.name, lang);

  const lines: string[] = [];
  lines.push(`🚌 ${fromLabel} → ${toLabel}`);

  if (timeMode === "arrive") {
    lines.push(
      lang === "gu"
        ? `${formatMinutes(targetMin)} સુધીમાં પહોંચો`
        : `Arrive by ${formatMinutes(targetMin)}`
    );
  } else if (timeMode === "depart") {
    lines.push(
      lang === "gu"
        ? `${formatMinutes(targetMin)} વાગ્યે ઉપડો`
        : `Depart at ${formatMinutes(targetMin)}`
    );
  }

  if (itinerary) {
    const routeSeq = itinerary.legs.map((l) => l.route.short).join(" → ");
    const times = `${formatMinutes(itinerary.depMin)} → ${formatMinutes(itinerary.arrMin)}`;
    const xferCount = Math.max(0, itinerary.legs.length - 1);
    if (lang === "gu") {
      const xfer =
        xferCount > 1
          ? ` (${xferCount}-બદલી · ${itinerary.transferWaitMin} મિ. રાહ)`
          : xferCount === 1
          ? ` (${itinerary.transferWaitMin} મિ. બદલી)`
          : "";
      const next = itinerary.nextDay ? " · આવતીકાલે" : "";
      lines.push(`રૂટ ${routeSeq}${xfer} · ${times} (${itinerary.durationMin} મિનિટ)${next}`);
    } else {
      const xfer =
        xferCount > 1
          ? ` (${xferCount} transfers · ${itinerary.transferWaitMin}m wait)`
          : xferCount === 1
          ? ` (${itinerary.transferWaitMin}m transfer)`
          : "";
      const next = itinerary.nextDay ? " · Tomorrow" : "";
      lines.push(`Route ${routeSeq}${xfer} · ${times} (${itinerary.durationMin} min)${next}`);
    }
  } else {
    lines.push(
      lang === "gu"
        ? "હાલ કોઈ રૂટ મળી નથી (2-બદલી સુધી)."
        : "No route found right now (up to 2 transfers)."
    );
  }

  lines.push(url);
  return lines.join("\n");
}

export function buildRouteShareText(args: {
  route: RouteInfo;
  headway: number | null;
  url: string;
  lang: Lang;
}): string {
  const { route, headway, url, lang } = args;
  const routeLong = lang === "gu" ? route.longGu : localizeRouteLong(route.long, lang);
  const metaParts: string[] = [];

  if (lang === "gu") {
    metaParts.push(`${route.trips} ફેરા/દિવસ`);
    if (headway) metaParts.push(`દર ~${headway} મિ. એ`);
    return [`🚌 Rajkot Bus — રૂટ ${route.short}`, routeLong, metaParts.join(" · "), url].join(
      "\n"
    );
  }

  metaParts.push(`${route.trips} trips/day`);
  if (headway) metaParts.push(`~${headway} min headway`);
  return [`🚌 Rajkot Bus — Route ${route.short}`, routeLong, metaParts.join(" · "), url].join("\n");
}

export function buildStopShareText(args: {
  stop: Stop;
  departures: Departure[];
  url: string;
  lang: Lang;
}): string {
  const { stop, departures, url, lang } = args;
  const stopName = localizeStopName(stop.name, lang);
  const lines: string[] = [];

  lines.push(
    lang === "gu"
      ? `🚌 Rajkot Bus — ${stopName} સ્ટોપ`
      : `🚌 Rajkot Bus — ${stopName}`
  );

  for (const d of departures.slice(0, 3)) {
    const hs = localizeStopName(d.headsign, lang);
    const when = d.nextDay
      ? lang === "gu"
        ? `આવતીકાલે ${formatMinutes(d.depMin)}`
        : `Tomorrow ${formatMinutes(d.depMin)}`
      : `${formatCountdown(d.waitMin, lang)} (${formatMinutes(d.depMin)})`;
    lines.push(`${d.route.short} → ${hs} · ${when}`);
  }

  lines.push(url);
  return lines.join("\n");
}
