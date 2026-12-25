import { NextRequest, NextResponse } from "next/server";
import {
  type CaptchaPayload,
  getCaptchaSecret,
  verifySignedToken,
} from "@/lib/edge-session";
import {
  authorizeSuperadminRequest,
  consumeCaptchaNonce,
  safeTimingEqual,
} from "@/lib/server/ops";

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
