/**
 * Admin Router: Dynamic Secret Hash Routing
 * - Redirects /superadmin to dynamic /admin/{secret}
 * - Logs /superadmin attempts as honeypots
 * - Enforces all 9-layer security checks
 */

import { NextRequest, NextResponse } from "next/server";
import {
  getAdminSecretPath,
  logHoneypotAttempt,
  detectWafPattern,
  checkBruteForceStatus,
  logSecurityAudit,
  shouldAlertDpoOnAdminAccess,
} from "@/lib/admin-security";
import { getClientIp } from "@/lib/server/ops";

export async function handleAdminRoute(req: NextRequest): Promise<NextResponse | null> {
  const ip = getClientIp(req);
  const userAgent = req.headers.get("user-agent") || "";
  const path = req.nextUrl.pathname;

  // ============ LOOP 2: Honeypot Detection ============
  // Any access to old /superadmin path is logged as honeypot
  if (path.startsWith("/superadmin")) {
    await logHoneypotAttempt(path, ip, userAgent, req.method);

    // Block honeypot access after 3 attempts
    const honeypotKey = `rashi:honeypot-blocks:${ip}`;
    const blocked = await (async () => {
      try {
        const result = await fetch("http://127.0.0.1/api/redis-get", {
          method: "POST",
          body: JSON.stringify({ key: honeypotKey }),
        });
        return result.ok ? (await result.json()).value : null;
      } catch {
        return null;
      }
    })();

    if (blocked) {
      return NextResponse.json(
        {
          error: "Unauthorized access attempt detected and logged.",
          request_id: ip,
        },
        { status: 403 }
      );
    }

    // Redirect to actual secret path
    const secretPath = getAdminSecretPath();
    return NextResponse.redirect(new URL(secretPath, req.url), 307);
  }

  // ============ LOOP 5: WAF Pattern Blocking ============
  const queryString = req.nextUrl.search;
  const wafCheck = detectWafPattern(queryString + path);
  if (wafCheck.blocked) {
    await logSecurityAudit(ip, "WAF_BLOCK", false, {
      path,
      reason: wafCheck.reason,
    });
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // ============ LOOP 7: Brute-Force Protection ============
  const bruteForce = await checkBruteForceStatus(ip);
  if (!bruteForce.allowed) {
    await logSecurityAudit(ip, "BRUTEFORCE_BLOCKED", false, {
      path,
      retryAfterSec: bruteForce.retryAfterSec,
    });
    return NextResponse.json(
      { error: `Too many attempts. Retry in ${bruteForce.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(bruteForce.retryAfterSec) } }
    );
  }

  // ============ LOOP 1: Secret Path Verification ============
  // Only allow access to the current secret admin path
  const secretPath = getAdminSecretPath();
  if (!path.startsWith(secretPath)) {
    await logHoneypotAttempt(path, ip, userAgent, req.method);
    return NextResponse.json({ error: "Invalid admin path" }, { status: 404 });
  }

  // Allow access to legitimate secret path
  return null; // Continue to the actual handler
}
