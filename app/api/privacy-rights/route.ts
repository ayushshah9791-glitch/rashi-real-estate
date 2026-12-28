import crypto from "crypto";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { requireSuperadmin, verifySameOriginCsrf } from "@/lib/server/auth-guards";
import {
  checkRateLimitAsync,
  dispatchLeadNotifications,
  getClientIp,
  getOrCreateTraceparent,
  indexByKey,
  logStructured,
  rateLimitResponse,
  readIdempotencyRecord,
  readSafeJsonBody,
  recordApiLatency,
  stripControlChars,
  writeIdempotencyRecord,
} from "@/lib/server/ops";
import {
  getDataDir,
  hasRedisConfigured,
  readJsonFileStrict,
  readRedisKey,
  runWithFileLock,
  writeJsonFileAtomic,
  writeRedisKey,
} from "@/lib/server/redis";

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
const DSR_FILE = path.join(getDataDir(), "privacy-rights.json");

async function readDsrQueue(): Promise<PrivacyRightRecord[]> {
  const { readRedisKeyStrict } = await import("@/lib/server/redis");
  const redisRes = await readRedisKeyStrict<PrivacyRightRecord[]>(REDIS_DSR_KEY);
  if (hasRedisConfigured() && !redisRes.ok) {
    throw new Error("DPDP rights Redis store temporarily unavailable.");
  }
  if (redisRes.found && Array.isArray(redisRes.data)) return redisRes.data;
  const fileRes = await readJsonFileStrict<PrivacyRightRecord[]>(DSR_FILE, []);
  if (fileRes.error) {
    throw new Error("DPDP rights storage corrupt.");
  }
  return Array.isArray(fileRes.data) ? fileRes.data : [];
}

async function persistDsrQueue(items: PrivacyRightRecord[]): Promise<"redis" | "file" | "memory"> {
  const trimmed = items.slice(-300);
  const redisOk = await writeRedisKey(REDIS_DSR_KEY, trimmed);
  const fileOk = await writeJsonFileAtomic(DSR_FILE, trimmed);
  if (hasRedisConfigured() && !redisOk) {
    throw new Error("Failed to persist DPDP record to Redis.");
  }
  if (!hasRedisConfigured() && !fileOk) {
    throw new Error("Failed to persist DPDP record locally.");
  }
  return redisOk ? "redis" : fileOk ? "file" : "memory";
}

function generateDsrId(existing: ReadonlyArray<{ id: string }>): string {
  const existingSet = new Set(existing.map((i) => i.id));
  const ymd = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  for (let i = 0; i < 20; i++) {
    const candidate = `RSH-DSR-${ymd}-${crypto.randomInt(1000, 10000)}`;
    if (!existingSet.has(candidate)) return candidate;
  }
  return `RSH-DSR-${ymd}-${crypto.randomInt(1000, 10000)}`;
}

export async function GET(req: NextRequest) {
  const start = performance.now();
  const traceparent = getOrCreateTraceparent(req);
  const guard = await requireSuperadmin(req, traceparent);
  if (!guard.ok) {
    recordApiLatency("/api/privacy-rights", performance.now() - start, 401);
    return guard.response;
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

  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const rl = await checkRateLimitAsync(`dsr:${ip}`, 8, 60_000);
  if (!rl.allowed) {
    return rateLimitResponse(
      rl,
      traceparent,
      "Too many privacy requests submitted. Please wait briefly."
    );
  }

  const idemKey = req.headers.get("idempotency-key")?.trim() || null;
  const cached = readIdempotencyRecord(idemKey, `dsr:${ip}`);
  if (cached) {
    return NextResponse.json(cached.body, {
      status: cached.status,
      headers: { "X-Idempotent-Replay": "true", traceparent },
    });
  }

  try {
    const body = await readSafeJsonBody<Record<string, unknown>>(req, 32_768, 2500, "parseDsr");
    const name = stripControlChars(String(body?.name || "")).trim().slice(0, 80);
    const email = stripControlChars(String(body?.email || "")).trim().slice(0, 120);
    const phone = String(body?.phone || "").replace(/\D/g, "").slice(0, 15);
    const requestType = body?.requestType as PrivacyRightType;
    const details = stripControlChars(String(body?.details || ""), true).trim().slice(0, 1200);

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

    const { record, backend } = await runWithFileLock("dsr-store", async () => {
      const existing = await readDsrQueue();
      const id = generateDsrId(existing);
      const nextRec: PrivacyRightRecord = {
        id,
        createdAt: new Date().toISOString(),
        requestType,
        status: "received",
        name,
        email,
        phone,
        details,
      };
      const backendStored = await persistDsrQueue([...existing, nextRec]);
      return { record: nextRec, backend: backendStored };
    });

    await dispatchLeadNotifications({
      id: record.id,
      department: "technical",
      source: "dpdp-privacy-rights",
      name,
      phone: phone || "Not supplied",
      email,
      requirement: `DPDP Privacy Right (${requestType})`,
      message: details || "Submitted under DPDP Act 2023 Section 11–13",
    });

    logStructured("info", "dpdp_request_created", { id: record.id, requestType, backend, traceparent });
    recordApiLatency("/api/privacy-rights", performance.now() - start, 200);

    const responseBody = {
      ok: true,
      referenceId: record.id,
      record,
      slaNotice: "Logged with Rashi Real Estate Grievance Officer (SLA: 48 business hours).",
    };
    writeIdempotencyRecord(idemKey, 200, responseBody, 600_000, `dsr:${ip}`);

    return NextResponse.json(responseBody, { status: 200, headers: { traceparent } });
  } catch (err) {
    logStructured("warn", "dpdp_request_failed", {
      error: err instanceof Error ? err.message : String(err),
      traceparent,
    });
    return NextResponse.json({ ok: false, error: "Unable to record request." }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const start = performance.now();
  const traceparent = getOrCreateTraceparent(req);
  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const guard = await requireSuperadmin(req, traceparent);
  if (!guard.ok) {
    return guard.response;
  }

  try {
    const body = await readSafeJsonBody<Record<string, unknown>>(req, 16_384, 2500, "patchDsr");
    const id = stripControlChars(String(body?.id || "")).trim().slice(0, 64);
    const status = body?.status as PrivacyRightStatus;
    if (!id || !["received", "in-review", "fulfilled", "closed"].includes(status)) {
      return NextResponse.json({ ok: false, error: "Invalid request id or status." }, { status: 400 });
    }

    const updated = await runWithFileLock("dsr-store", async () => {
      const list = await readDsrQueue();
      const byId = indexByKey(list, (x) => x.id);
      const existing = byId.get(id);
      if (!existing) return null;
      const nextRec: PrivacyRightRecord = {
        ...existing,
        status,
        updatedAt: new Date().toISOString(),
      };
      byId.set(id, nextRec);
      await persistDsrQueue(Array.from(byId.values()));
      return nextRec;
    });

    if (!updated) {
      return NextResponse.json({ ok: false, error: "Request not found." }, { status: 404 });
    }
    recordApiLatency("/api/privacy-rights", performance.now() - start, 200);
    return NextResponse.json({ ok: true, item: updated }, { headers: { traceparent } });
  } catch {
    return NextResponse.json({ ok: false, error: "Unable to update status." }, { status: 400 });
  }
}
