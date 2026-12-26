const APP_CACHE = "rajkot-bus-next-v6";
const TILE_CACHE = "rajkot-bus-tiles-v1";
const MAX_TILE_ENTRIES = 240;

const STATIC_ASSETS = [
  "/",
  "/transit-data.json",
  "/manifest.webmanifest",
  "/maplibre/maplibre-gl-worker.mjs",
  "/icon.svg",
  "/apple-icon.png",
  "/icon-192.png",
  "/icon-512.png",
];

function extractStaticAssetUrls(html) {
  const matches = new Set();
  const re = /\/_next\/static\/[^"'\\)\s<>]+/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    matches.add(m[0]);
  }
  return Array.from(matches);
}

async function precacheAppShell() {
  const cache = await caches.open(APP_CACHE);
  await Promise.allSettled(STATIC_ASSETS.map((url) => cache.add(url)));

  // Best-effort: parse the app shell HTML so hashed JS/CSS/font chunks are ready
  // even if the rider goes offline immediately after their first visit.
  try {
    const res = await fetch("/");
    if (res.ok) {
      await cache.put("/", res.clone());
      const html = await res.text();
      const assets = extractStaticAssetUrls(html);
      await Promise.allSettled(assets.map((assetUrl) => cache.add(assetUrl)));
    }
  } catch {
    // Ignore transient errors during install
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(precacheAppShell().then(() => self.skipWaiting()));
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

// Warm any lazily-loaded /_next/static/ chunks reported by the page after first visit
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "WARM_STATIC" || !Array.isArray(data.urls)) return;
  const safeUrls = data.urls.filter(
    (u) => typeof u === "string" && u.startsWith("/_next/static/")
  );
  if (!safeUrls.length) return;
  event.waitUntil(
    caches.open(APP_CACHE).then(async (cache) => {
      await Promise.allSettled(
        safeUrls.map(async (u) => {
          const hit = await cache.match(u);
          if (!hit) await cache.add(u);
        })
      );
    })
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

  // Navigation requests (including shareable query-string links): network-first,
  // falling back to the cached "/" app shell when offline.
  if (req.mode === "navigate" && url.origin === self.location.origin) {
    event.respondWith(
      caches.open(APP_CACHE).then(async (cache) => {
        try {
          const res = await fetch(req);
          if (res.ok && url.pathname === "/") {
            cache.put("/", res.clone());
          }
          return res;
        } catch {
          const cachedShell = (await cache.match("/")) || (await cache.match(req));
          if (cachedShell) return cachedShell;
          return new Response(
            "<!doctype html><meta charset='utf-8'><title>Rajkot Bus</title><body style='font-family:system-ui;padding:24px'><h1>Offline</h1><p>Open Rajkot Bus once while online to save the timetable for offline use.</p></body>",
            { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
          );
        }
      })
    );
    return;
  }

  // Immutable OpenFreeMap vector tiles & font glyphs: cache-first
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

  // Same-origin hashed Next.js assets & static transit/icon files: cache-first
  if (url.origin !== self.location.origin) return;
  const isImmutableNext = url.pathname.startsWith("/_next/static/");
  const isStaticAsset = STATIC_ASSETS.includes(url.pathname);
  if (isImmutableNext || isStaticAsset) {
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
