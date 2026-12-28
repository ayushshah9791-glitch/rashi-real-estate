import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_LEGACY_COOKIE_NAME,
  createSuperadminSessionToken,
  SUPERADMIN_COOKIE_NAME,
} from "@/lib/edge-session";
import {
  buildSecureCookieHeader,
  checkRateLimitAsync,
  getClientIp,
  getOrCreateTraceparent,
  rateLimitResponse,
  readSafeJsonBody,
  recordApiLatency,
} from "@/lib/server/ops";
import { requireSuperadmin, verifySameOriginCsrf } from "@/lib/server/auth-guards";
import {
  generateAdminBackupCodes,
  getAdminSecuritySummary,
  rotateAdminPassword,
  updateAdminRecoveryEmail,
} from "@/lib/server/admin-credentials";

export async function GET(req: NextRequest) {
  const start = performance.now();
  const traceparent = getOrCreateTraceparent(req);
  const guard = await requireSuperadmin(req, traceparent);
  if (!guard.ok) {
    recordApiLatency("/api/superadmin/auth/security", performance.now() - start, 401);
    return guard.response;
  }
  const summary = await getAdminSecuritySummary();
  recordApiLatency("/api/superadmin/auth/security", performance.now() - start, 200);
  return NextResponse.json(
    { ok: true, security: summary },
    { status: 200, headers: { "Cache-Control": "no-store", traceparent } }
  );
}

export async function POST(req: NextRequest) {
  const start = performance.now();
  const ip = getClientIp(req);
  const traceparent = getOrCreateTraceparent(req);
  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const guard = await requireSuperadmin(req, traceparent);
  if (!guard.ok) {
    recordApiLatency("/api/superadmin/auth/security", performance.now() - start, 401);
    return guard.response;
  }

  const rl = await checkRateLimitAsync(`superadmin-security:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    recordApiLatency("/api/superadmin/auth/security", performance.now() - start, 429);
    return rateLimitResponse(rl, traceparent, "Too many security changes. Retry shortly.");
  }

  let body: Record<string, unknown>;
  try {
    body = await readSafeJsonBody<Record<string, unknown>>(req, 16_384, 2000, "securityJson");
  } catch {
    return NextResponse.json(
      { ok: false, code: "bad_request", error: "Invalid security payload.", request_id: traceparent },
      { status: 400, headers: { traceparent } }
    );
  }

  const action = String(body?.action || "");

  if (action === "change-password") {
    const rot = await rotateAdminPassword({
      currentPassword: String(body?.currentPassword || ""),
      newPassword: String(body?.newPassword || ""),
      requireCurrentPassword: true,
    });
    if (!rot.ok) {
      recordApiLatency("/api/superadmin/auth/security", performance.now() - start, 400);
      return NextResponse.json(
        { ok: false, code: "password_policy_or_auth_failed", error: rot.error, request_id: traceparent },
        { status: 400, headers: { traceparent } }
      );
    }
    const nextSummary = await getAdminSecuritySummary();
    const freshToken = await createSuperadminSessionToken(
      nextSummary.email,
      "superadmin",
      rot.sessionVersion || nextSummary.sessionVersion
    );
    const res = NextResponse.json(
      {
        ok: true,
        security: nextSummary,
        message: "Admin password rotated with scrypt and older sessions revoked.",
      },
      { status: 200, headers: { "Cache-Control": "no-store", traceparent } }
    );
    if (freshToken) {
      res.headers.append(
        "Set-Cookie",
        buildSecureCookieHeader(SUPERADMIN_COOKIE_NAME, freshToken, 60 * 60 * 12)
      );
    }
    res.headers.append(
      "Set-Cookie",
      buildSecureCookieHeader(ADMIN_LEGACY_COOKIE_NAME, "", 0)
    );
    recordApiLatency("/api/superadmin/auth/security", performance.now() - start, 200);
    return res;
  }

  if (action === "generate-backup-codes") {
    const { codes, remainingCount } = await generateAdminBackupCodes();
    const security = await getAdminSecuritySummary();
    recordApiLatency("/api/superadmin/auth/security", performance.now() - start, 200);
    return NextResponse.json(
      {
        ok: true,
        backupCodes: codes,
        remainingCount,
        security,
        message: "Save these 6 one-time recovery codes offline now. They cannot be viewed again.",
      },
      { status: 200, headers: { "Cache-Control": "no-store", traceparent } }
    );
  }

  if (action === "update-recovery-email") {
    const upd = await updateAdminRecoveryEmail(String(body?.recoveryEmail || ""));
    if (!upd.ok) {
      recordApiLatency("/api/superadmin/auth/security", performance.now() - start, 400);
      return NextResponse.json(
        { ok: false, code: "invalid_email", error: upd.error, request_id: traceparent },
        { status: 400, headers: { traceparent } }
      );
    }
    const security = await getAdminSecuritySummary();
    recordApiLatency("/api/superadmin/auth/security", performance.now() - start, 200);
    return NextResponse.json(
      { ok: true, security, message: "Recovery email updated." },
      { status: 200, headers: { "Cache-Control": "no-store", traceparent } }
    );
  }

  recordApiLatency("/api/superadmin/auth/security", performance.now() - start, 400);
  return NextResponse.json(
    { ok: false, code: "unknown_action", error: "Unsupported security action.", request_id: traceparent },
    { status: 400, headers: { traceparent } }
  );
}
