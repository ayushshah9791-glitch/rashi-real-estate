/**
 * One-Click Secure Admin Access
 * - User clicks ONE link/button
 * - Server generates unique session-locked token
 * - Token redirects to current secret admin path
 * - Token is single-use and expires in 2 minutes
 * - Cannot be shared or reused by anyone else
 */

import { NextRequest, NextResponse } from "next/server";
import { verifySuperadminSessionToken } from "@/lib/edge-session";
import { getClientIp, getOrCreateTraceparent } from "@/lib/server/ops";
import { getAdminSecretPath, logSecurityAudit } from "@/lib/admin-security";
import { readRedisKey, writeRedisKey } from "@/lib/server/redis";
import crypto from "crypto";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/one-click-access
 * - Validates user session
 * - Generates single-use temporary token
 * - Redirects to secret admin path with token
 */
export async function GET(req: NextRequest) {
  const traceparent = getOrCreateTraceparent(req);
  const ip = getClientIp(req);

  // ============ Verify Superadmin Session ============
  const authHeader = req.headers.get("authorization");
  const cookie = req.cookies.get("rashi_superadmin")?.value;
  const tokenStr = authHeader?.replace(/^bearer\s+/i, "") || cookie || "";

  if (!tokenStr) {
    await logSecurityAudit(ip, "ONE_CLICK_NO_AUTH", false, { path: "/api/admin/one-click-access" });
    return NextResponse.json(
      { error: "Unauthorized. Please log in first at /superadmin/login" },
      { status: 401 }
    );
  }

  const isValid = await verifySuperadminSessionToken(tokenStr);
  if (!isValid) {
    await logSecurityAudit(ip, "ONE_CLICK_INVALID_SESSION", false, { path: "/api/admin/one-click-access" });
    return NextResponse.json(
      { error: "Session expired. Please log in again." },
      { status: 401 }
    );
  }

  // ============ Generate Single-Use Temporary Token ============
  const tempTokenId = crypto.randomBytes(32).toString("hex");
  const tokenData = {
    issuedAt: Date.now(),
    sessionToken: tokenStr,
    ip,
    used: false,
  };

  // Store token in Redis with 2-minute expiry
  const tokenKey = `rashi:one-click:${tempTokenId}`;
  await writeRedisKey(tokenKey, tokenData, 120); // 2 minutes

  // ============ Build Redirect URL ============
  const secretAdminPath = getAdminSecretPath();
  const redirectUrl = new URL(secretAdminPath, req.url);
  redirectUrl.searchParams.set("tk", tempTokenId);

  await logSecurityAudit(ip, "ONE_CLICK_TOKEN_ISSUED", true, {
    tokenId: tempTokenId.slice(0, 8) + "...",
    expiresIn: "2m",
  });

  // Redirect to secret admin path with temporary token
  return NextResponse.redirect(redirectUrl.toString(), 302);
}

/**
 * Middleware to validate one-click temporary token
 * Called by /admin/{secret} route
 */
export async function validateOneClickToken(
  tokenId: string,
  sessionToken: string,
  clientIp: string
): Promise<{ valid: boolean; reason?: string }> {
  if (!tokenId) return { valid: true }; // No token = regular session auth

  const tokenKey = `rashi:one-click:${tokenId}`;
  const tokenData = await readRedisKey<{
    issuedAt: number;
    sessionToken: string;
    ip: string;
    used: boolean;
  }>(tokenKey);

  if (!tokenData) {
    return { valid: false, reason: "Token expired or invalid" };
  }

  if (tokenData.used) {
    return { valid: false, reason: "Token already used" };
  }

  if (Date.now() - tokenData.issuedAt > 120000) {
    return { valid: false, reason: "Token expired (2 min limit)" };
  }

  if (tokenData.sessionToken !== sessionToken) {
    return { valid: false, reason: "Token session mismatch" };
  }

  if (tokenData.ip !== clientIp) {
    return { valid: false, reason: "Token IP mismatch (potential hijacking)" };
  }

  // Mark token as used (single-use)
  tokenData.used = true;
  await writeRedisKey(tokenKey, tokenData, 120);

  return { valid: true };
}
