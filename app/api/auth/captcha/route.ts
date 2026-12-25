import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  type CaptchaPayload,
  createSignedToken,
  getCaptchaSecret,
} from "@/lib/edge-session";
import { checkRateLimit, getClientIp, getOrCreateTraceparent } from "@/lib/server/ops";

const CHARS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function generateCode(len = 5): string {
  const bytes = randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) {
    out += CHARS[bytes[i] % CHARS.length];
  }
  return out;
}

function buildSvgCaptcha(code: string): string {
  const width = 188;
  const height = 56;
  const chars = code.split("");
  const glyphs = chars
    .map((ch, idx) => {
      const x = 22 + idx * 32;
      const y = 37 + ((idx % 2 === 0 ? -1 : 1) * (3 + (idx % 3)));
      const rot = (idx % 2 === 0 ? -1 : 1) * (6 + idx * 2);
      const fill = idx % 2 === 0 ? "#F6F3EC" : "#D4BE98";
      return `<text x="${x}" y="${y}" fill="${fill}" font-family="monospace" font-size="25" font-weight="700" transform="rotate(${rot} ${x} ${y})">${ch}</text>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="100%" height="100%" rx="8" fill="#14161A"/>
    <path d="M8 16 Q 94 34 180 14" stroke="#8D7147" stroke-width="1.4" stroke-opacity="0.45" fill="none"/>
    <path d="M10 42 Q 96 18 178 44" stroke="#C59B27" stroke-width="1.2" stroke-opacity="0.35" fill="none"/>
    <line x1="0" y1="28" x2="188" y2="28" stroke="#FFFFFF" stroke-opacity="0.08" stroke-dasharray="4 4"/>
    ${glyphs}
  </svg>`;
}

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const traceparent = getOrCreateTraceparent(req);
  const rl = checkRateLimit(`captcha:${ip}`, 40, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, code: "rate_limit_exceeded", error: "Too many security challenges requested." },
      {
        status: 429,
        headers: {
          "Retry-After": "60",
          "X-RateLimit-Limit": String(rl.limit),
          "X-RateLimit-Remaining": "0",
          traceparent,
        },
      }
    );
  }

  const secret = getCaptchaSecret();
  if (!secret) {
    return NextResponse.json(
      {
        ok: false,
        code: "auth_secret_missing",
        error: "SUPERADMIN_SECRET or INQUIRY_ADMIN_TOKEN must be configured.",
      },
      { status: 503, headers: { "Cache-Control": "no-store", traceparent } }
    );
  }

  const code = generateCode(5);
  const nonce = randomBytes(8).toString("hex");
  const token = await createSignedToken<CaptchaPayload>(
    {
      answer: code,
      nonce,
      exp: Date.now() + 5 * 60 * 1000,
    },
    secret
  );

  const svg = buildSvgCaptcha(code);
  const svgDataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

  return NextResponse.json(
    {
      ok: true,
      captchaToken: token,
      svgDataUrl,
      expiresInSec: 300,
    },
    { headers: { "Cache-Control": "no-store", traceparent } }
  );
}
