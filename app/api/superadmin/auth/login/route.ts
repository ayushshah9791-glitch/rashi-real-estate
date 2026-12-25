import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_LEGACY_COOKIE_NAME,
  createSuperadminSessionToken,
  getAuthSecret,
  SUPERADMIN_COOKIE_NAME,
} from "@/lib/edge-session";
import {
  buildSecureCookieHeader,
  checkRateLimit,
  getClientIp,
  getOrCreateTraceparent,
  logStructured,
  rateLimitResponse,
} from "@/lib/server/ops";
import { verifyAuthCaptcha } from "@/lib/server/auth-guards";
import { verifyAdminPassword } from "@/lib/server/admin-credentials";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const traceparent = getOrCreateTraceparent(req);
  const rl = checkRateLimit(`superadmin-login:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return rateLimitResponse(
      rl,
      traceparent,
      "Too many sign-in attempts. Wait one minute and retry."
    );
  }

  const secret = getAuthSecret();
  if (!secret) {
    return NextResponse.json(
      {
        ok: false,
        code: "auth_secret_missing",
        error: "SUPERADMIN_SECRET or INQUIRY_ADMIN_TOKEN must be configured in environment variables.",
        request_id: traceparent,
      },
      { status: 503, headers: { traceparent } }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: "bad_request", error: "Invalid sign-in payload.", request_id: traceparent },
      { status: 400, headers: { traceparent } }
    );
  }

  const captchaError = await verifyAuthCaptcha(body, traceparent);
  if (captchaError) return captchaError;

  const email = String(body?.email || "").trim().toLowerCase();
  // Preserve exact password characters (no .trim()) to match scrypt password storage
  const password = String(body?.password || "");

  const authCheck = await verifyAdminPassword(email, password);
  if (!authCheck.valid) {
    logStructured("warn", "superadmin_login_failed", { ip, email, traceparent });
    return NextResponse.json(
      {
        ok: false,
        code: "invalid_credentials",
        error: "Invalid superadmin credentials.",
        request_id: traceparent,
      },
      { status: 401, headers: { traceparent } }
    );
  }

  const sessionToken = await createSuperadminSessionToken(
    authCheck.resolvedEmail,
    "superadmin",
    authCheck.sessionVersion
  );
  if (!sessionToken) {
    return NextResponse.json(
      { ok: false, code: "session_error", error: "Unable to create session token.", request_id: traceparent },
      { status: 500, headers: { traceparent } }
    );
  }

  const res = NextResponse.json(
    { ok: true, email: authCheck.resolvedEmail, role: "superadmin" },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-RateLimit-Limit": String(rl.limit),
        "X-RateLimit-Remaining": String(rl.remaining),
        traceparent,
      },
    }
  );
  res.headers.append(
    "Set-Cookie",
    buildSecureCookieHeader(SUPERADMIN_COOKIE_NAME, sessionToken, 60 * 60 * 12)
  );
  // Clear any legacy static cookie so password rotation always invalidates browser sessions cleanly
  res.headers.append(
    "Set-Cookie",
    buildSecureCookieHeader(ADMIN_LEGACY_COOKIE_NAME, "", 0)
  );
  logStructured("info", "superadmin_login_success", {
    email: authCheck.resolvedEmail,
    sessionVersion: authCheck.sessionVersion,
    traceparent,
  });
  return res;
}
