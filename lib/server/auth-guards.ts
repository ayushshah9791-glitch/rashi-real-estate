import { NextRequest, NextResponse } from "next/server";
import {
  type CaptchaPayload,
  getCaptchaSecret,
  verifySignedToken,
} from "@/lib/edge-session";
import { getCanonicalSiteOrigin } from "@/lib/site-origin";
import {
  authorizeSuperadminRequest,
  consumeCaptchaNonce,
  safeTimingEqual,
} from "@/lib/server/ops";

function isLocalHostString(host: string): boolean {
  return /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host.trim());
}

function isTrustedOrigin(originValue: string, reqHost: string, isSuperadminRoute = false): boolean {
  try {
    const parsed = new URL(originValue);
    const originHost = parsed.host.toLowerCase();
    const canonicalHost = new URL(getCanonicalSiteOrigin()).host.toLowerCase();
    const reqBare = reqHost.toLowerCase();
    const stripSub = (h: string) => h.replace(/^(?:admin|www)\./, "");

    // Allow local HTTP loopback development/preview (next start uses NODE_ENV=production locally)
    if (
      /^https?:$/.test(parsed.protocol) &&
      isLocalHostString(originHost) &&
      isLocalHostString(reqBare)
    ) {
      return true;
    }

    const isProd = process.env.NODE_ENV === "production";
    if (isProd && parsed.protocol !== "https:") return false;
    if (!isProd && !/^https?:$/.test(parsed.protocol)) return false;

    if (isSuperadminRoute) {
      // Admin APIs only trust exact admin.<domain> origin or canonicalHost when no admin subdomain
      if (originHost === `admin.${stripSub(canonicalHost)}` || originHost === canonicalHost) {
        return true;
      }
    } else if (stripSub(originHost) === stripSub(canonicalHost)) {
      return true;
    }

    const ownDeploymentHosts = [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]
      .filter((v): v is string => Boolean(v))
      .map((h) => h.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, ""));

    if (ownDeploymentHosts.some((h) => originHost === h)) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

/**
 * Verifies same-origin CSRF protection for mutating browser requests.
 * Requests with an explicit cross-site Origin or Referer header are rejected (403).
 */
export function verifySameOriginCsrf(
  req: NextRequest,
  traceparent: string
): NextResponse | null {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return null;
  }

  const reqHost = req.headers.get("host") || req.nextUrl.host || "";
  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");
  const fetchSite = (req.headers.get("sec-fetch-site") || "").toLowerCase();
  const isSuperadminRoute =
    req.nextUrl.pathname.startsWith("/api/superadmin") ||
    (req.nextUrl.pathname.startsWith("/api/privacy-rights") && method !== "POST");

  if (fetchSite === "cross-site") {
    return NextResponse.json(
      { ok: false, code: "csrf_cross_site_blocked", error: "Cross-site state mutation rejected.", request_id: traceparent },
      { status: 403, headers: { "Cache-Control": "no-store", traceparent } }
    );
  }
  const hasSessionCookie = Boolean(
    req.cookies.get("rashi_superadmin")?.value || req.cookies.get("rashi_admin_session")?.value
  );
  if (hasSessionCookie && !origin && !referer && fetchSite !== "same-origin") {
    return NextResponse.json(
      { ok: false, code: "csrf_missing_origin", error: "Origin header required for authenticated mutation.", request_id: traceparent },
      { status: 403, headers: { "Cache-Control": "no-store", traceparent } }
    );
  }
  if (origin && !isTrustedOrigin(origin, reqHost, isSuperadminRoute)) {
    return NextResponse.json(
      { ok: false, code: "csrf_origin_mismatch", error: "Untrusted request origin.", request_id: traceparent },
      { status: 403, headers: { "Cache-Control": "no-store", traceparent } }
    );
  }
  if (!origin && referer && !isTrustedOrigin(referer, reqHost, isSuperadminRoute)) {
    return NextResponse.json(
      { ok: false, code: "csrf_referer_mismatch", error: "Untrusted request referer.", request_id: traceparent },
      { status: 403, headers: { "Cache-Control": "no-store", traceparent } }
    );
  }
  return null;
}

export async function verifyAuthCaptcha(
  body: { captchaToken?: unknown; captchaAnswer?: unknown },
  traceparent: string
): Promise<NextResponse | null> {
  const secret = getCaptchaSecret();
  if (!secret) {
    return NextResponse.json(
      {
        ok: false,
        code: "auth_secret_missing",
        error: "SUPERADMIN_SECRET or INQUIRY_ADMIN_TOKEN must be configured.",
        request_id: traceparent,
      },
      { status: 503, headers: { traceparent } }
    );
  }

  const captchaToken = String(body?.captchaToken || "").trim();
  const captchaAnswer = String(body?.captchaAnswer || "").trim().toUpperCase();
  if (!captchaToken || !captchaAnswer) {
    return NextResponse.json(
      {
        ok: false,
        code: "captcha_required",
        error: "Please complete the security captcha verification.",
        request_id: traceparent,
      },
      { status: 400, headers: { traceparent } }
    );
  }

  const payload = await verifySignedToken<CaptchaPayload>(captchaToken, secret);
  if (!payload || !safeTimingEqual(captchaAnswer, payload.answer.toUpperCase())) {
    return NextResponse.json(
      {
        ok: false,
        code: "captcha_invalid",
        error: "Captcha answer is incorrect or expired. Refresh and retry.",
        request_id: traceparent,
      },
      { status: 400, headers: { traceparent } }
    );
  }

  const fresh = await consumeCaptchaNonce(payload.nonce, payload.exp);
  if (!fresh) {
    return NextResponse.json(
      {
        ok: false,
        code: "captcha_replayed",
        error: "Security code has already been used. Request a new code.",
        request_id: traceparent,
      },
      { status: 400, headers: { traceparent } }
    );
  }

  return null;
}

export async function requireSuperadmin(req: NextRequest, traceparent: string) {
  const auth = await authorizeSuperadminRequest(req);
  if (!auth.authorized || auth.role !== "superadmin") {
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          ok: false,
          code: "unauthorized",
          error: "Superadmin authentication required.",
          request_id: traceparent,
        },
        { status: 401, headers: { traceparent } }
      ),
    };
  }
  return { ok: true as const, auth };
}
