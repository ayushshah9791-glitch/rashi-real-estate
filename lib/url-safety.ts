export type OutboundChannel = "whatsapp" | "instagram" | "facebook" | "rera" | "maps";

const ALLOWED_HOSTS: Record<OutboundChannel, readonly string[]> = {
  whatsapp: ["wa.me", "api.whatsapp.com", "chat.whatsapp.com"],
  instagram: ["instagram.com", "www.instagram.com"],
  facebook: ["facebook.com", "www.facebook.com", "m.facebook.com"],
  rera: ["rera.assam.gov.in"],
  maps: ["maps.google.com", "maps.app.goo.gl"],
};

export function sanitizeInternalPath(raw: string | null | undefined, fallback = "/"): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim().replace(/[\u0000-\u001F\u007F]/g, "");
  if (!trimmed) return fallback;
  if (/^https?:/i.test(trimmed) || /^(javascript|data|vbscript):/i.test(trimmed)) {
    return fallback;
  }
  if (/^[\/\\]{2,}/.test(trimmed) || trimmed.includes("\\")) {
    return fallback;
  }
  if (!trimmed.startsWith("/")) {
    return fallback;
  }
  return trimmed;
}

export function isTrustedOutboundUrl(
  raw: string | null | undefined,
  channel: OutboundChannel
): boolean {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim().replace(/[\u0000-\u001F\u007F]/g, "");
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    const allow = ALLOWED_HOSTS[channel];
    if (channel === "maps" && (host === "www.google.com" || host === "google.com")) {
      return parsed.pathname.startsWith("/maps");
    }
    return allow.some((domain) => host === domain || host.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}

export function sanitizeExternalHref(
  raw: string | null | undefined,
  channel: OutboundChannel,
  fallback: string
): string {
  if (!isTrustedOutboundUrl(raw, channel)) return fallback;
  const cleaned = String(raw).trim().replace(/[\u0000-\u001F\u007F]/g, "");
  try {
    return new URL(cleaned).toString();
  } catch {
    return fallback;
  }
}

export function sanitizeCmsAssetUrl(raw: string | null | undefined): boolean {
  if (!raw) return true;
  const trimmed = raw.trim().replace(/[\u0000-\u001F\u007F]/g, "");
  if (trimmed.startsWith("/")) {
    return !/^[\/\\]{2,}/.test(trimmed) && !trimmed.includes("\\");
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol !== "https:") return false;
    if (u.username || u.password) return false;
    const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (
      !h ||
      h === "localhost" ||
      h.endsWith(".localhost") ||
      h.endsWith(".local") ||
      h.includes(":") ||
      /^\d{1,3}(\.\d{1,3}){3}$/.test(h) ||
      /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function buildSafeTelHref(raw: string | null | undefined, fallback = "+917099032601"): string {
  const cleaned = String(raw || "").trim();
  const hasPlus = cleaned.startsWith("+");
  const digits = cleaned.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return `tel:${fallback}`;
  if (hasPlus) return `tel:+${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `tel:+${digits}`;
  if (digits.length === 10) return `tel:+91${digits}`;
  return `tel:+${digits}`;
}

export function openSafeExternalUrl(
  raw: string | null | undefined,
  channel: OutboundChannel,
  fallback: string
): void {
  if (typeof window === "undefined") return;
  const safeUrl = sanitizeExternalHref(raw, channel, fallback);
  window.open(safeUrl, "_blank", "noopener,noreferrer");
}
