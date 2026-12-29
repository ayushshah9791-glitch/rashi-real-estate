import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_VER_REDIS_KEY,
  SUPERADMIN_COOKIE_NAME,
  verifySuperadminSessionToken,
} from "@/lib/edge-session";
import {
  STEALTH_GATE_COOKIE_NAME,
  createStealthGateToken,
  detectEdgeWafAttack,
  recordEdgeHoneypotHit,
  verifyStealthGateToken,
  verifyStealthSlug,
} from "@/lib/edge-stealth";
import { getCanonicalSiteOrigin } from "@/lib/site-origin";
import {
  getBareHost,
  isAdminHost,
  isLocalOrIpHost,
  stripPort,
} from "@/lib/superadmin-url";

function applySecurityHeaders(res: NextResponse, noIndex = false, isHttps = false) {
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("X-Frame-Options", "SAMEORIGIN");
  res.headers.set("X-DNS-Prefetch-Control", "off");
  res.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  res.headers.set("Cross-Origin-Resource-Policy", "same-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=(self), payment=()");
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
      process.env.UPSTASH_REDIS_REST_URL?.trim() &&
        process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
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

function isHoneyTrapProbePath(pathname: string): boolean {
  const p = pathname.toLowerCase();
  return (
    p === "/superadmin" ||
    p.startsWith("/superadmin/") ||
    p === "/admin" ||
    p.startsWith("/admin/") ||
    p === "/wp-admin" ||
    p.startsWith("/wp-admin/") ||
    p === "/wp-login.php" ||
    p === "/administrator" ||
    p.startsWith("/administrator/") ||
    p === "/phpmyadmin" ||
    p.startsWith("/phpmyadmin/") ||
    p === "/cpanel"
  );
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hostHeader = req.headers.get("host") || req.nextUrl.host || "";
  const adminSubdomain = isAdminHost(hostHeader);
  const isHttps =
    req.nextUrl.protocol === "https:" ||
    req.headers.get("x-forwarded-proto") === "https";
  const userAgent = req.headers.get("user-agent") || "";
  const clientIp =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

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

  // Edge WAF guard on API, vault, and admin probe routes
  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/vault/") ||
    isHoneyTrapProbePath(pathname)
  ) {
    const wafHit = detectEdgeWafAttack(`${pathname}${search}`);
    if (wafHit) {
      await recordEdgeHoneypotHit(clientIp, pathname, userAgent, `waf:${wafHit}`);
      const wafRes = NextResponse.json(
        { ok: false, code: "waf_blocked", error: "Malformed or unsafe request rejected." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
      return applySecurityHeaders(wafRes, true, isHttps);
    }
  }

  if (pathname.startsWith("/api/")) {
    const isProtectedApi =
      pathname.startsWith("/api/superadmin") ||
      pathname.startsWith("/api/admin") ||
      pathname.startsWith("/api/honeypot");
    return applySecurityHeaders(NextResponse.next(), isProtectedApi, isHttps);
  }

  // Stealth Rotating Entry: /vault/<24-hex-slug>[/portal|/forgot-password]
  if (pathname === "/vault" || pathname.startsWith("/vault/")) {
    const segments = pathname.split("/").filter(Boolean);
    const candidateSlug = segments[1] || "";
    const subRoute = segments.slice(2).join("/");
    const { valid, daySlot } = await verifyStealthSlug(candidateSlug);

    if (!valid) {
      await recordEdgeHoneypotHit(clientIp, pathname, userAgent, "invalid_vault_slug");
      const trapUrl = req.nextUrl.clone();
      trapUrl.pathname = "/honeypot-trap";
      trapUrl.search = "";
      const trapRes = NextResponse.rewrite(trapUrl);
      trapRes.headers.set("Cache-Control", "no-store");
      return applySecurityHeaders(trapRes, true, isHttps);
    }

    const mappedTarget =
      subRoute === "portal"
        ? "/superadmin/portal"
        : subRoute === "forgot-password"
          ? "/superadmin/forgot-password"
          : "/superadmin";

    if (mappedTarget === "/superadmin/portal") {
      const authed = await hasValidAdminCookie(req);
      if (!authed) {
        const loginRewrite = req.nextUrl.clone();
        loginRewrite.pathname = "/superadmin";
        loginRewrite.search = "";
        const gateToken = await createStealthGateToken(daySlot, userAgent);
        const res = NextResponse.rewrite(loginRewrite);
        if (gateToken) {
          res.cookies.set(STEALTH_GATE_COOKIE_NAME, gateToken, {
            httpOnly: true,
            sameSite: "lax",
            secure: isHttps,
            path: "/",
            maxAge: 43200,
          });
        }
        res.headers.set("Cache-Control", "no-store");
        return applySecurityHeaders(res, true, isHttps);
      }
    }

    const rewriteUrl = req.nextUrl.clone();
    rewriteUrl.pathname = mappedTarget;
    rewriteUrl.search = search;
    const res = NextResponse.rewrite(rewriteUrl);
    const gateToken = await createStealthGateToken(daySlot, userAgent);
    if (gateToken) {
      res.cookies.set(STEALTH_GATE_COOKIE_NAME, gateToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: isHttps,
        path: "/",
        maxAge: 43200,
      });
    }
    res.headers.set("Cache-Control", "no-store");
    return applySecurityHeaders(res, true, isHttps);
  }

  // Honey Trap for direct /superadmin, /admin, /wp-admin, /wp-login.php, etc. without valid stealth gate
  if (isHoneyTrapProbePath(pathname)) {
    const hasStealthGate = await verifyStealthGateToken(
      req.cookies.get(STEALTH_GATE_COOKIE_NAME)?.value,
      userAgent
    );
    if (!hasStealthGate) {
      await recordEdgeHoneypotHit(clientIp, pathname, userAgent, "direct_admin_probe");
      const trapUrl = req.nextUrl.clone();
      trapUrl.pathname = "/honeypot-trap";
      trapUrl.search = "";
      const trapRes = NextResponse.rewrite(trapUrl);
      trapRes.headers.set("Cache-Control", "no-store");
      return applySecurityHeaders(trapRes, true, isHttps);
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

  // Single canonical portal auth guard for unlocked stealth / admin.<domain> sessions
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

  const shouldNoIndex =
    effectivePath.startsWith("/superadmin") ||
    effectivePath.startsWith("/admin") ||
    effectivePath.startsWith("/honeypot-trap");
  const nextRes = NextResponse.next();
  if (
    !shouldNoIndex &&
    !adminSubdomain &&
    req.method === "GET" &&
    !req.nextUrl.searchParams.has("studioPreview") &&
    !req.cookies.get(SUPERADMIN_COOKIE_NAME)?.value
  ) {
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
