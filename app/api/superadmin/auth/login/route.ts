import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_LEGACY_COOKIE_NAME,
  createSuperadminSessionToken,
  getAuthSecret,
  SUPERADMIN_COOKIE_NAME,
} from "@/lib/edge-session";
import {
  buildSecureCookieHeader,
  checkRateLimitAsync,
  getClientIp,
  getOrCreateTraceparent,
  logStructured,
  rateLimitResponse,
  readSafeJsonBody,
} from "@/lib/server/ops";
import { verifyAuthCaptcha, verifySameOriginCsrf } from "@/lib/server/auth-guards";
import {
  checkAuthLockout,
  clearAuthFailures,
  recordAuthFailure,
  verifyAdminPassword,
} from "@/lib/server/admin-credentials";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const traceparent = getOrCreateTraceparent(req);
  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const rl = await checkRateLimitAsync(`superadmin-login:${ip}`, 10, 60_000);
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
        error: "Server authentication secret is not configured.",
        request_id: traceparent,
      },
      { status: 503, headers: { traceparent } }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await readSafeJsonBody<Record<string, unknown>>(req, 16_384, 2000, "loginJson");
  } catch {
    return NextResponse.json(
      { ok: false, code: "bad_request", error: "Invalid sign-in payload.", request_id: traceparent },
      { status: 400, headers: { traceparent } }
    );
  }

  const captchaError = await verifyAuthCaptcha(body, traceparent);
  if (captchaError) return captchaError;

  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");

  const [lockIp, lockEmail] = await Promise.all([
    checkAuthLockout("login", `${email}:${ip}`),
    checkAuthLockout("login-account", email),
  ]);
  const lock = lockIp.locked ? lockIp : lockEmail;
  if (lock.locked) {
    logStructured("warn", "superadmin_login_locked_out", { traceparent });
    return NextResponse.json(
      {
        ok: false,
        code: "account_temporarily_locked",
        error: `Too many failed sign-in attempts. Retry in ${Math.ceil(lock.retryAfterSec / 60)} minute(s).`,
        request_id: traceparent,
      },
      {
        status: 429,
        headers: { "Retry-After": String(lock.retryAfterSec), "Cache-Control": "no-store", traceparent },
      }
    );
  }

  const authCheck = await verifyAdminPassword(email, password);
  if (!authCheck.valid) {
    await Promise.all([
      recordAuthFailure("login", `${email}:${ip}`),
      recordAuthFailure("login-account", email),
    ]);
    logStructured("warn", "superadmin_login_failed", { traceparent });
    return NextResponse.json(
      {
        ok: false,
        code: "invalid_credentials",
        error: "Invalid superadmin credentials.",
        request_id: traceparent,
      },
      { status: 401, headers: { "Cache-Control": "no-store", traceparent } }
    );
  }

  await Promise.all([
    clearAuthFailures("login", `${email}:${ip}`),
    clearAuthFailures("login-account", email),
  ]);

  const { ensureSessionVersionInRedis } = await import("@/lib/server/admin-credentials");
  const verSeeded = await ensureSessionVersionInRedis(authCheck.sessionVersion);
  if (!verSeeded) {
    return NextResponse.json(
      { ok: false, code: "session_store_unavailable", error: "Session store temporarily unavailable.", request_id: traceparent },
      { status: 503, headers: { traceparent } }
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
