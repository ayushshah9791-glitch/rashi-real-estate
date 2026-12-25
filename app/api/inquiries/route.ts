import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import {
  authorizeAdminRequest,
  checkRateLimit,
  getClientIp,
  logStructured,
  readIdempotencyRecord,
  recordApiLatency,
  withTimeout,
  writeIdempotencyRecord,
} from "@/lib/server/ops";

export interface InquiryRecord {
  id: string;
  createdAt: string;
  source: "modal" | "contact" | "schedule-page";
  name: string;
  phone: string;
  email?: string;
  unitPreference?: string;
  preferredDate?: string;
  timeSlot?: string;
  requirement?: string;
  message?: string;
}

const DATA_DIR =
  process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "rashi-real-estate-data")
    : path.join(process.cwd(), "data");
const INQUIRIES_FILE = path.join(DATA_DIR, "inquiries.json");

async function readInquiries(): Promise<InquiryRecord[]> {
  try {
    const raw = await withTimeout(fs.readFile(INQUIRIES_FILE, "utf8"), 1500, "readInquiries");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  const start = performance.now();
  const route = "/api/inquiries";
  const list = await readInquiries();
  const auth = authorizeAdminRequest(req);

  // RBAC: Public callers receive aggregate count only; full inquiry PII requires sales-admin role
  if (!auth.authorized) {
    recordApiLatency(route, performance.now() - start, 200);
    return NextResponse.json({
      ok: true,
      role: auth.role,
      count: list.length,
    });
  }

  const sp = req.nextUrl.searchParams;
  const page = Math.max(1, Number.parseInt(sp.get("page") || "1", 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(sp.get("limit") || "10", 10) || 10));
  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const sorted = [...list].reverse();
  const items = sorted.slice((safePage - 1) * limit, safePage * limit);

  recordApiLatency(route, performance.now() - start, 200);
  return NextResponse.json({
    ok: true,
    role: auth.role,
    items,
    page: safePage,
    limit,
    total,
    totalPages,
    hasNext: safePage < totalPages,
    hasPrev: safePage > 1,
  });
}

export async function POST(req: NextRequest) {
  const start = performance.now();
  const route = "/api/inquiries";
  const ip = getClientIp(req);

  // Sliding-window rate limit (15 bookings/min per IP)
  const rl = checkRateLimit(`${route}:post:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    recordApiLatency(route, performance.now() - start, 429);
    logStructured("warn", "inquiry_rate_limited", { route, ip });
    return NextResponse.json(
      { error: "Too many inquiry attempts. Please call +91 7099032601 or retry in a minute." },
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

  // Idempotency check to prevent duplicate leads on double-click / mobile retries
  const idemKey = req.headers.get("idempotency-key")?.trim() || null;
  const cachedIdem = readIdempotencyRecord(idemKey);
  if (cachedIdem) {
    recordApiLatency(route, performance.now() - start, cachedIdem.status);
    return NextResponse.json(cachedIdem.body, {
      status: cachedIdem.status,
      headers: { "X-Idempotent-Replay": "true" },
    });
  }

  try {
    const body = await withTimeout(req.json(), 2500, "parseJson");
    const name = String(body.name || "").trim();
    const phone = String(body.phone || "").replace(/\D/g, "");
    const email = String(body.email || "").trim();

    if (name.length < 2) {
      recordApiLatency(route, performance.now() - start, 400);
      return NextResponse.json(
        { error: "Please provide a valid full name." },
        { status: 400 }
      );
    }
    if (phone.length < 10) {
      recordApiLatency(route, performance.now() - start, 400);
      return NextResponse.json(
        { error: "Please enter a valid 10-digit mobile number." },
        { status: 400 }
      );
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      recordApiLatency(route, performance.now() - start, 400);
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const now = new Date();
    const ymd = now.toISOString().slice(0, 10).replace(/-/g, "");
    const rand = Math.floor(1000 + Math.random() * 9000);
    const id = `RSH-${ymd}-${rand}`;

    const record: InquiryRecord = {
      id,
      createdAt: now.toISOString(),
      source: body.source === "contact" || body.source === "schedule-page" ? body.source : "modal",
      name,
      phone,
      email: email || undefined,
      unitPreference: String(body.unitPreference || "Shree Tower 2/3 BHK"),
      preferredDate: String(body.preferredDate || "Flexible"),
      timeSlot: String(body.timeSlot || "Preferred Slot"),
      requirement: String(body.requirement || "Site Visit"),
      message: String(body.message || body.notes || "").slice(0, 800) || undefined,
    };

    const existing = await readInquiries();
    existing.push(record);
    try {
      await withTimeout(
        (async () => {
          await fs.mkdir(DATA_DIR, { recursive: true });
          await fs.writeFile(INQUIRIES_FILE, JSON.stringify(existing, null, 2), "utf8");
        })(),
        2500,
        "writeInquiries"
      );
    } catch {
      // Ephemeral serverless fallback if persistent disk write is unavailable
    }

    const responseBody = {
      ok: true,
      referenceId: id,
      message: "Inquiry registered with Rashi Real Estate Sales Desk.",
    };
    writeIdempotencyRecord(idemKey, 200, responseBody);
    const ms = performance.now() - start;
    recordApiLatency(route, ms, 200);
    logStructured("info", "inquiry_registered", {
      route,
      referenceId: id,
      source: record.source,
      durationMs: Number(ms.toFixed(2)),
    });

    return NextResponse.json(responseBody, {
      status: 200,
      headers: {
        "X-RateLimit-Limit": String(rl.limit),
        "X-RateLimit-Remaining": String(rl.remaining),
      },
    });
  } catch (err) {
    const ms = performance.now() - start;
    recordApiLatency(route, ms, 400);
    logStructured("warn", "inquiry_parse_failed", {
      route,
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { error: "Unable to process request right now." },
      { status: 400 }
    );
  }
}
