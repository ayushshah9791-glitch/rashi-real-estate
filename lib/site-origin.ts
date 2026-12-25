import { isLocalOrIpHost, stripPort } from "@/lib/superadmin-url";

const DEFAULT_STAGING_ORIGIN = "https://rashi-real-estate.vercel.app";

function isLocalHostOrUrl(hostOrUrl: string): boolean {
  const cleaned = hostOrUrl
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "");
  const bare = stripPort(cleaned);
  return !bare || bare === "0.0.0.0" || isLocalOrIpHost(bare);
}

/**
 * Resolves the canonical public website origin for metadata, SEO sitemaps,
 * JSON-LD structured data, and AI discovery endpoints.
 * Prioritizes NEXT_PUBLIC_SITE_URL, then Vercel's production host
 * (e.g. rashi-real-estate.vercel.app or custom domain once attached),
 * and rejects localhost/loopback/unspecified IPs.
 */
export function getCanonicalSiteOrigin(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit && /^https?:\/\//i.test(explicit) && !isLocalHostOrUrl(explicit)) {
    return explicit.replace(/\/+$/, "");
  }

  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd && !isLocalHostOrUrl(vercelProd)) {
    return `https://${stripPort(vercelProd.replace(/^https?:\/\//i, "").replace(/\/+$/, ""))}`;
  }

  return DEFAULT_STAGING_ORIGIN;
}
