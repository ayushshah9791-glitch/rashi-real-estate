import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { generateRealEstateReply } from "@/lib/server/ai-lead-agent";
import {
  appendAutomationLog,
  dispatchAutomationWorkflow,
  getAutomationConfig,
  getAutomationRuntimeSecrets,
  qualifyLeadIntent,
  verifyInboundWebhookSecret,
} from "@/lib/server/automations";
import {
  generateInquiryReferenceId,
  mergePriorityMonotonic,
  mutateInquiries,
  normalizePhoneForDedupe,
  type InquiryRecord,
} from "@/lib/server/inquiry-store";
import {
  checkRateLimitAsync,
  getClientIp,
  getOrCreateTraceparent,
  logStructured,
  rateLimitResponse,
  runWithCircuitBreaker,
  safeJsonParseObject,
  safeTimingEqual,
} from "@/lib/server/ops";
import { claimRedisOnceKey } from "@/lib/server/redis";

export const dynamic = "force-dynamic";

const MAX_WEBHOOK_BYTES = 262_144;
const localWaMsgCache = new Map<string, number>();

interface MetaWebhookMessage {
  id?: string;
  from?: string;
  type?: string;
  text?: { body?: string };
  button?: { text?: string };
  interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
}

interface MetaWebhookEntry {
  changes?: Array<{
    value?: {
      metadata?: { phone_number_id?: string };
      contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
      messages?: MetaWebhookMessage[];
      statuses?: unknown[];
    };
  }>;
}

function claimLocalMessageId(id: string): boolean {
  const now = Date.now();
  if (localWaMsgCache.size > 1000) {
    for (const [k, exp] of localWaMsgCache.entries()) {
      if (exp <= now) localWaMsgCache.delete(k);
    }
    if (localWaMsgCache.size > 1000) {
      const oldest = localWaMsgCache.keys().next().value;
      if (oldest) localWaMsgCache.delete(oldest);
    }
  }
  const existing = localWaMsgCache.get(id);
  if (existing && existing > now) return false;
  localWaMsgCache.set(id, now + 86_400_000);
  return true;
}

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const traceparent = getOrCreateTraceparent(req);
  const rl = await checkRateLimitAsync(`wa-verify:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return rateLimitResponse(rl, traceparent, "Too many webhook verification requests.");
  }

  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = (searchParams.get("hub.verify_token") || "").slice(0, 256);
  const challenge = (searchParams.get("hub.challenge") || "").slice(0, 256);

  const { whatsappVerifyToken } = await getAutomationRuntimeSecrets();

  if (
    mode === "subscribe" &&
    Boolean(whatsappVerifyToken) &&
    safeTimingEqual(token, whatsappVerifyToken) &&
    challenge
  ) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8", traceparent },
    });
  }

  return NextResponse.json(
    { error: "Meta WhatsApp webhook verification failed." },
    { status: 403, headers: { traceparent } }
  );
}

function verifyMetaHubSignature(rawBuf: Buffer, headerSig: string | null, appSecret: string): boolean {
  if (!headerSig || !appSecret) return false;
  const trimmed = headerSig.trim();
  if (!trimmed.startsWith("sha256=")) return false;
  const expected =
    "sha256=" + crypto.createHmac("sha256", appSecret).update(rawBuf).digest("hex");
  return safeTimingEqual(trimmed, expected);
}

async function sendMetaWhatsAppReply(params: {
  phoneNumberId: string;
  accessToken: string;
  toWaId: string;
  replyText: string;
}): Promise<{ sent: boolean; status?: number }> {
  if (!params.phoneNumberId || !params.accessToken || !params.toWaId) {
    return { sent: false };
  }
  const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(params.phoneNumberId)}/messages`;
  const { data } = await runWithCircuitBreaker<{ sent: boolean; status?: number }>(
    "meta-whatsapp-cloud",
    async () => {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: params.toWaId,
          type: "text",
          text: { preview_url: false, body: params.replyText.slice(0, 1400) },
        }),
        signal: AbortSignal.timeout(3500),
      });
      if (res.status >= 500 || res.status === 429) {
        throw new Error(`Meta Graph API HTTP ${res.status}`);
      }
      return { sent: res.ok, status: res.status };
    },
    () => ({ sent: false, status: undefined })
  );
  return data;
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const traceparent = getOrCreateTraceparent(req);

  const rl = await checkRateLimitAsync(`wa-webhook:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return rateLimitResponse(rl, traceparent, "Too many Meta WhatsApp webhook requests.");
  }

  const contentLength = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_WEBHOOK_BYTES) {
    return NextResponse.json(
      { error: "Webhook payload exceeds 256 KB limit." },
      { status: 413, headers: { traceparent } }
    );
  }

  let rawBuf: Buffer;
  try {
    const ab = await req.arrayBuffer();
    if (ab.byteLength > MAX_WEBHOOK_BYTES) {
      return NextResponse.json(
        { error: "Webhook payload exceeds 256 KB limit." },
        { status: 413, headers: { traceparent } }
      );
    }
    rawBuf = Buffer.from(ab);
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400, headers: { traceparent } });
  }

  const secrets = await getAutomationRuntimeSecrets();
  const metaSig = req.headers.get("x-hub-signature-256");
  const rashiSecretHeader =
    req.headers.get("x-rashi-webhook-secret") ||
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    null;

  // Enforce strict Meta HMAC when META_APP_SECRET is configured (no static bypass)
  let authorized = false;
  if (secrets.metaAppSecret) {
    authorized = verifyMetaHubSignature(rawBuf, metaSig, secrets.metaAppSecret);
  } else {
    authorized = await verifyInboundWebhookSecret(rashiSecretHeader);
  }

  if (!authorized) {
    return NextResponse.json(
      { error: "Unauthorized Meta WhatsApp webhook signature." },
      { status: 401, headers: { traceparent } }
    );
  }

  try {
    const payload = safeJsonParseObject<{ entry?: MetaWebhookEntry[] }>(rawBuf.toString("utf8"));
    const entries = Array.isArray(payload.entry) ? payload.entry : [];
    const cfg = await getAutomationConfig();
    const notifyTargetEmail = process.env.ADMIN_NOTIFY_EMAIL?.trim() || "info@rashirealestate.com";
    const processed: Array<{ from: string; referenceId: string; engine: string; outboundSent: boolean }> = [];

    for (const entry of entries) {
      for (const change of entry.changes || []) {
        const value = change.value;
        if (!value || !Array.isArray(value.messages) || value.messages.length === 0) {
          continue;
        }
        const contactName = value.contacts?.[0]?.profile?.name?.trim() || "WhatsApp Buyer";
        const phoneNumberId =
          value.metadata?.phone_number_id?.trim() || cfg.whatsappPhoneNumberId || "";

        for (const msg of value.messages.slice(0, 10)) {
          const msgId = String(msg.id || "").trim();
          if (msgId) {
            const redisClaim = await claimRedisOnceKey(`rashi:wa:msg:${msgId}`, 86400);
            if (redisClaim === false || (redisClaim === null && !claimLocalMessageId(msgId))) {
              continue;
            }
          }

          const from = String(msg.from || "").replace(/[^\d+]/g, "").slice(0, 20);
          const phoneKey = normalizePhoneForDedupe(from);
          const textBody = (
            msg.text?.body ||
            msg.button?.text ||
            msg.interactive?.button_reply?.title ||
            msg.interactive?.list_reply?.title ||
            ""
          )
            .trim()
            .slice(0, 800);

          if (phoneKey.length < 8 || !textBody) continue;

          const aiReply = await generateRealEstateReply({
            message: textBody,
            channel: "whatsapp",
          });

          const qualification = qualifyLeadIntent({
            source: "whatsapp",
            unitPreference: aiReply.qualification.detectedBhk,
            message: textBody,
          });

          const { result } = await mutateInquiries((existing) => {
            const duplicate = existing.find(
              (item) => normalizePhoneForDedupe(item.phone) === phoneKey
            );

            if (duplicate) {
              const next = existing.map((item) =>
                item.id === duplicate.id
                  ? {
                      ...item,
                      updatedAt: new Date().toISOString(),
                      unitPreference:
                        aiReply.qualification.detectedBhk !== "Shree Tower 2 & 3 BHK"
                          ? aiReply.qualification.detectedBhk
                          : item.unitPreference,
                      priority: mergePriorityMonotonic(item.priority, qualification.priority),
                      message: `${item.message ? item.message + " | " : ""}[WHATSAPP AI]: ${textBody}`.slice(
                        0,
                        800
                      ),
                    }
                  : item
              );
              return { next, result: { referenceId: duplicate.id, deduplicated: true } };
            }

            const now = new Date();
            const id = generateInquiryReferenceId(existing);
            const nextRecord: InquiryRecord = {
              id,
              createdAt: now.toISOString(),
              source: "whatsapp",
              department: "sales",
              status: "new",
              consentAccepted: true,
              consentSource: "whatsapp-inbound",
              name: contactName.slice(0, 80),
              phone: phoneKey || from,
              unitPreference: aiReply.qualification.detectedBhk,
              preferredDate: "Flexible",
              timeSlot: "WhatsApp Bot",
              requirement: "Meta WhatsApp AI Lead",
              message: textBody,
              priority: qualification.priority,
              delivery: {
                emailSent: false,
                webhookSent: false,
                targetEmail: notifyTargetEmail,
              },
            };
            return { next: [...existing, nextRecord], result: { referenceId: id, deduplicated: false } };
          });

          let outboundSent = false;
          let outboundStatus: number | undefined;
          if (secrets.whatsappAccessToken && phoneNumberId) {
            const sendRes = await sendMetaWhatsAppReply({
              phoneNumberId,
              accessToken: secrets.whatsappAccessToken,
              toWaId: from,
              replyText: aiReply.reply,
            }).catch(() => ({ sent: false, status: undefined }));
            outboundSent = sendRes.sent;
            outboundStatus = sendRes.status;
          }

          await appendAutomationLog({
            event: "rashi.whatsapp.ai_reply",
            channel: "whatsapp",
            status: outboundSent ? "delivered" : "queued",
            httpStatus: outboundStatus,
            referenceId: result.referenceId,
            summary: `WhatsApp AI (${aiReply.engine}) replied to ${contactName} (${qualification.priority.toUpperCase()})`,
          });

          await dispatchAutomationWorkflow({
            event: "rashi.whatsapp.ai_reply",
            channel: "whatsapp",
            referenceId: result.referenceId,
            payload: {
              from,
              contactName,
              incomingMessage: textBody,
              aiReply: aiReply.reply,
              engine: aiReply.engine,
              qualification,
              outboundSent,
            },
          });

          processed.push({
            from,
            referenceId: result.referenceId,
            engine: aiReply.engine,
            outboundSent,
          });
        }
      }
    }

    logStructured("info", "meta_whatsapp_webhook_processed", {
      count: processed.length,
    });

    return NextResponse.json(
      { ok: true, processedCount: processed.length, processed },
      { status: 200, headers: { traceparent } }
    );
  } catch (err) {
    logStructured("warn", "meta_whatsapp_webhook_error", {
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { error: "Malformed Meta WhatsApp webhook payload." },
      { status: 400, headers: { traceparent } }
    );
  }
}
