import { randomBytes } from "crypto";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { requireSuperadmin, verifySameOriginCsrf } from "@/lib/server/auth-guards";
import {
  checkRateLimitAsync,
  getClientIp,
  getOrCreateTraceparent,
  rateLimitResponse,
  withTimeout,
  writeRedisKey,
} from "@/lib/server/ops";
import { getDataDir, hasRedisConfigured, writeJsonFileAtomic } from "@/lib/server/redis";

const ALLOWED_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/x-icon",
  "image/vnd.microsoft.icon",
]);

const MAX_UPLOAD_BODY_BYTES = 2_400_000;
const MEDIA_DIR = path.join(getDataDir(), "media");

export interface StoredMediaAsset {
  id: string;
  mimeType: string;
  base64: string;
  filename: string;
  createdAt: string;
}

export async function POST(req: NextRequest) {
  const traceparent = getOrCreateTraceparent(req);
  const csrfErr = verifySameOriginCsrf(req, traceparent);
  if (csrfErr) return csrfErr;

  const guard = await requireSuperadmin(req, traceparent);
  if (!guard.ok) return guard.response;

  const rl = await checkRateLimitAsync(`media-upload:${getClientIp(req)}`, 30, 60_000);
  if (!rl.allowed) {
    return rateLimitResponse(rl, traceparent, "Upload limit reached briefly. Retry in a minute.");
  }

  const contentLength = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_UPLOAD_BODY_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Upload request exceeds maximum 2.3 MB size." },
      { status: 413, headers: { traceparent } }
    );
  }

  try {
    const rawBody = await withTimeout(req.text(), 4000, "uploadRead");
    if (Buffer.byteLength(rawBody, "utf8") > MAX_UPLOAD_BODY_BYTES) {
      return NextResponse.json(
        { ok: false, error: "Upload request exceeds maximum 2.3 MB size." },
        { status: 413, headers: { traceparent } }
      );
    }

    const body = JSON.parse(rawBody);
    const dataUrl = String(body?.dataUrl || "").trim();
    const filename = String(body?.filename || "asset.webp").slice(0, 80);

    const match = dataUrl.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      return NextResponse.json({ ok: false, error: "Invalid image data format." }, { status: 400 });
    }
    const mimeType = match[1].toLowerCase();
    const base64 = match[2];

    if (!ALLOWED_MIMES.has(mimeType)) {
      return NextResponse.json(
        { ok: false, error: "Upload PNG, JPG, WebP, or ICO files only." },
        { status: 400 }
      );
    }

    const decodedBuf = Buffer.from(base64, "base64");
    const byteLength = decodedBuf.length;
    if (byteLength > 1_600_000) {
      return NextResponse.json(
        { ok: false, error: "Image is over 1.5 MB after optimization. Choose a smaller image." },
        { status: 400 }
      );
    }

    const isPng =
      decodedBuf.length >= 8 &&
      decodedBuf[0] === 0x89 &&
      decodedBuf[1] === 0x50 &&
      decodedBuf[2] === 0x4e &&
      decodedBuf[3] === 0x47;
    const isJpeg =
      decodedBuf.length >= 3 &&
      decodedBuf[0] === 0xff &&
      decodedBuf[1] === 0xd8 &&
      decodedBuf[2] === 0xff;
    const isWebp =
      decodedBuf.length >= 12 &&
      decodedBuf.toString("ascii", 0, 4) === "RIFF" &&
      decodedBuf.toString("ascii", 8, 12) === "WEBP";
    const isIco =
      decodedBuf.length >= 4 &&
      decodedBuf[0] === 0x00 &&
      decodedBuf[1] === 0x00 &&
      (decodedBuf[2] === 0x01 || decodedBuf[2] === 0x02) &&
      decodedBuf[3] === 0x00;

    const magicValid =
      (mimeType === "image/png" && isPng) ||
      (mimeType === "image/jpeg" && isJpeg) ||
      (mimeType === "image/webp" && isWebp) ||
      ((mimeType === "image/x-icon" || mimeType === "image/vnd.microsoft.icon") && isIco);

    if (!magicValid) {
      return NextResponse.json(
        { ok: false, error: "File contents do not match a valid PNG, JPG, WebP, or ICO header." },
        { status: 400 }
      );
    }

    const id = `${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`;
    const record: StoredMediaAsset = {
      id,
      mimeType,
      base64,
      filename,
      createdAt: new Date().toISOString(),
    };

    const redisOk = await writeRedisKey(`rashi:media:${id}`, record);
    const fileOk = await writeJsonFileAtomic(path.join(MEDIA_DIR, `${id}.json`), record);
    if ((hasRedisConfigured() && !redisOk) || (!redisOk && !fileOk)) {
      return NextResponse.json(
        { ok: false, error: "Unable to persist uploaded asset." },
        { status: 503, headers: { traceparent } }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        id,
        url: `/api/media/${id}`,
        bytes: byteLength,
      },
      { headers: { traceparent } }
    );
  } catch {
    return NextResponse.json({ ok: false, error: "Unable to process uploaded file." }, { status: 400 });
  }
}
