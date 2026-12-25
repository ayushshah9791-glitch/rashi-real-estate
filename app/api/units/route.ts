import { NextRequest, NextResponse } from "next/server";
import { SHREE_TOWER_UNITS } from "@/lib/shreeTower3DData";
import {
  checkRateLimit,
  getClientIp,
  logStructured,
  recordApiLatency,
  withServerCache,
  withTimeout,
} from "@/lib/server/ops";

export async function GET(req: NextRequest) {
  const start = performance.now();
  const route = "/api/units";
  const ip = getClientIp(req);

  const rl = checkRateLimit(`${route}:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    recordApiLatency(route, performance.now() - start, 429);
    logStructured("warn", "rate_limited", { route, ip });
    return NextResponse.json(
      { ok: false, error: "Too many unit queries. Please retry shortly." },
      {
        status: 429,
        headers: {
          "X-RateLimit-Limit": String(rl.limit),
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": String(rl.resetAt),
        },
      }
    );
  }

  try {
    const sp = req.nextUrl.searchParams;
    const blockParam = sp.get("block")?.trim() || "";
    const bhkParam = sp.get("bhk")?.trim() || "";
    const q = (sp.get("q") || "").trim().toLowerCase().slice(0, 80);
    const page = Math.max(1, Number.parseInt(sp.get("page") || "1", 10) || 1);
    const limit = Math.min(20, Math.max(1, Number.parseInt(sp.get("limit") || "6", 10) || 6));

    const cacheKey = `units:v1:${blockParam}:${bhkParam}:${q}:${page}:${limit}`;
    const { value, cached, backend } = await withTimeout(
      withServerCache(cacheKey, 60_000, () => {
        const filtered = SHREE_TOWER_UNITS.filter((u) => {
          if (blockParam && u.block !== blockParam) return false;
          if (bhkParam && u.bhk !== bhkParam) return false;
          if (q) {
            const hay = `${u.id} ${u.block} ${u.bhk} ${u.facing} ${u.tag} ${u.description}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });

        const total = filtered.length;
        const totalPages = Math.max(1, Math.ceil(total / limit));
        const safePage = Math.min(page, totalPages);
        const startIdx = (safePage - 1) * limit;
        const items = filtered.slice(startIdx, startIdx + limit).map((u) => ({
          id: u.id,
          shortCode: u.shortCode,
          block: u.block,
          bhk: u.bhk,
          sbuaSqFt: u.sbuaSqFt,
          facing: u.facing,
          balconiesCount: u.balconiesCount,
          tag: u.tag,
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
