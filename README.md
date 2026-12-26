# Rajkot Bus

A minimal, offline-ready web app for navigating **Rajkot's RMTS & BRTS** city buses — built with **Next.js 15**, **TypeScript**, **Tailwind CSS v4**, and **MapLibre GL**.

Designed for quick everyday use on both desktop (split-screen workspace with persistent vector map) and mobile (single-column thumb-friendly layout with bottom navigation).

> **100% Frontend / Static** — No backend, no database, no API keys. Ready to deploy straight to Vercel, Netlify, or Cloudflare Pages.

---

## Features

- **Trip Planner (`Plan`)**
  - Autocomplete search across **760 stops** with automatic platform grouping (same-name / within 180 m).
  - Finds **direct buses** and **1-transfer connections** across **150 RMTS & BRTS routes** with departure countdowns, ride duration, and transfer wait times.
  - Supports **Leave now (IST)** or custom departure times, stop swap, popular shortcuts, recent searches (`localStorage`), and 1-tap **Busiest hubs**.
- **Stops & Departure Boards (`Stops`)**
  - **"Near me"** geolocation sorting by distance, search across all stops, and saved favorite stops (`localStorage`).
  - Live-updating **next scheduled departures** with `All / BRTS / RMTS` filters and quick `From here` / `To here` planning shortcuts.
- **Route Directory (`Routes`)**
  - Filter all 150 routes (`All`, `BRTS`, `RMTS`, `Frequent`).
  - Inspect service span, daily trips, estimated headway, direction toggle, upcoming start times, and full stop-by-stop timeline.
- **Vector Map (`Map`)**
  - Powered by **MapLibre GL v6 + OpenFreeMap** vector tiles (zero API keys, crisp Retina labels).
  - Toggle between **Minimal (`Positron`)** and **Detailed (`Liberty`)** map styles.
  - **Road-snapped route lines** via OSRM with instant offline straight-line fallback and in-memory caching.
  - Self-hosted MapLibre v6 worker in `public/maplibre/`.
- **Offline-Ready PWA**
  - Installable web app manifest (`public/manifest.webmanifest`) and service worker (`public/sw.js`).
  - Entire network compressed to **`public/transit-data.json` (146 KB raw / ~35 KB gzipped)**.
- **Keyboard Shortcut**
  - Press `/` on desktop to jump straight to the active search input.

---

## Data Source & Limitations

This app uses **static GTFS schedule data** (no live bus GPS):

- **Agency:** Rajkot Rajpath Limited (RRL)
- **Source:** [`croyla/rrl-gtfs`](https://github.com/croyla/rrl-gtfs) (indexed on Mobility Database as [`mdb-3142`](https://mobilitydatabase.org/feeds/gtfs/mdb-3142), **MIT-0** license)
- **Coverage:** **150 routes** (148 RMTS + 2 BRTS), **760 stops**, **3,140 daily trips**, **93,431 stop times**
- **Feed window:** `2026-11-16` to `2027-05-15` (single daily schedule; holiday exceptions are not modeled separately)

> Real-time bus GPS (`GTFS-RT`) is not publicly published by Rajkot Rajpath Limited / Chartr Mobility, so all arrival and departure times are **scheduled times**.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | [Next.js 15](https://nextjs.org/) (App Router, Static Prerender) |
| Language | TypeScript |
| Styling | Tailwind CSS v4 |
| Vector Map | [MapLibre GL v6](https://maplibre.org/) + [OpenFreeMap](https://openfreemap.org/) |
| Road Routing | [OSRM](https://project-osrm.org/) (client-side geometry snapping + fallback) |
| Icons | [Lucide React](https://lucide.dev/) |
| Font | Plus Jakarta Sans (`next/font/google`) |
| Data Pipeline | Python 3 (`scripts/build_data.py`) |

---

## Local Development

```bash
git clone https://github.com/HetPatel0/rajkot-bus.git
cd rajkot-bus
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

To test on your phone over the same Wi-Fi network:

```bash
pnpm dev:mobile
```

### Other scripts

```bash
pnpm typecheck   # TypeScript check
pnpm build       # Production build
pnpm start       # Serve production build locally
```

*(Note: Scripts invoke `node node_modules/next/dist/bin/next` directly so they work seamlessly even on filesystems without execute bits like NTFS/`fuseblk`.)*

---

## Deploy on Vercel

1. Import this repository in [Vercel](https://vercel.com/new).
2. Keep the default **Next.js** preset — no environment variables or backend setup required.
3. Click **Deploy**.

---

## Refreshing the GTFS Data

When `croyla/rrl-gtfs` publishes a monthly update:

```bash
curl -sL -o data/gtfs_compat.zip "https://raw.githubusercontent.com/croyla/rrl-gtfs/main/gtfs_compat.zip"
pnpm data:build
```

This regenerates `public/transit-data.json` with pattern deduplication and rebuilds all stop/route indexes.

---

## Project Structure

```text
├── data/
│   └── gtfs_compat.zip          # Upstream Rajkot GTFS schedule archive
├── public/
│   ├── maplibre/                # Self-hosted MapLibre GL v6 worker
│   ├── icon.svg
│   ├── manifest.webmanifest     # PWA manifest
│   ├── sw.js                    # Offline service worker
│   └── transit-data.json        # Compact app-ready dataset (146 KB)
├── scripts/
│   └── build_data.py            # GTFS → compact JSON converter
└── src/
    ├── app/
    │   ├── globals.css          # Theme tokens & MapLibre overrides
    │   ├── layout.tsx
    │   └── page.tsx
    ├── components/
    │   ├── PlanView.tsx         # Trip planner + direct/transfer results
    │   ├── RajkotBusApp.tsx     # Responsive shell & desktop split layout
    │   ├── RouteBadge.tsx       # BRTS/RMTS badge
    │   ├── RoutesView.tsx       # Route directory & stop timeline
    │   ├── StopAutocomplete.tsx # Accessible fuzzy stop picker
    │   ├── StopsView.tsx        # Nearby stops, favorites & departures
    │   └── TransitMap.tsx       # MapLibre GL + OpenFreeMap + OSRM map
    └── lib/
        ├── routing-geometry.ts  # OSRM road snapping with caching & fallback
        └── transit.ts           # Pattern-indexed routing & schedule engine
```

---

## License

Transit schedule data from `croyla/rrl-gtfs` is licensed under **MIT-0**. Application code is open source under the **MIT License**.
