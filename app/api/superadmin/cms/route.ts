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
} from "@/lib/server/ops";
import { verifySameOriginCsrf } from "@/lib/server/auth-guards";

export async function GET(req: NextRequest) {
  const start = performance.now();
  const traceparent = getOrCreateTraceparent(req);
  const [cms, previous, auth] = await Promise.all([
    getCmsData(),
    getPreviousCmsData(),
    authorizeSuperadminRequest(req),
  ]);
  recordApiLatency("/api/superadmin/cms", performance.now() - start, 200);

  if (!auth.authorized) {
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

function isSafeCmsUrl(val?: string | null): boolean {
  if (!val) return true;
  const trimmed = val.trim();
  if (trimmed.startsWith("/")) return !/^\/[\/\\]/.test(trimmed);
  try {
    const u = new URL(trimmed);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function validateCmsUrls(payload: Partial<CmsState>): string | null {
  const candidates = [
    payload.brand?.logo_url,
    payload.brand?.favicon_url,
    payload.brand?.share_banner_url,
    payload.brand?.whatsapp,
    payload.brand?.instagram,
    payload.brand?.facebook,
    payload.reraConfig?.authorityUrl,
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
  for (const url of candidates) {
    if (!isSafeCmsUrl(url)) {
      return `Unsafe or malformed URL rejected: ${String(url).slice(0, 64)}`;
    }
  }
  return null;
}

async function handleSave(req: NextRequest) {
  const start = performance.now();
  const traceparent = getOrCreateTraceparent(req);
  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const auth = await authorizeSuperadminRequest(req);
  if (!auth.authorized) {
    recordApiLatency("/api/superadmin/cms", performance.now() - start, 401);
    return NextResponse.json(
      { ok: false, error: "Superadmin authentication required." },
      { status: 401, headers: { traceparent } }
    );
  }

  try {
    const body = (await req.json()) as {
      action?: "rollback";
      cms?: Partial<CmsState>;
    } & Partial<CmsState>;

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
      email: auth.email,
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

  const auth = await authorizeSuperadminRequest(req);
  if (!auth.authorized) {
    recordApiLatency("/api/superadmin/cms", performance.now() - start, 401);
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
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
