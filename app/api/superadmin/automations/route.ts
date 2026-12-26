import { NextRequest, NextResponse } from "next/server";
import {
  dispatchAutomationWorkflow,
  getAutomationConfig,
  getAutomationLogs,
  qualifyLeadIntent,
  saveAutomationConfig,
} from "@/lib/server/automations";
import { verifySameOriginCsrf } from "@/lib/server/auth-guards";
import {
  authorizeSuperadminRequest,
  getOrCreateTraceparent,
  isSafePublicWebhookUrl,
  withTimeout,
} from "@/lib/server/ops";

export async function GET(req: NextRequest) {
  const auth = await authorizeSuperadminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const [config, logs] = await Promise.all([getAutomationConfig(), getAutomationLogs()]);
  return NextResponse.json(
    { ok: true, config, logs },
    { headers: { "Cache-Control": "no-store, must-revalidate" } }
  );
}

export async function PATCH(req: NextRequest) {
  const traceparent = getOrCreateTraceparent(req);
  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const auth = await authorizeSuperadminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await withTimeout(req.json(), 2500, "autoPatch");
    const nextUrl =
      typeof body.n8nWebhookUrl === "string" ? body.n8nWebhookUrl.trim() : undefined;
    if (nextUrl && !isSafePublicWebhookUrl(nextUrl)) {
      return NextResponse.json(
        {
          error:
            "Webhook URL must be a valid public HTTPS endpoint (private/loopback/metadata IPs blocked).",
        },
        { status: 400 }
      );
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
      },
      typeof body.newWebhookSecret === "string" ? body.newWebhookSecret : undefined
    );
    return NextResponse.json({ ok: true, config: nextCfg });
  } catch {
    return NextResponse.json({ error: "Unable to save automation settings." }, { status: 400 });
  }
}

export async function POST(req: NextRequest) {
  const traceparent = getOrCreateTraceparent(req);
  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const auth = await authorizeSuperadminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await withTimeout(req.json(), 2500, "autoTest");
    const action = String(body.action || "test-webhook");

    if (action === "qualify-preview") {
      const result = qualifyLeadIntent({
        source: "instagram",
        unitPreference: String(body.unitPreference || ""),
        preferredDate: String(body.preferredDate || ""),
        message: String(body.sampleMessage || ""),
      });
      return NextResponse.json({ ok: true, qualification: result });
    }

    const res = await dispatchAutomationWorkflow({
      event: "rashi.test.ping",
      channel: "manual-test",
      referenceId: `PING-${Date.now().toString(36).toUpperCase()}`,
      payload: {
        message: "Live Superadmin test trigger from Rashi Real Estate Studio",
        triggeredBy: auth.email || "superadmin",
      },
    });
    const logs = await getAutomationLogs();
    return NextResponse.json({ ok: true, result: res, logs });
  } catch {
    return NextResponse.json({ error: "Automation test trigger failed." }, { status: 400 });
  }
}
