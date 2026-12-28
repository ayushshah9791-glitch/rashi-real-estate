import { NextRequest, NextResponse } from "next/server";
import { getCmsData } from "@/lib/cms";
import { generateRealEstateReply, type ConciergeTurn } from "@/lib/server/ai-lead-agent";
import {
  appendAutomationLog,
  dispatchAutomationWorkflow,
  getAutomationConfig,
  qualifyLeadIntent,
} from "@/lib/server/automations";
import { verifySameOriginCsrf } from "@/lib/server/auth-guards";
import {
  generateInquiryReferenceId,
  mutateInquiries,
  type InquiryRecord,
} from "@/lib/server/inquiry-store";
import {
  checkRateLimitAsync,
  dispatchLeadNotifications,
  getClientIp,
  getOrCreateTraceparent,
  logStructured,
  rateLimitResponse,
  readIdempotencyRecord,
  readSafeJsonBody,
  recordApiLatency,
  stripControlChars,
  writeIdempotencyRecord,
} from "@/lib/server/ops";
import { buildSafeTelHref, sanitizeExternalHref } from "@/lib/url-safety";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const traceparent = getOrCreateTraceparent(req);
  try {
    const [cms, cfg] = await Promise.all([getCmsData(), getAutomationConfig()]);
    return NextResponse.json(
      {
        ok: true,
        enabled: cfg.aiConciergeEnabled !== false,
        project: "Shree Tower — Rashi Real Estate",
        reraNo: cms.brand.rera_registration,
        location: cms.brand.site_address,
        quickPrompts: [
          "Compare 2 BHK & 3 BHK sizes",
          "Calculate monthly EMI estimate",
          "Check Assam RERA & Seismic safety",
          "What floors are available now?",
          "Book a site visit in Odalbakra",
        ],
      },
      { status: 200, headers: { traceparent, "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to load AI concierge status." },
      { status: 500, headers: { traceparent } }
    );
  }
}

export async function POST(req: NextRequest) {
  const start = performance.now();
  const route = "/api/ai/concierge";
  const ip = getClientIp(req);
  const traceparent = getOrCreateTraceparent(req);

  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const rl = await checkRateLimitAsync(`ai-concierge:${ip}`, 25, 60_000);
  if (!rl.allowed) {
    recordApiLatency(route, performance.now() - start, 429);
    return rateLimitResponse(rl, traceparent, "Too many AI Advisor requests. Please wait a moment.");
  }

  try {
    const cfg = await getAutomationConfig();
    if (cfg.aiConciergeEnabled === false) {
      return NextResponse.json(
        { error: "AI Property Advisor is temporarily paused by Superadmin." },
        { status: 503, headers: { traceparent } }
      );
    }

    const body = await readSafeJsonBody<Record<string, unknown>>(req, 65_536, 2500, "aiConciergeJson");
    const action = String(body.action || "chat").toLowerCase();

    if (action === "qualify-lead" || action === "request-callback") {
      const isCallback = action === "request-callback";
      const idemKey = req.headers.get("idempotency-key")?.trim() || null;
      const scope = `${route}:${action}:${ip}`;
      const cached = readIdempotencyRecord(idemKey, scope);
      if (cached) {
        return NextResponse.json(cached.body, {
          status: cached.status,
          headers: { "X-Idempotent-Replay": "true", traceparent },
        });
      }

      if (body.consentAccepted !== true) {
        return NextResponse.json(
          { error: "Consent under DPDP Act 2023 & Rules 2025 is required before submitting your request." },
          { status: 400, headers: { traceparent } }
        );
      }
      if (body.adultConfirmed === false) {
        return NextResponse.json(
          {
            error:
              "Per DPDP Act Section 9 & Rules 2025 Rule 10, callers must be 18+ years old (or supply verifiable guardian consent).",
          },
          { status: 400, headers: { traceparent } }
        );
      }

      const name = stripControlChars(String(body.name || "")).trim().slice(0, 80);
      const phone = String(body.phone || "").replace(/\D/g, "").slice(0, 15);
      const email = stripControlChars(String(body.email || "")).trim().slice(0, 120);
      const unitPreference = stripControlChars(
        String(body.unitPreference || "Shree Tower 2/3 BHK")
      )
        .trim()
        .slice(0, 100);
      const preferredDate = stripControlChars(String(body.preferredDate || "Flexible"))
        .trim()
        .slice(0, 60);
      const timeSlot = stripControlChars(String(body.timeSlot || "Preferred Slot"))
        .trim()
        .slice(0, 60);
      const message = stripControlChars(String(body.message || ""), true).trim().slice(0, 800);

      if (name.length < 2) {
        return NextResponse.json(
          { error: "Please provide your full name." },
          { status: 400, headers: { traceparent } }
        );
      }
      if (phone.length < 10) {
        return NextResponse.json(
          { error: "Please enter a valid 10-digit mobile number." },
          { status: 400, headers: { traceparent } }
        );
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json(
          { error: "Please provide a valid email address." },
          { status: 400, headers: { traceparent } }
        );
      }

      const now = new Date();
      const qualification = qualifyLeadIntent({
        source: "ai-concierge",
        unitPreference,
        preferredDate,
        message,
      });
      const finalPriority = isCallback ? "hot" : qualification.priority;
      const reqLabel = isCallback
        ? "AI Priority Callback Request"
        : "AI Concierge Guided Site Visit";

      const { result: savedRecord, storageBackend } = await mutateInquiries((existing) => {
        const id = generateInquiryReferenceId(existing);
        const nextRecord: InquiryRecord = {
          id,
          createdAt: now.toISOString(),
          source: "ai-concierge",
          department: "sales",
          status: "new",
          consentAccepted: true,
          consentSource: "ai-concierge",
          name,
          phone,
          email: email || undefined,
          unitPreference,
          preferredDate: isCallback ? "Immediate Callback" : preferredDate,
          timeSlot: isCallback ? "Priority Call" : timeSlot,
          requirement: reqLabel,
          message: message || qualification.intentSummary,
          priority: finalPriority,
        };
        return {
          next: [...existing, nextRecord],
          result: nextRecord,
        };
      });

      const id = savedRecord.id;
      const delivery = await dispatchLeadNotifications({
        id,
        department: "sales",
        source: "ai-concierge",
        name,
        phone,
        email: email || undefined,
        unitPreference,
        preferredDate: savedRecord.preferredDate,
        timeSlot: savedRecord.timeSlot,
        requirement: reqLabel,
        message: message || `AI Qualified: ${qualification.intentSummary}`,
      });

      await dispatchAutomationWorkflow({
        event: isCallback
          ? "rashi.callback.requested"
          : finalPriority === "hot"
            ? "rashi.visit.scheduled"
            : "rashi.inquiry.created",
        channel: "website",
        referenceId: id,
        payload: { ...savedRecord, delivery, qualification: { ...qualification, priority: finalPriority } },
      });

      await appendAutomationLog({
        event: isCallback ? "rashi.ai_concierge.callback" : "rashi.ai_concierge.lead",
        channel: "website",
        status: "delivered",
        referenceId: id,
        summary: `AI Concierge registered ${finalPriority.toUpperCase()} ${isCallback ? "callback" : "visit"} (${unitPreference})`,
      });

      const cms = await getCmsData();
      const baseWa = sanitizeExternalHref(
        cms.brand.whatsapp,
        "whatsapp",
        "https://wa.me/917099032601"
      );
      const waSep = baseWa.includes("?") ? "&" : "?";
      const waText = encodeURIComponent(
        `Hello Rashi Real Estate! I requested a ${isCallback ? "priority call" : "Shree Tower site visit"} (${id}) via Shree AI Advisor for ${unitPreference}. Name: ${name}`
      );
      const callHref = buildSafeTelHref(cms.brand.phone_primary);

      const responseBody = {
        ok: true,
        referenceId: id,
        priority: finalPriority,
        callHref,
        whatsappFollowUpUrl: `${baseWa}${waSep}text=${waText}`,
        message: isCallback
          ? `Priority callback queued (${id}). Our Odalbakra advisor will call you shortly.`
          : `Visit registered (${id}). Our Odalbakra sales desk will confirm your slot shortly.`,
      };

      writeIdempotencyRecord(idemKey, 200, responseBody, 600_000, scope);
      const ms = performance.now() - start;
      recordApiLatency(route, ms, 200);
      logStructured("info", "ai_concierge_lead_registered", {
        route,
        referenceId: id,
        storageBackend,
        priority: finalPriority,
        durationMs: Number(ms.toFixed(2)),
      });

      return NextResponse.json(responseBody, { status: 200, headers: { traceparent } });
    }

    const message = String(body.message || "").trim().slice(0, 600);
    if (!message) {
      return NextResponse.json(
        { error: "Please enter a question about Shree Tower." },
        { status: 400, headers: { traceparent } }
      );
    }

    const rawHistory = Array.isArray(body.history) ? body.history : [];
    const history: ConciergeTurn[] = rawHistory
      .slice(-6)
      .filter(
        (t: unknown): t is ConciergeTurn =>
          Boolean(t) &&
          typeof t === "object" &&
          ((t as ConciergeTurn).role === "user" || (t as ConciergeTurn).role === "assistant") &&
          typeof (t as ConciergeTurn).content === "string"
      )
      .map((t: ConciergeTurn) => ({
        role: t.role,
        content: t.content.slice(0, 500),
      }));

    const result = await generateRealEstateReply({
      message,
      history,
      channel: "web",
    });

    const ms = performance.now() - start;
    recordApiLatency(route, ms, 200);
    return NextResponse.json(
      { ok: true, ...result },
      { status: 200, headers: { traceparent, "Cache-Control": "no-store" } }
    );
  } catch (err) {
    const ms = performance.now() - start;
    recordApiLatency(route, ms, 400);
    logStructured("warn", "ai_concierge_error", {
      route,
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { error: "Unable to answer right now. Please try again or call +91 7099032601." },
      { status: 400, headers: { traceparent } }
    );
  }
}
