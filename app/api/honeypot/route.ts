import { NextRequest, NextResponse } from "next/server";
import { recordEdgeHoneypotHit } from "@/lib/edge-stealth";
import { checkRateLimitAsync, getClientIp, getOrCreateTraceparent, logStructured, readSafeJsonBody } from "@/lib/server/ops";

export const dynamic = "force-dynamic";

async function tarpitDelay(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const traceparent = getOrCreateTraceparent(req);
  const ua = req.headers.get("user-agent") || "";

  const rl = await checkRateLimitAsync(`honeypot:${ip}`, 10, 300_000);
  let payloadPreview = "";
  try {
    const body = await readSafeJsonBody<Record<string, unknown>>(req, 8192, 1000, "honeypotJson");
    const email = String(body?.email || body?.username || "").slice(0, 80);
    payloadPreview = email ? `email=${email}` : "probe";
  } catch {
    payloadPreview = "malformed";
  }

  const hits = await recordEdgeHoneypotHit(ip, "/api/honeypot", ua, payloadPreview);
  logStructured("warn", "honeypot_form_submission", {
    ip,
    hits,
    payloadPreview,
    ua: ua.slice(0, 100),
    traceparent,
  });

  // Tarpit automated scanners without blocking event loop excessively
  await tarpitDelay(900);

  if (!rl.allowed || hits >= 8) {
    return NextResponse.json(
      {
        ok: false,
        code: "access_denied",
        error: "Session verification failed. Incident logged.",
        reference: traceparent,
      },
      { status: 403, headers: { "Cache-Control": "no-store", traceparent } }
    );
  }

  return NextResponse.json(
    {
      ok: false,
      code: "invalid_credentials",
      error: "Invalid administrator credentials or hardware key mismatch.",
      reference: traceparent,
    },
    { status: 401, headers: { "Cache-Control": "no-store", traceparent } }
  );
}

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const traceparent = getOrCreateTraceparent(req);
  await recordEdgeHoneypotHit(ip, req.nextUrl.pathname, req.headers.get("user-agent") || "", "get_probe");
  await tarpitDelay(500);
  return NextResponse.json(
    { ok: false, error: "Not found" },
    { status: 404, headers: { "Cache-Control": "no-store", traceparent } }
  );
}
