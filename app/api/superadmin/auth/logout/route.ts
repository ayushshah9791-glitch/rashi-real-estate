import { NextRequest, NextResponse } from "next/server";
import { ADMIN_LEGACY_COOKIE_NAME, SUPERADMIN_COOKIE_NAME } from "@/lib/edge-session";
import { verifySameOriginCsrf } from "@/lib/server/auth-guards";
import { buildSecureCookieHeader, getOrCreateTraceparent } from "@/lib/server/ops";

export async function POST(req: NextRequest) {
  const traceparent = getOrCreateTraceparent(req);
  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const res = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store", traceparent } }
  );
  res.headers.append("Set-Cookie", buildSecureCookieHeader(SUPERADMIN_COOKIE_NAME, "", 0));
  res.headers.append("Set-Cookie", buildSecureCookieHeader(ADMIN_LEGACY_COOKIE_NAME, "", 0));
  return res;
}
