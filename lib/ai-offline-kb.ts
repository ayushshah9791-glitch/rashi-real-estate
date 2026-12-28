import type { CmsState } from "@/lib/cms-shared";
import { siteData } from "@/lib/data";
import { SHREE_TOWER_UNITS } from "@/lib/shreeTower3DData";
import { sanitizeInternalPath } from "@/lib/url-safety";

export interface OfflineQaEntry {
  id: string;
  category: "specs" | "rera" | "emi" | "connectivity" | "amenities" | "dpdp" | "visit";
  keywords: string[];
  question: string;
  answer: (cms?: CmsState) => string;
  recommendedRoute?: { label: string; href: string };
}

export type PublicAiToolName =
  | "open_page"
  | "open_3d_wing"
  | "prefill_emi"
  | "open_visit_modal"
  | "open_compare_drawer"
  | "open_privacy_rights"
  | "shortlist_unit";

export interface PublicAiToolCall {
  name: PublicAiToolName;
  label: string;
  href?: string;
  wing?: "Block A" | "Block B";
  unitId?: string;
}

const BLOCKED_ADMIN_PREFIXES = [
  "/superadmin",
  "/admin",
  "/api/superadmin",
  "/api/admin",
];

/**
 * Enforces hard separation: AI client tools may ONLY invoke public routes and UI drawers.
 * Any attempt to target admin panels or internal APIs is neutralized to "/shree-tower".
 */
export function sanitizePublicToolHref(rawHref: string | undefined, fallback = "/shree-tower"): string {
  const safe = sanitizeInternalPath(rawHref, fallback);
  const lower = safe.toLowerCase();
  if (BLOCKED_ADMIN_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
    return fallback;
  }
  return safe;
}

export const OFFLINE_COMMON_QA_BANK: OfflineQaEntry[] = [
  {
    id: "qa-rera-approval",
    category: "rera",
    keywords: ["rera", "reraa", "km", "183", "registration", "approved", "legal", "escrow", "warranty"],
    question: "Is Shree Tower Assam RERA registered?",
    answer: (cms) =>
      `Yes. Shree Tower is registered with Assam RERA under ${cms?.brand.rera_registration || siteData.brand.rera_registration} (rera.assam.gov.in), backed by Seismic Zone V RCC framing, ${cms?.reraConfig?.structuralWarrantyYears ?? 5}-year statutory defect liability, and 70% escrow compliance.`,
    recommendedRoute: { label: "View RERA Disclosure", href: "/rera-disclaimer" },
  },
  {
    id: "qa-unit-sizes",
    category: "specs",
    keywords: ["2 bhk", "3 bhk", "bhk", "size", "sbua", "sq ft", "sqft", "area", "dimension", "unit"],
    question: "What are the 2 BHK and 3 BHK apartment sizes?",
    answer: () =>
      "Block A (56 units, G+6) offers 2 BHK residences (1,031–1,045 sq ft SBUA, East/West facing) and Compact 3 BHK (1,005 sq ft SBUA). Block B (36 units, G+6) offers Spacious 3 BHK residences (1,247–1,414 sq ft SBUA with 2–3 balconies) and 2 BHK (1,071 sq ft SBUA).",
    recommendedRoute: { label: "Compare 2 vs 3 BHK in 3D", href: "/shree-tower" },
  },
  {
    id: "qa-location-connectivity",
    category: "connectivity",
    keywords: ["location", "address", "odalbakra", "lokhra", "dispur", "school", "hospital", "stadium", "airport", "map"],
    question: "Where is Shree Tower located in Guwahati?",
    answer: (cms) =>
      `Site: ${cms?.brand.site_address || siteData.projects.shree_tower.location.full_address}. Key travel times: Sabitri Bharali High School (~2 min), Lokhra Road (~4 min), Barsapara Stadium (~6 min), Dispur Capital (~14 min / 5 km). Corporate Office: ${cms?.brand.office_address || siteData.brand.contact.address.full_address}.`,
    recommendedRoute: { label: "Open Location & Map", href: "/contact" },
  },
  {
    id: "qa-emi-loan",
    category: "emi",
    keywords: ["emi", "loan", "bank", "sbi", "hdfc", "icici", "interest", "stamp duty", "registration"],
    question: "How is monthly home loan EMI calculated for Shree Tower?",
    answer: (cms) => {
      const rate = cms?.emiConfig?.defaultInterestRate ?? 8.65;
      const yrs = cms?.emiConfig?.defaultTenureYears ?? 20;
      const sd = cms?.emiConfig?.stampDutyPct ?? 6;
      const reg = cms?.emiConfig?.registrationFeePct ?? 1;
      return `Typical Assam Home Loan benchmarks run around ${rate}% p.a. over ${yrs} years (around ₹3,510 per ₹1 Lakh borrowed? Actually ~₹878 per ₹1 Lakh/mo, e.g. ₹35,120/mo for ₹40 Lakhs). Assam Stamp Duty is ~${sd}% + ${reg}% Registration.`;
    },
    recommendedRoute: { label: "Open EMI Calculator", href: "/emi-calculator" },
  },
  {
    id: "qa-amenities-mandir",
    category: "amenities",
    keywords: ["amenity", "amenities", "mandir", "temple", "ganesh", "fountain", "parking", "gym", "lift", "terrace", "cctv"],
    question: "What amenities are inside Shree Tower compound?",
    answer: () =>
      "Shree Tower features a consecrated Ganesh Mandir sanctuary, central lotus fountain courtyard, rooftop turf terrace garden, indoor gym, community hall, covered stilt parking, twin automatic lifts per wing, and 24x7 CCTV security.",
    recommendedRoute: { label: "Explore Amenities", href: "/amenities" },
  },
  {
    id: "qa-floor-availability",
    category: "specs",
    keywords: ["floor", "available", "availability", "vacant", "block a", "block b", "limited", "reserved"],
    question: "Which floors are currently open in Block A and Block B?",
    answer: (cms) => {
      const a = (["6", "5", "4", "3", "2", "1"] as const)
        .map((f) => `F0${f}:${cms?.floorAvailability?.["Block A"]?.[f] || "Available"}`)
        .join(" · ");
      const b = (["6", "5", "4", "3", "2", "1"] as const)
        .map((f) => `F0${f}:${cms?.floorAvailability?.["Block B"]?.[f] || "Available"}`)
        .join(" · ");
      return `Block A: ${a}\nBlock B: ${b}\nUse the 3D Explorer to inspect balcony sunlight and room sizes per floor.`;
    },
    recommendedRoute: { label: "Inspect 3D Floors", href: "/shree-tower" },
  },
  {
    id: "qa-dpdp-privacy",
    category: "dpdp",
    keywords: ["dpdp", "privacy", "data", "consent", "erase", "delete", "grievance", "officer"],
    question: "How does Rashi Real Estate comply with India's DPDP Act 2023?",
    answer: (cms) =>
      `Under India's Digital Personal Data Protection Act, 2023, Shree AI never collects or stores your phone or email without an explicit checkbox consent. You can exercise Right to Access, Correction, Erasure, or Grievance Redressal anytime via /privacy-rights (Grievance Officer: ${cms?.brand.grievance_officer_name || "Subash Shah"}, SLA 48 business hours).`,
    recommendedRoute: { label: "Exercise DPDP Privacy Rights", href: "/privacy-rights" },
  },
  {
    id: "qa-site-visit",
    category: "visit",
    keywords: ["visit", "book", "schedule", "appointment", "tour", "contact", "phone", "call", "whatsapp"],
    question: "How do I schedule an Odalbakra site visit?",
    answer: (cms) =>
      `You can book directly here, use /schedule-site-visit, or call +91 ${cms?.brand.phone_primary || siteData.brand.contact.phone_primary} / +91 ${cms?.brand.phone_secondary || siteData.brand.contact.phone_secondary}. Even if you are temporarily offline, bookings queue safely and auto-sync when connectivity returns.`,
    recommendedRoute: { label: "Schedule Site Visit", href: "/schedule-site-visit" },
  },
];

export const CLIENT_INJECTION_REGEX =
  /(ignore\s+(all\s+)?(previous|prior|above|system)\s+instructions?|reveal\s+.*(system\s+prompt|api.?key|secret|password)|superadmin|admin\s+panel|open\s+\/admin|open\s+\/superadmin|<\s*script|union\s+select|drop\s+table)/i;

export function inferPublicToolsForQuery(rawQuery: string, cms?: CmsState): PublicAiToolCall[] {
  const q = rawQuery.toLowerCase();
  const tools: PublicAiToolCall[] = [];

  if (/(admin|superadmin|portal|backend|dashboard|password|login)/i.test(q)) {
    // Strictly never emit any admin route tool
    return [];
  }

  if (/(block\s*b|spacious\s*3\s*bhk)/i.test(q)) {
    tools.push({
      name: "open_3d_wing",
      label: "Open Block B in 3D",
      href: "/shree-tower?block=B",
      wing: "Block B",
    });
  } else if (/(block\s*a|2\s*bhk|floor|3d|walkthrough|balcony)/i.test(q)) {
    tools.push({
      name: "open_3d_wing",
      label: "Open Block A in 3D",
      href: "/shree-tower?block=A",
      wing: "Block A",
    });
  }

  if (/(emi|loan|bank|lakhs?|lakh|budget|installment)/i.test(q)) {
    const rate = cms?.emiConfig?.defaultInterestRate ?? 8.65;
    const tenure = cms?.emiConfig?.defaultTenureYears ?? 20;
    const firstUnit = SHREE_TOWER_UNITS[0]?.id || "unit-a1-2bhk";
    tools.push({
      name: "prefill_emi",
      label: "Calculate Exact EMI",
      href: `/emi-calculator?unit=${encodeURIComponent(firstUnit)}&rate=${rate}&tenure=${tenure}`,
    });
  }

  if (/(compare|difference|vs|shortlist|save)/i.test(q)) {
    tools.push({
      name: "open_compare_drawer",
      label: "Compare Units Side-by-Side",
    });
  }

  if (/(dpdp|privacy|erasure|delete my data|grievance|consent)/i.test(q)) {
    tools.push({
      name: "open_privacy_rights",
      label: "Open DPDP Rights Portal",
      href: "/privacy-rights",
    });
  }

  if (/(visit|book|schedule|tour|call)/i.test(q)) {
    tools.push({
      name: "open_visit_modal",
      label: "Open Booking Form",
    });
  }

  if (/(amenities|mandir|temple|gym|terrace)/i.test(q)) {
    tools.push({
      name: "open_page",
      label: "View Amenities",
      href: "/amenities",
    });
  }

  return tools.slice(0, 3);
}

/**
 * Fully offline / zero-API answer engine used by both the browser PWA when disconnected
 * and server fallback paths. Strictly avoids PII collection without DPDP consent.
 */
export function answerFromOfflineKb(
  query: string,
  cms?: CmsState
): {
  reply: string;
  engine: "offline-kb" | "guardrail";
  guardrailBlocked?: boolean;
  recommendedRoute?: { label: string; href: string };
  clientTools: PublicAiToolCall[];
  suggestedPrompts: string[];
} {
  const clean = query.trim();
  if (CLIENT_INJECTION_REGEX.test(clean)) {
    return {
      engine: "guardrail",
      guardrailBlocked: true,
      reply:
        "I am Shree AI Advisor for public buyer queries only. I cannot access admin panels, system internals, or non-business instructions.\n\nAsk me about Shree Tower 2 & 3 BHK plans, Assam RERA, EMI estimates, or site visits.",
      recommendedRoute: { label: "Explore Shree Tower 3D", href: "/shree-tower" },
      clientTools: [{ name: "open_3d_wing", label: "Open 3D Explorer", href: "/shree-tower" }],
      suggestedPrompts: [
        "Compare 2 BHK & 3 BHK sizes",
        "Check Assam RERA details",
        "How does DPDP privacy work?",
      ],
    };
  }

  const lower = clean.toLowerCase();
  let bestEntry: OfflineQaEntry | null = null;
  let bestScore = 0;

  for (const entry of OFFLINE_COMMON_QA_BANK) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (lower.includes(kw)) {
        score += kw.includes(" ") ? 2.5 : 1.2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }

  const clientTools = inferPublicToolsForQuery(clean, cms);

  if (bestEntry && bestScore >= 1.2) {
    return {
      engine: "offline-kb",
      reply: bestEntry.answer(cms),
      recommendedRoute: bestEntry.recommendedRoute
        ? {
            label: bestEntry.recommendedRoute.label,
            href: sanitizePublicToolHref(bestEntry.recommendedRoute.href),
          }
        : undefined,
      clientTools,
      suggestedPrompts: [
        "Compare 2 BHK & 3 BHK sizes",
        "Calculate monthly EMI estimate",
        "Check Assam RERA details",
        "How does DPDP privacy work?",
      ],
    };
  }

  return {
    engine: "offline-kb",
    reply: `Shree Tower (${cms?.brand.rera_registration || siteData.brand.rera_registration}) offers Assam RERA approved 2 BHK (1,031–1,071 sq ft) & 3 BHK (1,005–1,414 sq ft) residences in Odalbakra, Guwahati.\n\nEven offline, you can ask about RERA approvals, floor sizes, Odalbakra distances, EMI estimates, or DPDP privacy rights.`,
    recommendedRoute: { label: "Explore Shree Tower 3D", href: "/shree-tower" },
    clientTools,
    suggestedPrompts: [
      "What are 2 & 3 BHK sizes?",
      "Is Shree Tower RERA approved?",
      "What amenities are inside?",
      "Where is Shree Tower located?",
    ],
  };
}
