import { NextResponse } from "next/server";
import { ADMIN_LEGACY_COOKIE_NAME, SUPERADMIN_COOKIE_NAME } from "@/lib/edge-session";
import { buildSecureCookieHeader } from "@/lib/server/ops";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.headers.append("Set-Cookie", buildSecureCookieHeader(SUPERADMIN_COOKIE_NAME, "", 0));
  res.headers.append("Set-Cookie", buildSecureCookieHeader(ADMIN_LEGACY_COOKIE_NAME, "", 0));
  return res;
}
