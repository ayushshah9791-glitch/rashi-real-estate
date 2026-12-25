import { NextResponse } from "next/server";
import { getCmsData } from "@/lib/cms";
import { BLOCK_CONFIG, SHREE_TOWER_UNITS } from "@/lib/shreeTower3DData";
import { siteData } from "@/lib/data";
import { getCanonicalSiteOrigin } from "@/lib/site-origin";

const SITE_ORIGIN = getCanonicalSiteOrigin();

export async function GET() {
  const cms = await getCmsData();
  const unitsSection = SHREE_TOWER_UNITS.map((u) => {
    const rooms = u.rooms.map((r) => `  - ${r.name}: ${r.dimensionsM}`).join("\n");
    return `### ${u.id} (${u.block}) — ${u.bhk} · ${u.sbuaSqFt} Sq. Ft. SBUA · ${u.facing}\n${u.description}\n${rooms}`;
  }).join("\n\n");

  const faqsSection = cms.faqs
    .map((f) => `**Q: ${f.question}**\nA: ${f.answer}`)
    .join("\n\n");

  const postsSection = siteData.blog_posts
    .map((p) => `## ${p.title}\nURL: ${SITE_ORIGIN}/blog/${p.slug}\nSummary: ${p.summary}`)
    .join("\n\n");

  const content = `# ${cms.brand.company_name} — Comprehensive Architectural & RERA Dossier

Canonical Origin: ${SITE_ORIGIN}
RERA Registration: ${cms.brand.rera_registration}
Project Overview: ${cms.shree_tower.overview}

## Building Wing Configuration
- Block A: ${BLOCK_CONFIG["Block A"].subtitle}
- Block B: ${BLOCK_CONFIG["Block B"].subtitle}

## Detailed Apartment Matrix & Verified CAD Dimensions
${unitsSection}

## Buyer FAQs (Verified Project Answers)
${faqsSection}

## Journal Articles
${postsSection}
`;

  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=1800, stale-while-revalidate=3600",
    },
  });
}
