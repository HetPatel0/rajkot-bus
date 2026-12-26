const APP_CACHE = "rajkot-bus-next-v4";
const TILE_CACHE = "rajkot-bus-tiles-v1";
const MAX_TILE_ENTRIES = 160;

const STATIC_ASSETS = [
  "/transit-data.json",
  "/manifest.webmanifest",
  "/maplibre/maplibre-gl-worker.mjs",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(APP_CACHE)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== APP_CACHE && k !== TILE_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  const excess = keys.length - maxEntries;
  await Promise.all(keys.slice(0, excess).map((k) => cache.delete(k)));
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Immutable OpenFreeMap vector tiles & font glyphs: cache-first forever
  if (
    url.origin === "https://tiles.openfreemap.org" &&
    (url.pathname.startsWith("/planet/") || url.pathname.startsWith("/fonts/"))
  ) {
    event.respondWith(
      caches.open(TILE_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const res = await fetch(req);
        if (res.ok) {
          cache.put(req, res.clone()).then(() => trimCache(TILE_CACHE, MAX_TILE_ENTRIES));
        }
        return res;
      })
    );
    return;
  }

  // Same-origin static transit data & MapLibre worker: cache-first
  if (
    url.origin === self.location.origin &&
    (url.pathname === "/transit-data.json" ||
      url.pathname === "/maplibre/maplibre-gl-worker.mjs")
  ) {
    event.respondWith(
      caches.open(APP_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const res = await fetch(req);
        if (res.ok) {
          cache.put(req, res.clone());
        }
        return res;
      })
    );
  }
});
