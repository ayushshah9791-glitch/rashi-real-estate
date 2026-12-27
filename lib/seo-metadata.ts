import type { Metadata } from "next";
import { getCanonicalSiteOrigin } from "@/lib/site-origin";

/**
 * Generates consistent route-level Next.js metadata with canonical URL and OG tags.
 */
export function makeRouteMetadata(
  title: string,
  description: string,
  routePath: string
): Metadata {
  const siteOrigin = getCanonicalSiteOrigin();
  const normalizedPath = routePath.startsWith("/") ? routePath : `/${routePath}`;
  const canonicalUrl = normalizedPath === "/" ? siteOrigin : `${siteOrigin}${normalizedPath}`;

  return {
    title,
    description,
    alternates: {
      canonical: normalizedPath,
    },
    openGraph: {
      title: `${title} | Rashi Real Estate`,
      description,
      url: canonicalUrl,
      siteName: "Rashi Real Estate",
      locale: "en_IN",
      type: "website",
    },
  };
}
