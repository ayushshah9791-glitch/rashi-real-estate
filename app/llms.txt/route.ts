import { NextResponse } from "next/server";
import { getCmsData } from "@/lib/cms";
import { BLOCK_CONFIG, SHREE_TOWER_UNITS } from "@/lib/shreeTower3DData";
import { getCanonicalSiteOrigin } from "@/lib/site-origin";

const SITE_ORIGIN = getCanonicalSiteOrigin();

export async function GET() {
  const cms = await getCmsData();
  const unitLines = SHREE_TOWER_UNITS.map(
    (u) => `- ${u.id} (${u.block}): ${u.bhk}, ${u.sbuaSqFt} Sq. Ft. SBUA, ${u.facing}`
  ).join("\n");

  const body = `# ${cms.brand.company_name} — Shree Tower Residences (Guwahati, Assam)

> ${cms.seo.llms_summary}

## Canonical Project Facts
- Project: Shree Tower (Twin G+6 Residential Towers: Block A & Block B + Stilt Parking + Rooftop Garden)
- Assam RERA Registration: ${cms.brand.rera_registration} (${cms.brand.rera_status})
- Site Address: ${cms.brand.site_address} (5 km from Dispur Capital Complex)
- Corporate Office: ${cms.brand.office_address}
- Helpline: +91 ${cms.brand.phone_primary} / +91 ${cms.brand.phone_secondary}
- Email: ${cms.brand.email}
- DPDP Act 2023 Grievance Officer: ${cms.brand.grievance_officer_name} (${cms.brand.grievance_officer_email})

## Wing Summary
- Block A: ${BLOCK_CONFIG["Block A"].subtitle}
- Block B: ${BLOCK_CONFIG["Block B"].subtitle}

## Unit Configurations
${unitLines}

## Key Public Endpoints
- [Home & Twin-Tower Showcase](${SITE_ORIGIN}/)
- [Shree Tower Interactive 3D & Walkthrough](${SITE_ORIGIN}/shree-tower)
- [Amenities & Seismic Zone V Specs](${SITE_ORIGIN}/amenities)
- [Home Loan EMI Calculator](${SITE_ORIGIN}/emi-calculator)
- [Buyer FAQs](${SITE_ORIGIN}/faqs)
- [Real Estate Journal](${SITE_ORIGIN}/blog)
- [Schedule Site Visit](${SITE_ORIGIN}/schedule-site-visit)
- [DPDP Data Principal Rights](${SITE_ORIGIN}/privacy-rights)
- [Full Dossier for AI Systems](${SITE_ORIGIN}/llms-full.txt)
`;

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=1800, stale-while-revalidate=3600",
    },
  });
}
