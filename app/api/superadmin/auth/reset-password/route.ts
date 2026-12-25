import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimit,
  getClientIp,
  getOrCreateTraceparent,
  rateLimitResponse,
} from "@/lib/server/ops";
import { verifyAuthCaptcha } from "@/lib/server/auth-guards";
import {
  completeBackupCodeRecovery,
  completeOtpRecovery,
} from "@/lib/server/admin-credentials";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const traceparent = getOrCreateTraceparent(req);
  const rl = checkRateLimit(`superadmin-reset:${ip}`, 6, 300_000);
  if (!rl.allowed) {
    return rateLimitResponse(
      rl,
      traceparent,
      "Too many reset attempts. Retry in 5 minutes."
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: "bad_request", error: "Invalid password reset payload.", request_id: traceparent },
      { status: 400, headers: { traceparent } }
    );
  }

  if (body?.mode !== "otp" && body?.mode !== "backup-code") {
    return NextResponse.json(
      { ok: false, code: "invalid_mode", error: "Recovery mode must be otp or backup-code.", request_id: traceparent },
      { status: 400, headers: { traceparent } }
    );
  }

  const captchaError = await verifyAuthCaptcha(body, traceparent);
  if (captchaError) return captchaError;

  const email = String(body?.email || "").trim().toLowerCase();
  const newPassword = String(body?.newPassword || "");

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
    return NextResponse.json(
      {
        ok: false,
        code: "reset_failed",
        error: result.error || "Unable to reset password.",
        request_id: traceparent,
      },
      { status: 400, headers: { traceparent } }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      message: "Password updated securely with scrypt and all prior admin sessions invalidated.",
    },
    { status: 200, headers: { "Cache-Control": "no-store", traceparent } }
  );
}
