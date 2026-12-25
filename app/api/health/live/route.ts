import { NextRequest, NextResponse } from "next/server";
import { getOrCreateTraceparent } from "@/lib/server/ops";

export async function GET(req: NextRequest) {
  const traceparent = getOrCreateTraceparent(req);
  return NextResponse.json(
    {
      ok: true,
      status: "live",
      service: "rashi-real-estate-web",
      timestamp: new Date().toISOString(),
      traceparent,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        traceparent,
      },
    }
  );
}
