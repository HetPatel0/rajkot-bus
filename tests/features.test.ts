import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  estimateWalkMinutes,
  getJourneyServiceWindow,
  haversineMeters,
  hydrateDataset,
  matchesRouteQuery,
  planJourneys,
  planJourneysArriveBy,
  resolveStopParam,
  searchStops,
} from "../src/lib/transit";
import {
  buildAbsoluteUrl,
  buildRouteShareText,
  buildSearchString,
  buildStopShareText,
  buildTripShareText,
  buildWhatsAppUrl,
  parseShareParams,
} from "../src/lib/share";
import { getStopDepartures } from "../src/lib/transit";

const raw = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "public/transit-data.json"), "utf8")
);
const ds = hydrateDataset(raw);

test("stop nicknames, spelling variants, Gujarati, and typo search work", () => {
  assert.equal(searchStops(ds, "bus stand", 3)[0]?.name, "S.T. Bus Stand");
  assert.equal(searchStops(ds, "railway", 3)[0]?.name, "Junction Railway Station");
  assert.equal(searchStops(ds, "rly", 3)[0]?.name, "Junction Railway Station");
  assert.ok(searchStops(ds, "uni", 5).some((s) => s.name === "Saurashtra University"));
  assert.ok(searchStops(ds, "150 ft", 6).some((s) => s.name.includes("150 Feet")));
  assert.ok(searchStops(ds, "kalawad", 5).some((s) => s.name.toLowerCase().includes("kalawad") || s.name.toLowerCase().includes("kalavad")));
  assert.ok(searchStops(ds, "gondal", 5).some((s) => s.name === "Gondal Chowk (Brts)"));
  assert.ok(searchStops(ds, "civil", 3).some((s) => s.name === "Pandit Dindayaal Civil Hospital"));
  assert.ok(searchStops(ds, "jubilee", 3).some((s) => s.name === "Jubeli Baug"));
  assert.ok(searchStops(ds, "christ", 3).some((s) => s.name === "Criste Collage"));
  assert.ok(searchStops(ds, "tirkon", 3).some((s) => s.name === "Trikon Baug"));
  assert.ok(searchStops(ds, "madhpar", 3).some((s) => s.name === "Madhapar Chowk"));
  assert.ok(searchStops(ds, "saurastra", 3).some((s) => s.name === "Saurashtra University"));
  assert.equal(searchStops(ds, "ત્રિકોણ", 3)[0]?.name, "Trikon Baug");
  assert.ok(ds.routes.some((r) => matchesRouteQuery(r, "ગોંડલ")));
  assert.ok(ds.routes.some((r) => matchesRouteQuery(r, "uni")));
});

test("resolveStopParam handles exact name, id, spelling variant, and Gujarati", () => {
  const tb = resolveStopParam(ds, "Trikon Baug");
  assert.equal(tb?.name, "Trikon Baug");
  assert.equal(resolveStopParam(ds, tb!.id)?.idx, tb!.idx);
  assert.equal(resolveStopParam(ds, "trikon bag")?.name, "Trikon Baug");
  assert.equal(resolveStopParam(ds, "ત્રિકોણ બાગ")?.name, "Trikon Baug");
});

test("planJourneysArriveBy returns latest buses arriving <= target time", () => {
  const from = resolveStopParam(ds, "Madhapar Chowk")!;
  const to = resolveStopParam(ds, "Gondal Chowk (Brts)")!;
  const arriveBy = 18 * 60; // 6:00 PM
  const options = planJourneysArriveBy(ds, from.idx, to.idx, arriveBy, 10, 17 * 60);

  assert.ok(options.length > 0, "expected at least one arrive-by itinerary");
  for (const it of options) {
    assert.ok(it.arrMin <= arriveBy, `expected ${it.arrMin} <= ${arriveBy}`);
  }
  for (let i = 1; i < options.length; i++) {
    assert.ok(options[i - 1].depMin >= options[i].depMin, "expected latest departure first");
  }

  // Impossibly early time returns empty
  const tooEarly = planJourneysArriveBy(ds, from.idx, to.idx, 3 * 60, 10, 2 * 60);
  assert.equal(tooEarly.length, 0);

  // Also test Trikon Baug -> Aiims Hospital
  const tb = resolveStopParam(ds, "Trikon Baug")!;
  const aiims = resolveStopParam(ds, "Aiims Hospital")!;
  const aiimsOpts = planJourneysArriveBy(ds, tb.idx, aiims.idx, 12 * 60, 10, 10 * 60);
  assert.ok(aiimsOpts.length > 0);
  assert.ok(aiimsOpts[0].arrMin <= 12 * 60);
});

test("getJourneyServiceWindow detects before-first, last-bus-soon, and service-ended", () => {
  const from = resolveStopParam(ds, "Madhapar Chowk")!;
  const to = resolveStopParam(ds, "Gondal Chowk (Brts)")!;

  const base = getJourneyServiceWindow(ds, from.idx, to.idx, 12 * 60);
  assert.ok(base);
  assert.ok(base.firstDepMin < base.lastDepMin);

  const before = getJourneyServiceWindow(ds, from.idx, to.idx, base.firstDepMin - 30)!;
  assert.equal(before.beforeFirstBus, true);
  assert.equal(before.serviceEndedToday, false);

  const soon = getJourneyServiceWindow(ds, from.idx, to.idx, base.lastDepMin - 20)!;
  assert.equal(soon.isLastBusSoon, true);
  assert.equal(soon.lastBusInMin, 20);
  assert.equal(soon.serviceEndedToday, false);

  const ended = getJourneyServiceWindow(ds, from.idx, to.idx, base.lastDepMin + 5)!;
  assert.equal(ended.serviceEndedToday, true);
  assert.equal(ended.isLastBusSoon, false);

  // Verify a 1-transfer-only pair works for both arrive-by and service window
  const s1 = resolveStopParam(ds, "Saurashtra University")!;
  const s2 = resolveStopParam(ds, "Aiims Hospital")!;
  const xferWin = getJourneyServiceWindow(ds, s1.idx, s2.idx, 12 * 60);
  if (xferWin) {
    assert.ok(xferWin.firstDepMin <= xferWin.lastDepMin);
    const xferArrive = planJourneysArriveBy(ds, s1.idx, s2.idx, 15 * 60, 5, 10 * 60);
    for (const it of xferArrive) {
      assert.ok(it.arrMin <= 15 * 60);
    }
  }
});

test("shareable URL encode/decode and WhatsApp summaries work in en and gu", () => {
  const from = resolveStopParam(ds, "Trikon Baug")!;
  const to = resolveStopParam(ds, "Aiims Hospital")!;
  const route = ds.routes.find((r) => r.short === "B1") ?? ds.routes[0];

  const planQs = buildSearchString({
    tab: "plan",
    fromStop: from,
    toStop: to,
    timeMode: "arrive",
    customTime: "09:30",
    includeLang: "gu",
  });
  const parsedPlan = parseShareParams(planQs);
  assert.equal(parsedPlan.from, from.name);
  assert.equal(parsedPlan.to, to.name);
  assert.equal(parsedPlan.mode, "arrive");
  assert.equal(parsedPlan.time, "09:30");
  assert.equal(parsedPlan.lang, "gu");

  const routeQs = buildSearchString({
    tab: "routes",
    selectedRoute: route,
    selectedDirection: 1,
  });
  const parsedRoute = parseShareParams(routeQs);
  assert.equal(parsedRoute.route, route.short);
  assert.equal(parsedRoute.dir, 1);

  const stopQs = buildSearchString({ tab: "stops", selectedStop: from });
  assert.equal(parseShareParams(stopQs).stop, from.name);

  // Invalid values safely ignored
  const bad = parseShareParams("?dir=9&mode=bogus&time=99:99&lang=xx");
  assert.deepEqual(bad, {});

  const it = planJourneys(ds, from.idx, to.idx, 10 * 60, 1)[0] ?? null;
  const shareUrl = buildAbsoluteUrl("https://rajkot-bus.vercel.app", "/", planQs);
  const guText = buildTripShareText({
    from,
    to,
    itinerary: it,
    timeMode: "arrive",
    targetMin: 9 * 60 + 30,
    url: shareUrl,
    lang: "gu",
  });
  assert.ok(guText.includes("ત્રિકોણ બાગ"));
  assert.ok(guText.includes("સુધીમાં પહોંચો"));
  assert.ok(guText.includes(shareUrl));

  const wa = buildWhatsAppUrl(guText);
  assert.ok(wa.startsWith("https://wa.me/?text="));
  assert.equal(decodeURIComponent(wa.replace("https://wa.me/?text=", "")), guText);

  const routeText = buildRouteShareText({ route, headway: 10, url: shareUrl, lang: "en" });
  assert.ok(routeText.includes(`Route ${route.short}`));

  const deps = getStopDepartures(ds, from.idx, 10 * 60, "ALL", 3);
  const stopText = buildStopShareText({ stop: from, departures: deps, url: shareUrl, lang: "gu" });
  assert.ok(stopText.includes("ત્રિકોણ બાગ"));
});

test("trip filters (direct only, BRTS only, fewest stops) work for depart and arrive-by", () => {
  const madhapar = resolveStopParam(ds, "Madhapar Chowk")!;
  const gondal = resolveStopParam(ds, "Gondal Chowk (Brts)")!;
  const brtsOnly = planJourneys(ds, madhapar.idx, gondal.idx, 10 * 60, 12, { mode: "brts" });
  assert.ok(brtsOnly.length > 0, "expected BRTS options between Madhapar and Gondal");
  for (const it of brtsOnly) {
    assert.ok(it.legs.every((l) => l.route.type === "BRTS"));
  }

  const brtsArrive = planJourneysArriveBy(ds, madhapar.idx, gondal.idx, 18 * 60, 12, 17 * 60, {
    mode: "brts",
  });
  assert.ok(brtsArrive.length > 0);
  for (const it of brtsArrive) {
    assert.ok(it.legs.every((l) => l.route.type === "BRTS"));
    assert.ok(it.arrMin + (it.walkTo?.minutes ?? 0) <= 18 * 60);
  }

  const directOnly = planJourneys(ds, madhapar.idx, gondal.idx, 10 * 60, 12, { mode: "direct" });
  assert.ok(directOnly.length > 0);
  for (const it of directOnly) {
    assert.equal(it.kind, "direct");
    assert.equal(it.legs.length, 1);
  }

  const fewest = planJourneys(ds, madhapar.idx, gondal.idx, 10 * 60, 12, { sort: "fewest_stops" });
  assert.ok(fewest.length > 0);
  for (let i = 1; i < fewest.length; i++) {
    assert.ok(fewest[i - 1].totalStops <= fewest[i].totalStops);
  }

  // Non-BRTS corridor returns empty under BRTS filter
  const uni = resolveStopParam(ds, "Saurashtra University")!;
  const aiims = resolveStopParam(ds, "Aiims Hospital")!;
  const noBrts = planJourneys(ds, uni.idx, aiims.idx, 10 * 60, 12, { mode: "brts" });
  assert.equal(noBrts.length, 0);
});

test("walk-to-nearby-stop metadata respects walk speed, bounds, and timing", () => {
  assert.equal(estimateWalkMinutes(1), 1);
  assert.equal(estimateWalkMinutes(80), 1);
  assert.equal(estimateWalkMinutes(240), 3);
  assert.equal(estimateWalkMinutes(241), 4);

  // Verify walkFrom/walkTo invariants across popular and cross-town pairs
  let foundWalk = false;
  for (let i = 0; i < 60 && !foundWalk; i++) {
    const a = ds.popularStops[i];
    for (let j = i + 1; j < 60; j++) {
      const b = ds.popularStops[j];
      if (a.norm === b.norm) continue;
      if (haversineMeters(a.lat, a.lon, b.lat, b.lon) < 1200) continue;
      const results = planJourneys(ds, a.idx, b.idx, 10 * 60, 12);
      for (const it of results) {
        assert.equal(
          it.totalStops,
          it.legs.reduce((sum, l) => sum + l.stopsCount, 0)
        );
        if (it.walkFrom) {
          assert.ok(it.walkFrom.meters <= 360);
          assert.ok(it.depMin >= 10 * 60 + it.walkFrom.minutes);
          foundWalk = true;
        }
        if (it.walkTo) {
          assert.ok(it.walkTo.meters <= 360);
          foundWalk = true;
        }
      }
      if (foundWalk) break;
    }
  }
  assert.ok(foundWalk, "expected at least one itinerary to surface a nearby-stop walk option");

  // Arrive-by respects walkTo when ensuring arrival <= targetMin
  const uni = resolveStopParam(ds, "Saurashtra University")!;
  const aiims = resolveStopParam(ds, "Aiims Hospital")!;
  const arrive = planJourneysArriveBy(ds, uni.idx, aiims.idx, 15 * 60, 10, 10 * 60);
  for (const it of arrive) {
    assert.ok(it.arrMin + (it.walkTo?.minutes ?? 0) <= 15 * 60);
  }
});
