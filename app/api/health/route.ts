import { NextResponse } from "next/server";
import { getOperationalTelemetry, recordApiLatency } from "@/lib/server/ops";

export async function GET() {
  const start = performance.now();
  const telemetry = getOperationalTelemetry();
  recordApiLatency("/api/health", performance.now() - start, 200);

  return NextResponse.json(
    {
      ok: true,
      service: "rashi-real-estate-web",
      timestamp: new Date().toISOString(),
      ...telemetry,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
