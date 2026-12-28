import { NextRequest, NextResponse } from "next/server";
import {
  appendAutomationLog,
  qualifyLeadIntent,
  verifyInboundWebhookSecret,
} from "@/lib/server/automations";
import {
  checkRateLimitAsync,
  getClientIp,
  getOrCreateTraceparent,
  rateLimitResponse,
  readSafeJsonBody,
  stripControlChars,
} from "@/lib/server/ops";
import {
  generateInquiryReferenceId,
  mergePriorityMonotonic,
  mutateInquiries,
  normalizePhoneForDedupe,
  type InquiryRecord,
} from "@/lib/server/inquiry-store";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const traceparent = getOrCreateTraceparent(req);
  const rl = await checkRateLimitAsync(`n8n-in:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return rateLimitResponse(rl, traceparent, "Too many inbound webhook requests.");
  }

  const secretHeader =
    req.headers.get("x-rashi-webhook-secret") ||
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    null;

  const verified = await verifyInboundWebhookSecret(secretHeader);
  if (!verified) {
    return NextResponse.json(
      { error: "Unauthorized webhook signature." },
      { status: 401, headers: { traceparent } }
    );
  }

  try {
    const body = await readSafeJsonBody<Record<string, unknown>>(req, 131_072, 2500, "n8nInboundJson");
    const channelRaw = String(body.channel || "n8n").toLowerCase();
    const channel =
      channelRaw === "whatsapp" || channelRaw === "instagram" ? channelRaw : "n8n";

    const name = stripControlChars(String(body.name || body.senderName || "Social Lead"))
      .trim()
      .slice(0, 80);
    const phone = String(body.phone || body.waId || "").replace(/[^\d+]/g, "").slice(0, 20);
    const emailRaw =
      typeof body.email === "string" ? stripControlChars(body.email).trim().slice(0, 120) : "";
    const email = emailRaw && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw) ? emailRaw : undefined;
    const message = stripControlChars(String(body.message || body.text || ""), true)
      .trim()
      .slice(0, 800);
    const unitPreference = stripControlChars(
      String(body.unitPreference || "Shree Tower 2/3 BHK")
    )
      .trim()
      .slice(0, 100);
    const igHandle = stripControlChars(String(body.instagramHandle || "")).trim().slice(0, 48);

    const phoneKey = normalizePhoneForDedupe(phone);
    if (phoneKey.length < 10 && !igHandle) {
      return NextResponse.json(
        { error: "Inbound webhook requires a valid 10-digit phone or instagramHandle." },
        { status: 400, headers: { traceparent } }
      );
    }

    const qualification = qualifyLeadIntent({
      source: channel,
      unitPreference,
      preferredDate: String(body.preferredDate || "").slice(0, 60),
      message,
    });

    const { result } = await mutateInquiries((existing) => {
      const duplicate =
        phoneKey.length >= 10
          ? existing.find((item) => normalizePhoneForDedupe(item.phone) === phoneKey)
          : undefined;

      if (duplicate) {
        const next = existing.map((item) =>
          item.id === duplicate.id
            ? {
                ...item,
                updatedAt: new Date().toISOString(),
                message: `${item.message ? item.message + " | " : ""}[${channel.toUpperCase()}]: ${message || "Re-engaged"}`.slice(
                  0,
                  800
                ),
                priority: mergePriorityMonotonic(item.priority, qualification.priority),
              }
            : item
        );
        return { next, result: { deduplicated: true, referenceId: duplicate.id } };
      }

      const now = new Date();
      const id = generateInquiryReferenceId(existing);
      const nextRecord: InquiryRecord = {
        id,
        createdAt: now.toISOString(),
        source: channel === "whatsapp" ? "whatsapp" : channel === "instagram" ? "instagram" : "n8n",
        department: "sales",
        status: "new",
        consentAccepted: body.consentAccepted === true,
        consentSource: `${channel}-inbound`,
        name: name.length >= 2 ? name : "Social Lead",
        phone: phoneKey || igHandle,
        email,
        unitPreference: qualification.detectedBhk,
        preferredDate: String(body.preferredDate || "Flexible").slice(0, 60),
        timeSlot: String(body.timeSlot || "Preferred Slot").slice(0, 60),
        requirement: qualification.intentSummary,
        message: message || `Captured via ${channel}`,
        priority: qualification.priority,
      };

      return { next: [...existing, nextRecord], result: { deduplicated: false, referenceId: id } };
    });

    await appendAutomationLog({
      event: result.deduplicated ? `rashi.${channel}.reengaged` : `rashi.${channel}.inbound`,
      channel,
      status: "delivered",
      referenceId: result.referenceId,
      summary: result.deduplicated
        ? `Deduplicated ${channel} message into existing lead ${result.referenceId}.`
        : `Created ${qualification.priority.toUpperCase()} lead ${result.referenceId} via ${channel}.`,
    });

    return NextResponse.json(
      {
        ok: true,
        deduplicated: result.deduplicated,
        referenceId: result.referenceId,
        qualification,
      },
      { headers: { traceparent } }
    );
  } catch {
    return NextResponse.json(
      { error: "Invalid inbound webhook payload." },
      { status: 400, headers: { traceparent } }
    );
  }
}
