import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimitAsync,
  getClientIp,
  getOrCreateTraceparent,
  rateLimitResponse,
  readSafeJsonBody,
} from "@/lib/server/ops";
import { verifyAuthCaptcha, verifySameOriginCsrf } from "@/lib/server/auth-guards";
import {
  checkAuthLockout,
  clearAuthFailures,
  completeBackupCodeRecovery,
  completeOtpRecovery,
  recordAuthFailure,
} from "@/lib/server/admin-credentials";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const traceparent = getOrCreateTraceparent(req);
  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  // SECURITY HARDENING: Stricter rate limit (3 attempts per 10 minutes)
  const rl = await checkRateLimitAsync(`superadmin-reset:${ip}`, 3, 600_000);
  if (!rl.allowed) {
    return rateLimitResponse(
      rl,
      traceparent,
      "Too many reset attempts. For security, retry in 10 minutes. Contact DPO at info@rashirealestate.com if urgent."
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await readSafeJsonBody<Record<string, unknown>>(req, 16_384, 2000, "resetJson");
  } catch {
    return NextResponse.json(
      { ok: false, code: "bad_request", error: "Invalid password reset payload.", request_id: traceparent },
      { status: 400, headers: { traceparent, "Cache-Control": "no-store" } }
    );
  }

  if (body?.mode !== "otp" && body?.mode !== "backup-code") {
    return NextResponse.json(
      { ok: false, code: "invalid_mode", error: "Recovery mode must be otp or backup-code.", request_id: traceparent },
      { status: 400, headers: { traceparent, "Cache-Control": "no-store" } }
    );
  }

  const captchaError = await verifyAuthCaptcha(body, traceparent);
  if (captchaError) return captchaError;

  const email = String(body?.email || "").trim().toLowerCase();
  const newPassword = String(body?.newPassword || "");

  const lock = await checkAuthLockout("reset", `${email}:${ip}`);
  if (lock.locked) {
    return NextResponse.json(
      {
        ok: false,
        code: "reset_locked_out",
        error: `Too many failed reset attempts. Retry in ${Math.ceil(lock.retryAfterSec / 60)} minute(s). Contact DPO at info@rashirealestate.com if unauthorized.`,
        request_id: traceparent,
      },
      {
        status: 429,
        headers: { "Retry-After": String(lock.retryAfterSec), "Cache-Control": "no-store", traceparent },
      }
    );
  }

  const result =
    body.mode === "backup-code"
      ? await completeBackupCodeRecovery({
          email,
          backupCode: String(body?.backupCode || ""),
          newPassword,
        })
      : await completeOtpRecovery({
          email,
          challengeId: String(body?.challengeId || ""),
          otp: String(body?.otp || ""),
          newPassword,
        });

  if (!result.ok) {
    await recordAuthFailure("reset", `${email}:${ip}`);
    return NextResponse.json(
      {
        ok: false,
        code: "reset_failed",
        error: result.error || "Unable to reset password.",
        request_id: traceparent,
      },
      { status: 400, headers: { "Cache-Control": "no-store", traceparent } }
    );
  }

  await clearAuthFailures("reset", `${email}:${ip}`);
  await clearAuthFailures("login", `${email}:${ip}`);
  await clearAuthFailures("login-account", email);

  return NextResponse.json(
    {
      ok: true,
      message: "Password updated securely with scrypt and all prior admin sessions invalidated.",
    },
    { status: 200, headers: { "Cache-Control": "no-store", traceparent } }
  );
}
