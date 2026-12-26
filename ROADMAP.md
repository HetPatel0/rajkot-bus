# Rajkot Bus — Feature Ideas & Roadmap

A simple list of feature ideas to make **Rajkot Bus** more useful for everyday RMTS & BRTS riders.

---

## Already Built

- **Trip planner (`Plan`)** — Direct and 1-transfer routes across 760 stops and 150 RMTS/BRTS routes, leave-now/custom time, popular shortcuts, recent searches, and busiest hubs.
- **Stops & departure boards (`Stops`)** — "Near me" sorting, search, favorite stops, and `All / BRTS / RMTS` filters.
- **Route directory (`Routes`)** — Browse routes, filter frequent/BRTS/RMTS, view headways, direction toggle, and stop timeline.
- **Vector map (`Map`)** — MapLibre GL + OpenFreeMap, Minimal/Detailed styles, light/dark mode, and road-snapped lines via OSRM with offline fallback.
- **Offline-ready PWA** — Installable manifest, service worker caching, and compact `public/transit-data.json`.
- **Analytics** — Vercel Web Analytics (`@vercel/analytics/next`).

---

## Everyday Convenience (Easy Wins)

- [x] **Gujarati language toggle (English / ગુજરાતી)** — Switch buttons, labels, stop names, routes, and messages between English and Gujarati with bilingual search.
- [x] **Shareable trip & route links** — Put the selected From/To stops or route in the URL and add a "Share" button with a WhatsApp-friendly summary (e.g. `?from=Trikon+Baug&to=AIIMS`).
- [x] **Saved daily trips (Home / College / Work)** — Save regular From → To pairs so riders can check the next bus in one tap when opening the app.
- [x] **"Arrive by" time option** — Let riders choose *"I need to reach by 9:00 AM"* and show the latest bus they should catch, alongside "Leave now / Depart at".
- [x] **Better map interactions** — Added a **"My location"** button on the map, clickable stop dots & popup **"View departures →"** actions, live user dot, and distance/walking time from your current location to stops and first boarding stop.

---

## Smarter Trip Planning

- [x] **Walking to a nearby stop** — Suggests *"walk 4 min to X, catch bus Y"* for stops within ~350 m (with dashed walk legs on the map), plus filters for **Direct only**, **Fewest stops**, and **BRTS only**.
- [ ] **2-transfer trips (when needed)** — Add a fallback for 2-transfer rides to connect far corners of Rajkot when no direct or 1-transfer option exists.
- [x] **Last bus / first bus warning** — Highlight *"Last bus tonight in 18 min"* or *"No more buses today — first bus tomorrow at 6:00 AM"* so riders don't get stranded.
- [ ] **Offline printable timetable card** — Download or print a clean single-route timetable image/PDF for seniors or low-network areas.
- [x] **Stop nicknames & spelling help** — Match common local spellings and shortcuts in fuzzy search (e.g. `kalawad`, `bus stand`, `uni`, `railway`, `150 ft`, `gondal`).

---

## Nice-to-Have Polish

- [ ] **Bus departure reminder** — Optional *"Remind me 10 min before"* local notification while the app/PWA is open (no server required).
- [ ] **Estimated fare guide** — Show an approximate RMTS / BRTS ticket price range based on distance or stop count, clearly marked as an estimate since official fares aren't in the GTFS feed.
- [ ] **Route map overview** — View the **full BRTS corridor** or show **all routes passing through a stop** together on the map.
- [x] **Install app prompt & better offline experience** — Added a subtle, dismissible *"Add to Home Screen"* tip for Android/iOS, full app-shell + chunk precaching in `sw.js`, PNG manifest icons, and smoother offline notices.
- [ ] **Custom anonymous stats (Vercel Analytics)** — Track tiny anonymous events for popular searches, most viewed routes, and failed searches (no bus found) to guide future improvements.

---

## Bigger Ideas (Needs a Small Backend)

- [ ] **Live crowd-reported bus locations ("I'm on this bus")** — Since live GPS isn't publicly published by Rajkot Rajpath Limited, riders could optionally tap *"I'm on Bus 14 near Madhapar"* so others see a rough live pin.
- [ ] **Service alerts / delay notes** — Show a simple banner for road closures, festival/mela diversions (e.g. Janmashtami), construction, or timetable changes.

---

## Suggested Top 3 Next Steps

1. **2-transfer fallback** (cover the ~9% of cross-town stop pairs lacking direct or 1-transfer rides)
2. **Custom anonymous stats (Vercel Analytics)** (popular searches, most viewed routes, failed searches)
3. **Route map overview** (full BRTS corridor B1/B2 toggle on the map)
