import { NextResponse } from "next/server";
import { getCanonicalSiteOrigin } from "@/lib/site-origin";

const SITE_ORIGIN = getCanonicalSiteOrigin();

export async function GET() {
  return NextResponse.json(
    {
      schemaVersion: "1.0",
      publisher: "Rashi Real Estate",
      project: "Shree Tower",
      reraRegistration: "RERAA KM 183 OF 2023-2024",
      publicEndpoints: {
        llmsTxt: `${SITE_ORIGIN}/llms.txt`,
        llmsFullTxt: `${SITE_ORIGIN}/llms-full.txt`,
        sitemapXml: `${SITE_ORIGIN}/sitemap.xml`,
        sitemapTxt: `${SITE_ORIGIN}/sitemap.txt`,
        unitsApi: `${SITE_ORIGIN}/api/units`,
        brochureApi: `${SITE_ORIGIN}/api/brochure`,
      },
      crawlers: {
        allowPublicIndex: true,
        allowAiCitation: true,
        disallowedPaths: ["/api/inquiries", "/api/superadmin", "/superadmin", "/admin"],
      },
      privacy: {
        dpdpRightsUrl: `${SITE_ORIGIN}/privacy-rights`,
        privacyPolicyUrl: `${SITE_ORIGIN}/privacy-policy`,
      },
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "public, max-age=3600",
      },
    }
  );
}
