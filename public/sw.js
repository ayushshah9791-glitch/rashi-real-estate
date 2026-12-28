const CACHE_VERSION = "rashi-pwa-v1";
const PRECACHE_URLS = [
  "/",
  "/shree-tower",
  "/emi-calculator",
  "/projects",
  "/amenities",
  "/faqs",
  "/contact",
  "/schedule-site-visit",
  "/privacy-rights",
  "/assets/branding/logo.png",
  "/assets/branding/favicon.png",
  "/assets/reel/shree-tower-sides-day.webp",
];

const BYPASS_PREFIXES = [
  "/superadmin",
  "/admin",
  "/api/",
  "/_next/webpack-hmr",
];

function shouldBypassUrl(url) {
  if (url.origin !== self.location.origin) return true;
  return BYPASS_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((u) =>
            cache.add(new Request(u, { cache: "reload" })).catch(() => undefined)
          )
        )
      )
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
            .filter((k) => k !== CACHE_VERSION)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (shouldBypassUrl(url)) return;

  // Navigation requests: network-first with instant cached route or home shell fallback
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (cached) return cached;
          const fallback = await caches.match("/");
          if (fallback) return fallback;
          return new Response(
            "<!DOCTYPE html><html><body style='font-family:sans-serif;padding:24px'><h1>Shree Tower — Offline Mode</h1><p>Open Shree AI Advisor in the corner for offline 2 &amp; 3 BHK specs, RERA details, and EMI answers.</p></body></html>",
            { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
          );
        })
    );
    return;
  }

  // Static assets, images & public pages: stale-while-revalidate for Blinkit-fast responsiveness
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
