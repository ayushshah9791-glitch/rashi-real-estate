const PAGE_CACHE_NAME = "rashi-pwa-v2";
const RSC_CACHE_NAME = "rashi-rsc-v2";

const PUBLIC_ROUTES = [
  "/",
  "/about",
  "/team",
  "/team/hajari-shah",
  "/team/subash-shah",
  "/team/rajesh-saha",
  "/shree-tower",
  "/projects",
  "/project/aerial-view",
  "/project/entrance-gate",
  "/project/shree-tower",
  "/project/terrace-garden",
  "/amenities",
  "/gallery",
  "/emi-calculator",
  "/blog",
  "/blog/an-emerging-visionary-real-estate-in-north-eastern-india",
  "/blog/odalbakra-guwahati-connectivity-lokhra-road-dispur",
  "/blog/check-assam-rera-registration-sbua-floor-plans-guwahati",
  "/blog/category/real-estate",
  "/blog/category/guwahati-neighbourhoods",
  "/blog/category/buyer-checklist",
  "/faqs",
  "/contact",
  "/schedule-site-visit",
  "/testimonials/prabhat-jha",
  "/testimonials/sadhin-chakrabarti",
  "/testimonials/susmita-saha",
  "/testimonials/raj-kumar-jha",
  "/privacy-policy",
  "/privacy-rights",
  "/terms-and-conditions",
  "/cookies",
  "/rera-disclaimer",
];

const CORE_OFFLINE_ASSETS = [
  "/assets/branding/logo.png",
  "/assets/branding/favicon.png",
  "/assets/reel/shree-tower-sides-day.webp",
  "/assets/team/hajari-shah-hd.webp",
  "/assets/team/subhash-shah-hd.webp",
  "/assets/team/rajesh-saha-hd.webp",
  "/assets/projects/block-a-floor-plan.webp",
  "/assets/projects/block-b-floor-plan.webp",
  "/assets/floorplans/floorplan-typical-3d.webp",
  "/assets/floorplans/block-b-floorplan-3d.webp",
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

function normalizePagePath(pathname) {
  if (!pathname || pathname === "/") return "/";
  return pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

function extractNextStaticAssets(htmlText) {
  const found = new Set();
  const matches = htmlText.matchAll(/\/_next\/static\/[^"'\s<>\\]+/g);
  for (const m of matches) {
    if (m[0]) found.add(m[0]);
  }
  return Array.from(found);
}

async function precacheRoutesAndChunks() {
  const pageCache = await caches.open(PAGE_CACHE_NAME);
  const discoveredStaticAssets = new Set(CORE_OFFLINE_ASSETS);

  // Batch precaching of all 34 public pages and parse per-page JS/CSS chunks
  for (let i = 0; i < PUBLIC_ROUTES.length; i += 6) {
    const batch = PUBLIC_ROUTES.slice(i, i + 6);
    await Promise.allSettled(
      batch.map(async (route) => {
        try {
          const res = await fetch(route, { cache: "reload", credentials: "same-origin" });
          if (res && res.status === 200) {
            const copy = res.clone();
            await pageCache.put(self.location.origin + route, copy);
            const html = await res.text();
            for (const assetUrl of extractNextStaticAssets(html)) {
              discoveredStaticAssets.add(assetUrl);
            }
          }
        } catch {
          // Ignore transient route fetch errors during install
        }
      })
    );
  }

  // Precache discovered Next.js JS/CSS chunks and core visual assets so offline hydration works on every route
  const staticList = Array.from(discoveredStaticAssets);
  for (let i = 0; i < staticList.length; i += 10) {
    const batch = staticList.slice(i, i + 10);
    await Promise.allSettled(
      batch.map(async (assetPath) => {
        try {
          const fullUrl = self.location.origin + assetPath;
          const existing = await pageCache.match(fullUrl);
          if (existing) return;
          const res = await fetch(fullUrl, { credentials: "same-origin" });
          if (res && res.status === 200) {
            await pageCache.put(fullUrl, res);
          }
        } catch {
          // Continue caching remaining assets
        }
      })
    );
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    precacheRoutesAndChunks().then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== PAGE_CACHE_NAME && k !== RSC_CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function matchCachedPage(request, url) {
  const pageCache = await caches.open(PAGE_CACHE_NAME);
  const cleanUrl = url.origin + normalizePagePath(url.pathname);
  const candidates = [
    request,
    cleanUrl,
    url.origin + url.pathname,
    url.origin + "/",
  ];
  for (const key of candidates) {
    const hit = await pageCache.match(key);
    if (hit) return hit;
  }
  return caches.match("/");
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (shouldBypassUrl(url)) return;

  // Next.js App Router client navigation RSC stream (RSC: 1 or ?_rsc=...)
  const isRscRequest = req.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
  if (isRscRequest) {
    const cleanRscKey = `${url.origin}${normalizePagePath(url.pathname)}?__rsc=1`;
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(RSC_CACHE_NAME).then((c) => c.put(cleanRscKey, copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const rscCache = await caches.open(RSC_CACHE_NAME);
          const cachedRsc = await rscCache.match(cleanRscKey);
          // If cached RSC exists return it cleanly; otherwise error so Next falls back to cached HTML navigation
          return cachedRsc || Response.error();
        })
    );
    return;
  }

  // Full document navigations & page reloads
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const cleanUrl = url.origin + normalizePagePath(url.pathname);
            const copyA = res.clone();
            const copyB = res.clone();
            caches
              .open(PAGE_CACHE_NAME)
              .then((c) => Promise.all([c.put(req, copyA), c.put(cleanUrl, copyB)]))
              .catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const cached = await matchCachedPage(req, url);
          if (cached) return cached;
          return new Response(
            "<!DOCTYPE html><html><body style='font-family:sans-serif;padding:24px'><h1>Shree Tower — Offline Mode</h1><p>Open Shree AI Advisor in the corner for offline specs, RERA details, and EMI answers.</p></body></html>",
            { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
          );
        })
    );
    return;
  }

  // Static JS/CSS/fonts/WebPs/on-demand 3D GLBs (never return undefined)
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && (res.type === "basic" || res.type === "cors")) {
            const copy = res.clone();
            caches.open(PAGE_CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached || Response.error());
      return cached || networkFetch;
    })
  );
});
