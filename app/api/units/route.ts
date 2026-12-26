import { NextRequest, NextResponse } from "next/server";
import { getCmsData, mergeUnitsWithCms } from "@/lib/cms";
import { queryIndexedUnits } from "@/lib/shreeTower3DData";
import {
  checkRateLimitAsync,
  getClientIp,
  getOrCreateTraceparent,
  logStructured,
  rateLimitResponse,
  recordApiLatency,
  withServerCache,
  withTimeout,
} from "@/lib/server/ops";

export async function GET(req: NextRequest) {
  const start = performance.now();
  const route = "/api/units";
  const ip = getClientIp(req);
  const traceparent = getOrCreateTraceparent(req);

  const rl = await checkRateLimitAsync(`${route}:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    recordApiLatency(route, performance.now() - start, 429);
    logStructured("warn", "rate_limited", { route, ip });
    return rateLimitResponse(rl, traceparent, "Too many unit queries. Please retry shortly.");
  }

  try {
    const cms = await getCmsData();
    const sp = req.nextUrl.searchParams;
    const blockParam = sp.get("block")?.trim() || "";
    const bhkParam = sp.get("bhk")?.trim() || "";
    const sortParam = sp.get("sort")?.trim();
    const sort = sortParam === "sbua-desc" || sortParam === "sbua-asc" ? sortParam : "default";
    const q = (sp.get("q") || "").trim().toLowerCase().slice(0, 80);
    const page = Math.max(1, Number.parseInt(sp.get("page") || "1", 10) || 1);
    const limit = Math.min(20, Math.max(1, Number.parseInt(sp.get("limit") || "6", 10) || 6));

    const cacheKey = `units:v3:${cms.updatedAt}:${blockParam}:${bhkParam}:${sort}:${q}:${page}:${limit}`;
    const { value, cached, backend } = await withTimeout(
      withServerCache(cacheKey, 60_000, () => {
        const filtered = queryIndexedUnits({
          block: blockParam,
          bhk: bhkParam,
          q,
          sort,
        });
        const merged = mergeUnitsWithCms(filtered, cms.units);

        const total = merged.length;
        const totalPages = Math.max(1, Math.ceil(total / limit));
        const safePage = Math.min(page, totalPages);
        const startIdx = (safePage - 1) * limit;
        const items = merged.slice(startIdx, startIdx + limit).map((u) => ({
          id: u.id,
          shortCode: u.shortCode,
          block: u.block,
          bhk: u.bhk,
          sbuaSqFt: u.sbuaSqFt,
          facing: u.facing,
          balconiesCount: u.balconiesCount,
          tag: u.tag,
          description: u.description,
          availability: u.availability,
          roomCount: u.rooms.length,
        }));

        return {
          items,
          page: safePage,
          limit,
          total,
          totalPages,
          hasNext: safePage < totalPages,
          hasPrev: safePage > 1,
        };
      }),
      2500,
      "units query"
    );

    const ms = performance.now() - start;
    recordApiLatency(route, ms, 200);
    return NextResponse.json(
      { ok: true, ...value, cached, cacheBackend: backend },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
          "X-RateLimit-Limit": String(rl.limit),
          "X-RateLimit-Remaining": String(rl.remaining),
          traceparent,
        },
      }
    );
  } catch (err) {
    const ms = performance.now() - start;
    recordApiLatency(route, ms, 500);
    logStructured("error", "units_api_failed", {
      route,
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json({ ok: false, error: "Unable to query units right now." }, { status: 500 });
  }
}
