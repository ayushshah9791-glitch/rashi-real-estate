import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimitAsync,
  getClientIp,
  getOrCreateTraceparent,
  logStructured,
  rateLimitResponse,
  readSafeJsonBody,
} from "@/lib/server/ops";
import { verifyAuthCaptcha, verifySameOriginCsrf } from "@/lib/server/auth-guards";
import { initiateOtpRecovery } from "@/lib/server/admin-credentials";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const traceparent = getOrCreateTraceparent(req);
  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const rl = await checkRateLimitAsync(`superadmin-forgot:${ip}`, 5, 300_000);
  if (!rl.allowed) {
    return rateLimitResponse(
      rl,
      traceparent,
      "Too many reset requests. Please retry after 5 minutes."
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await readSafeJsonBody<Record<string, unknown>>(req, 16_384, 2000, "forgotJson");
  } catch {
    return NextResponse.json(
      { ok: false, code: "bad_request", error: "Invalid recovery request.", request_id: traceparent },
      { status: 400, headers: { traceparent } }
    );
  }

  const email = String(body?.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(
      { ok: false, code: "invalid_email", error: "Enter a valid admin email address.", request_id: traceparent },
      { status: 400, headers: { traceparent } }
    );
  }

  const captchaError = await verifyAuthCaptcha(body, traceparent);
  if (captchaError) return captchaError;

  const result = await initiateOtpRecovery(email);
  logStructured("info", "superadmin_password_reset_requested", {
    emailServiceEnabled: result.emailServiceEnabled,
    traceparent,
  });

  // Uniform response avoids email enumeration and hides backend mail config internals
  return NextResponse.json(
    {
      ok: true,
      challengeId: result.challengeId,
      canUseBackupCode: true,
      message:
        "If that email is registered as an admin inbox, a 6-digit recovery code has been sent (valid 15 minutes). Otherwise switch to Backup Code mode to use your One-Time Backup Recovery Code.",
    },
    { headers: { "Cache-Control": "no-store", traceparent } }
  );
}
