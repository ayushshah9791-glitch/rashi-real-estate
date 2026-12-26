import { NextRequest, NextResponse } from "next/server";
import {
  authorizeSuperadminRequest,
  getOperationalTelemetry,
  recordApiLatency,
} from "@/lib/server/ops";

export async function GET(req: NextRequest) {
  const start = performance.now();
  const [auth, telemetry] = await Promise.all([
    authorizeSuperadminRequest(req),
    Promise.resolve(getOperationalTelemetry()),
  ]);
  recordApiLatency("/api/health", performance.now() - start, 200);

  if (!auth.authorized || auth.role !== "superadmin") {
    return NextResponse.json(
      {
        ok: true,
        service: "rashi-real-estate-web",
        timestamp: new Date().toISOString(),
        routes: telemetry.routes,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }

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
