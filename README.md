# Rajkot Bus

A minimal, offline-ready web app for navigating **Rajkot's RMTS & BRTS** city buses — built with **Next.js 15**, **TypeScript**, **Tailwind CSS v4**, and **MapLibre GL**.

Designed for quick everyday use on both desktop (split-screen workspace with persistent vector map) and mobile (single-column thumb-friendly layout with bottom navigation).

> **GTFS schedules + optional Chartr live data** — Static GTFS timetables, trip planning, and maps work offline with no setup. When online, lightweight Next.js Route Handlers proxy **Chartr PIS live ETAs** and **Chartr AVLS bus GPS** server-side; if live feeds are unavailable or unreachable, the UI falls back cleanly to scheduled times.

---

## Features

- **Trip Planner (`Plan`)**
  - Autocomplete search across **760 stops** with automatic platform grouping (same-name / within 180 m).
  - Finds **direct buses** and **1-transfer connections** across **150 RMTS & BRTS routes** with departure countdowns, ride duration, and transfer wait times.
  - Supports **Leave now (IST)** or custom departure times, stop swap, popular shortcuts, recent searches (`localStorage`), and 1-tap **Busiest hubs**.
- **Stops & Live Arrival Boards (`Stops`)**
  - **"Near me"** geolocation sorting by distance, search across all stops, and saved favorite stops (`localStorage`).
  - **Live ETAs from Chartr PIS** (when buses are reporting) shown above scheduled departures, with vehicle IDs, headsigns, last-updated time, and manual refresh.
  - Live-updating **scheduled departures** with `All / BRTS / RMTS` filters and quick `From here` / `To here` planning shortcuts.
- **Route Directory & Live GPS (`Routes`)**
  - Filter all 150 routes (`All`, `BRTS`, `RMTS`, `Frequent`).
  - Inspect service span, daily trips, estimated headway, direction toggle, upcoming start times, and full stop-by-stop timeline.
  - **Live bus GPS status & vehicle chips** per route direction (Chartr AVLS), with AC/Non-AC tags and a jump to the map.
- **Vector Map with Live Bus Markers (`Map`)**
  - Powered by **MapLibre GL v6 + OpenFreeMap** vector tiles (zero map API keys, crisp Retina labels).
  - Toggle between **Minimal (`Positron`)** and **Detailed (`Liberty`)** map styles.
  - **Live bus markers** for the selected route direction, itinerary legs, or BRTS corridor (`B1`/`B2`), with click popups, stale/last-known styling, and a `Chartr GPS` status badge. Real GPS markers are green/amber circles with halo labels; schedule-simulated buses (toggle labeled **Schedule buses**, with an amber "Estimated from schedule" note) remain visually distinct and labeled.
  - **Road-snapped route lines** via OSRM with instant offline straight-line fallback and in-memory caching.
  - Self-hosted MapLibre v6 worker in `public/maplibre/`.
- **Bilingual (English + ગુજરાતી)**
  - Full UI localization including live arrival/GPS status strings, stop names, and route names.
- **Offline-Ready PWA**
  - Installable web app manifest (`public/manifest.webmanifest`) and service worker (`public/sw.js`).
  - Entire network compressed to **`public/transit-data.json` (~146 KB raw)**.
  - Service worker never caches `/api/` proxy responses.
- **Keyboard Shortcut**
  - Press `/` on desktop to jump straight to the active search input.

---

## Data Sources & Live Feed Status

### Scheduled data (GTFS)

- **Agency:** Rajkot Rajpath Limited (RRL)
- **Source:** [`croyla/rrl-gtfs`](https://github.com/croyla/rrl-gtfs) (indexed on Mobility Database as [`mdb-3142`](https://mobilitydatabase.org/feeds/gtfs/mdb-3142), **MIT-0** license)
- **Coverage:** **150 routes** (148 RMTS + 2 BRTS), **760 stops**, **3,140 daily trips**, **93,431 stop times**
- **Feed window:** `2026-11-16` to `2027-05-15` (single daily schedule; holiday exceptions are not modeled separately)

### Live data (Chartr)

Live ETAs and bus positions are fetched from Chartr's operational feeds via server-side proxy routes:

| Feed | Upstream endpoint | App proxy route |
| --- | --- | --- |
| Passenger Information System (ETAs, headways) | `POST prod-rrl-pis.chartr.in/get_buses_eta` | `GET /api/transit/arrivals?stopId=...&lat=...&lon=...` |
| Automatic Vehicle Location System (bus GPS) | `POST prod-rrl-live-data-api.chartr.in/buses-on-route` | `GET /api/transit/route-buses?ln=B1DOWN,...` (or `?route=B1`) |
| Route / pattern metadata | `GET rrl-routesapi.chartr.in/routes` | Mapped offline in `src/lib/chartr-pattern-map.ts` |

**Why a server proxy?** The PIS and AVLS upstream hosts do not send browser CORS headers (`Access-Control-Allow-Origin`), and the `x-api-key` credential stays server-side (`CHARTR_API_KEY`, never `NEXT_PUBLIC_*`).

**Graceful fallback & politeness:**
- All **267/267 GTFS patterns** are mapped 1-to-1 to Chartr `long_name` values in `src/lib/chartr-pattern-map.ts`; GTFS stop IDs match Chartr stop IDs.
- Server cache TTLs: **10 s** for PIS ETAs, **12 s** for AVLS positions, **20 s** negative cache for upstream errors/timeouts, with an **8 s** upstream timeout and in-flight request deduplication.
- Client hooks poll every **20 s** only while the browser tab is visible (refresh on return after >15 s), deduplicate in-flight requests, and keep last-known vehicle positions marked as stale if the feed temporarily drops.
- Proxy routes return HTTP `200` with `{ ok: false, error, ... }` on handled upstream failures (`400` only for invalid query parameters), and always send `Cache-Control: no-store, max-age=0`.

> **Current upstream availability note:** Chartr's live ETAs/GPS are used automatically whenever buses report. At times the AVLS endpoint may return upstream `502` from its load balancer and PIS `buses` arrays may be empty (e.g., off-peak hours or tracking outage). In those states the UI shows a live-feed status message and continues to show scheduled GTFS departures.

**Scope:** Only public operational transit data (PIS arrivals, AVLS positions on routes) is consumed. No user, ticket, payment, or authentication endpoints are called.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | [Next.js 15](https://nextjs.org/) (App Router, SSR/Static pages + Node Route Handlers) |
| Language | TypeScript |
| Styling | Tailwind CSS v4 |
| Vector Map | [MapLibre GL v6](https://maplibre.org/) + [OpenFreeMap](https://openfreemap.org/) |
| Road Routing | [OSRM](https://project-osrm.org/) (client-side geometry snapping + fallback) |
| Live Transit | Chartr PIS (ETAs) & AVLS (bus GPS) via server proxy |
| Icons | [Lucide React](https://lucide.dev/) |
| Font | Plus Jakarta Sans (`next/font/google`) |
| Data Pipeline | Python 3 (`scripts/build_data.py`) |

---

## Local Development

```bash
git clone https://github.com/HetPatel0/rajkot-bus.git
cd rajkot-bus
pnpm install
cp .env.example .env.local   # optional — defaults work out of the box
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

To test on your phone over the same Wi-Fi network:

```bash
pnpm dev:mobile
```

### Environment variables (server-only)

| Variable | Default | Description |
| --- | --- | --- |
| `CHARTR_API_KEY` | `test` | Sent as `x-api-key` to Chartr upstream servers. Never exposed to the browser. |
| `CHARTR_PIS_BASE_URL` | `https://prod-rrl-pis.chartr.in` | Optional PIS base URL override. |
| `CHARTR_LIVE_BASE_URL` | `https://prod-rrl-live-data-api.chartr.in` | Optional AVLS base URL override. |

### Other scripts

```bash
pnpm typecheck   # TypeScript check
pnpm test        # Node unit tests (transit engine, share, reminders, live normalizers & mapping)
pnpm build       # Production build
pnpm start       # Serve production build locally
```

*(Note: Scripts invoke `node node_modules/next/dist/bin/next` directly so they work seamlessly even on filesystems without execute bits like NTFS/`fuseblk`.)*

`pnpm-workspace.yaml` allowlists `esbuild`'s build script for pnpm 12+ (`tsx` needs esbuild). On NTFS/`noexec` mounts where native binaries can't be `execve`'d, copy `node_modules/.pnpm/@esbuild+*/node_modules/@esbuild/linux-*/bin/esbuild` to a `+x` path like `/tmp/esbuild` and run commands with `ESBUILD_BINARY_PATH=/tmp/esbuild`.

---

## Deploy on Vercel

1. Import this repository in [Vercel](https://vercel.com/new).
2. Keep the default **Next.js** preset. The app works out of the box without environment variables; optionally set `CHARTR_API_KEY` (and base URL overrides) in **Project Settings → Environment Variables**.
3. Click **Deploy**.

> **Note on static export:** Live ETAs and bus GPS rely on Next.js Route Handlers (`src/app/api/transit/...`), which run as Node serverless functions on Vercel. Do **not** set `output: "export"` if you want live data. On purely static hosts without Node functions, the GTFS schedules, planner, and map still work and the UI falls back to scheduled times.

---

## Refreshing the GTFS Data

When `croyla/rrl-gtfs` publishes a monthly update:

```bash
curl -sL -o data/gtfs_compat.zip "https://raw.githubusercontent.com/croyla/rrl-gtfs/main/gtfs_compat.zip"
pnpm data:build
```

This regenerates `public/transit-data.json` with pattern deduplication and rebuilds all stop/route indexes.

> If pattern indices change, verify `src/lib/chartr-pattern-map.ts` (`CHARTR_PATTERN_MAP`) still aligns each `patternIdx` with its Chartr `long_name` (`pnpm test` checks that mapped route shorts and terminal headsigns match).

---

## Project Structure

```text
├── data/
│   └── gtfs_compat.zip          # Upstream Rajkot GTFS schedule archive
├── public/
│   ├── maplibre/                # Self-hosted MapLibre GL v6 worker
│   ├── icon.svg
│   ├── manifest.webmanifest     # PWA manifest
│   ├── sw.js                    # Offline service worker (bypasses /api/)
│   └── transit-data.json        # Compact app-ready dataset (~146 KB)
├── scripts/
│   └── build_data.py            # GTFS → compact JSON converter
├── tests/
│   ├── features.test.ts         # Schedule, planner, share & reminder unit tests
│   └── live-transit.test.ts     # Live normalizer, dedupe & pattern map unit tests
└── src/
    ├── app/
    │   ├── api/transit/
    │   │   ├── arrivals/route.ts    # Server proxy: stop live ETAs (Chartr PIS)
    │   │   └── route-buses/route.ts # Server proxy: live bus GPS (Chartr AVLS)
    │   ├── globals.css          # Theme tokens & MapLibre overrides
    │   ├── layout.tsx
    │   └── page.tsx
    ├── components/
    │   ├── PlanView.tsx         # Trip planner + direct/transfer results
    │   ├── RajkotBusApp.tsx     # Responsive shell & desktop split layout
    │   ├── RouteBadge.tsx       # BRTS/RMTS badge
    │   ├── RoutesView.tsx       # Route directory, stop timeline & live GPS status
    │   ├── StopAutocomplete.tsx # Accessible fuzzy stop picker
    │   ├── StopsView.tsx        # Nearby stops, live ETAs & scheduled departures
    │   └── TransitMap.tsx       # MapLibre GL + OpenFreeMap + OSRM + live bus layers
    └── lib/
        ├── chartr-pattern-map.ts # Verified GTFS pattern → Chartr long_name mapping
        ├── chartr-server.ts     # Server-only cached Chartr fetchers & timeouts
        ├── live-transit.ts      # Shared PIS/AVLS types, normalizers & matching
        ├── use-live-transit.ts  # Client polling hooks (visibility-aware, deduped)
        ├── routing-geometry.ts  # OSRM road snapping with caching & fallback
        └── transit.ts           # Pattern-indexed routing & schedule engine
```

---

## License

Transit schedule data from `croyla/rrl-gtfs` is licensed under **MIT-0**. Application code is open source under the **MIT License**. Live transit data is provided by Chartr Mobility / Rajkot Rajpath Limited's operational feeds.
