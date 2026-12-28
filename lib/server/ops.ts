import dns from "dns/promises";
import http from "http";
import https from "https";
import net from "net";
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes, timingSafeEqual } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_LEGACY_COOKIE_NAME,
  getAuthSecret,
  SUPERADMIN_COOKIE_NAME,
  verifySuperadminSessionToken,
} from "@/lib/edge-session";
import {
  claimRedisOnceKey,
  getRedisConfig,
  readRedisKey,
  writeRedisKey,
} from "@/lib/server/redis";

export { readRedisKey, writeRedisKey };

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

interface IdempotencyEntry {
  status: number;
  body: unknown;
  expiresAt: number;
}

interface RateBucket {
  timestamps: number[];
}

interface CircuitState {
  failures: number;
  openUntil: number;
  halfOpen: boolean;
}

const CACHE_MAX = 200;
const RATE_BUCKET_MAX = 2000;
const memoryCache = new Map<string, CacheEntry<unknown>>();
const idempotencyStore = new Map<string, IdempotencyEntry>();
const rateBuckets = new Map<string, RateBucket>();
const usedNonces = new Map<string, number>();
const circuitBreakers = new Map<string, CircuitState>();
const latencySamples = new Map<string, number[]>();
const routeErrors = new Map<string, number>();

const cacheStats = { hits: 0, misses: 0, redisConfigured: false };

export function stripControlChars(input: string, preserveNewlines = false): string {
  return String(input || "").replace(
    preserveNewlines ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g,
    preserveNewlines ? "" : " "
  );
}

const UNSAFE_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export class JsonBodyLimitError extends Error {
  status: number;
  constructor(message: string, status = 413) {
    super(message);
    this.status = status;
  }
}

export function safeJsonParseObject<T extends Record<string, unknown>>(rawText: string): T {
  const parsed = JSON.parse(rawText, (key, value) =>
    UNSAFE_OBJECT_KEYS.has(key) ? undefined : value
  ) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new JsonBodyLimitError("Request body must be a JSON object.", 400);
  }
  return parsed as T;
}

export async function readSafeJsonBody<T extends Record<string, unknown>>(
  req: { headers: { get(name: string): string | null }; text(): Promise<string> },
  maxBytes = 65_536,
  timeoutMs = 2500,
  label = "parseJson"
): Promise<T> {
  const declaredLen = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
    throw new JsonBodyLimitError(`Request body exceeds ${maxBytes} byte limit.`, 413);
  }
  const rawText = await withTimeout(req.text(), timeoutMs, label);
  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    throw new JsonBodyLimitError(`Request body exceeds ${maxBytes} byte limit.`, 413);
  }
  return safeJsonParseObject<T>(rawText);
}

export function safeTimingEqual(aStr: string, bStr: string): boolean {
  const aHash = createHash("sha256").update(String(aStr), "utf8").digest();
  const bHash = createHash("sha256").update(String(bStr), "utf8").digest();
  return timingSafeEqual(aHash, bHash);
}

/**
 * Checks whether an IPv4 or IPv6 address belongs to loopback, private, CGNAT,
 * multicast, unspecified, or link-local ranges (including IPv4-mapped IPv6).
 */
export function isPrivateOrReservedIp(ipRaw: string): boolean {
  const ip = ipRaw.trim().toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  if (!ip) return true;

  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true; // Current/Private/Loopback
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    if (a === 169 && b === 254) return true; // Link-local / Cloud Metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // Private 172.16.0.0/12
    if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
    if (a === 192 && b === 0 && parts[2] === 2) return true; // TEST-NET-1 192.0.2.0/24
    if (a === 192 && b === 88 && parts[2] === 99) return true; // 6to4 192.88.99.0/24
    if (a === 192 && b === 168) return true; // Private 192.168.0.0/16
    if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking 198.18.0.0/15
    if (a === 198 && b === 51 && parts[2] === 100) return true; // TEST-NET-2 198.51.100.0/24
    if (a === 203 && b === 0 && parts[2] === 113) return true; // TEST-NET-3 203.0.113.0/24
    if (a >= 224) return true; // Multicast & Reserved 224.0.0.0/4+
    return false;
  }

  if (net.isIPv6(ip)) {
    // Unspecified :: or loopback ::1
    if (ip === "::" || ip === "::1" || /^0+(:0+)*(:0+)?$/.test(ip)) return true;
    // Dotted embedded IPv4 (::ffff:127.0.0.1 or ::127.0.0.1)
    const lastColon = ip.lastIndexOf(":");
    const tail = lastColon >= 0 ? ip.slice(lastColon + 1) : "";
    if (tail && net.isIPv4(tail)) {
      return isPrivateOrReservedIp(tail);
    }
    // Expand hex IPv6 for ::ffff:xxxx:xxxx / ::xxxx:xxxx / fc00::/7 / fe80::/10 / ff00::/8 / 64:ff9b::/96 / 2002::/16
    const halves = ip.split("::");
    if (halves.length > 2) return true;
    const left = halves[0] ? halves[0].split(":").filter(Boolean) : [];
    const right = halves[1] ? halves[1].split(":").filter(Boolean) : [];
    const missing = halves.length === 2 ? Math.max(0, 8 - left.length - right.length) : 0;
    const groups = [
      ...left,
      ...Array(missing).fill("0"),
      ...right,
    ].map((g) => parseInt(g, 16) || 0);
    if (groups.length !== 8) return true;

    const g0 = groups[0];
    if (groups.every((v) => v === 0) || (groups.slice(0, 7).every((v) => v === 0) && groups[7] === 1)) {
      return true; // :: or ::1
    }
    if ((g0 & 0xfe00) === 0xfc00) return true; // Unique local fc00::/7
    if ((g0 & 0xffc0) === 0xfe80) return true; // Link-local fe80::/10
    if ((g0 & 0xff00) === 0xff00) return true; // Multicast ff00::/8
    // IPv4-mapped ::ffff:xxxx:xxxx or IPv4-compatible ::xxxx:xxxx
    const isMapped =
      groups.slice(0, 5).every((v) => v === 0) && (groups[5] === 0xffff || groups[5] === 0);
    if (isMapped) {
      const embedded = `${groups[6] >> 8}.${groups[6] & 0xff}.${groups[7] >> 8}.${groups[7] & 0xff}`;
      return isPrivateOrReservedIp(embedded);
    }
    // NAT64 64:ff9b::/96 or 2002::/16 / 2001::/32 (Teredo) / 2001:db8::/32 / 100::/64
    if (g0 === 0x0100 && groups[1] === 0 && groups[2] === 0 && groups[3] === 0) {
      return true;
    }
    if (g0 === 0x2001 && (groups[1] === 0x0000 || groups[1] === 0x0db8)) {
      return true;
    }
    if (g0 === 0x0064 && groups[1] === 0xff9b) {
      const embedded = `${groups[6] >> 8}.${groups[6] & 0xff}.${groups[7] >> 8}.${groups[7] & 0xff}`;
      return isPrivateOrReservedIp(embedded);
    }
    if (g0 === 0x2002) {
      const embedded = `${groups[1] >> 8}.${groups[1] & 0xff}.${groups[2] >> 8}.${groups[2] & 0xff}`;
      return isPrivateOrReservedIp(embedded);
    }
    return false;
  }

  return true;
}

export function isSafePublicWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    const isProd = process.env.NODE_ENV === "production";
    if (isProd && parsed.protocol !== "https:") return false;
    if (!["https:", "http:"].includes(parsed.protocol)) return false;
    if (parsed.username || parsed.password) return false;
    if (isProd && parsed.port && parsed.port !== "443") return false;

    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
      return false;
    }
    if (net.isIP(host)) {
      return !isPrivateOrReservedIp(host);
    }
    return true;
  } catch {
    return false;
  }
}

export async function safeWebhookFetch(
  rawUrl: string,
  init: RequestInit
): Promise<Response> {
  if (!isSafePublicWebhookUrl(rawUrl)) {
    throw new Error("Blocked unsafe webhook URL");
  }
  const parsed = new URL(rawUrl.trim());
  const host = parsed.hostname.replace(/^\[|\]$/g, "");

  let pinnedIp = host;
  let pinnedFamily: 4 | 6 = net.isIPv6(host) ? 6 : 4;
  if (!net.isIP(host)) {
    const addrs = await dns.lookup(host, { all: true });
    if (!addrs || addrs.length === 0 || addrs.some((a) => isPrivateOrReservedIp(a.address))) {
      throw new Error("Webhook DNS resolved to private or reserved IP");
    }
    pinnedIp = addrs[0].address;
    pinnedFamily = addrs[0].family === 6 ? 6 : 4;
  }

  const transport = parsed.protocol === "https:" ? https : http;
  const reqHeaders: Record<string, string> = {};
  if (init.headers) {
    new Headers(init.headers).forEach((val, key) => {
      reqHeaders[key] = val;
    });
  }
  const bodyStr = typeof init.body === "string" ? init.body : undefined;
  if (bodyStr && !reqHeaders["content-length"]) {
    reqHeaders["content-length"] = String(Buffer.byteLength(bodyStr, "utf8"));
  }

  return new Promise<Response>((resolve, reject) => {
    const req = transport.request(
      parsed,
      {
        method: init.method || "GET",
        headers: reqHeaders,
        timeout: 3200,
        lookup: ((_hostname: string, opts: unknown, cb: (...args: unknown[]) => void) => {
          const all = typeof opts === "object" && opts !== null && (opts as { all?: boolean }).all;
          if (all) {
            cb(null, [{ address: pinnedIp, family: pinnedFamily }]);
          } else {
            cb(null, pinnedIp, pinnedFamily);
          }
        }) as unknown as typeof http.request extends (u: unknown, o: infer O, c: unknown) => unknown
          ? O extends { lookup?: infer L }
            ? L
            : never
          : never,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
        res.on("end", () => {
          const status = res.statusCode || 502;
          if (status >= 300 && status < 400) {
            reject(new Error("Webhook redirect rejected"));
            return;
          }
          const respHeaders = new Headers();
          Object.entries(res.headers).forEach(([k, v]) => {
            if (typeof v === "string") respHeaders.set(k, v);
            else if (Array.isArray(v)) respHeaders.set(k, v.join(", "));
          });
          resolve(new Response(Buffer.concat(chunks), { status, headers: respHeaders }));
        });
      }
    );
    req.on("timeout", () => req.destroy(new Error("Webhook request timed out")));
    req.on("error", reject);
    if (init.signal) {
      init.signal.addEventListener(
        "abort",
        () => req.destroy(new Error("Webhook request aborted")),
        { once: true }
      );
    }
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

export async function sendResendEmail(params: {
  to: string[];
  subject: string;
  text: string;
  circuitName?: string;
}): Promise<boolean> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (!resendKey || params.to.length === 0) return false;
  const { data } = await runWithCircuitBreaker(
    params.circuitName || "resend-email",
    async () => {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(3000),
        redirect: "error",
        body: JSON.stringify({
          from:
            process.env.RESEND_FROM_EMAIL?.trim() ||
            "Rashi Real Estate <noreply@rashirealestate.com>",
          to: params.to,
          subject: stripControlChars(params.subject).slice(0, 200),
          text: params.text,
        }),
      });
      return res.ok;
    },
    () => false
  );
  return Boolean(data);
}

export interface LeadDispatchResult {
  emailSent: boolean;
  webhookSent: boolean;
  targetDepartment: "sales" | "technical";
  targetEmail: string;
}

export async function dispatchLeadNotifications(payload: {
  id: string;
  department: "sales" | "technical";
  source: string;
  name: string;
  phone: string;
  email?: string;
  unitPreference?: string;
  preferredDate?: string;
  timeSlot?: string;
  requirement?: string;
  message?: string;
}): Promise<LeadDispatchResult> {
  const defaultEmail = process.env.ADMIN_NOTIFY_EMAIL?.trim() || "info@rashirealestate.com";
  const techEmail = process.env.TECH_NOTIFY_EMAIL?.trim() || defaultEmail;
  const targetEmail = payload.department === "technical" ? techEmail : defaultEmail;

  const subjectPrefix =
    payload.department === "technical"
      ? `[Tech Issue ${payload.id}]`
      : `[New Shree Tower Lead ${payload.id}]`;

  const emailSent = await sendResendEmail({
    to: [targetEmail],
    subject: `${subjectPrefix} ${payload.name} (${payload.phone})`,
    text: [
      `Reference ID: ${payload.id}`,
      `Department: ${payload.department.toUpperCase()}`,
      `Source: ${payload.source}`,
      `Name: ${payload.name}`,
      `Phone: ${payload.phone}`,
      `Email: ${payload.email || "Not provided"}`,
      `Unit: ${payload.unitPreference || "General"}`,
      `Visit Date / Slot: ${payload.preferredDate || "Flexible"} · ${payload.timeSlot || "Any"}`,
      `Requirement: ${payload.requirement || "Site Visit"}`,
      `Notes: ${payload.message || "None"}`,
    ].join("\n"),
  });

  const webhookUrl = process.env.INQUIRY_WEBHOOK_URL?.trim();
  let webhookSent = false;

  if (webhookUrl && isSafePublicWebhookUrl(webhookUrl)) {
    const { data } = await runWithCircuitBreaker(
      "inquiry-webhook",
      async () => {
        const res = await safeWebhookFetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(2500),
          body: JSON.stringify({
            event: "rashi.inquiry.created",
            targetEmail,
            ...payload,
          }),
        });
        return res.ok;
      },
      () => false
    );
    webhookSent = Boolean(data);
  }

  return {
    emailSent,
    webhookSent,
    targetDepartment: payload.department,
    targetEmail,
  };
}

export async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label = "Operation"): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function runWithCircuitBreaker<T>(
  serviceName: string,
  fn: () => Promise<T>,
  fallback: () => Promise<T> | T,
  failureThreshold = 3,
  cooldownMs = 30_000
): Promise<{ data: T; degraded: boolean }> {
  const now = Date.now();
  const state = circuitBreakers.get(serviceName) || { failures: 0, openUntil: 0, halfOpen: false };

  if (state.openUntil > now) {
    return { data: await fallback(), degraded: true };
  }

  try {
    const data = await fn();
    circuitBreakers.set(serviceName, { failures: 0, openUntil: 0, halfOpen: false });
    return { data, degraded: false };
  } catch (err) {
    const failures = state.failures + 1;
    const isOpen = failures >= failureThreshold;
    circuitBreakers.set(serviceName, {
      failures,
      openUntil: isOpen ? now + cooldownMs : 0,
      halfOpen: !isOpen && state.openUntil > 0 && state.openUntil <= now,
    });
    logStructured("warn", "circuit_breaker_fallback", {
      serviceName,
      failures,
      circuitOpen: isOpen,
      error: err instanceof Error ? err.message : String(err),
    });
    return { data: await fallback(), degraded: true };
  }
}

export async function withServerCache<T>(
  key: string,
  ttlMs: number,
  compute: () => Promise<T> | T
): Promise<{ value: T; cached: boolean; backend: "redis" | "memory" }> {
  const now = Date.now();
  const mem = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (mem && mem.expiresAt > now) {
    memoryCache.delete(key);
    memoryCache.set(key, mem);
    cacheStats.hits++;
    return { value: mem.value, cached: true, backend: "memory" };
  }

  const redis = getRedisConfig();
  cacheStats.redisConfigured = Boolean(redis);

  if (redis) {
    const fromRedis = await readRedisKey<T>(key);
    if (fromRedis !== null) {
      setLocalCacheEntry(key, fromRedis, Math.min(ttlMs, 15_000));
      cacheStats.hits++;
      return { value: fromRedis, cached: true, backend: "redis" };
    }
  }

  cacheStats.misses++;
  const fresh = await compute();
  setLocalCacheEntry(key, fresh, ttlMs);

  if (redis) {
    writeRedisKey(key, fresh, Math.max(1, Math.round(ttlMs / 1000))).catch(() => {});
  }

  return { value: fresh, cached: false, backend: redis ? "redis" : "memory" };
}

function normalizeValidIp(candidate: string | null | undefined): string | null {
  if (!candidate) return null;
  const clean = candidate.trim().replace(/^\[|\]$/g, "").split("%")[0];
  return net.isIP(clean) ? clean : null;
}

export function getClientIp(req: NextRequest): string {
  const reqWithIp = req as NextRequest & { ip?: string };
  const direct = normalizeValidIp(reqWithIp.ip);
  if (direct) return direct;

  if (process.env.VERCEL === "1") {
    const vercelFirst = normalizeValidIp(req.headers.get("x-vercel-forwarded-for")?.split(",")[0]);
    if (vercelFirst) return vercelFirst;
    const vercelRealIp = normalizeValidIp(req.headers.get("x-real-ip"));
    if (vercelRealIp) return vercelRealIp;
  }

  if (req.headers.get("cf-ray")) {
    const cfIp = normalizeValidIp(req.headers.get("cf-connecting-ip"));
    if (cfIp) return cfIp;
  }

  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff.split(",").map((s) => s.trim()).filter(Boolean);
    for (let i = parts.length - 1; i >= 0; i--) {
      const valid = normalizeValidIp(parts[i]);
      if (valid) return valid;
    }
  }
  return "127.0.0.1";
}

export function checkRateLimit(
  bucketKey: string,
  limit = 20,
  windowMs = 60_000
): { allowed: boolean; limit: number; remaining: number; resetAt: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const bucket = rateBuckets.get(bucketKey) || { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  const allowed = bucket.timestamps.length < limit;
  if (allowed) {
    bucket.timestamps.push(now);
  }
  rateBuckets.set(bucketKey, bucket);

  if (rateBuckets.size > RATE_BUCKET_MAX) {
    for (const [k, b] of rateBuckets.entries()) {
      if (b.timestamps.every((t) => t <= cutoff)) rateBuckets.delete(k);
    }
    while (rateBuckets.size > RATE_BUCKET_MAX) {
      const oldest = rateBuckets.keys().next().value;
      if (oldest) rateBuckets.delete(oldest);
      else break;
    }
  }

  const oldest = bucket.timestamps[0] ?? now;
  return {
    allowed,
    limit,
    remaining: Math.max(0, limit - bucket.timestamps.length),
    resetAt: Math.ceil((oldest + windowMs) / 1000),
  };
}

export function rateLimitResponse(
  rl: { limit: number; remaining: number; resetAt: number },
  traceparent: string,
  message: string
) {
  const retryAfter = Math.max(1, rl.resetAt - Math.floor(Date.now() / 1000));
  return NextResponse.json(
    { ok: false, code: "rate_limit_exceeded", error: message, request_id: traceparent },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfter),
        "X-RateLimit-Limit": String(rl.limit),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(rl.resetAt),
        "Cache-Control": "no-store",
        traceparent,
      },
    }
  );
}

/**
 * Distributed sliding/fixed-window rate limit backed by Upstash Redis when configured,
 * falling back seamlessly to per-isolate memory limiter on local/unpaired runs.
 */
export async function checkRateLimitAsync(
  bucketKey: string,
  limit = 20,
  windowMs = 60_000
): Promise<{ allowed: boolean; limit: number; remaining: number; resetAt: number }> {
  const redis = getRedisConfig();
  if (!redis) {
    return checkRateLimit(bucketKey, limit, windowMs);
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const windowSec = Math.max(10, Math.ceil(windowMs / 1000));
  const slot = Math.floor(nowSec / windowSec);
  const redisKey = `rashi:rl:${bucketKey}:${slot}`;
  const resetAt = (slot + 1) * windowSec;
  try {
    const res = await fetch(`${redis.url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${redis.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, windowSec + 5],
      ]),
      signal: AbortSignal.timeout(900),
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as Array<{ result?: number }>;
      const count = Number(data?.[0]?.result ?? 1);
      return {
        allowed: count <= limit,
        limit,
        remaining: Math.max(0, limit - count),
        resetAt,
      };
    }
  } catch {
    // Graceful fallback to local limiter if Redis temporarily unreachable
  }
  return checkRateLimit(bucketKey, limit, windowMs);
}

function deriveVaultAesKey(purpose = "rashi-vault-aes-v1"): Buffer | null {
  const secret = getAuthSecret();
  if (!secret) return null;
  const raw = hkdfSync(
    "sha256",
    Buffer.from(secret, "utf8"),
    Buffer.from("rashi-real-estate-kms-salt", "utf8"),
    Buffer.from(purpose, "utf8"),
    32
  );
  return Buffer.from(raw);
}

export function encryptAtRest(plaintext: string): string {
  const key = deriveVaultAesKey();
  if (!key) {
    throw new Error("SUPERADMIN_SECRET is required to encrypt secrets at rest.");
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `aes256gcm$v1$${iv.toString("base64url")}$${tag.toString("base64url")}$${encrypted.toString("base64url")}`;
}

export function decryptAtRest(payload: string): string {
  if (!payload) return "";
  if (!payload.startsWith("aes256gcm$v1$")) {
    return process.env.NODE_ENV === "production" ? "" : payload;
  }
  const parts = payload.split("$");
  if (parts.length !== 5) return "";
  const key = deriveVaultAesKey();
  if (!key) return "";
  try {
    const iv = Buffer.from(parts[2], "base64url");
    const tag = Buffer.from(parts[3], "base64url");
    const ct = Buffer.from(parts[4], "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
  } catch (err) {
    logStructured("warn", "vault_decrypt_failed", {
      error: err instanceof Error ? err.message : String(err),
    });
    return "";
  }
}

/**
 * Burns a CAPTCHA nonce on first use so solved challenges cannot be replayed.
 */
export async function consumeCaptchaNonce(nonce: string, expMs: number): Promise<boolean> {
  if (!nonce || nonce.length > 64) return false;
  const now = Date.now();
  const ttlSec = Math.max(10, Math.ceil((expMs - now) / 1000));

  const claimedRedis = await claimRedisOnceKey(`rashi:captcha:used:${nonce}`, ttlSec);
  if (claimedRedis === false) return false;
  if (claimedRedis === true) return true;

  for (const [k, expiry] of usedNonces.entries()) {
    if (expiry <= now) usedNonces.delete(k);
  }
  if (usedNonces.size > 1000) {
    const oldest = usedNonces.keys().next().value;
    if (oldest) usedNonces.delete(oldest);
  }
  if (usedNonces.has(nonce)) return false;
  usedNonces.set(nonce, expMs);
  return true;
}

export function readIdempotencyRecord(key: string | null, scope = "default"): IdempotencyEntry | null {
  if (!key || key.length < 8 || key.length > 128) return null;
  const scopedKey = `${scope}:${key}`;
  const rec = idempotencyStore.get(scopedKey);
  if (!rec) return null;
  if (rec.expiresAt < Date.now()) {
    idempotencyStore.delete(scopedKey);
    return null;
  }
  return rec;
}

export function writeIdempotencyRecord(
  key: string | null,
  status: number,
  body: unknown,
  ttlMs = 600_000,
  scope = "default"
) {
  if (!key || key.length < 8 || key.length > 128) return;
  const now = Date.now();
  if (idempotencyStore.size > 500) {
    for (const [k, entry] of idempotencyStore.entries()) {
      if (entry.expiresAt < now) idempotencyStore.delete(k);
    }
    if (idempotencyStore.size > 500) {
      const first = idempotencyStore.keys().next().value;
      if (first) idempotencyStore.delete(first);
    }
  }
  idempotencyStore.set(`${scope}:${key}`, { status, body, expiresAt: now + ttlMs });
}

export function invalidateServerCache(prefix: string) {
  for (const key of Array.from(memoryCache.keys())) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  }
}

export function getLocalCacheEntry<T>(key: string): T | null {
  const rec = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (!rec) return null;
  if (rec.expiresAt <= Date.now()) {
    memoryCache.delete(key);
    return null;
  }
  return rec.value;
}

export function setLocalCacheEntry<T>(key: string, value: T, ttlMs: number) {
  if (memoryCache.size >= CACHE_MAX) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function getOrCreateTraceparent(req?: { headers?: { get(name: string): string | null } }): string {
  const incoming = req?.headers?.get("traceparent")?.trim() || "";
  if (/^00-[0-9a-f]{32}-[0-9a-f]{16}-[0-9a-f]{2}$/i.test(incoming)) {
    return incoming.toLowerCase();
  }
  const traceId = randomBytes(16).toString("hex");
  const spanId = randomBytes(8).toString("hex");
  return `00-${traceId}-${spanId}-01`;
}

export function indexByKey<T, K>(items: T[], getKey: (item: T) => K): Map<K, T> {
  const map = new Map<K, T>();
  for (const item of items) {
    map.set(getKey(item), item);
  }
  return map;
}

export type Role = "public" | "sales-admin" | "superadmin";

export async function authorizeAdminRequest(
  req: NextRequest
): Promise<{ authorized: boolean; role: Role }> {
  const expected = process.env.INQUIRY_ADMIN_TOKEN?.trim();
  const auth = req.headers.get("authorization") || "";
  if (auth.startsWith("Bearer ")) {
    const candidate = auth.slice(7).trim();
    if (expected && candidate && safeTimingEqual(candidate, expected)) {
      return { authorized: true, role: "sales-admin" };
    }
    const tokenHash = process.env.INQUIRY_ADMIN_TOKEN_HASH?.trim();
    if (tokenHash && candidate) {
      const { verifySecretScrypt } = await import("@/lib/server/admin-credentials");
      if (await verifySecretScrypt(candidate, tokenHash)) {
        return { authorized: true, role: "sales-admin" };
      }
    }
    return { authorized: false, role: "public" };
  }

  // Browser cookie auth MUST carry an HMAC-signed, unexpired, version-matched token
  const superadminCookie = req.cookies.get(SUPERADMIN_COOKIE_NAME)?.value;
  if (superadminCookie) {
    try {
      const payload = await verifySuperadminSessionToken(decodeURIComponent(superadminCookie), "superadmin");
      if (payload && typeof payload.ver === "number") {
        const { getCurrentSessionVersion } = await import("@/lib/server/admin-credentials");
        const currentVer = await getCurrentSessionVersion();
        if (payload.ver === currentVer) {
          return { authorized: true, role: "superadmin" };
        }
      }
    } catch {
      return { authorized: false, role: "public" };
    }
  }

  const salesCookie = req.cookies.get(ADMIN_LEGACY_COOKIE_NAME)?.value;
  if (!salesCookie) {
    return { authorized: false, role: "public" };
  }
  try {
    const payload = await verifySuperadminSessionToken(decodeURIComponent(salesCookie), "sales-admin");
    if (!payload || typeof payload.ver !== "number") return { authorized: false, role: "public" };
    const { getCurrentSessionVersion } = await import("@/lib/server/admin-credentials");
    const currentVer = await getCurrentSessionVersion();
    if (payload.ver !== currentVer) {
      return { authorized: false, role: "public" };
    }
    return { authorized: true, role: "sales-admin" };
  } catch {
    return { authorized: false, role: "public" };
  }
}

export async function authorizeSuperadminRequest(
  req: NextRequest
): Promise<{ authorized: boolean; role: Role; email?: string }> {
  const signedCookie = req.cookies.get(SUPERADMIN_COOKIE_NAME)?.value;
  if (!signedCookie) {
    return { authorized: false, role: "public" };
  }
  let decoded = "";
  try {
    decoded = decodeURIComponent(signedCookie);
  } catch {
    return { authorized: false, role: "public" };
  }
  const payload = await verifySuperadminSessionToken(decoded, "superadmin");
  if (!payload || payload.role !== "superadmin" || typeof payload.ver !== "number") {
    return { authorized: false, role: "public" };
  }
  const { getCurrentSessionVersion } = await import("@/lib/server/admin-credentials");
  const currentVer = await getCurrentSessionVersion();
  if (payload.ver !== currentVer) {
    return { authorized: false, role: "public" };
  }
  return { authorized: true, role: "superadmin", email: payload.email };
}

export function buildSecureCookieHeader(name: string, value: string, maxAgeSec = 86400): string {
  const secureFlag = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secureFlag}`;
}

export function recordApiLatency(route: string, durationMs: number, status: number) {
  const arr = latencySamples.get(route) || [];
  arr.push(Number(durationMs.toFixed(2)));
  if (arr.length > 300) arr.shift();
  latencySamples.set(route, arr);
  if (status >= 500) {
    routeErrors.set(route, (routeErrors.get(route) || 0) + 1);
  }
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

export function getOperationalTelemetry() {
  cacheStats.redisConfigured = Boolean(getRedisConfig());
  const routes: Record<string, { samples: number; p50Ms: number; p95Ms: number; p99Ms: number; errors5xx: number }> = {};
  latencySamples.forEach((samples, route) => {
    const sorted = [...samples].sort((a, b) => a - b);
    routes[route] = {
      samples: sorted.length,
      p50Ms: percentile(sorted, 50),
      p95Ms: percentile(sorted, 95),
      p99Ms: percentile(sorted, 99),
      errors5xx: routeErrors.get(route) || 0,
    };
  });

  const breakers: Record<string, { state: "closed" | "open"; failures: number }> = {};
  const now = Date.now();
  circuitBreakers.forEach((st, name) => {
    breakers[name] = { state: st.openUntil > now ? "open" : "closed", failures: st.failures };
  });

  return {
    cacheBackend: cacheStats.redisConfigured ? "upstash-redis" : "in-memory-lru",
    cacheHits: cacheStats.hits,
    cacheMisses: cacheStats.misses,
    circuitBreakers: breakers,
    routes,
  };
}

export function logStructured(level: "info" | "warn" | "error", event: string, meta: Record<string, unknown> = {}) {
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    ...meta,
  };
  if (level === "error") {
    console.error(JSON.stringify(payload));
  } else if (level === "warn") {
    console.warn(JSON.stringify(payload));
  } else {
    console.info(JSON.stringify(payload));
  }
}
