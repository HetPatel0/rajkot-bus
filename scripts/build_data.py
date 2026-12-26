#!/usr/bin/env python3
"""Convert data/gtfs_compat.zip into a compact, app-ready public/transit-data.json."""

from __future__ import annotations

import csv
import io
import json
import os
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GTFS_ZIP = ROOT / "data" / "gtfs_compat.zip"
OUT_FILE = ROOT / "public" / "transit-data.json"


def to_minutes(hhmmss: str) -> int:
    h, m, s = hhmmss.strip().split(":")
    return int(h) * 60 + int(m) + (1 if int(s) >= 30 else 0)


def main() -> None:
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(GTFS_ZIP) as z:
        feed_info_rows = list(csv.DictReader(io.StringIO(z.read("feed_info.txt").decode("utf-8"))))
        agency_rows = list(csv.DictReader(io.StringIO(z.read("agency.txt").decode("utf-8"))))
        route_rows = list(csv.DictReader(io.StringIO(z.read("routes.txt").decode("utf-8"))))
        stop_rows = list(csv.DictReader(io.StringIO(z.read("stops.txt").decode("utf-8"))))
        trip_rows = list(csv.DictReader(io.StringIO(z.read("trips.txt").decode("utf-8"))))
        stop_time_rows = list(csv.DictReader(io.StringIO(z.read("stop_times.txt").decode("utf-8"))))

    # Index stops: [stop_id, name, lat, lon]
    stops = []
    stop_id_to_idx: dict[str, int] = {}
    for row in stop_rows:
        idx = len(stops)
        stop_id_to_idx[row["stop_id"]] = idx
        stops.append([
            row["stop_id"],
            row["stop_name"].strip(),
            round(float(row["stop_lat"]), 6),
            round(float(row["stop_lon"]), 6),
        ])

    # Group stop_times by trip_id
    times_by_trip: dict[str, list[tuple[int, int, int]]] = defaultdict(list)
    for row in stop_time_rows:
        sid = row["stop_id"]
        if sid not in stop_id_to_idx:
            continue
        seq = int(row["stop_sequence"])
        dep = to_minutes(row["departure_time"])
        times_by_trip[row["trip_id"]].append((seq, stop_id_to_idx[sid], dep))

    # Index routes: sort BRTS first, then RMTS numerically
    def route_sort_key(r: dict[str, str]):
        sn = r["route_short_name"].strip()
        prefix = 0 if sn.startswith("B") else 1
        digits = "".join(ch for ch in sn[1:] if ch.isdigit())
        suffix = "".join(ch for ch in sn[1:] if not ch.isdigit())
        return (prefix, int(digits) if digits else 9999, suffix, sn)

    route_rows.sort(key=route_sort_key)
    routes = []
    route_id_to_idx: dict[str, int] = {}
    for r in route_rows:
        idx = len(routes)
        route_id_to_idx[r["route_id"]] = idx
        sn = r["route_short_name"].strip()
        routes.append({
            "id": r["route_id"],
            "short": sn,
            "long": r["route_long_name"].strip(),
            "type": "BRTS" if sn.startswith("B") else "RMTS",
            "trips": 0,
            "first": None,
            "last": None,
            "headsigns": [],
            "patterns": [],
        })

    # Deduplicate stop sequences into patterns per route+direction
    # Each pattern: { dir, headsign, stops: [stopIdx...], offsets: [minFromStart...], starts: [startMin...] }
    pattern_map: dict[tuple[int, int, str, tuple[int, ...], tuple[int, ...]], int] = {}
    patterns: list[dict] = []

    trip_count_used = 0
    stop_trip_counts = Counter()

    for t in trip_rows:
        rid = t["route_id"]
        tid = t["trip_id"]
        if rid not in route_id_to_idx or tid not in times_by_trip:
            continue
        st_list = sorted(times_by_trip[tid], key=lambda x: x[0])
        if len(st_list) < 2:
            continue
        ridx = route_id_to_idx[rid]
        direction = int(t.get("direction_id") or 0)
        headsign = (t.get("trip_headsign") or "").strip()
        stop_seq = tuple(x[1] for x in st_list)
        start_min = st_list[0][2]
        offsets = tuple(x[2] - start_min for x in st_list)

        key = (ridx, direction, headsign, stop_seq, offsets)
        if key not in pattern_map:
            pidx = len(patterns)
            pattern_map[key] = pidx
            patterns.append({
                "r": ridx,
                "d": direction,
                "h": headsign,
                "s": list(stop_seq),
                "o": list(offsets),
                "t": [],
            })
            routes[ridx]["patterns"].append(pidx)
            if headsign and headsign not in routes[ridx]["headsigns"]:
                routes[ridx]["headsigns"].append(headsign)

        pidx = pattern_map[key]
        patterns[pidx]["t"].append(start_min)
        trip_count_used += 1

        route_obj = routes[ridx]
        route_obj["trips"] += 1
        end_min = start_min + offsets[-1]
        if route_obj["first"] is None or start_min < route_obj["first"]:
            route_obj["first"] = start_min
        if route_obj["last"] is None or end_min > route_obj["last"]:
            route_obj["last"] = end_min

        for sidx in stop_seq:
            stop_trip_counts[sidx] += 1

    # Sort departure start times in each pattern
    for p in patterns:
        p["t"].sort()

    # Check if offsets can be deduplicated too: build compact tuple for stops
    # Add trip count to each stop so we can highlight major hubs
    for idx, s in enumerate(stops):
        s.append(stop_trip_counts[idx])

    meta = {
        "agency": agency_rows[0]["agency_name"] if agency_rows else "Rajkot Rajpath Limited",
        "agencyUrl": agency_rows[0]["agency_url"] if agency_rows else "https://rajkotrajpath.com",
        "timezone": agency_rows[0]["agency_timezone"] if agency_rows else "Asia/Kolkata",
        "feedStart": feed_info_rows[0]["feed_start_date"] if feed_info_rows else "",
        "feedEnd": feed_info_rows[0]["feed_end_date"] if feed_info_rows else "",
        "routeCount": len(routes),
        "stopCount": len(stops),
        "tripCount": trip_count_used,
        "patternCount": len(patterns),
        "source": "croyla/rrl-gtfs (Mobility Database mdb-3142, MIT-0)",
    }

    payload = {
        "meta": meta,
        "stops": stops,
        "routes": routes,
        "patterns": patterns,
    }

    with open(OUT_FILE, "w", encoding="utf-8") as f:
        json.dump(payload, f, separators=(",", ":"), ensure_ascii=False)

    size_kb = os.path.getsize(OUT_FILE) / 1024
    print(f"Wrote {OUT_FILE}: {size_kb:.1f} KB")
    print(f"Meta: {json.dumps(meta, indent=2)}")


if __name__ == "__main__":
    main()
