import { NextRequest, NextResponse } from "next/server";
import {
  generateRealEstateReply,
  getAiAuditLogs,
  getAiObservabilitySummary,
  runAiGroundingEvals,
} from "@/lib/server/ai-lead-agent";
import {
  dispatchAutomationWorkflow,
  getAutomationConfig,
  getAutomationLogs,
  qualifyLeadIntent,
  saveAutomationConfig,
} from "@/lib/server/automations";
import { requireSuperadmin, verifySameOriginCsrf } from "@/lib/server/auth-guards";
import {
  checkRateLimitAsync,
  getClientIp,
  getOrCreateTraceparent,
  isSafePublicWebhookUrl,
  logStructured,
  rateLimitResponse,
  readSafeJsonBody,
} from "@/lib/server/ops";

export async function GET(req: NextRequest) {
  const traceparent = getOrCreateTraceparent(req);
  const guard = await requireSuperadmin(req, traceparent);
  if (!guard.ok) return guard.response;

  const [config, logs, aiAuditLogs] = await Promise.all([
    getAutomationConfig(),
    getAutomationLogs(),
    getAiAuditLogs(),
  ]);
  return NextResponse.json(
    { ok: true, config, logs, aiTelemetry: getAiObservabilitySummary(), aiAuditLogs },
    { headers: { "Cache-Control": "no-store, must-revalidate", traceparent } }
  );
}

export async function PATCH(req: NextRequest) {
  const traceparent = getOrCreateTraceparent(req);
  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const guard = await requireSuperadmin(req, traceparent);
  if (!guard.ok) return guard.response;

  try {
    const body = await readSafeJsonBody<Record<string, unknown>>(req, 32_768, 2500, "autoPatch");
    const nextUrl =
      typeof body.n8nWebhookUrl === "string" ? body.n8nWebhookUrl.trim() : undefined;
    if (nextUrl && !isSafePublicWebhookUrl(nextUrl)) {
      return NextResponse.json(
        {
          error:
            "Webhook URL must be a valid public HTTPS endpoint (private/loopback/metadata IPs blocked).",
        },
        { status: 400, headers: { traceparent } }
      );
    }

    const secretChecks: Array<{ key: string; label: string; min: number }> = [
      { key: "newWebhookSecret", label: "Webhook Secret", min: 8 },
      { key: "newGeminiApiKey", label: "Gemini API Key", min: 12 },
      { key: "newGroqApiKey", label: "Groq API Key", min: 12 },
      { key: "newOpenrouterApiKey", label: "OpenRouter API Key", min: 12 },
      { key: "newWhatsappAccessToken", label: "Meta WhatsApp Access Token", min: 12 },
      { key: "newWhatsappVerifyToken", label: "Meta Hub Verify Token", min: 6 },
      { key: "newMetaAppSecret", label: "Meta App Secret", min: 8 },
    ];
    for (const sc of secretChecks) {
      const raw = body[sc.key];
      if (typeof raw === "string" && raw.trim().length > 0 && raw.trim().length < sc.min) {
        return NextResponse.json(
          { error: `${sc.label} must be at least ${sc.min} characters.` },
          { status: 400, headers: { traceparent } }
        );
      }
    }

    const nextCfg = await saveAutomationConfig(
      {
        n8nWebhookUrl: nextUrl,
        whatsappPhoneNumberId:
          typeof body.whatsappPhoneNumberId === "string"
            ? body.whatsappPhoneNumberId.trim()
            : undefined,
        instagramHandle:
          typeof body.instagramHandle === "string" ? body.instagramHandle.trim() : undefined,
        autoDispatchOnLead:
          typeof body.autoDispatchOnLead === "boolean" ? body.autoDispatchOnLead : undefined,
        autoQualifyWithAi:
          typeof body.autoQualifyWithAi === "boolean" ? body.autoQualifyWithAi : undefined,
        aiConciergeEnabled:
          typeof body.aiConciergeEnabled === "boolean" ? body.aiConciergeEnabled : undefined,
      },
      {
        newWebhookSecret:
          typeof body.newWebhookSecret === "string" ? body.newWebhookSecret : undefined,
        newGeminiApiKey:
          typeof body.newGeminiApiKey === "string" ? body.newGeminiApiKey : undefined,
        newGroqApiKey:
          typeof body.newGroqApiKey === "string" ? body.newGroqApiKey : undefined,
        newOpenrouterApiKey:
          typeof body.newOpenrouterApiKey === "string" ? body.newOpenrouterApiKey : undefined,
        newWhatsappAccessToken:
          typeof body.newWhatsappAccessToken === "string"
            ? body.newWhatsappAccessToken
            : undefined,
        newWhatsappVerifyToken:
          typeof body.newWhatsappVerifyToken === "string"
            ? body.newWhatsappVerifyToken
            : undefined,
        newMetaAppSecret:
          typeof body.newMetaAppSecret === "string" ? body.newMetaAppSecret : undefined,
      }
    );
    return NextResponse.json({ ok: true, config: nextCfg }, { headers: { traceparent } });
  } catch (err) {
    logStructured("error", "superadmin_automations_save_failed", {
      error: err instanceof Error ? err.message : String(err),
      traceparent,
    });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to save automation settings." },
      { status: 400, headers: { traceparent } }
    );
  }
}

export async function POST(req: NextRequest) {
  const traceparent = getOrCreateTraceparent(req);
  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const guard = await requireSuperadmin(req, traceparent);
  if (!guard.ok) return guard.response;

  const ip = getClientIp(req);
  try {
    const body = await readSafeJsonBody<Record<string, unknown>>(req, 32_768, 2500, "autoTest");
    const action = String(body.action || "test-webhook");

    if (action === "run-ai-evals") {
      const rl = await checkRateLimitAsync(`auto-eval:${ip}`, 3, 60_000);
      if (!rl.allowed) {
        return rateLimitResponse(rl, traceparent, "Eval limit reached. Wait 1 minute.");
      }
      const evalReport = await runAiGroundingEvals();
      return NextResponse.json(
        { ok: true, evalReport, aiTelemetry: getAiObservabilitySummary() },
        { headers: { traceparent } }
      );
    }

    const rl = await checkRateLimitAsync(`auto-test:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return rateLimitResponse(rl, traceparent, "Too many automation test triggers.");
    }

    if (action === "qualify-preview") {
      const result = qualifyLeadIntent({
        source: "instagram",
        unitPreference: String(body.unitPreference || ""),
        preferredDate: String(body.preferredDate || ""),
        message: String(body.sampleMessage || ""),
      });
      return NextResponse.json({ ok: true, qualification: result }, { headers: { traceparent } });
    }

    if (action === "test-ai-concierge") {
      const sampleMessage = String(
        body.sampleMessage || "What is the EMI for a 3 BHK in Shree Tower?"
      )
        .trim()
        .slice(0, 500);
      const aiReply = await generateRealEstateReply({
        message: sampleMessage,
        channel: String(body.channel || "web") === "whatsapp" ? "whatsapp" : "web",
      });
      return NextResponse.json(
        { ok: true, aiReply, aiTelemetry: getAiObservabilitySummary() },
        { headers: { traceparent } }
      );
    }

    const res = await dispatchAutomationWorkflow({
      event: "rashi.test.ping",
      channel: "manual-test",
      referenceId: `PING-${Date.now().toString(36).toUpperCase()}`,
      payload: {
        message: "Live Superadmin test trigger from Rashi Real Estate Studio",
        triggeredBy: guard.auth.email || "superadmin",
      },
    });
    const logs = await getAutomationLogs();
    return NextResponse.json({ ok: true, result: res, logs }, { headers: { traceparent } });
  } catch (err) {
    logStructured("warn", "superadmin_automations_post_failed", {
      error: err instanceof Error ? err.message : String(err),
      traceparent,
    });
    return NextResponse.json(
      { error: "Automation test trigger failed." },
      { status: 400, headers: { traceparent } }
    );
  }
}
