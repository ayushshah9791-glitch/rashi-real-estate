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

function isTrustedOrigin(originValue: string, reqHost: string): boolean {
  try {
    const parsed = new URL(originValue);
    const originHost = parsed.host.toLowerCase();
    const canonicalHost = new URL(getCanonicalSiteOrigin()).host.toLowerCase();
    const reqBare = reqHost.toLowerCase();
    const stripSub = (h: string) => h.replace(/^admin\./, "");

    if (originHost === reqBare || stripSub(originHost) === stripSub(canonicalHost)) {
      return true;
    }
    if (
      /^https?:$/.test(parsed.protocol) &&
      (originHost.startsWith("localhost:") ||
        originHost === "localhost" ||
        originHost.startsWith("127.0.0.1:") ||
        originHost === "127.0.0.1" ||
        originHost.endsWith(".vercel.app"))
    ) {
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

  if (fetchSite === "cross-site") {
    return NextResponse.json(
      { ok: false, code: "csrf_cross_site_blocked", error: "Cross-site state mutation rejected.", request_id: traceparent },
      { status: 403, headers: { "Cache-Control": "no-store", traceparent } }
    );
  }
  if (origin && !isTrustedOrigin(origin, reqHost)) {
    return NextResponse.json(
      { ok: false, code: "csrf_origin_mismatch", error: "Untrusted request origin.", request_id: traceparent },
      { status: 403, headers: { "Cache-Control": "no-store", traceparent } }
    );
  }
  if (!origin && referer && !isTrustedOrigin(referer, reqHost)) {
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
