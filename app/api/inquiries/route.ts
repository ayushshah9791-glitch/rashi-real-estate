import { NextRequest, NextResponse } from "next/server";
import { verifySameOriginCsrf } from "@/lib/server/auth-guards";
import {
  authorizeAdminRequest,
  authorizeSuperadminRequest,
  checkRateLimit,
  dispatchLeadNotifications,
  getClientIp,
  getOrCreateTraceparent,
  indexByKey,
  logStructured,
  readIdempotencyRecord,
  recordApiLatency,
  withTimeout,
  writeIdempotencyRecord,
} from "@/lib/server/ops";
import {
  dispatchAutomationWorkflow,
  qualifyLeadIntent,
} from "@/lib/server/automations";
import {
  mutateInquiries,
  readInquiries,
  type InquiryDepartment,
  type InquiryRecord,
  type InquiryStatus,
} from "@/lib/server/inquiry-store";

export type { InquiryDepartment, InquiryRecord, InquiryStatus };

export async function GET(req: NextRequest) {
  const start = performance.now();
  const route = "/api/inquiries";
  const list = await readInquiries();
  const [superAuth, legacyAuth] = await Promise.all([
    authorizeSuperadminRequest(req),
    authorizeAdminRequest(req),
  ]);
  const auth = superAuth.authorized ? superAuth : legacyAuth;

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
  const traceparent = getOrCreateTraceparent(req);
  const page = Math.max(1, Number.parseInt(sp.get("page") || "1", 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(sp.get("limit") || "20", 10) || 20));
  const dept = sp.get("department");

  const byDept: Record<InquiryDepartment, InquiryRecord[]> = { sales: [], technical: [] };
  for (const item of list) {
    const key: InquiryDepartment = item.department === "technical" ? "technical" : "sales";
    byDept[key].push(item);
  }
  const filtered = dept === "sales" || dept === "technical" ? byDept[dept] : list;

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const sorted = [...filtered].reverse();
  const items = sorted.slice((safePage - 1) * limit, safePage * limit);

  recordApiLatency(route, performance.now() - start, 200);
  return NextResponse.json(
    {
      ok: true,
      role: auth.role,
      items,
      page: safePage,
      limit,
      total,
      totalPages,
      hasNext: safePage < totalPages,
      hasPrev: safePage > 1,
      counts: {
        all: list.length,
        sales: byDept.sales.length,
        technical: byDept.technical.length,
      },
      channelsConfigured: {
        redis: Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN),
        resendEmail: Boolean(process.env.RESEND_API_KEY),
        webhook: Boolean(process.env.INQUIRY_WEBHOOK_URL),
      },
    },
    { headers: { traceparent } }
  );
}

export async function POST(req: NextRequest) {
  const start = performance.now();
  const route = "/api/inquiries";
  const ip = getClientIp(req);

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
    if (body.consentAccepted !== true) {
      recordApiLatency(route, performance.now() - start, 400);
      return NextResponse.json(
        { error: "Consent under DPDP Act 2023 is required to process your inquiry." },
        { status: 400 }
      );
    }

    if (name.length < 2) {
      recordApiLatency(route, performance.now() - start, 400);
      return NextResponse.json({ error: "Please provide a valid full name." }, { status: 400 });
    }
    if (phone.length < 10) {
      recordApiLatency(route, performance.now() - start, 400);
      return NextResponse.json({ error: "Please enter a valid 10-digit mobile number." }, { status: 400 });
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      recordApiLatency(route, performance.now() - start, 400);
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    const reqText = String(body.requirement || "Site Visit");
    const department: InquiryDepartment =
      body.department === "technical" || /technical|website|bug|support/i.test(reqText)
        ? "technical"
        : "sales";

    const now = new Date();
    const ymd = now.toISOString().slice(0, 10).replace(/-/g, "");
    const rand = Math.floor(1000 + Math.random() * 9000);
    const id = `RSH-${ymd}-${rand}`;

    const source: InquiryRecord["source"] =
      body.source === "contact" || body.source === "schedule-page" || body.source === "emi-calculator"
        ? body.source
        : "modal";

    const delivery = await dispatchLeadNotifications({
      id,
      department,
      source,
      name,
      phone,
      email: email || undefined,
      unitPreference: String(body.unitPreference || "Shree Tower 2/3 BHK"),
      preferredDate: String(body.preferredDate || "Flexible"),
      timeSlot: String(body.timeSlot || "Preferred Slot"),
      requirement: reqText,
      message: String(body.message || body.notes || "").slice(0, 800) || undefined,
    });

    const qualification = qualifyLeadIntent({
      source,
      unitPreference: String(body.unitPreference || "Shree Tower 2/3 BHK"),
      preferredDate: String(body.preferredDate || "Flexible"),
      requirement: reqText,
      message: String(body.message || body.notes || "").slice(0, 800),
    });

    const record: InquiryRecord = {
      id,
      createdAt: now.toISOString(),
      source,
      department,
      status: "new",
      consentAccepted: body.consentAccepted !== false,
      name,
      phone,
      email: email || undefined,
      unitPreference: String(body.unitPreference || "Shree Tower 2/3 BHK"),
      preferredDate: String(body.preferredDate || "Flexible"),
      timeSlot: String(body.timeSlot || "Preferred Slot"),
      requirement: reqText,
      message: String(body.message || body.notes || "").slice(0, 800) || undefined,
      priority: qualification.priority,
      delivery: {
        emailSent: delivery.emailSent,
        webhookSent: delivery.webhookSent,
        targetEmail: delivery.targetEmail,
      },
    };

    const { storageBackend } = await mutateInquiries((existing) => ({
      next: [...existing, record],
      result: record.id,
    }));

    await dispatchAutomationWorkflow({
      event:
        source === "schedule-page" || qualification.priority === "hot"
          ? "rashi.visit.scheduled"
          : "rashi.inquiry.created",
      channel: "website",
      referenceId: id,
      payload: {
        ...record,
        qualification,
      },
    });

    const responseBody = {
      ok: true,
      referenceId: id,
      department,
      storageBackend,
      delivery: record.delivery,
      message:
        department === "technical"
          ? "Technical request logged for Rashi Real Estate Web & Compliance Desk."
          : "Inquiry registered with Rashi Real Estate Sales Desk.",
    };
    writeIdempotencyRecord(idemKey, 200, responseBody);
    const ms = performance.now() - start;
    recordApiLatency(route, ms, 200);
    logStructured("info", "inquiry_registered", {
      route,
      referenceId: id,
      department,
      storageBackend,
      emailSent: delivery.emailSent,
      webhookSent: delivery.webhookSent,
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
    return NextResponse.json({ error: "Unable to process request right now." }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const start = performance.now();
  const route = "/api/inquiries";
  const traceparent = getOrCreateTraceparent(req);
  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const [superAuth, legacyAuth] = await Promise.all([
    authorizeSuperadminRequest(req),
    authorizeAdminRequest(req),
  ]);
  const auth = superAuth.authorized ? superAuth : legacyAuth;
  if (!auth.authorized) {
    recordApiLatency(route, performance.now() - start, 401);
    return NextResponse.json({ error: "Unauthorized. Admin key required." }, { status: 401 });
  }

  try {
    const body = await withTimeout(req.json(), 2000, "patchJson");
    const id = String(body.id || "").trim();
    const status = body.status as InquiryStatus;
    if (!id || !["new", "contacted", "scheduled", "resolved"].includes(status)) {
      return NextResponse.json({ error: "Invalid inquiry id or status." }, { status: 400 });
    }
    const { result: updated } = await mutateInquiries((list) => {
      const byId = indexByKey(list, (x) => x.id);
      const existing = byId.get(id);
      if (!existing) {
        return { next: list, result: null as InquiryRecord | null };
      }
      const nextItem: InquiryRecord = {
        ...existing,
        status,
        notes: typeof body.notes === "string" ? body.notes.trim().slice(0, 600) : existing.notes,
        updatedAt: new Date().toISOString(),
      };
      byId.set(id, nextItem);
      return { next: Array.from(byId.values()), result: nextItem };
    });
    if (!updated) {
      return NextResponse.json({ error: "Inquiry not found." }, { status: 404 });
    }
    await dispatchAutomationWorkflow({
      event: "rashi.lead.updated",
      channel: "website",
      referenceId: updated.id,
      payload: { id: updated.id, status: updated.status, notes: updated.notes },
    });
    recordApiLatency(route, performance.now() - start, 200);
    return NextResponse.json({ ok: true, item: updated }, { headers: { traceparent: getOrCreateTraceparent(req) } });
  } catch {
    return NextResponse.json({ error: "Unable to update status." }, { status: 400 });
  }
}
