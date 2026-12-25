import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { buildSecureCookieHeader, checkRateLimit, getClientIp } from "@/lib/server/ops";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`admin-session:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many login attempts. Wait a minute." }, { status: 429 });
  }

  const expected = process.env.INQUIRY_ADMIN_TOKEN?.trim();
  if (!expected) {
    return NextResponse.json(
      { error: "INQUIRY_ADMIN_TOKEN is not configured on this server environment yet." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const token = String(body?.token || "").trim();
    const a = Buffer.from(token);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return NextResponse.json({ error: "Invalid Admin Access Key." }, { status: 401 });
    }

    const res = NextResponse.json({ ok: true, role: "sales-admin" });
    res.headers.set("Set-Cookie", buildSecureCookieHeader("rashi_admin_session", expected, 60 * 60 * 8));
    return res;
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.headers.set("Set-Cookie", buildSecureCookieHeader("rashi_admin_session", "", 0));
  return res;
}
