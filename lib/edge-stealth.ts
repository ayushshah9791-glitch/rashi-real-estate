/**
 * Edge-compatible Stealth Admin Gate & WAF helpers (Web Crypto API only).
 * Zero Node.js `fs`/`path`/`process.pid` imports so Next.js Edge Middleware
 * never crashes or falls through.
 */

import { constantTimeEqual, createSignedToken, getAuthSecret, verifySignedToken } from "@/lib/edge-session";

export const STEALTH_GATE_COOKIE_NAME = "rashi_stealth_gate";
export const STEALTH_ROTATION_MS = 86_400_000; // 24 hours (UTC day slot)

export interface StealthGatePayload {
  slot: number;
  uaHash: string;
  iat: number;
  exp: number;
}

export function getStealthPortalSeed(): string {
  return (
    process.env.ADMIN_PORTAL_SEED?.trim() ||
    process.env.SUPERADMIN_SECRET?.trim() ||
    ""
  );
}

export function getUtcDaySlot(nowMs = Date.now()): number {
  return Math.floor(nowMs / STEALTH_ROTATION_MS);
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Deterministic 24-hex-char rotating stealth slug for `/vault/<hash>`.
 * Requires private server-only `ADMIN_PORTAL_SEED` (never hardcoded in source).
 */
export async function computeStealthSlug(
  seed: string,
  daySlot = getUtcDaySlot()
): Promise<string> {
  if (!seed) return "";
  const fullHex = await sha256Hex(`rashi-vault-v3:${seed}:${daySlot}`);
  return fullHex.slice(0, 24);
}

export async function verifyStealthSlug(candidateSlug: string): Promise<{
  valid: boolean;
  daySlot: number;
}> {
  const seed = getStealthPortalSeed();
  const clean = candidateSlug.trim().toLowerCase();
  if (!seed || !/^[a-f0-9]{24}$/.test(clean)) {
    return { valid: false, daySlot: 0 };
  }
  const currentSlot = getUtcDaySlot();
  const expectedCurrent = await computeStealthSlug(seed, currentSlot);
  if (expectedCurrent && constantTimeEqual(clean, expectedCurrent)) {
    return { valid: true, daySlot: currentSlot };
  }
  // 15-minute grace window across UTC midnight so an open tab isn't dropped at 00:00 UTC
  const msIntoDay = Date.now() % STEALTH_ROTATION_MS;
  if (msIntoDay < 15 * 60 * 1000) {
    const expectedPrev = await computeStealthSlug(seed, currentSlot - 1);
    if (expectedPrev && constantTimeEqual(clean, expectedPrev)) {
      return { valid: true, daySlot: currentSlot - 1 };
    }
  }
  return { valid: false, daySlot: 0 };
}

function getStealthGateSigningSecret(): string {
  const base = getStealthPortalSeed() || getAuthSecret();
  return base ? `stealth-gate-v3:${base}` : "";
}

export async function computeUaHash(userAgent: string): Promise<string> {
  return (await sha256Hex(`ua:${userAgent.slice(0, 200)}`)).slice(0, 16);
}

export async function createStealthGateToken(
  daySlot: number,
  userAgent: string
): Promise<string | null> {
  const secret = getStealthGateSigningSecret();
  if (!secret) return null;
  const now = Math.floor(Date.now() / 1000);
  const payload: StealthGatePayload = {
    slot: daySlot,
    uaHash: await computeUaHash(userAgent),
    iat: now,
    exp: now + 12 * 3600,
  };
  return createSignedToken(payload, secret);
}

export async function verifyStealthGateToken(
  token: string | undefined | null,
  userAgent: string
): Promise<boolean> {
  if (!token) return false;
  const secret = getStealthGateSigningSecret();
  if (!secret) return false;
  const payload = await verifySignedToken<StealthGatePayload>(token, secret);
  if (!payload) return false;
  const currentSlot = getUtcDaySlot();
  if (payload.slot !== currentSlot && payload.slot !== currentSlot - 1) {
    return false;
  }
  const expectedUa = await computeUaHash(userAgent);
  return constantTimeEqual(payload.uaHash, expectedUa);
}

/**
 * Edge-safe WAF pattern detector for admin & API paths.
 */
export function detectEdgeWafAttack(rawInput: string): string | null {
  let decoded = rawInput;
  try {
    decoded = decodeURIComponent(rawInput);
  } catch {
    decoded = rawInput;
  }
  const combined = `${rawInput} ${decoded}`;
  const rules: Array<[RegExp, string]> = [
    [/(\bUNION\b[\s\S]*\bSELECT\b|\bOR\b\s+['"]?\d+['"]?\s*=\s*['"]?\d+['"]?)/i, "sqli"],
    [/(\.\.[/\\]|%2e%2e)/i, "path_traversal"],
    [/(<script[\s>]|javascript:|onerror\s*=|onload\s*=)/i, "xss"],
    [/(\x00|%00)/i, "null_byte"],
  ];
  for (const [re, name] of rules) {
    if (re.test(combined)) return name;
  }
  return null;
}

/**
 * Edge-safe Upstash Redis REST honey-trap event logger (non-blocking).
 */
export async function recordEdgeHoneypotHit(
  ip: string,
  path: string,
  userAgent: string,
  reason: string
): Promise<number> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return 0;
  try {
    const cleanIp = ip.replace(/[^a-fA-F0-9.:]/g, "_").slice(0, 64);
    const key = `rashi:honeypot:hits:${cleanIp}`;
    const base = url.replace(/\/$/, "");
    const res = await fetch(`${base}/incr/${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(500),
      cache: "no-store",
    });
    await fetch(`${base}/expire/${encodeURIComponent(key)}/86400`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(400),
      cache: "no-store",
    }).catch(() => {});
    if (res.ok) {
      const json = (await res.json()) as { result?: number };
      return Number(json?.result || 0);
    }
  } catch {
    // Non-blocking telemetry
  }
  console.warn(
    JSON.stringify({
      event: "HONEYPOT_TRAP_TRIGGERED",
      ip: ip.slice(0, 48),
      path: path.slice(0, 120),
      reason,
      ua: userAgent.slice(0, 80),
      ts: new Date().toISOString(),
    })
  );
  return 0;
}
