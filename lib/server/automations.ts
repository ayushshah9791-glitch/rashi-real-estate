import crypto from "crypto";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import {
  decryptAtRest,
  encryptAtRest,
  isSafePublicWebhookUrl,
  readRedisKey,
  runWithCircuitBreaker,
  safeWebhookFetch,
  withTimeout,
  writeRedisKey,
} from "@/lib/server/ops";
import {
  runWithFileLock,
  writeJsonFileAtomic,
} from "@/lib/server/redis";

export type AutomationChannel = "website" | "whatsapp" | "instagram" | "n8n" | "manual-test";
export type LeadPriorityScore = "hot" | "warm" | "standard";

export interface AutomationServerConfig {
  n8nWebhookUrl: string;
  webhookHeaderName: string;
  webhookSecretConfigured: boolean;
  whatsappPhoneNumberId: string;
  instagramHandle: string;
  autoDispatchOnLead: boolean;
  autoQualifyWithAi: boolean;
  enabledEvents: string[];
  updatedAt: string;
}

interface AutomationServerSecrets {
  webhookSecretEncrypted?: string;
  /** @deprecated legacy plaintext fallback read-only until re-saved */
  webhookSecret?: string;
}

export interface AutomationExecutionLog {
  id: string;
  timestamp: string;
  event: string;
  channel: AutomationChannel;
  status: "delivered" | "queued" | "skipped" | "failed";
  httpStatus?: number;
  summary: string;
  referenceId?: string;
}

export interface LeadQualificationResult {
  priority: LeadPriorityScore;
  detectedBhk: string;
  intentSummary: string;
  suggestedAction: string;
}

const REDIS_AUTO_CFG_KEY = "rashi:automations:cfg:v1";
const REDIS_AUTO_SEC_KEY = "rashi:automations:sec:v1";
const REDIS_AUTO_LOGS_KEY = "rashi:automations:logs:v1";

const DATA_DIR =
  process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "rashi-real-estate-data")
    : path.join(process.cwd(), "data");
const CFG_FILE = path.join(DATA_DIR, "automations-config.json");
const SEC_FILE = path.join(DATA_DIR, "automations-secrets.json");
const LOGS_FILE = path.join(DATA_DIR, "automations-logs.json");

export function getDefaultAutomationConfig(): AutomationServerConfig {
  return {
    n8nWebhookUrl: process.env.RASHI_INQUIRY_WEBHOOK_URL?.trim() || "",
    webhookHeaderName: "x-rashi-webhook-secret",
    webhookSecretConfigured: Boolean(process.env.RASHI_WEBHOOK_SECRET?.trim()),
    whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || "",
    instagramHandle: "@rashirealestate",
    autoDispatchOnLead: true,
    autoQualifyWithAi: true,
    enabledEvents: [
      "rashi.inquiry.created",
      "rashi.visit.scheduled",
      "rashi.lead.updated",
      "rashi.instagram.dm",
      "rashi.whatsapp.inbound",
    ],
    updatedAt: new Date(0).toISOString(),
  };
}

export async function getAutomationConfig(): Promise<AutomationServerConfig> {
  const fromRedis = await readRedisKey<AutomationServerConfig>(REDIS_AUTO_CFG_KEY);
  if (fromRedis && typeof fromRedis === "object") {
    return { ...getDefaultAutomationConfig(), ...fromRedis };
  }
  try {
    const raw = await withTimeout(fs.readFile(CFG_FILE, "utf8"), 1200, "readAutoCfg");
    return { ...getDefaultAutomationConfig(), ...JSON.parse(raw) };
  } catch {
    return getDefaultAutomationConfig();
  }
}

export async function saveAutomationConfig(
  patch: Partial<AutomationServerConfig>,
  newSecret?: string
): Promise<AutomationServerConfig> {
  const current = await getAutomationConfig();
  const next: AutomationServerConfig = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  if (typeof newSecret === "string" && newSecret.trim().length >= 8) {
    next.webhookSecretConfigured = true;
    const secPayload: AutomationServerSecrets = {
      webhookSecretEncrypted: encryptAtRest(newSecret.trim()),
    };
    await writeRedisKey(REDIS_AUTO_SEC_KEY, secPayload);
    await writeJsonFileAtomic(SEC_FILE, secPayload).catch(() => {});
  }

  await writeRedisKey(REDIS_AUTO_CFG_KEY, next);
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(CFG_FILE, JSON.stringify(next, null, 2), "utf8");
  } catch {
    // ignore read-only fs fallback
  }
  return next;
}

async function getStoredWebhookSecret(): Promise<string> {
  const envSecret = process.env.RASHI_WEBHOOK_SECRET?.trim() || "";
  const fromRedis = await readRedisKey<AutomationServerSecrets>(REDIS_AUTO_SEC_KEY);
  if (fromRedis?.webhookSecretEncrypted) {
    return decryptAtRest(fromRedis.webhookSecretEncrypted);
  }
  if (fromRedis?.webhookSecret) {
    return decryptAtRest(fromRedis.webhookSecret);
  }
  try {
    const raw = await fs.readFile(SEC_FILE, "utf8");
    const parsed = JSON.parse(raw) as AutomationServerSecrets;
    if (parsed?.webhookSecretEncrypted) return decryptAtRest(parsed.webhookSecretEncrypted);
    if (parsed?.webhookSecret) return decryptAtRest(parsed.webhookSecret);
  } catch {
    // use env secret fallback
  }
  return envSecret;
}

export async function verifyInboundWebhookSecret(provided: string | null): Promise<boolean> {
  const stored = await getStoredWebhookSecret();
  if (!stored || !provided) return false;
  const a = Buffer.from(provided.trim());
  const b = Buffer.from(stored.trim());
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function getAutomationLogs(): Promise<AutomationExecutionLog[]> {
  const fromRedis = await readRedisKey<AutomationExecutionLog[]>(REDIS_AUTO_LOGS_KEY);
  if (Array.isArray(fromRedis)) return fromRedis;
  try {
    const raw = await withTimeout(fs.readFile(LOGS_FILE, "utf8"), 1200, "readAutoLogs");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function appendAutomationLog(
  entry: Omit<AutomationExecutionLog, "id" | "timestamp">
): Promise<AutomationExecutionLog[]> {
  return runWithFileLock("auto-logs", async () => {
    const existing = await getAutomationLogs();
    const nextItem: AutomationExecutionLog = {
      id: `AUTO-${Date.now().toString(36).toUpperCase()}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    const next = [nextItem, ...existing].slice(0, 50);
    await writeRedisKey(REDIS_AUTO_LOGS_KEY, next);
    await writeJsonFileAtomic(LOGS_FILE, next);
    return next;
  });
}

export function qualifyLeadIntent(input: {
  source?: string;
  unitPreference?: string;
  preferredDate?: string;
  requirement?: string;
  message?: string;
}): LeadQualificationResult {
  const corpus = `${input.unitPreference || ""} ${input.requirement || ""} ${input.message || ""}`.toLowerCase();
  const detectedBhk = corpus.includes("3 bhk") || corpus.includes("3bhk") || corpus.includes("block b")
    ? "3 BHK Residence"
    : corpus.includes("2 bhk") || corpus.includes("2bhk") || corpus.includes("block a")
      ? "2 BHK Residence"
      : "Shree Tower 2 & 3 BHK";

  const hasVisit =
    Boolean(input.preferredDate && input.preferredDate !== "Flexible") ||
    /visit|tour|tomorrow|weekend|slot|book|schedule/.test(corpus);
  const hasHighIntent = /loan|emi|price|cost|quote|floor|down payment|urgent|ready/.test(corpus);

  const priority: LeadPriorityScore = hasVisit ? "hot" : hasHighIntent ? "warm" : "standard";
  const intentSummary = hasVisit
    ? `Site visit intent (${detectedBhk})`
    : hasHighIntent
      ? `Pricing / Home-loan inquiry (${detectedBhk})`
      : `General brochure inquiry (${detectedBhk})`;

  const suggestedAction =
    priority === "hot"
      ? "Confirm site tour slot via WhatsApp + send Odalbakra Google Map pin"
      : priority === "warm"
        ? "Share Block A/B floorplan PDF + Bank EMI breakdown"
        : "Send Shree Tower Assam RERA overview via WhatsApp";

  return { priority, detectedBhk, intentSummary, suggestedAction };
}

export function renderWhatsAppTemplate(
  template: string,
  vars: { name?: string; unit?: string; date?: string; slot?: string }
): string {
  return template
    .replace(/\{\{name\}\}/g, vars.name || "Homebuyer")
    .replace(/\{\{unit\}\}/g, vars.unit || "Shree Tower")
    .replace(/\{\{date\}\}/g, vars.date || "your preferred date")
    .replace(/\{\{slot\}\}/g, vars.slot || "preferred slot");
}

export async function dispatchAutomationWorkflow(args: {
  event: string;
  channel: AutomationChannel;
  referenceId?: string;
  payload: Record<string, unknown>;
}): Promise<{ delivered: boolean; httpStatus?: number; skippedReason?: string }> {
  const cfg = await getAutomationConfig();
  if (
    (!cfg.autoDispatchOnLead ||
      (Array.isArray(cfg.enabledEvents) &&
        cfg.enabledEvents.length > 0 &&
        !cfg.enabledEvents.includes(args.event))) &&
    args.channel !== "manual-test"
  ) {
    await appendAutomationLog({
      event: args.event,
      channel: args.channel,
      status: "skipped",
      summary: !cfg.autoDispatchOnLead
        ? "Outbound automation paused by Superadmin toggle."
        : `Event ${args.event} disabled in automation rules.`,
      referenceId: args.referenceId,
    });
    return { delivered: false, skippedReason: "paused_or_disabled" };
  }

  const targetUrl = cfg.n8nWebhookUrl.trim();
  if (!targetUrl) {
    await appendAutomationLog({
      event: args.event,
      channel: args.channel,
      status: "queued",
      summary: `CRM qualified (${args.event}). Configure n8n webhook URL to mirror externally.`,
      referenceId: args.referenceId,
    });
    return { delivered: false, skippedReason: "no_webhook_url" };
  }

  if (!isSafePublicWebhookUrl(targetUrl)) {
    await appendAutomationLog({
      event: args.event,
      channel: args.channel,
      status: "failed",
      summary: "Blocked unsafe or non-HTTPS webhook URL (SSRF protection).",
      referenceId: args.referenceId,
    });
    return { delivered: false, skippedReason: "unsafe_url" };
  }

  const outboundSecret = await getStoredWebhookSecret();
  const outboundHeaders: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (outboundSecret && cfg.webhookHeaderName) {
    outboundHeaders[cfg.webhookHeaderName] = outboundSecret;
  }

  const { data } = await runWithCircuitBreaker(
    "n8n-outbound-webhook",
    async () => {
      const res = await safeWebhookFetch(targetUrl, {
        method: "POST",
        headers: outboundHeaders,
        signal: AbortSignal.timeout(3000),
        body: JSON.stringify({
          event: args.event,
          channel: args.channel,
          referenceId: args.referenceId,
          timestamp: new Date().toISOString(),
          payload: args.payload,
        }),
      });
      return { ok: res.ok, status: res.status };
    },
    () => ({ ok: false, status: 0 })
  );

  await appendAutomationLog({
    event: args.event,
    channel: args.channel,
    status: data.ok ? "delivered" : "failed",
    httpStatus: data.status || undefined,
    summary: data.ok
      ? `Dispatched ${args.event} to n8n webhook (HTTP ${data.status}).`
      : `n8n webhook unreachable or returned HTTP ${data.status || "timeout"}.`,
    referenceId: args.referenceId,
  });

  return { delivered: data.ok, httpStatus: data.status || undefined };
}
