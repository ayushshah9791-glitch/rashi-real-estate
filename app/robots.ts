import type { MetadataRoute } from "next";
import { getCanonicalSiteOrigin } from "@/lib/site-origin";

const SITE_ORIGIN = getCanonicalSiteOrigin();

export default function robots(): MetadataRoute.Robots {
  const disallowed = ["/api/inquiries", "/api/privacy-rights", "/api/superadmin", "/api/auth", "/admin", "/superadmin"];
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/api/media/", "/api/units", "/api/brochure"],
        disallow: disallowed,
      },
      {
        userAgent: [
          "GPTBot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "ClaudeBot",
          "PerplexityBot",
          "Google-Extended",
          "Bingbot",
        ],
        allow: ["/", "/llms.txt", "/llms-full.txt", "/api/media/", "/api/units", "/api/brochure"],
        disallow: disallowed,
      },
    ],
    sitemap: [`${SITE_ORIGIN}/sitemap.xml`, `${SITE_ORIGIN}/sitemap.txt`],
  };
}
