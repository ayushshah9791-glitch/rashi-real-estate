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
  readJsonFileStrict,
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
  aiConciergeEnabled: boolean;
  geminiKeyConfigured: boolean;
  groqKeyConfigured: boolean;
  openrouterKeyConfigured: boolean;
  whatsappAccessTokenConfigured: boolean;
  whatsappVerifyTokenConfigured: boolean;
  metaAppSecretConfigured: boolean;
  enabledEvents: string[];
  updatedAt: string;
}

interface AutomationServerSecrets {
  webhookSecretEncrypted?: string;
  geminiApiKeyEncrypted?: string;
  groqApiKeyEncrypted?: string;
  openrouterApiKeyEncrypted?: string;
  whatsappAccessTokenEncrypted?: string;
  whatsappVerifyTokenEncrypted?: string;
  metaAppSecretEncrypted?: string;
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
    aiConciergeEnabled: true,
    geminiKeyConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    groqKeyConfigured: Boolean(process.env.GROQ_API_KEY?.trim()),
    openrouterKeyConfigured: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
    whatsappAccessTokenConfigured: Boolean(
      process.env.WHATSAPP_CLOUD_ACCESS_TOKEN?.trim() || process.env.META_WA_ACCESS_TOKEN?.trim()
    ),
    whatsappVerifyTokenConfigured: Boolean(
      process.env.META_WA_VERIFY_TOKEN?.trim() || process.env.WHATSAPP_VERIFY_TOKEN?.trim()
    ),
    metaAppSecretConfigured: Boolean(process.env.META_APP_SECRET?.trim()),
    enabledEvents: [
      "rashi.inquiry.created",
      "rashi.visit.scheduled",
      "rashi.callback.requested",
      "rashi.lead.updated",
      "rashi.instagram.dm",
      "rashi.whatsapp.inbound",
      "rashi.whatsapp.ai_reply",
    ],
    updatedAt: new Date(0).toISOString(),
  };
}

export async function getAutomationConfig(): Promise<AutomationServerConfig> {
  const defaults = getDefaultAutomationConfig();
  const { readRedisKeyStrict, hasRedisConfigured } = await import("@/lib/server/redis");
  const redisRes = await readRedisKeyStrict<AutomationServerConfig>(REDIS_AUTO_CFG_KEY);
  if (hasRedisConfigured() && !redisRes.ok) {
    throw new Error("Automation configuration temporarily unavailable (Redis).");
  }
  const fromRedis = redisRes.found ? redisRes.data : null;
  if (fromRedis && typeof fromRedis === "object") {
    const mergedEvents = Array.from(
      new Set([...(Array.isArray(fromRedis.enabledEvents) ? fromRedis.enabledEvents : []), ...defaults.enabledEvents])
    );
    return {
      ...defaults,
      ...fromRedis,
      enabledEvents: mergedEvents,
      geminiKeyConfigured: Boolean(fromRedis.geminiKeyConfigured || defaults.geminiKeyConfigured),
      groqKeyConfigured: Boolean(fromRedis.groqKeyConfigured || defaults.groqKeyConfigured),
      openrouterKeyConfigured: Boolean(
        fromRedis.openrouterKeyConfigured || defaults.openrouterKeyConfigured
      ),
      whatsappAccessTokenConfigured: Boolean(
        fromRedis.whatsappAccessTokenConfigured || defaults.whatsappAccessTokenConfigured
      ),
      whatsappVerifyTokenConfigured: Boolean(
        fromRedis.whatsappVerifyTokenConfigured || defaults.whatsappVerifyTokenConfigured
      ),
      metaAppSecretConfigured: Boolean(
        fromRedis.metaAppSecretConfigured || defaults.metaAppSecretConfigured
      ),
    };
  }
  try {
    const raw = await withTimeout(fs.readFile(CFG_FILE, "utf8"), 1200, "readAutoCfg");
    const parsed = JSON.parse(raw) as Partial<AutomationServerConfig>;
    const mergedEvents = Array.from(
      new Set([...(Array.isArray(parsed.enabledEvents) ? parsed.enabledEvents : []), ...defaults.enabledEvents])
    );
    return {
      ...defaults,
      ...parsed,
      enabledEvents: mergedEvents,
      geminiKeyConfigured: Boolean(parsed.geminiKeyConfigured || defaults.geminiKeyConfigured),
      groqKeyConfigured: Boolean(parsed.groqKeyConfigured || defaults.groqKeyConfigured),
      openrouterKeyConfigured: Boolean(
        parsed.openrouterKeyConfigured || defaults.openrouterKeyConfigured
      ),
      whatsappAccessTokenConfigured: Boolean(
        parsed.whatsappAccessTokenConfigured || defaults.whatsappAccessTokenConfigured
      ),
      whatsappVerifyTokenConfigured: Boolean(
        parsed.whatsappVerifyTokenConfigured || defaults.whatsappVerifyTokenConfigured
      ),
      metaAppSecretConfigured: Boolean(
        parsed.metaAppSecretConfigured || defaults.metaAppSecretConfigured
      ),
    };
  } catch {
    return defaults;
  }
}

async function readSecretVault(): Promise<AutomationServerSecrets> {
  const { readRedisKeyStrict, hasRedisConfigured } = await import("@/lib/server/redis");
  const redisRes = await readRedisKeyStrict<AutomationServerSecrets>(REDIS_AUTO_SEC_KEY);
  if (hasRedisConfigured() && !redisRes.ok) {
    throw new Error("Automation secret vault temporarily unavailable (Redis).");
  }
  const fromRedis = redisRes.found ? redisRes.data : null;
  if (fromRedis && typeof fromRedis === "object") {
    return fromRedis;
  }
  try {
    const raw = await fs.readFile(SEC_FILE, "utf8");
    const parsed = JSON.parse(raw) as AutomationServerSecrets;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export interface AutomationSecretPatch {
  newWebhookSecret?: string;
  newGeminiApiKey?: string;
  newGroqApiKey?: string;
  newOpenrouterApiKey?: string;
  newWhatsappAccessToken?: string;
  newWhatsappVerifyToken?: string;
  newMetaAppSecret?: string;
}

export async function saveAutomationConfig(
  patch: Partial<AutomationServerConfig>,
  secretPatch?: string | AutomationSecretPatch
): Promise<AutomationServerConfig> {
  const { runWithFileLock, hasRedisConfigured } = await import("@/lib/server/redis");
  return runWithFileLock("automations-config", async () => {
    const current = await getAutomationConfig();
    const cleanedPatch = Object.fromEntries(
      Object.entries(patch).filter(([, v]) => v !== undefined)
    ) as Partial<AutomationServerConfig>;
    const next: AutomationServerConfig = {
      ...current,
      ...cleanedPatch,
      updatedAt: new Date().toISOString(),
    };

    const normalizedSecrets: AutomationSecretPatch =
      typeof secretPatch === "string"
        ? { newWebhookSecret: secretPatch }
        : secretPatch || {};

    const hasAnySecretUpdate = Object.values(normalizedSecrets).some(
      (v) => typeof v === "string" && v.trim().length > 0
    );

    if (hasAnySecretUpdate) {
      const existingVault = await readSecretVault();
      const nextVault: AutomationServerSecrets = { ...existingVault };
      delete nextVault.webhookSecret;

      if (
        typeof normalizedSecrets.newWebhookSecret === "string" &&
        normalizedSecrets.newWebhookSecret.trim().length >= 8
      ) {
        next.webhookSecretConfigured = true;
        nextVault.webhookSecretEncrypted = encryptAtRest(normalizedSecrets.newWebhookSecret.trim());
      }
      if (
        typeof normalizedSecrets.newGeminiApiKey === "string" &&
        normalizedSecrets.newGeminiApiKey.trim().length >= 12
      ) {
        next.geminiKeyConfigured = true;
        nextVault.geminiApiKeyEncrypted = encryptAtRest(normalizedSecrets.newGeminiApiKey.trim());
      }
      if (
        typeof normalizedSecrets.newGroqApiKey === "string" &&
        normalizedSecrets.newGroqApiKey.trim().length >= 12
      ) {
        next.groqKeyConfigured = true;
        nextVault.groqApiKeyEncrypted = encryptAtRest(normalizedSecrets.newGroqApiKey.trim());
      }
      if (
        typeof normalizedSecrets.newOpenrouterApiKey === "string" &&
        normalizedSecrets.newOpenrouterApiKey.trim().length >= 12
      ) {
        next.openrouterKeyConfigured = true;
        nextVault.openrouterApiKeyEncrypted = encryptAtRest(
          normalizedSecrets.newOpenrouterApiKey.trim()
        );
      }
      if (
        typeof normalizedSecrets.newWhatsappAccessToken === "string" &&
        normalizedSecrets.newWhatsappAccessToken.trim().length >= 12
      ) {
        next.whatsappAccessTokenConfigured = true;
        nextVault.whatsappAccessTokenEncrypted = encryptAtRest(
          normalizedSecrets.newWhatsappAccessToken.trim()
        );
      }
      if (
        typeof normalizedSecrets.newWhatsappVerifyToken === "string" &&
        normalizedSecrets.newWhatsappVerifyToken.trim().length >= 6
      ) {
        next.whatsappVerifyTokenConfigured = true;
        nextVault.whatsappVerifyTokenEncrypted = encryptAtRest(
          normalizedSecrets.newWhatsappVerifyToken.trim()
        );
      }
      if (
        typeof normalizedSecrets.newMetaAppSecret === "string" &&
        normalizedSecrets.newMetaAppSecret.trim().length >= 8
      ) {
        next.metaAppSecretConfigured = true;
        nextVault.metaAppSecretEncrypted = encryptAtRest(normalizedSecrets.newMetaAppSecret.trim());
      }

      const [secRedisOk, secFileOk] = await Promise.all([
        writeRedisKey(REDIS_AUTO_SEC_KEY, nextVault),
        writeJsonFileAtomic(SEC_FILE, nextVault),
      ]);
      if (hasRedisConfigured() && !secRedisOk) {
        throw new Error("Unable to persist encrypted automation secrets to Redis.");
      }
      if (!hasRedisConfigured() && !secFileOk) {
        throw new Error("Unable to persist encrypted automation secrets locally.");
      }
    }

    const [cfgRedisOk, cfgFileOk] = await Promise.all([
      writeRedisKey(REDIS_AUTO_CFG_KEY, next),
      writeJsonFileAtomic(CFG_FILE, next),
    ]);
    if (hasRedisConfigured() && !cfgRedisOk) {
      throw new Error("Unable to persist automation config to Redis.");
    }
    if (!hasRedisConfigured() && !cfgFileOk) {
      throw new Error("Unable to persist automation config locally.");
    }
    return next;
  });
}

export async function getAutomationRuntimeSecrets(): Promise<{
  webhookSecret: string;
  geminiApiKey: string;
  groqApiKey: string;
  openrouterApiKey: string;
  whatsappAccessToken: string;
  whatsappVerifyToken: string;
  metaAppSecret: string;
}> {
  const vault = await readSecretVault();
  const webhookSecret =
    (vault.webhookSecretEncrypted ? decryptAtRest(vault.webhookSecretEncrypted) : "") ||
    (vault.webhookSecret ? decryptAtRest(vault.webhookSecret) : "") ||
    process.env.RASHI_WEBHOOK_SECRET?.trim() ||
    "";
  const geminiApiKey =
    (vault.geminiApiKeyEncrypted ? decryptAtRest(vault.geminiApiKeyEncrypted) : "") ||
    process.env.GEMINI_API_KEY?.trim() ||
    "";
  const groqApiKey =
    (vault.groqApiKeyEncrypted ? decryptAtRest(vault.groqApiKeyEncrypted) : "") ||
    process.env.GROQ_API_KEY?.trim() ||
    "";
  const openrouterApiKey =
    (vault.openrouterApiKeyEncrypted ? decryptAtRest(vault.openrouterApiKeyEncrypted) : "") ||
    process.env.OPENROUTER_API_KEY?.trim() ||
    "";
  const whatsappAccessToken =
    (vault.whatsappAccessTokenEncrypted ? decryptAtRest(vault.whatsappAccessTokenEncrypted) : "") ||
    process.env.WHATSAPP_CLOUD_ACCESS_TOKEN?.trim() ||
    process.env.META_WA_ACCESS_TOKEN?.trim() ||
    "";
  const whatsappVerifyToken =
    (vault.whatsappVerifyTokenEncrypted ? decryptAtRest(vault.whatsappVerifyTokenEncrypted) : "") ||
    process.env.META_WA_VERIFY_TOKEN?.trim() ||
    process.env.WHATSAPP_VERIFY_TOKEN?.trim() ||
    "";
  const metaAppSecret =
    (vault.metaAppSecretEncrypted ? decryptAtRest(vault.metaAppSecretEncrypted) : "") ||
    process.env.META_APP_SECRET?.trim() ||
    "";

  return {
    webhookSecret,
    geminiApiKey,
    groqApiKey,
    openrouterApiKey,
    whatsappAccessToken,
    whatsappVerifyToken,
    metaAppSecret,
  };
}

async function getStoredWebhookSecret(): Promise<string> {
  const { webhookSecret } = await getAutomationRuntimeSecrets();
  return webhookSecret;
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
  const { readRedisKeyStrict, hasRedisConfigured } = await import("@/lib/server/redis");
  const redisRes = await readRedisKeyStrict<AutomationExecutionLog[]>(REDIS_AUTO_LOGS_KEY);
  if (hasRedisConfigured() && !redisRes.ok) {
    throw new Error("Automation audit logs temporarily unavailable (Redis).");
  }
  if (redisRes.found && Array.isArray(redisRes.data)) return redisRes.data;
  const fileRes = await readJsonFileStrict<AutomationExecutionLog[]>(LOGS_FILE, []);
  if (fileRes.error) {
    return [];
  }
  return Array.isArray(fileRes.data) ? fileRes.data : [];
}

export async function appendAutomationLog(
  entry: Omit<AutomationExecutionLog, "id" | "timestamp">
): Promise<AutomationExecutionLog[]> {
  return runWithFileLock("auto-logs", async () => {
    const nextItem: AutomationExecutionLog = {
      id: `AUTO-${Date.now().toString(36).toUpperCase()}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    let existing: AutomationExecutionLog[] = [];
    try {
      existing = await getAutomationLogs();
    } catch {
      // Do not overwrite Redis history when Redis read fails transiently
      return [nextItem];
    }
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

  const hasVisitWithin30Days =
    Boolean(input.preferredDate && input.preferredDate !== "Flexible") ||
    /visit|tour|tomorrow|today|this week|within 30|immediate|weekend|slot|book|schedule|buy soon|ready to move/.test(corpus);
  const hasWarmTimeline =
    /1.?to.?6|few months|next month|loan|emi|price|cost|quote|floor|down payment|urgent|ready|compare/.test(corpus);
  const hasColdSignal =
    /6\+?\s*month|next year|just looking|browsing|only checking|later/.test(corpus);

  const priority: LeadPriorityScore = hasColdSignal
    ? "standard"
    : hasVisitWithin30Days
      ? "hot"
      : hasWarmTimeline
        ? "warm"
        : "standard";
  const intentSummary =
    priority === "hot"
      ? `HOT (<30d / Site Visit Intent · ${detectedBhk})`
      : priority === "warm"
        ? `WARM (1–6 mo / Pricing & EMI Intent · ${detectedBhk})`
        : `COLD / Standard (>6 mo or Browsing · ${detectedBhk})`;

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

  const targetUrl = (cfg.n8nWebhookUrl || "").trim();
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

  const outboundBody = JSON.stringify({
    event: args.event,
    channel: args.channel,
    referenceId: args.referenceId,
    timestamp: new Date().toISOString(),
    payload: args.payload,
  });

  const outboundSecret = await getStoredWebhookSecret();
  const outboundHeaders: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (outboundSecret) {
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = crypto
      .createHmac("sha256", outboundSecret)
      .update(`${ts}.${outboundBody}`, "utf8")
      .digest("hex");
    outboundHeaders["x-rashi-timestamp"] = ts;
    outboundHeaders["x-rashi-signature"] = `sha256=${sig}`;
  }

  const { data } = await runWithCircuitBreaker(
    "n8n-outbound-webhook",
    async () => {
      const res = await safeWebhookFetch(targetUrl, {
        method: "POST",
        headers: outboundHeaders,
        signal: AbortSignal.timeout(3000),
        body: outboundBody,
      });
      if (res.status >= 500 || res.status === 429) {
        throw new Error(`Outbound webhook HTTP ${res.status}`);
      }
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
