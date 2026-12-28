import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_LEGACY_COOKIE_NAME,
  createSuperadminSessionToken,
  getAuthSecret,
} from "@/lib/edge-session";
import { getCurrentSessionVersion, verifySecretScrypt } from "@/lib/server/admin-credentials";
import { verifySameOriginCsrf } from "@/lib/server/auth-guards";
import {
  buildSecureCookieHeader,
  checkRateLimitAsync,
  getClientIp,
  getOrCreateTraceparent,
  rateLimitResponse,
  readSafeJsonBody,
  safeTimingEqual,
} from "@/lib/server/ops";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const traceparent = getOrCreateTraceparent(req);
  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const rl = await checkRateLimitAsync(`admin-session:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return rateLimitResponse(rl, traceparent, "Too many login attempts. Wait a minute.");
  }

  const expected = process.env.INQUIRY_ADMIN_TOKEN?.trim();
  const expectedHash = process.env.INQUIRY_ADMIN_TOKEN_HASH?.trim();
  const authSecret = getAuthSecret();
  if ((!expected && !expectedHash) || !authSecret) {
    return NextResponse.json(
      { error: "INQUIRY_ADMIN_TOKEN and signing secret are not configured on this server yet." },
      { status: 503, headers: { "Cache-Control": "no-store", traceparent } }
    );
  }

  try {
    const body = await readSafeJsonBody<Record<string, unknown>>(req, 16_384, 2000, "adminSessionJson");
    const token = String(body?.token || "").trim();
    const matchedPlain = Boolean(expected) && safeTimingEqual(token, expected!);
    const matchedHash = Boolean(expectedHash) && (await verifySecretScrypt(token, expectedHash!));
    if (!token || (!matchedPlain && !matchedHash)) {
      return NextResponse.json(
        { error: "Invalid Admin Access Key." },
        { status: 401, headers: { "Cache-Control": "no-store", traceparent } }
      );
    }

    // Mint an HMAC-SHA256 signed session cookie instead of storing raw tokens in cookies
    const sessionVer = await getCurrentSessionVersion();
    const signedSession = await createSuperadminSessionToken(
      "sales-admin@rashirealestate.com",
      "sales-admin",
      sessionVer,
      8 * 60 * 60 * 1000
    );
    if (!signedSession) {
      return NextResponse.json(
        { error: "Unable to create signed admin session." },
        { status: 500, headers: { "Cache-Control": "no-store", traceparent } }
      );
    }

    const res = NextResponse.json(
      { ok: true, role: "sales-admin" },
      { headers: { "Cache-Control": "no-store", traceparent } }
    );
    res.headers.set(
      "Set-Cookie",
      buildSecureCookieHeader(ADMIN_LEGACY_COOKIE_NAME, signedSession, 60 * 60 * 8)
    );
    return res;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400, headers: { "Cache-Control": "no-store", traceparent } }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const traceparent = getOrCreateTraceparent(req);
  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const res = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store", traceparent } }
  );
  res.headers.set("Set-Cookie", buildSecureCookieHeader(ADMIN_LEGACY_COOKIE_NAME, "", 0));
  return res;
}
