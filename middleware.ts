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

function applySecurityHeaders(res: NextResponse, noIndex = false, isHttps = false) {
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("X-Frame-Options", "SAMEORIGIN");
  res.headers.set("X-DNS-Prefetch-Control", "off");
  res.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)");
  if (isHttps) {
    res.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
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
    const payload = await verifySuperadminSessionToken(decodeURIComponent(signed));
    if (!payload) return false;
    const edgeVer = await getEdgeSessionVersion();
    if (edgeVer !== null && (payload.ver ?? 1) !== edgeVer) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hostHeader = req.headers.get("host") || req.nextUrl.host || "";
  const bareHost = getBareHost(hostHeader);
  const adminSubdomain = isAdminHost(hostHeader);
  const isHttps =
    req.nextUrl.protocol === "https:" ||
    req.headers.get("x-forwarded-proto") === "https";

  if (pathname.startsWith("/api/")) {
    const isProtectedApi =
      pathname.startsWith("/api/superadmin") || pathname.startsWith("/api/admin");
    return applySecurityHeaders(NextResponse.next(), isProtectedApi, isHttps);
  }

  // Allowlist canonical domain for production 308 subdomain redirect (prevents Host open redirect)
  const canonicalHost = getBareHost(
    getCanonicalSiteOrigin().replace(/^https?:\/\//i, "")
  );
  const isProdNonLocal =
    !isLocalOrIpHost(hostHeader) && !stripPort(hostHeader).endsWith(".vercel.app");

  if (!adminSubdomain && isProdNonLocal && pathname.startsWith("/superadmin")) {
    const safeDomain = bareHost === canonicalHost ? bareHost : canonicalHost;
    const subPath = pathname.replace(/^\/superadmin/, "") || "/";
    try {
      const redirectTarget = new URL(`https://admin.${safeDomain}${subPath}${search}`);
      return applySecurityHeaders(NextResponse.redirect(redirectTarget, 308), true, isHttps);
    } catch {
      // Fall through if malformed search
    }
  }

  const effectivePath = adminSubdomain
    ? pathname === "/"
      ? "/superadmin"
      : pathname.startsWith("/superadmin")
      ? pathname
      : `/superadmin${pathname}`
    : pathname;

  // Single canonical portal auth guard for both admin.<domain> and direct routes
  if (effectivePath.startsWith("/superadmin/portal")) {
    const authed = await hasValidAdminCookie(req);
    if (!authed) {
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = adminSubdomain ? "/" : "/superadmin";
      loginUrl.search = "";
      return applySecurityHeaders(NextResponse.redirect(loginUrl), true, isHttps);
    }
  }

  if (adminSubdomain) {
    const rewriteUrl = req.nextUrl.clone();
    rewriteUrl.pathname = effectivePath;
    rewriteUrl.search = search;
    return applySecurityHeaders(NextResponse.rewrite(rewriteUrl), true, isHttps);
  }

  const shouldNoIndex = effectivePath.startsWith("/superadmin") || effectivePath.startsWith("/admin");
  return applySecurityHeaders(NextResponse.next(), shouldNoIndex, isHttps);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|assets/|models/|textures/|walkthrough/|draco/|favicon.ico|.*\\.(?:webp|png|jpg|jpeg|svg|glb|json|woff2|css|js)$).*)",
  ],
};
