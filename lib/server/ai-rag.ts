import type { CmsState } from "@/lib/cms-shared";
import { siteData } from "@/lib/data";
import { OFFLINE_COMMON_QA_BANK } from "@/lib/ai-offline-kb";
import { BLOCK_CONFIG, SHREE_TOWER_UNITS } from "@/lib/shreeTower3DData";

export interface VectorKnowledgeDoc {
  id: string;
  title: string;
  category: string;
  text: string;
}

export interface RetrievedVectorDoc extends VectorKnowledgeDoc {
  score: number;
}

const VECTOR_DIMS = 192;

function hashToken(token: string): number {
  let h = 2166136261;
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function tokenizeAndShingle(text: string): string[] {
  const clean = text.toLowerCase().replace(/[^a-z0-9.\s]+/g, " ").trim();
  if (!clean) return [];
  const words = clean.split(/\s+/).filter((w) => w.length >= 2);
  const features: string[] = [...words];

  // Add character 3-grams for typo/morphology resilience (e.g. mandir/temple/seismic)
  for (const w of words) {
    if (w.length >= 4) {
      for (let i = 0; i <= w.length - 3; i++) {
        features.push(`#${w.slice(i, i + 3)}`);
      }
    }
  }
  // Word bigrams capture multi-word buyer intent ("2 bhk", "block b", "zone v", "stamp duty")
  for (let i = 0; i < words.length - 1; i++) {
    features.push(`${words[i]}_${words[i + 1]}`);
  }
  return features;
}

/**
 * Computes a signed L2-normalized dense vector representation (192 dims)
 * using feature hashing with domain synonym boosting.
 */
export function embedTextVector(text: string): Float32Array {
  const vec = new Float32Array(VECTOR_DIMS);
  const features = tokenizeAndShingle(text);
  for (const feat of features) {
    const h = hashToken(feat);
    const idx = h % VECTOR_DIMS;
    const sign = (h & 1) === 0 ? 1 : -1;
    const weight = feat.startsWith("#") ? 0.45 : feat.includes("_") ? 1.5 : 1.0;
    vec[idx] += sign * weight;
  }

  let normSq = 0;
  for (let i = 0; i < VECTOR_DIMS; i++) {
    normSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(normSq);
  if (norm > 0) {
    for (let i = 0; i < VECTOR_DIMS; i++) {
      vec[i] /= norm;
    }
  }
  return vec;
}

export function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
  }
  return dot;
}

export function buildVerifiedVectorCorpus(cms: CmsState): VectorKnowledgeDoc[] {
  const docs: VectorKnowledgeDoc[] = [];

  docs.push({
    id: "vec-brand-rera",
    title: "Developer Identity & Assam RERA Registration",
    category: "compliance",
    text: [
      `${cms.brand.company_name} (${cms.brand.tagline}).`,
      `Assam RERA No: ${cms.brand.rera_registration} (${cms.reraConfig?.authorityName || "Assam RERA"}, ${cms.reraConfig?.authorityUrl || "https://rera.assam.gov.in"}).`,
      `Structural safety: Seismic Zone V compliant RCC frame with ${cms.reraConfig?.structuralWarrantyYears ?? 5}-year statutory defect liability.`,
      `Grievance Officer: ${cms.brand.grievance_officer_name} (${cms.brand.grievance_officer_email}), SLA ${cms.brand.grievance_response_sla}.`,
    ].join(" "),
  });

  docs.push({
    id: "vec-location-connectivity",
    title: "Odalbakra Guwahati Site & Landmarks",
    category: "location",
    text: [
      `Site Address: ${cms.brand.site_address}.`,
      `Connectivity: ${siteData.projects.shree_tower.location.connectivity} (${siteData.projects.shree_tower.location.distance_from_dispur}).`,
      `Corporate Office: ${cms.brand.office_address}. Phone: ${cms.brand.phone_primary}, ${cms.brand.phone_secondary}. Email: ${cms.brand.email}.`,
    ].join(" "),
  });

  docs.push({
    id: "vec-floors-availability",
    title: "Live Wing Floor Availability (Block A & Block B)",
    category: "inventory",
    text: [
      `Block A (${BLOCK_CONFIG["Block A"].subtitle}): ${(["1", "2", "3", "4", "5", "6"] as const).map((f) => `Floor ${f} ${cms.floorAvailability?.["Block A"]?.[f] || "Available"}`).join(", ")}.`,
      `Block B (${BLOCK_CONFIG["Block B"].subtitle}): ${(["1", "2", "3", "4", "5", "6"] as const).map((f) => `Floor ${f} ${cms.floorAvailability?.["Block B"]?.[f] || "Available"}`).join(", ")}.`,
    ].join(" "),
  });

  for (const unit of SHREE_TOWER_UNITS) {
    const rooms = unit.rooms.map((r) => `${r.name} (${r.dimensionsM})`).join(", ");
    docs.push({
      id: `vec-unit-${unit.id}`,
      title: `${unit.block} · ${unit.shortCode} · ${unit.bhk} (${unit.sbuaSqFt} sq ft)`,
      category: "units",
      text: `${unit.block} ${unit.shortCode} ${unit.bhk} SBUA ${unit.sbuaSqFt} sq ft facing ${unit.facing} with ${unit.balconiesCount} balconies. Tag: ${unit.tag}. ${unit.description} Rooms: ${rooms}.`,
    });
  }

  docs.push({
    id: "vec-amenities",
    title: "Indoor & Society Amenities (Ganesh Mandir & Rooftop Garden)",
    category: "amenities",
    text: `Indoor amenities: ${cms.shree_tower.amenities_indoor.join(", ")}. Society & courtyard amenities: ${cms.shree_tower.amenities_society.join(", ")}.`,
  });

  docs.push({
    id: "vec-emi-finance",
    title: "Home Loan EMI & Assam Stamp Duty Schedule",
    category: "finance",
    text: `Indicative rate reference ₹${cms.emiConfig?.defaultRatePerSqFt ?? 4800}/sq ft, benchmark interest ${cms.emiConfig?.defaultInterestRate ?? 8.65}% p.a., default tenure ${cms.emiConfig?.defaultTenureYears ?? 20} years, Assam Stamp Duty ~${cms.emiConfig?.stampDutyPct ?? 6}% + Registration ${cms.emiConfig?.registrationFeePct ?? 1}%.`,
  });

  docs.push({
    id: "vec-dpdp-privacy",
    title: "DPDP Act 2023 Consent & Data Privacy",
    category: "dpdp",
    text: `${cms.pages.privacyIntro} Rights portal at /privacy-rights supports access, correction, erasure, consent withdrawal, and grievance ticketing within 48 business hours. Explicit consent required before capturing phone or email.`,
  });

  (cms.faqs || []).forEach((faq, idx) => {
    docs.push({
      id: `vec-faq-${idx}`,
      title: faq.question,
      category: "faq",
      text: `Q: ${faq.question} A: ${faq.answer}`,
    });
  });

  OFFLINE_COMMON_QA_BANK.forEach((qa) => {
    docs.push({
      id: `vec-curated-${qa.id}`,
      title: qa.question,
      category: qa.category,
      text: `Q: ${qa.question} A: ${qa.answer(cms)}`,
    });
  });

  if (cms.automationTemplates?.aiKnowledgeBaseNotes?.trim()) {
    docs.push({
      id: "vec-cms-custom-notes",
      title: "Live Superadmin KB Brief",
      category: "cms-notes",
      text: cms.automationTemplates.aiKnowledgeBaseNotes.trim().slice(0, 1200),
    });
  }

  return docs;
}

/**
 * Retrieves top-K cosine-similar verified documents using dense hashed vectors + exact keyword boost.
 */
export function retrieveVectorContext(
  query: string,
  cms: CmsState,
  topK = 5
): { docs: RetrievedVectorDoc[]; topScore: number; formattedContext: string } {
  const corpus = buildVerifiedVectorCorpus(cms);
  const qVec = embedTextVector(query);
  const qTerms = new Set(
    query
      .toLowerCase()
      .split(/\W+/)
      .filter((t) => t.length >= 3)
  );

  const scored: RetrievedVectorDoc[] = corpus.map((doc) => {
    const dVec = embedTextVector(`${doc.title} ${doc.text}`);
    const vecSim = cosineSimilarity(qVec, dVec);
    let lexicalHits = 0;
    const lowerText = `${doc.title} ${doc.text}`.toLowerCase();
    qTerms.forEach((term) => {
      if (lowerText.includes(term)) lexicalHits++;
    });
    const lexicalBoost = Math.min(0.35, lexicalHits * 0.08);
    const totalScore = Number((vecSim + lexicalBoost).toFixed(4));
    return { ...doc, score: totalScore };
  });

  scored.sort((a, b) => b.score - a.score);
  const topDocs = scored.slice(0, topK);
  const formattedContext = topDocs
    .map((d) => `[${d.id} | sim=${d.score}] ${d.title}: ${d.text}`)
    .join("\n");

  return {
    docs: topDocs,
    topScore: topDocs[0]?.score ?? 0,
    formattedContext,
  };
}
