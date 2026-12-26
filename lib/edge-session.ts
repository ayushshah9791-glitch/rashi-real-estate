/**
 * Edge-compatible HMAC-SHA256 session & stateless CAPTCHA helpers
 * using Web Crypto API (`crypto.subtle`) so both Next.js Edge Middleware
 * and Node.js API Route Handlers verify tokens identically.
 */

export const SUPERADMIN_COOKIE_NAME = "rashi_superadmin";
export const ADMIN_LEGACY_COOKIE_NAME = "rashi_admin_session";
export const SESSION_VER_REDIS_KEY = "rashi:admin:session_ver:v1";

export interface SuperadminSessionPayload {
  email: string;
  role: "superadmin" | "sales-admin";
  ver?: number;
  iat: number;
  exp: number;
}

export interface CaptchaPayload {
  answer: string;
  nonce: string;
  exp: number;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str: string): Uint8Array | null {
  try {
    const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
    const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + pad;
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function getAuthSecret(): string {
  return process.env.SUPERADMIN_SECRET?.trim() || "";
}

export function getCaptchaSecret(): string {
  const base = getAuthSecret();
  return base ? `captcha-v1:${base}` : "";
}

function getScopedSessionSecret(role: "superadmin" | "sales-admin"): string {
  const base = getAuthSecret();
  if (!base) return "";
  return role === "sales-admin"
    ? `sales-admin-session-v1:${base}`
    : `superadmin-session-v1:${base}`;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const enc = new TextEncoder().encode(secret);
  return crypto.subtle.importKey(
    "raw",
    enc,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function signString(data: string, secret: string): Promise<string> {
  const key = await importHmacKey(secret);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return toBase64Url(new Uint8Array(sig));
}

async function verifySignature(data: string, sigB64Url: string, secret: string): Promise<boolean> {
  const sigBytes = fromBase64Url(sigB64Url);
  if (!sigBytes) return false;
  const key = await importHmacKey(secret);
  const copy = new Uint8Array(sigBytes.length);
  copy.set(sigBytes);
  return crypto.subtle.verify("HMAC", key, copy.buffer, new TextEncoder().encode(data));
}

export async function createSignedToken<T extends object>(payload: T, secret: string): Promise<string> {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(payload));
  const bodyB64 = toBase64Url(jsonBytes);
  const sigB64 = await signString(bodyB64, secret);
  return `${bodyB64}.${sigB64}`;
}

export async function verifySignedToken<T extends { exp?: number }>(
  token: string | undefined | null,
  secret: string
): Promise<T | null> {
  if (!token || !secret) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const bodyB64 = token.slice(0, dot);
  const sigB64 = token.slice(dot + 1);
  if (!bodyB64 || !sigB64) return null;

  const ok = await verifySignature(bodyB64, sigB64, secret);
  if (!ok) return null;

  const decoded = fromBase64Url(bodyB64);
  if (!decoded) return null;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(decoded)) as T;
    if (typeof parsed.exp === "number" && Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function createSuperadminSessionToken(
  email: string,
  role: "superadmin" | "sales-admin" = "superadmin",
  ver = 1,
  ttlMs = 12 * 60 * 60 * 1000
): Promise<string | null> {
  const secret = getScopedSessionSecret(role);
  if (!secret) return null;
  const now = Date.now();
  return createSignedToken<SuperadminSessionPayload>(
    { email, role, ver, iat: now, exp: now + ttlMs },
    secret
  );
}

export async function verifySuperadminSessionToken(
  token: string | undefined | null,
  expectedRole: "superadmin" | "sales-admin" = "superadmin"
): Promise<SuperadminSessionPayload | null> {
  const secret = getScopedSessionSecret(expectedRole);
  if (!secret) return null;
  const parsed = await verifySignedToken<SuperadminSessionPayload>(token, secret);
  if (!parsed || parsed.role !== expectedRole) return null;
  return parsed;
}
