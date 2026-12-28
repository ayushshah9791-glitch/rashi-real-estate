import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import {
  getCmsData,
  getPreviousCmsData,
  resetCmsData,
  rollbackCmsToPrevious,
  saveCmsData,
  type CmsState,
} from "@/lib/cms";
import {
  authorizeSuperadminRequest,
  getOrCreateTraceparent,
  logStructured,
  recordApiLatency,
  safeJsonParseObject,
  withTimeout,
} from "@/lib/server/ops";
import { requireSuperadmin, verifySameOriginCsrf } from "@/lib/server/auth-guards";
import { isTrustedOutboundUrl, sanitizeCmsAssetUrl } from "@/lib/url-safety";

const MAX_CMS_BODY_BYTES = 262_144;

export async function GET(req: NextRequest) {
  const start = performance.now();
  const traceparent = getOrCreateTraceparent(req);
  const auth = await authorizeSuperadminRequest(req);
  const cms = await getCmsData();
  recordApiLatency("/api/superadmin/cms", performance.now() - start, 200);

  if (!auth.authorized || auth.role !== "superadmin") {
    const { automationTemplates: _omitTemplates, ...publicCms } = cms;
    return NextResponse.json(
      { ok: true, cms: publicCms },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, must-revalidate",
          traceparent,
        },
      }
    );
  }

  const previous = await getPreviousCmsData();
  return NextResponse.json(
    { ok: true, cms, hasRollback: Boolean(previous) },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, must-revalidate",
        traceparent,
      },
    }
  );
}

function validateCmsUrls(payload: Partial<CmsState>): string | null {
  if (payload.brand?.whatsapp && !isTrustedOutboundUrl(payload.brand.whatsapp, "whatsapp")) {
    return "WhatsApp link must use HTTPS on wa.me or whatsapp.com.";
  }
  if (payload.brand?.instagram && !isTrustedOutboundUrl(payload.brand.instagram, "instagram")) {
    return "Instagram link must use HTTPS on instagram.com.";
  }
  if (payload.brand?.facebook && !isTrustedOutboundUrl(payload.brand.facebook, "facebook")) {
    return "Facebook link must use HTTPS on facebook.com.";
  }
  if (payload.reraConfig?.authorityUrl && !isTrustedOutboundUrl(payload.reraConfig.authorityUrl, "rera")) {
    return "RERA Authority link must use HTTPS on rera.assam.gov.in.";
  }

  if (payload.emiConfig) {
    const e = payload.emiConfig;
    if (
      (e.defaultTenureYears !== undefined && (e.defaultTenureYears < 1 || e.defaultTenureYears > 40)) ||
      (e.defaultDownPaymentPct !== undefined && (e.defaultDownPaymentPct < 0 || e.defaultDownPaymentPct > 95)) ||
      (e.minRatePerSqFt !== undefined &&
        e.maxRatePerSqFt !== undefined &&
        e.maxRatePerSqFt < e.minRatePerSqFt)
    ) {
      return "EMI configuration bounds invalid (tenure 1–40 yrs, down payment 0–95%).";
    }
  }

  const assetCandidates = [
    payload.brand?.logo_url,
    payload.brand?.favicon_url,
    payload.brand?.share_banner_url,
    ...(Array.isArray(payload.teamConfig?.leadershipMembers)
      ? payload.teamConfig.leadershipMembers.map((m) => m?.photoUrl)
      : []),
    ...(Array.isArray(payload.galleryItems)
      ? payload.galleryItems.map((g) => g?.src)
      : []),
    ...(Array.isArray(payload.projectsList)
      ? payload.projectsList.flatMap((p) =>
          Array.isArray(p?.gallery) ? p.gallery.map((g) => g?.url) : []
        )
      : []),
  ];
  for (const url of assetCandidates) {
    if (!sanitizeCmsAssetUrl(url)) {
      return `Unsafe or malformed asset URL rejected: ${String(url).slice(0, 64)}`;
    }
  }
  return null;
}

async function handleSave(req: NextRequest) {
  const start = performance.now();
  const traceparent = getOrCreateTraceparent(req);
  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const guard = await requireSuperadmin(req, traceparent);
  if (!guard.ok) {
    recordApiLatency("/api/superadmin/cms", performance.now() - start, 401);
    return guard.response;
  }

  const contentLen = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(contentLen) && contentLen > MAX_CMS_BODY_BYTES) {
    return NextResponse.json(
      { ok: false, error: "CMS payload exceeds 256 KB limit." },
      { status: 413, headers: { traceparent } }
    );
  }

  try {
    const rawText = await withTimeout(req.text(), 2500, "readCmsPayload");
    if (Buffer.byteLength(rawText, "utf8") > MAX_CMS_BODY_BYTES) {
      return NextResponse.json(
        { ok: false, error: "CMS payload exceeds 256 KB limit." },
        { status: 413, headers: { traceparent } }
      );
    }
    const body = safeJsonParseObject<
      {
        action?: "rollback";
        cms?: Partial<CmsState>;
      } & Partial<CmsState>
    >(rawText);

    if (body?.action === "rollback") {
      const { cms, rolledBack, backend } = await rollbackCmsToPrevious();
      try {
        revalidatePath("/", "layout");
      } catch {}
      recordApiLatency("/api/superadmin/cms", performance.now() - start, 200);
      return NextResponse.json(
        { ok: true, rolledBack, cms, backend, hasRollback: true },
        { status: 200, headers: { "Cache-Control": "no-store", traceparent } }
      );
    }

    const payload = body?.cms && typeof body.cms === "object" ? body.cms : body;
    const urlError = validateCmsUrls(payload);
    if (urlError) {
      recordApiLatency("/api/superadmin/cms", performance.now() - start, 400);
      return NextResponse.json(
        { ok: false, error: urlError },
        { status: 400, headers: { traceparent } }
      );
    }
    const { cms, backend } = await saveCmsData(payload);
    try {
      revalidatePath("/", "layout");
    } catch {}
    recordApiLatency("/api/superadmin/cms", performance.now() - start, 200);
    logStructured("info", "superadmin_cms_updated", {
      email: guard.auth.email,
      version: cms.version,
      backend,
      traceparent,
    });
    return NextResponse.json(
      { ok: true, cms, backend, hasRollback: true },
      { status: 200, headers: { "Cache-Control": "no-store", traceparent } }
    );
  } catch (err) {
    recordApiLatency("/api/superadmin/cms", performance.now() - start, 400);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Invalid CMS payload." },
      { status: 400, headers: { traceparent } }
    );
  }
}

export async function PATCH(req: NextRequest) {
  return handleSave(req);
}

export async function PUT(req: NextRequest) {
  return handleSave(req);
}

export async function DELETE(req: NextRequest) {
  const start = performance.now();
  const traceparent = getOrCreateTraceparent(req);
  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const guard = await requireSuperadmin(req, traceparent);
  if (!guard.ok) {
    recordApiLatency("/api/superadmin/cms", performance.now() - start, 401);
    return guard.response;
  }
  const cms = await resetCmsData();
  try {
    revalidatePath("/", "layout");
  } catch {}
  recordApiLatency("/api/superadmin/cms", performance.now() - start, 200);
  return NextResponse.json(
    { ok: true, cms, hasRollback: true },
    { status: 200, headers: { "Cache-Control": "no-store", traceparent } }
  );
}
