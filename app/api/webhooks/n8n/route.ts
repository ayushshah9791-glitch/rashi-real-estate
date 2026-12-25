import { NextRequest, NextResponse } from "next/server";
import {
  appendAutomationLog,
  qualifyLeadIntent,
  verifyInboundWebhookSecret,
} from "@/lib/server/automations";
import {
  checkRateLimit,
  getClientIp,
  getOrCreateTraceparent,
  withTimeout,
} from "@/lib/server/ops";
import {
  mutateInquiries,
  type InquiryRecord,
} from "@/lib/server/inquiry-store";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const traceparent = getOrCreateTraceparent(req);
  const rl = checkRateLimit(`n8n-in:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      { status: 429, headers: { "Retry-After": "60", traceparent } }
    );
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
    const body = await withTimeout(req.json(), 2500, "n8nInboundJson");
    const channelRaw = String(body.channel || "n8n").toLowerCase();
    const channel =
      channelRaw === "whatsapp" || channelRaw === "instagram" ? channelRaw : "n8n";

    const name = String(body.name || body.senderName || "Social Lead").trim().slice(0, 80);
    const phone = String(body.phone || body.waId || "").trim().slice(0, 24);
    const message = String(body.message || body.text || "").trim().slice(0, 800);
    const unitPreference = String(body.unitPreference || "Shree Tower 2/3 BHK").slice(0, 100);

    if (!phone && !body.instagramHandle) {
      return NextResponse.json(
        { error: "Inbound webhook requires phone or instagramHandle." },
        { status: 400, headers: { traceparent } }
      );
    }

    const qualification = qualifyLeadIntent({
      source: channel,
      unitPreference,
      preferredDate: String(body.preferredDate || ""),
      message,
    });

    const { result } = await mutateInquiries((existing) => {
      const digits = phone.replace(/\D/g, "");
      const duplicate = digits
        ? existing.find((item) => item.phone.replace(/\D/g, "") === digits)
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
                priority: qualification.priority,
              }
            : item
        );
        return { next, result: { deduplicated: true, referenceId: duplicate.id } };
      }

      const now = new Date();
      const id = `RSH-${now.toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(
        1000 + Math.random() * 9000
      )}`;
      const nextRecord: InquiryRecord = {
        id,
        createdAt: now.toISOString(),
        source: channel === "whatsapp" ? "whatsapp" : channel === "instagram" ? "instagram" : "n8n",
        department: "sales",
        status: "new",
        consentAccepted: true,
        name,
        phone: phone || String(body.instagramHandle || "IG-DM"),
        email: typeof body.email === "string" ? body.email.trim() : undefined,
        unitPreference: qualification.detectedBhk,
        preferredDate: String(body.preferredDate || "Flexible"),
        timeSlot: String(body.timeSlot || "Preferred Slot"),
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
