const APP_CACHE = "rajkot-bus-next-v9";
const TILE_CACHE = "rajkot-bus-tiles-v1";
const MAX_TILE_ENTRIES = 240;
const TRIM_EVERY_WRITES = 20;
let tileWritesSinceTrim = 0;

const STATIC_ASSETS = [
  "/transit-data.json",
  "/manifest.webmanifest",
  "/icon.svg",
  "/apple-icon.png",
  "/icon-192.png",
  "/icon-512.png",
];

// Large optional assets cached on first use instead of blocking initial SW install
const ON_DEMAND_STATIC = ["/maplibre/maplibre-gl-worker.mjs"];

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

  // Fetch "/" once, cache it, and precache the hashed JS/CSS/font chunks it references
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

// Allow clicking a local departure notification to focus/open Rajkot Bus
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
      return undefined;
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

function maybeTrimTileCache() {
  tileWritesSinceTrim += 1;
  if (tileWritesSinceTrim < TRIM_EVERY_WRITES) return Promise.resolve();
  tileWritesSinceTrim = 0;
  return trimCache(TILE_CACHE, MAX_TILE_ENTRIES);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never intercept or cache live transit API proxy responses
  if (url.pathname.startsWith("/api/")) return;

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

  // OpenFreeMap vector tiles, font glyphs, sprites (cache-first, batched trim) and styles (SWR)
  if (url.origin === "https://tiles.openfreemap.org") {
    if (
      url.pathname.startsWith("/planet/") ||
      url.pathname.startsWith("/fonts/") ||
      url.pathname.startsWith("/sprites/")
    ) {
      event.respondWith(
        caches.open(TILE_CACHE).then(async (cache) => {
          const cached = await cache.match(req);
          if (cached) return cached;
          const res = await fetch(req);
          if (res.ok) {
            cache.put(req, res.clone()).then(() => maybeTrimTileCache());
          }
          return res;
        })
      );
      return;
    }

    if (url.pathname.startsWith("/styles/")) {
      event.respondWith(
        caches.open(TILE_CACHE).then(async (cache) => {
          const cached = await cache.match(req);
          const networkPromise = fetch(req)
            .then((res) => {
              if (res.ok) {
                cache.put(req, res.clone()).then(() => maybeTrimTileCache());
              }
              return res;
            })
            .catch(() => null);
          if (cached) {
            event.waitUntil(networkPromise);
            return cached;
          }
          return (await networkPromise) || Response.error();
        })
      );
      return;
    }
  }

  // Same-origin hashed Next.js assets, static files & on-demand MapLibre worker: cache-first
  if (url.origin !== self.location.origin) return;
  const isImmutableNext = url.pathname.startsWith("/_next/static/");
  const isStaticAsset =
    STATIC_ASSETS.includes(url.pathname) ||
    ON_DEMAND_STATIC.includes(url.pathname);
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
