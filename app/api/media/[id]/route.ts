import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { readRedisKey } from "@/lib/server/ops";
import type { StoredMediaAsset } from "@/app/api/superadmin/upload/route";

const MEDIA_DIR =
  process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "rashi-real-estate-media")
    : path.join(process.cwd(), "data", "media");

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!/^[a-z0-9-]+$/i.test(id)) {
    return new NextResponse("Invalid media identifier", { status: 400 });
  }

  let asset = await readRedisKey<StoredMediaAsset>(`rashi:media:${id}`);
  if (!asset) {
    try {
      const raw = await fs.readFile(path.join(MEDIA_DIR, `${id}.json`), "utf8");
      asset = JSON.parse(raw) as StoredMediaAsset;
    } catch {
      asset = null;
    }
  }

  if (!asset?.base64 || !asset?.mimeType) {
    return new NextResponse("Not found", { status: 404 });
  }

  const buffer = Buffer.from(asset.base64, "base64");
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": asset.mimeType,
      "Content-Length": String(buffer.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
