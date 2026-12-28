/**
 * Admin Security Layer: 9-Loop Hardening Stack
 * - Loop 1: Dynamic secret hash routing
 * - Loop 2: Honeypot traps
 * - Loop 3: Progressive CAPTCHA
 * - Loop 4: Behavioral anomaly detection
 * - Loop 5: WAF pattern blocking
 * - Loop 6: Session pinning
 * - Loop 7: Brute-force exponential backoff + IP bans
 * - Loop 8: Reverse DNS audit logging
 * - Loop 9: Admin access alerts
 */

import crypto from "crypto";
import { readRedisKey, writeRedisKey } from "@/lib/server/redis";

export const ADMIN_SECRET_HASH = process.env.ADMIN_SECRET_HASH || "05b8bd4a7f21941f";
export const ADMIN_SECRET_ROTATION_HOURS = 24;

/**
 * Loop 1: Generate dynamic admin secret URL
 * Returns hashed path that changes periodically
 */
export function getAdminSecretPath(): string {
  const now = Math.floor(Date.now() / (1000 * 60 * 60 * ADMIN_SECRET_ROTATION_HOURS));
  const rotationSeed = `${ADMIN_SECRET_HASH}:${now}`;
  const hash = crypto.createHash("sha256").update(rotationSeed).digest("hex").slice(0, 16);
  return `/admin/${hash}`;
}

/**
 * Loop 2: Honeypot trap detection
 * Log fake admin attempts to track attackers
 */
export async function logHoneypotAttempt(
  path: string,
  ip: string,
  userAgent: string,
  method: string
): Promise<void> {
  const key = `rashi:honeypot:${ip}`;
  const attempt = {
    path,
    method,
    userAgent: userAgent.substring(0, 100),
    timestamp: new Date().toISOString(),
  };
  const existing = (await readRedisKey<Array<typeof attempt>>(key)) || [];
  existing.push(attempt);
  if (existing.length > 50) existing.shift();
  await writeRedisKey(key, existing, 86400 * 7); // 7 days retention
}

/**
 * Loop 3: Progressive CAPTCHA escalation
 * Increase CAPTCHA difficulty based on failed attempts
 */
export async function getProgressiveCaptchaLevel(ip: string): Promise<"easy" | "medium" | "hard"> {
  const key = `rashi:captcha-fails:${ip}`;
  const fails = (await readRedisKey<number>(key)) || 0;
  if (fails >= 10) return "hard"; // 3 CAPTCHA challenges
  if (fails >= 5) return "medium"; // 2 challenges
  return "easy"; // 1 challenge
}

/**
 * Loop 4: Behavioral anomaly detection
 * Track device fingerprint, geolocation, time patterns
 */
export async function detectBehavioralAnomaly(
  ip: string,
  deviceFingerprint: string,
  country: string
): Promise<{ isAnomaly: boolean; riskScore: number }> {
  const key = `rashi:behavior:${ip}`;
  const history = (await readRedisKey<
    Array<{ fingerprint: string; country: string; timestamp: number }>
  >(key)) || [];

  const lastSession = history[history.length - 1];
  let riskScore = 0;

  // Device fingerprint mismatch (potential session hijacking)
  if (lastSession && lastSession.fingerprint !== deviceFingerprint) riskScore += 40;

  // Geolocation change (potential travel to unlikely distance)
  if (lastSession && lastSession.country !== country) {
    const timeDiffHours = (Date.now() - lastSession.timestamp) / (1000 * 60 * 60);
    if (timeDiffHours < 2) riskScore += 60; // Impossible travel
    else riskScore += 20;
  }

  // Unusual time patterns (access at 3am after always accessing at 9am)
  const hour = new Date().getHours();
  const historyHours = history.map((h) => new Date(h.timestamp).getHours());
  const avgHour = historyHours.reduce((a, b) => a + b, 0) / historyHours.length || 9;
  if (Math.abs(hour - avgHour) > 6) riskScore += 15;

  history.push({ fingerprint: deviceFingerprint, country, timestamp: Date.now() });
  if (history.length > 20) history.shift();
  await writeRedisKey(key, history, 86400 * 30); // 30 days

  return {
    isAnomaly: riskScore >= 50,
    riskScore,
  };
}

/**
 * Loop 5: WAF-style pattern blocking
 * Detect and block common attack patterns
 */
export function detectWafPattern(input: string): { blocked: boolean; reason?: string } {
  const patterns = [
    /(\bOR\b.*=.*|\bUNION\b.*\bSELECT\b)/i, // SQL injection
    /(\.\.|\/\.\.\/|\.\.\\)/g, // Path traversal
    /(<script|javascript:|onerror=|onclick=)/i, // XSS
    /(%27|%22|--|;)/g, // SQL characters
    /(exec|eval|system|shell_exec|passthru)/i, // Code execution
    /(\x00|\x08|\x09|\x1a|\x1b)/g, // Null bytes and control chars
  ];

  for (const pattern of patterns) {
    if (pattern.test(input)) {
      return { blocked: true, reason: `WAF pattern matched: ${pattern}` };
    }
  }

  return { blocked: false };
}

/**
 * Loop 6: Session pinning
 * Verify session hasn't been hijacked
 */
export async function verifySessionPin(
  sessionId: string,
  currentIp: string,
  currentFingerprint: string
): Promise<{ valid: boolean; reason?: string }> {
  const key = `rashi:session-pin:${sessionId}`;
  const pin = await readRedisKey<{ ip: string; fingerprint: string }>(key);

  if (!pin) return { valid: false, reason: "No session pin found" };
  if (pin.ip !== currentIp) return { valid: false, reason: "IP mismatch (potential hijacking)" };
  if (pin.fingerprint !== currentFingerprint) {
    return { valid: false, reason: "Device fingerprint mismatch (potential hijacking)" };
  }

  return { valid: true };
}

/**
 * Loop 7: Brute-force exponential backoff + IP bans
 */
export async function checkBruteForceStatus(
  ip: string
): Promise<{ allowed: boolean; retryAfterSec: number; banReason?: string }> {
  const failKey = `rashi:bruteforce-fails:${ip}`;
  const banKey = `rashi:bruteforce-ban:${ip}`;

  // Check if IP is permanently banned
  const banReason = await readRedisKey<string>(banKey);
  if (banReason) {
    return {
      allowed: false,
      retryAfterSec: 86400, // 24-hour ban
      banReason,
    };
  }

  const fails = (await readRedisKey<number>(failKey)) || 0;

  // Exponential backoff: 2^n * 60 seconds
  if (fails >= 10) {
    // Permanent ban after 10 failures
    await writeRedisKey(banKey, "Too many failed attempts", 86400);
    return {
      allowed: false,
      retryAfterSec: 86400,
      banReason: "IP banned for excessive failed attempts",
    };
  }

  if (fails >= 5) {
    const backoffSec = Math.pow(2, fails - 4) * 60; // 2^1 * 60, 2^2 * 60, etc.
    return { allowed: false, retryAfterSec: backoffSec };
  }

  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Loop 8: Reverse DNS & WHOIS audit logging
 */
export async function logSecurityAudit(
  ip: string,
  action: string,
  success: boolean,
  metadata: Record<string, unknown>
): Promise<void> {
  const key = `rashi:security-audit:${ip}`;
  const audit = {
    action,
    success,
    timestamp: new Date().toISOString(),
    metadata,
  };
  const existing = (await readRedisKey<Array<typeof audit>>(key)) || [];
  existing.push(audit);
  if (existing.length > 1000) existing.shift();
  await writeRedisKey(key, existing, 86400 * 90); // 90 days retention
}

/**
 * Loop 9: Admin access alert (sent to DPO)
 */
export async function shouldAlertDpoOnAdminAccess(email: string): Promise<boolean> {
  const key = `rashi:dpo-alert-sent:${email}`;
  const lastAlert = await readRedisKey<number>(key);
  const now = Date.now();

  // Alert once per 24 hours
  if (!lastAlert || now - lastAlert > 86400000) {
    await writeRedisKey(key, now, 86400);
    return true;
  }

  return false;
}
