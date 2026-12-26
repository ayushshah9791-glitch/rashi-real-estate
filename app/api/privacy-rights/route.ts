import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { verifySameOriginCsrf } from "@/lib/server/auth-guards";
import {
  authorizeSuperadminRequest,
  checkRateLimit,
  dispatchLeadNotifications,
  getClientIp,
  getOrCreateTraceparent,
  indexByKey,
  logStructured,
  readRedisKey,
  recordApiLatency,
  withTimeout,
  writeRedisKey,
} from "@/lib/server/ops";

export type PrivacyRightType =
  | "access"
  | "correction"
  | "erasure"
  | "withdraw-consent"
  | "grievance";

export type PrivacyRightStatus = "received" | "in-review" | "fulfilled" | "closed";

export interface PrivacyRightRecord {
  id: string;
  createdAt: string;
  updatedAt?: string;
  requestType: PrivacyRightType;
  status: PrivacyRightStatus;
  name: string;
  email: string;
  phone: string;
  details: string;
}

const REDIS_DSR_KEY = "rashi:privacy_rights:v1";
const DATA_DIR =
  process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "rashi-real-estate-data")
    : path.join(process.cwd(), "data");
const DSR_FILE = path.join(DATA_DIR, "privacy-rights.json");

async function readDsrQueue(): Promise<PrivacyRightRecord[]> {
  const fromRedis = await readRedisKey<PrivacyRightRecord[]>(REDIS_DSR_KEY);
  if (Array.isArray(fromRedis)) return fromRedis;
  try {
    const raw = await fs.readFile(DSR_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function persistDsrQueue(items: PrivacyRightRecord[]): Promise<"redis" | "file" | "memory"> {
  const trimmed = items.slice(-300);
  const redisOk = await writeRedisKey(REDIS_DSR_KEY, trimmed);
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(DSR_FILE, JSON.stringify(trimmed, null, 2), "utf8");
    return redisOk ? "redis" : "file";
  } catch {
    return redisOk ? "redis" : "memory";
  }
}

export async function GET(req: NextRequest) {
  const start = performance.now();
  const traceparent = getOrCreateTraceparent(req);
  const auth = await authorizeSuperadminRequest(req);
  if (!auth.authorized) {
    recordApiLatency("/api/privacy-rights", performance.now() - start, 401);
    return NextResponse.json({ ok: false, error: "Superadmin login required." }, { status: 401 });
  }

  const list = await readDsrQueue();
  recordApiLatency("/api/privacy-rights", performance.now() - start, 200);
  return NextResponse.json(
    { ok: true, items: [...list].reverse(), total: list.length },
    { status: 200, headers: { traceparent } }
  );
}

export async function POST(req: NextRequest) {
  const start = performance.now();
  const ip = getClientIp(req);
  const traceparent = getOrCreateTraceparent(req);
  const rl = checkRateLimit(`dsr:${ip}`, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many privacy requests submitted. Please wait briefly." },
      { status: 429, headers: { traceparent } }
    );
  }

  try {
    const body = await withTimeout(req.json(), 2500, "parseDsr");
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim();
    const phone = String(body?.phone || "").replace(/\D/g, "");
    const requestType = body?.requestType as PrivacyRightType;
    const details = String(body?.details || "").trim().slice(0, 1200);

    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { ok: false, error: "Provide a valid full name and email address." },
        { status: 400, headers: { traceparent } }
      );
    }
    if (!["access", "correction", "erasure", "withdraw-consent", "grievance"].includes(requestType)) {
      return NextResponse.json(
        { ok: false, error: "Select a valid DPDP Act 2023 request type." },
        { status: 400, headers: { traceparent } }
      );
    }

    const now = new Date();
    const id = `RSH-DSR-${now.toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;
    const record: PrivacyRightRecord = {
      id,
      createdAt: now.toISOString(),
      requestType,
      status: "received",
      name,
      email,
      phone,
      details,
    };

    const existing = await readDsrQueue();
    existing.push(record);
    const backend = await persistDsrQueue(existing);

    await dispatchLeadNotifications({
      id,
      department: "technical",
      source: "dpdp-privacy-rights",
      name,
      phone: phone || "Not supplied",
      email,
      requirement: `DPDP Privacy Right (${requestType})`,
      message: details || "Submitted under DPDP Act 2023 Section 11–13",
    });

    logStructured("info", "dpdp_request_created", { id, requestType, backend, traceparent });
    recordApiLatency("/api/privacy-rights", performance.now() - start, 200);

    return NextResponse.json(
      {
        ok: true,
        referenceId: id,
        record,
        slaNotice: "Logged with Rashi Real Estate Grievance Officer (SLA: 48 business hours).",
      },
      { status: 200, headers: { traceparent } }
    );
  } catch {
    return NextResponse.json({ ok: false, error: "Unable to record request." }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const start = performance.now();
  const traceparent = getOrCreateTraceparent(req);
  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const auth = await authorizeSuperadminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const id = String(body?.id || "").trim();
    const status = body?.status as PrivacyRightStatus;
    if (!id || !["received", "in-review", "fulfilled", "closed"].includes(status)) {
      return NextResponse.json({ ok: false, error: "Invalid request id or status." }, { status: 400 });
    }
    const list = await readDsrQueue();
    const byId = indexByKey(list, (x) => x.id);
    const existing = byId.get(id);
    if (!existing) {
      return NextResponse.json({ ok: false, error: "Request not found." }, { status: 404 });
    }
    const updated: PrivacyRightRecord = {
      ...existing,
      status,
      updatedAt: new Date().toISOString(),
    };
    byId.set(id, updated);
    await persistDsrQueue(Array.from(byId.values()));
    recordApiLatency("/api/privacy-rights", performance.now() - start, 200);
    return NextResponse.json({ ok: true, item: updated }, { headers: { traceparent } });
  } catch {
    return NextResponse.json({ ok: false, error: "Unable to update status." }, { status: 400 });
  }
}
