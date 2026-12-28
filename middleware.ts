import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_VER_REDIS_KEY,
  SUPERADMIN_COOKIE_NAME,
  verifySuperadminSessionToken,
} from "@/lib/edge-session";
import { getCanonicalSiteOrigin } from "@/lib/site-origin";
import {
  getBareHost,
  isAdminHost,
  isLocalOrIpHost,
  stripPort,
} from "@/lib/superadmin-url";
import { handleAdminRoute } from "@/lib/admin-router";

function applySecurityHeaders(res: NextResponse, noIndex = false, isHttps = false) {
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("X-Frame-Options", "SAMEORIGIN");
  res.headers.set("X-DNS-Prefetch-Control", "off");
  res.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  res.headers.set("Cross-Origin-Resource-Policy", "same-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  res.headers.set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self' https:; frame-ancestors 'self';");
  if (isHttps) {
    res.headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload"
    );
  }
  if (noIndex) {
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }
  return res;
}

async function getEdgeSessionVersion(): Promise<number | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  try {
    const res = await fetch(
      `${url.replace(/\/$/, "")}/get/${encodeURIComponent(SESSION_VER_REDIS_KEY)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(700),
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { result?: unknown };
    const parsed = Number(json?.result);
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : null;
  } catch {
    return null;
  }
}

async function hasValidAdminCookie(req: NextRequest): Promise<boolean> {
  const signed = req.cookies.get(SUPERADMIN_COOKIE_NAME)?.value;
  if (!signed) return false;
  try {
    const payload = await verifySuperadminSessionToken(decodeURIComponent(signed), "superadmin");
    if (!payload || payload.role !== "superadmin" || typeof payload.ver !== "number") {
      return false;
    }
    const hasRedis = Boolean(
      process.env.UPSTASH_REDIS_REST_URL?.trim() && process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
    );
    const edgeVer = await getEdgeSessionVersion();
    if (hasRedis && edgeVer === null) {
      return false;
    }
    if (edgeVer !== null && payload.ver !== edgeVer) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function resolveSafeRedirectBase(req: NextRequest, adminSubdomain: boolean): string {
  const hostHeader = (req.headers.get("host") || req.nextUrl.host || "").trim();
  const canonicalOrigin = getCanonicalSiteOrigin();
  const canonicalUrl = new URL(canonicalOrigin);
  const canonicalHost = getBareHost(canonicalUrl.hostname);

  let parsedHostHeader: URL | null = null;
  if (hostHeader && !/[\s@/?#\\]/.test(hostHeader)) {
    try {
      const proto = req.nextUrl.protocol === "https:" ? "https:" : "http:";
      const candidate = new URL(`${proto}//${hostHeader}`);
      if (
        candidate.username === "" &&
        candidate.password === "" &&
        candidate.pathname === "/" &&
        candidate.search === "" &&
        candidate.hash === "" &&
        candidate.host.toLowerCase() === hostHeader.toLowerCase()
      ) {
        parsedHostHeader = candidate;
      }
    } catch {
      parsedHostHeader = null;
    }
  }

  if (parsedHostHeader && isLocalOrIpHost(parsedHostHeader.hostname)) {
    return parsedHostHeader.origin;
  }

  const bare = parsedHostHeader
    ? parsedHostHeader.hostname.toLowerCase()
    : stripPort(hostHeader).toLowerCase();

  const verifiedVercelHosts = new Set(
    [
      process.env.VERCEL_URL,
      process.env.VERCEL_BRANCH_URL,
      process.env.VERCEL_PROJECT_PRODUCTION_URL,
      "rashi-real-estate.vercel.app",
    ]
      .filter((h): h is string => Boolean(h && h.trim()))
      .map((h) => h.replace(/^https?:\/\//i, "").trim().toLowerCase())
  );

  if (
    bare === canonicalHost ||
    bare === `admin.${canonicalHost}` ||
    verifiedVercelHosts.has(bare)
  ) {
    return `https://${bare}`;
  }

  return adminSubdomain ? `https://admin.${canonicalHost}` : canonicalOrigin;
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hostHeader = req.headers.get("host") || req.nextUrl.host || "";
  const adminSubdomain = isAdminHost(hostHeader);
  const isHttps =
    req.nextUrl.protocol === "https:" ||
    req.headers.get("x-forwarded-proto") === "https";

  // ========== 9-Layer Admin Security Loop ==========
  // Apply handleAdminRoute for secret hash routing, honeypots, WAF, brute-force
  if (pathname.startsWith("/superadmin") || pathname.startsWith("/admin/")) {
    try {
      const { handleAdminRoute } = await import("@/lib/admin-router");
      const adminResult = await handleAdminRoute(req);
      if (adminResult) return adminResult;
    } catch (err) {
      console.error("Admin security check failed:", err);
      // Fall through on error (don't block legitimate access due to config issues)
    }
  }

  if (
    process.env.NODE_ENV === "production" &&
    !isHttps &&
    !isLocalOrIpHost(hostHeader)
  ) {
    if (pathname.startsWith("/api/")) {
      const upgradeRes = NextResponse.json(
        {
          ok: false,
          code: "https_required",
          error: "HTTPS transport is required for production endpoints.",
        },
        {
          status: 426,
          headers: { Upgrade: "TLS/1.3", "Cache-Control": "no-store" },
        }
      );
      return applySecurityHeaders(upgradeRes, true, false);
    }

    const safeBase = resolveSafeRedirectBase(req, adminSubdomain);
    const safeOrigin = new URL(safeBase).origin;
    const normalizedPath = "/" + pathname.replace(/\\/g, "/").replace(/^\/+/, "");
    const redirectTarget = new URL(`${normalizedPath}${search}`, safeOrigin);
    if (redirectTarget.origin === safeOrigin) {
      return applySecurityHeaders(
        NextResponse.redirect(redirectTarget, 301),
        normalizedPath.startsWith("/superadmin") || normalizedPath.startsWith("/admin"),
        false
      );
    }
  }

  if (pathname.startsWith("/api/")) {
    const isProtectedApi =
      pathname.startsWith("/api/superadmin") || pathname.startsWith("/api/admin");
    return applySecurityHeaders(NextResponse.next(), isProtectedApi, isHttps);
  }

  if (!adminSubdomain && (pathname === "/admin" || pathname.startsWith("/admin/"))) {
    const safeBase = resolveSafeRedirectBase(req, false);
    const res = NextResponse.redirect(new URL("/superadmin", safeBase), 307);
    return applySecurityHeaders(res, true, isHttps);
  }

  // Allowlist canonical domain for production 308 subdomain redirect (prevents Host open redirect)
  const canonicalUrl = new URL(getCanonicalSiteOrigin());
  const canonicalHost = getBareHost(canonicalUrl.hostname);
  const isCustomProdDomain =
    !isLocalOrIpHost(hostHeader) &&
    !stripPort(hostHeader).endsWith(".vercel.app") &&
    canonicalHost === getBareHost(hostHeader);

  if (!adminSubdomain && isCustomProdDomain && pathname.startsWith("/superadmin")) {
    const rawSub = pathname.replace(/^\/superadmin/, "").replace(/\\/g, "/");
    const subPath = rawSub ? "/" + rawSub.replace(/^\/+/, "") : "/";
    try {
      const redirectTarget = new URL(`https://admin.${canonicalHost}${subPath}${search}`);
      if (redirectTarget.hostname === `admin.${canonicalHost}`) {
        return applySecurityHeaders(NextResponse.redirect(redirectTarget, 308), true, isHttps);
      }
    } catch {
      // Fall through if malformed search
    }
  }

  const normalizedAdminPath = "/" + pathname.replace(/^\/+/, "").replace(/\\/g, "/");
  const effectivePath = adminSubdomain
    ? normalizedAdminPath === "/"
      ? "/superadmin"
      : normalizedAdminPath.startsWith("/superadmin")
      ? normalizedAdminPath
      : `/superadmin${normalizedAdminPath}`
    : pathname;

  // Single canonical portal auth guard for both admin.<domain> and direct routes
  if (effectivePath.startsWith("/superadmin/portal")) {
    const authed = await hasValidAdminCookie(req);
    if (!authed) {
      const loginTarget = adminSubdomain ? "/" : "/superadmin";
      const safeBase = resolveSafeRedirectBase(req, adminSubdomain);
      return applySecurityHeaders(
        NextResponse.redirect(new URL(loginTarget, safeBase), 307),
        true,
        isHttps
      );
    }
  }

  if (adminSubdomain) {
    const rewriteUrl = req.nextUrl.clone();
    rewriteUrl.pathname = effectivePath;
    rewriteUrl.search = search;
    return applySecurityHeaders(NextResponse.rewrite(rewriteUrl), true, isHttps);
  }

  const shouldNoIndex = effectivePath.startsWith("/superadmin") || effectivePath.startsWith("/admin");
  const nextRes = NextResponse.next();
  if (
    !shouldNoIndex &&
    !adminSubdomain &&
    req.method === "GET" &&
    !req.nextUrl.searchParams.has("studioPreview") &&
    !req.cookies.get(SUPERADMIN_COOKIE_NAME)?.value
  ) {
    // Allow Vercel Edge CDN (bom1/global) to cache public HTML cleanly while browsers revalidate
    nextRes.headers.set("Vercel-CDN-Cache-Control", "public, s-maxage=30, stale-while-revalidate=300");
    nextRes.headers.set("CDN-Cache-Control", "public, s-maxage=30, stale-while-revalidate=300");
  }
  return applySecurityHeaders(nextRes, shouldNoIndex, isHttps);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|assets/|models/|textures/|walkthrough/|draco/|favicon.ico|.*\\.(?:webp|png|jpg|jpeg|svg|glb|json|woff2|css|js)$).*)",
  ],
};
