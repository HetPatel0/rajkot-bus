import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { CHARTR_PATTERN_MAP } from "../src/lib/chartr-pattern-map";
import {
  CANONICAL_LONG_NAME,
  LIVE_VEHICLE_STALE_MS,
  LONG_NAME_TO_PATTERN,
  MAX_LIVE_ROUTE_VARIANTS,
  enrichLiveArrivals,
  getLongNamesForPatternIndices,
  getLongNamesForRouteShort,
  liveDirectionMatchesDeparture,
  mergeAndDedupeVehicles,
  normalizeAvlsBuses,
  normalizePisResponse,
  shortFromLongName,
  type LiveArrivalGroup,
  type LiveVehicle,
} from "../src/lib/live-transit";
import { hydrateDataset, type TransitDataset } from "../src/lib/transit";

const ds: TransitDataset = hydrateDataset(
  JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/transit-data.json"), "utf8"))
);

test("pattern map covers every GTFS pattern with unique Chartr long_names and matching route shorts", () => {
  assert.equal(CHARTR_PATTERN_MAP.length, ds.patterns.length);
  assert.ok(ds.patterns.length >= 200);
  const seen = new Set<string>();
  CHARTR_PATTERN_MAP.forEach((entry, idx) => {
    assert.ok(entry, `missing mapping at pattern ${idx}`);
    const [longName, routeId, terminal] = entry!;
    assert.equal(typeof longName, "string");
    assert.ok(longName.length > 0);
    assert.ok(!seen.has(longName), `duplicate long_name ${longName}`);
    seen.add(longName);
    assert.ok(typeof routeId === "number" || typeof routeId === "string");
    assert.equal(typeof terminal, "string");

    const pattern = ds.patterns[idx];
    const route = ds.routes[pattern.r];
    assert.equal(shortFromLongName(longName), route.short);
    assert.equal(terminal.toLowerCase(), pattern.h.toLowerCase());
  });
  assert.equal(LONG_NAME_TO_PATTERN.size, ds.patterns.length);
  assert.equal(CANONICAL_LONG_NAME.size, ds.patterns.length);
});

test("route long_name helpers resolve shorts, pattern indices, and case-insensitively", () => {
  assert.equal(shortFromLongName("B1DOWN"), "B1");
  assert.equal(shortFromLongName("R83UP"), "R83");
  assert.equal(shortFromLongName("R1"), "R1");

  const b1 = getLongNamesForRouteShort("b1");
  assert.ok(b1.length >= 2);
  assert.ok(b1.every((ln) => shortFromLongName(ln) === "B1"));
  assert.deepEqual(getLongNamesForRouteShort("UNKNOWN_ROUTE"), []);

  const indices = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const lns = getLongNamesForPatternIndices(indices);
  assert.equal(lns.length, MAX_LIVE_ROUTE_VARIANTS);
  assert.equal(new Set(lns).size, lns.length);
});

test("normalizePisResponse parses nested etas, dedupes per vehicle, sorts by ETA, and ignores invalid rows", () => {
  const knownLn = CHARTR_PATTERN_MAP[0]![0];
  const raw = {
    message: "success",
    stop: { stop_id: 71, updated_at: "12:34 PM", refresh_time: 15000, next_stop: "Test Next" },
    buses: [
      {
        route_long_name: knownLn,
        terminal_stop: "Terminal A",
        etas: [
          { eta: 12, vehicle_id: "GJ-3-100" },
          { eta: "5", vehicle_id: "GJ-3-101" },
          { eta: 8, vehicle_id: "GJ-3-100" }, // duplicate vehicle — keep min (8)
          { eta: -30, vehicle_id: "BAD-NEG" },
          { eta: 999, vehicle_id: "BAD-HUGE" },
          { eta: "not-a-number", vehicle_id: "BAD-NAN" },
        ],
      },
      {
        route_long_name: knownLn,
        terminal_stop: "Terminal A",
        etas: [{ eta: 3, vehicle_id: "GJ-3-102" }],
      },
      {
        route_long_name: "R99DOWN",
        terminal_stop: "Terminal B",
        eta: 7,
        vehicle_id: "V-FLAT",
      },
    ],
    static: [
      { route_long_name: "B1", terminal_stop: "S.T. Bus Stand", frequency: 15, agency: "rrl" },
      { route_long_name: "R9", terminal_stop: "X", frequency: -4 },
      { route_long_name: "R9", terminal_stop: "X", frequency: 0 },
    ],
  };

  const res = normalizePisResponse(raw, { stopId: "71", fetchedAt: 1_700_000_000_000 });
  assert.equal(res.ok, true);
  assert.equal(res.source, "chartr-pis");
  assert.equal(res.stopId, "71");
  assert.equal(res.updatedAt, "12:34 PM");
  assert.equal(res.refreshTimeMs, 15000);
  assert.equal(res.nextStopText, "Test Next");

  assert.equal(res.liveArrivals.length, 2);
  // Group 1 (knownLn at Terminal A) has ETAs 3, 5, 8 (min 3); R99DOWN group has ETA 7 -> group 1 first
  assert.equal(res.liveArrivals[0].routeLongName, knownLn);
  assert.deepEqual(
    res.liveArrivals[0].etas.map((e) => [e.etaMin, e.vehicleId]),
    [
      [3, "GJ-3-102"],
      [5, "GJ-3-101"],
      [8, "GJ-3-100"],
    ]
  );
  assert.equal(res.liveArrivals[0].patternIdx, 0);
  assert.equal(res.liveArrivals[1].routeShort, "R99");

  assert.equal(res.headways.length, 1);
  assert.equal(res.headways[0].frequencyMin, 15);
});

test("normalizePisResponse handles empty live buses with static fallback, failure payloads, and garbage", () => {
  const emptyLive = normalizePisResponse(
    {
      message: "success",
      stop: { updated_at: "01:00 PM" },
      buses: [],
      static: [{ route_long_name: "B1", terminal_stop: "End", frequency: 90 }],
    },
    { stopId: "1", fetchedAt: 1000 }
  );
  assert.equal(emptyLive.ok, true);
  assert.deepEqual(emptyLive.liveArrivals, []);
  assert.equal(emptyLive.headways[0].routeShort, "B1");

  const failure = normalizePisResponse(
    { message: "error", error: "boom", buses: [] },
    { stopId: "1", fetchedAt: 1000 }
  );
  assert.equal(failure.ok, false);
  assert.deepEqual(failure.liveArrivals, []);

  for (const bad of [null, undefined, 42, "oops", []]) {
    const r = normalizePisResponse(bad, { stopId: "9", fetchedAt: 1 });
    assert.equal(r.stopId, "9");
    assert.deepEqual(r.liveArrivals, []);
  }
});

test("normalizeAvlsBuses converts string coords and sec/ms timestamps, drops out-of-region points, flags stale", () => {
  const now = 1_760_000_000_000;
  const longName = CHARTR_PATTERN_MAP[5]![0];
  const payload = {
    status: "success",
    data: [
      {
        id: "BUS-1",
        lat: "22.3028",
        lon: "70.7985",
        orientation: "135",
        ac: "ac",
        timestamp: Math.floor((now - 10_000) / 1000), // unix seconds, fresh
      },
      {
        id: "BUS-2",
        lat: 22.31,
        lon: 70.81,
        timestamp: now - LIVE_VEHICLE_STALE_MS - 5_000, // ms, stale
        ac: "nac",
      },
      { id: "ZERO", lat: "0", lon: "0", timestamp: now / 1000 },
      { id: "NULL-ISLAND-STR", lat: "null", lon: "null" },
      { id: "FAR-AWAY", lat: "19.07", lon: "72.87" }, // Mumbai — outside Saurashtra sanity box
      "not-an-object",
    ],
  };

  const vehicles = normalizeAvlsBuses(payload, longName, now);
  assert.equal(vehicles.length, 2);

  assert.equal(vehicles[0].id, "BUS-1");
  assert.equal(vehicles[0].lat, 22.3028);
  assert.equal(vehicles[0].lng, 70.7985);
  assert.equal(vehicles[0].bearing, 135);
  assert.equal(vehicles[0].ac, "ac");
  assert.equal(vehicles[0].isStale, false);
  assert.equal(vehicles[0].routeShort, shortFromLongName(longName));

  assert.equal(vehicles[1].id, "BUS-2");
  assert.equal(vehicles[1].isStale, true);
  assert.equal(vehicles[1].ac, "nac");

  assert.deepEqual(normalizeAvlsBuses({ status: "error" }, longName, now), []);
  assert.deepEqual(normalizeAvlsBuses(null, longName, now), []);
});

test("mergeAndDedupeVehicles keeps newest report per vehicle id", () => {
  const base: LiveVehicle = {
    id: "V1",
    lat: 22.3,
    lng: 70.8,
    bearing: null,
    ac: null,
    routeLongName: "B1DOWN",
    routeShort: "B1",
    patternIdx: null,
    direction: null,
    timestamp: 1_000,
    isStale: false,
  };
  const newer = { ...base, lat: 22.305, timestamp: 2_000 };
  const olderDup = { ...base, lat: 22.29, timestamp: 500 };
  const other = { ...base, id: "V2", lat: 22.31 };

  const merged = mergeAndDedupeVehicles([[newer], [base, olderDup, other]]);
  assert.equal(merged.length, 2);
  assert.equal(merged.find((v) => v.id === "V1")?.lat, 22.305);
});

test("enrichLiveArrivals attaches GTFS routes, directions, and localized destinations; matches departures", () => {
  // Pick a real stop and a pattern serving it
  const stopIdx = 0;
  const serving = ds.stopPatterns[stopIdx];
  assert.ok(serving && serving.length > 0);
  const targetPatternIdx = serving[0].p;
  const pattern = ds.patterns[targetPatternIdx];
  const route = ds.routes[pattern.r];
  const chartrLongName = CHARTR_PATTERN_MAP[targetPatternIdx]![0];

  const groups: LiveArrivalGroup[] = [
    {
      routeLongName: chartrLongName,
      routeShort: route.short,
      terminalStop: pattern.h,
      patternIdx: targetPatternIdx,
      direction: null,
      etas: [{ etaMin: 4, vehicleId: "V42" }],
    },
    {
      routeLongName: "ZZZUNKNOWNUP",
      routeShort: "ZZZUNKNOWN",
      terminalStop: "Nowhere",
      patternIdx: null,
      direction: null,
      etas: [{ etaMin: 9, vehicleId: null }],
    },
  ];

  const enriched = enrichLiveArrivals(ds, groups, stopIdx);
  assert.equal(enriched.length, 2);
  assert.ok(enriched[0].route);
  assert.equal(enriched[0].route?.short, route.short);
  assert.equal(enriched[0].direction, pattern.d);
  assert.equal(enriched[0].destination, pattern.h);

  assert.equal(enriched[1].route, null);
  assert.equal(enriched[1].direction, null);

  assert.equal(
    liveDirectionMatchesDeparture(enriched[0], { route, direction: pattern.d }),
    true
  );
  assert.equal(
    liveDirectionMatchesDeparture(enriched[0], { route, direction: pattern.d === 0 ? 1 : 0 }),
    false
  );
  assert.equal(
    liveDirectionMatchesDeparture(enriched[1], { route, direction: pattern.d }),
    false
  );
});
