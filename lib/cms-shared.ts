import { siteData } from "@/lib/data";
import { SHREE_TOWER_UNITS, type UnitSpec3D } from "@/lib/shreeTower3DData";

export function mergeUnitsWithCms(
  baseUnits: ReadonlyArray<UnitSpec3D>,
  cmsUnits?: ReadonlyArray<CmsUnitOverride>
): Array<UnitSpec3D & { availability: UnitAvailabilityStatus }> {
  const byId = new Map<string, CmsUnitOverride>();
  if (Array.isArray(cmsUnits)) {
    for (const u of cmsUnits) {
      if (u && typeof u.id === "string") byId.set(u.id, u);
    }
  }
  return baseUnits.map((u) => {
    const ov = byId.get(u.id);
    if (!ov) {
      return {
        ...u,
        availability: u.tag.toLowerCase().includes("flagship") ? "Limited" : "Available",
      };
    }
    return {
      ...u,
      tag: ov.tag || u.tag,
      description: ov.description || u.description,
      availability: ov.availability || "Available",
    };
  });
}

export type UnitAvailabilityStatus = "Available" | "Limited" | "Reserved";
export type FloorNumberKey = "1" | "2" | "3" | "4" | "5" | "6";

export interface CmsUnitOverride {
  id: string;
  bhk: "2 BHK" | "3 BHK";
  sbuaSqFt: number;
  facing: string;
  tag: string;
  description: string;
  availability: UnitAvailabilityStatus;
}

export interface CmsProjectGalleryItem {
  url: string;
  alt: string;
}

export interface CmsProjectItem {
  id: string;
  name: string;
  location: string;
  reraNo: string;
  statusBadge: string;
  configurations: string;
  architecture: string;
  overview: string;
  ctaLabel: string;
  isFlagship?: boolean;
  gallery: CmsProjectGalleryItem[];
}

export interface CmsPolicySection {
  heading: string;
  body: string;
}

export interface CmsBankPreset {
  bankName: string;
  ratePct: number;
  processingNote: string;
}

export interface CmsGalleryItem {
  id: string;
  title: string;
  subtitle: string;
  category: "exterior" | "campus" | "floorplans" | "interiors";
  src: string;
}

export interface CmsTeamMember {
  name: string;
  role: string;
  photoUrl: string;
  focus: string;
}

export interface CmsState {
  version: number;
  updatedAt: string;
  brand: {
    company_name: string;
    tagline: string;
    subtitle: string;
    phone_primary: string;
    phone_secondary: string;
    phone_display: string;
    email: string;
    whatsapp: string;
    instagram: string;
    facebook: string;
    office_address: string;
    site_address: string;
    rera_registration: string;
    rera_status: string;
    logo_url: string;
    favicon_url: string;
    share_banner_url: string;
    grievance_officer_name: string;
    grievance_officer_email: string;
    grievance_response_sla: string;
  };
  hero: {
    eyebrow: string;
    headline: string;
    subheadline: string;
    cta_primary: string;
    cta_secondary: string;
  };
  shree_tower: {
    overview: string;
    possession_note: string;
    amenities_indoor: string[];
    amenities_society: string[];
  };
  floorAvailability: {
    "Block A": Record<FloorNumberKey, UnitAvailabilityStatus>;
    "Block B": Record<FloorNumberKey, UnitAvailabilityStatus>;
  };
  units: CmsUnitOverride[];
  projectsList: CmsProjectItem[];
  bookingConfig: {
    timeSlots: string[];
    showTimeSlots: boolean;
    showDepartmentSelector: boolean;
    showWhatsappDirect: boolean;
    contactIntro: string;
    confirmationHeadline: string;
  };
  pages: {
    aboutSubtitle: string;
    aboutMission: string;
    aboutVision: string;
    privacyIntro: string;
    privacySections: CmsPolicySection[];
    termsIntro: string;
    termsSections: CmsPolicySection[];
    reraIntro: string;
    reraSections: CmsPolicySection[];
  };
  imageAlts: Record<string, string>;
  faqs: Array<{ question: string; answer: string }>;
  blog_meta: Array<{ slug: string; title: string; summary: string; category: string }>;
  testimonials: Array<{ name: string; role: string; quote: string }>;
  seo: {
    meta_title: string;
    meta_description: string;
    llms_summary: string;
  };
  emiConfig: {
    pageEyebrow: string;
    pageTitle: string;
    pageSubtitle: string;
    defaultRatePerSqFt: number;
    minRatePerSqFt: number;
    maxRatePerSqFt: number;
    defaultDownPaymentPct: number;
    defaultInterestRate: number;
    defaultTenureYears: number;
    stampDutyPct: number;
    registrationFeePct: number;
    disclaimerText: string;
    bankPresets: CmsBankPreset[];
  };
  reraConfig: {
    authorityName: string;
    authorityUrl: string;
    escrowBankNote: string;
    carpetAreaNote: string;
    structuralWarrantyYears: number;
  };
  legalExtra: {
    cookiesTitle: string;
    cookiesSubtitle: string;
    cookiesStrictNote: string;
    cookiesAdminNote: string;
    privacyRightsIntro: string;
  };
  teamConfig: {
    leadershipMembers: CmsTeamMember[];
    testimonialsHeading: string;
  };
  galleryItems: CmsGalleryItem[];
  featureVisibility: {
    showEmiCalculator: boolean;
    showProcedural3DStudio: boolean;
    showReraLedger: boolean;
    showGallery360: boolean;
    showBlogJournal: boolean;
    showScheduleVisitCta: boolean;
    showWhatsAppFab: boolean;
  };
  procedural3D: {
    enabled: boolean;
    defaultStage: number;
    autoRotate: boolean;
    wireframeOverlay: boolean;
    nightWindowGlow: boolean;
  };
  automationTemplates: {
    whatsappReplyTemplate: string;
    instagramAutoReply: string;
    aiQualificationPrompt: string;
    aiKnowledgeBaseNotes: string;
    visitReminderHoursBefore: number;
  };
}

function normalizeTeamPhotoUrl(raw?: string): string {
  return (raw || "")
    .replace(/^\/assets\/\.\/public/, "")
    .replace(/^\.\/public/, "")
    .replace("/assets/team/hajari-sah-200x200.jpeg", "/assets/team/hajari-shah-hd.webp")
    .replace("/assets/team/hajari-sah-200x200.webp", "/assets/team/hajari-shah-hd.webp")
    .replace("/assets/team/subhash-shah-200x200.jpeg", "/assets/team/subhash-shah-hd.webp")
    .replace("/assets/team/subhash-shah-200x200.webp", "/assets/team/subhash-shah-hd.webp")
    .replace("/assets/team/rajesh-saha-200x200.jpeg", "/assets/team/rajesh-saha-hd.webp")
    .replace("/assets/team/rajesh-saha-200x200.webp", "/assets/team/rajesh-saha-hd.webp");
}

function defaultFloorStatuses(): Record<FloorNumberKey, UnitAvailabilityStatus> {
  return {
    "1": "Available",
    "2": "Available",
    "3": "Available",
    "4": "Available",
    "5": "Limited",
    "6": "Limited",
  };
}

export function getDefaultCmsState(): CmsState {
  const { brand, projects, faqs, blog_posts, testimonials } = siteData;
  const st = projects.shree_tower;

  return {
    version: 1,
    updatedAt: new Date(0).toISOString(),
    brand: {
      company_name: brand.company_name,
      tagline: brand.tagline,
      subtitle: brand.subtitle,
      phone_primary: brand.contact.phone_primary,
      phone_secondary: brand.contact.phone_secondary,
      phone_display: brand.contact.phone_display,
      email: brand.contact.email,
      whatsapp: brand.social_links.whatsapp,
      instagram: brand.social_links.instagram,
      facebook: brand.social_links.facebook,
      office_address: brand.contact.address.full_address,
      site_address: st.location.full_address,
      rera_registration: brand.rera_registration,
      rera_status: brand.rera_status,
      logo_url: "/assets/branding/logo.png",
      favicon_url: "/assets/branding/favicon.png",
      share_banner_url: "/assets/og-shree-tower.jpg",
      grievance_officer_name: "Subash Shah (MD, Data Protection Officer (DPO) & Grievance Officer)",
      grievance_officer_email: brand.contact.email,
      grievance_response_sla: "Within 48 business hours under DPDP Act 2023",
    },
    hero: {
      eyebrow: `Odalbakra, Guwahati · ${brand.rera_registration}`,
      headline: "Shree Tower",
      subheadline:
        "Hover over a tower to preview floors, or click to view details.",
      cta_primary: "Schedule Site Visit",
      cta_secondary: "3D View",
    },
    shree_tower: {
      overview: st.overview,
      possession_note:
        "Under-construction twin residential wings with active stilt parking & Seismic Zone V RCC supervision.",
      amenities_indoor: [...st.amenities.indoor],
      amenities_society: [...st.amenities.society],
    },
    floorAvailability: {
      "Block A": defaultFloorStatuses(),
      "Block B": defaultFloorStatuses(),
    },
    units: SHREE_TOWER_UNITS.map((u) => ({
      id: u.id,
      bhk: u.bhk,
      sbuaSqFt: u.sbuaSqFt,
      facing: u.facing,
      tag: u.tag,
      description: u.description,
      availability: u.tag.toLowerCase().includes("flagship") ? "Limited" : "Available",
    })),
    projectsList: [
      {
        id: "shree-tower",
        name: st.name,
        location: `${st.location.area}, ${st.location.city}`,
        reraNo: st.rera_no,
        statusBadge: "Ongoing · 92 Units",
        configurations: "2 & 3 BHK Apartments",
        architecture: "Dual-Wing G+6 · Stilt + Rooftop",
        overview: st.overview,
        ctaLabel: "Launch 3D Configurator",
        isFlagship: true,
        gallery: [
          {
            url: "/assets/projects/shree-tower.webp",
            alt: "Shree Tower Guwahati twin residential elevation",
          },
          {
            url: "/assets/projects/aeirial-view.webp",
            alt: "Shree Tower aerial podium and Ganesh Mandir view",
          },
          {
            url: "/assets/projects/terrace-garden.webp",
            alt: "Shree Tower landscaped podium and courtyard terrace garden",
          },
          {
            url: "/assets/projects/entrance-gate.webp",
            alt: "Shree Tower signature entrance canopy in Odalbakra",
          },
        ],
      },
    ],
    bookingConfig: {
      timeSlots: [
        "Morning (10 AM - 12 PM)",
        "Midday (12 PM - 3 PM)",
        "Afternoon (3 PM - 5 PM)",
        "Twilight (6 PM - 8 PM)",
      ],
      showTimeSlots: true,
      showDepartmentSelector: true,
      showWhatsappDirect: true,
      contactIntro:
        "Reach our Arindam Building office on Lokhra Road for verified floor availability, payment slabs, or a guided tour of Shree Tower at Chandra Path, Odalbakra.",
      confirmationHeadline: "Visit Request Received",
    },
    pages: {
      aboutSubtitle: `${brand.tagline}. Based on Lokhra Road in Guwahati, we build residential apartments defined by honest paperwork, seismic-safe RCC engineering, and direct customer transparency.`,
      aboutMission: brand.mission,
      aboutVision: brand.vision,
      privacyIntro:
        "We collect personal contact details (Name, Mobile Number, Email, Unit Preference, and Visit Slot) strictly with your explicit consent under India's Digital Personal Data Protection Act, 2023 (DPDP Act) to coordinate requested site visits and price quotes.",
      privacySections: [
        {
          heading: "1. Lawful Basis & Specific Purpose of Processing (DPDP Act S.4–6)",
          body: "Your personal data (Name, Mobile Number, Email, Unit Preference, and Visit Slot) is processed strictly on the basis of your free, specific, informed, and unambiguous consent under Section 6 of the DPDP Act, 2023. The lawful purpose is limited solely to answering pricing, floor availability, RERA documentation, or technical support requests from Rashi Real Estate Sales and Compliance Desks. We never sell, rent, or syndicate buyer numbers to third-party brokers or ad networks.",
        },
        {
          heading: "2. Children's Data & Verifiable Parental Consent (DPDP Act S.9 & Rule 10)",
          body: "Real estate booking, loan estimation, and inquiry submissions are strictly intended for individuals aged 18 years and above. Under Section 9 of the DPDP Act, 2023 and Rule 10 of DPDP Rules 2025, Rashi Real Estate does not knowingly process personal data of minors under 18 without verifiable parental or lawful guardian consent, and enforces zero behavioral tracking or targeted advertising on minors.",
        },
        {
          heading: "3. Data Retention Period & Erasure Schedule (Rule 8)",
          body: "Prospective inquiry and site-visit scheduling records are retained for a maximum operational window of 12 months from last active communication unless an apartment allotment agreement or Assam RERA statutory accounting schedule requires longer preservation. Mandatory consent receipts and security audit logs are preserved for the statutory 1-year baseline under DPDP Rules 2025 Rule 8 before automated anonymization or deletion.",
        },
        {
          heading: "4. Cross-Border Data Transfer & Processor Safeguards (DPDP Act S.16)",
          body: "Buyer contact records and RERA documents are stored on encrypted HTTPS/TLS 1.3 infrastructure with zero third-party ad-tech or behavioral analytics processors. Where cloud hosting, transactional email delivery, or edge caching providers process encrypted payloads across jurisdictions not restricted by Central Government notification under Section 16 of the DPDP Act, 2023, equivalent encryption (TLS 1.3 + AES-256-GCM) and strict data-processing restrictions apply.",
        },
        {
          heading: "5. Data Principal Rights, 72-Hour Breach Notice & DPBI Appeal (Rules 3, 6, 7 & 14)",
          body: "Under DPDP Act Sections 11–14 and DPDP Rules 2025 Rules 3 & 14, you may access, correct, update, erase, or withdraw consent anytime via /privacy-rights, our Consent Manager, or Data Protection Officer (DPO) Subash Shah (info@rashirealestate.com) within a 48-hour target SLA (well inside the 90-day statutory cap), with right to escalate to the Data Protection Board of India (DPBI). Any personal data breach is reported to affected individuals and DPBI within 72 hours alongside CERT-In protocols (Rule 7).",
        },
      ],
      termsIntro:
        "By accessing this website operated by Rashi Real Estate (Arindam Building, Lokhra Road, Guwahati), you agree to these buyer informational terms and our Privacy Policy.",
      termsSections: [
        {
          heading: "1. Architectural Visuals & Agreement Precedence",
          body: "Interactive 3D exterior views, cutaway floor plans, lighting sliders, and virtual room walkthroughs are visual aids for comprehension. All final allotment specifications, RERA Carpet Area measurements, and payment milestones are governed solely by the executed Agreement for Sale registered under Assam RERA.",
        },
        {
          heading: "2. Availability & Jurisdiction",
          body: "Displayed floor and unit availability badges reflect current sales desk status and are confirmed at the corporate office. All disputes are subject to Assam RERA and competent courts in Guwahati.",
        },
      ],
      reraIntro:
        "Shree Tower is developed by Rashi Real Estate under Assam RERA Registration RERAA KM 183 OF 2023-2024. Buyers are invited to inspect sanctioned plans and clearances at our Lokhra Road office or rera.assam.gov.in.",
      reraSections: [
        {
          heading: "1. RERA Carpet Area vs Super Built-Up Area (SBUA)",
          body: "All formal allotments are governed by RERA Carpet Area under Section 2(k) of the RERA Act, 2016. Super Built-Up Area (SBUA) figures aid comparative configuration review alongside exact metric room dimensions.",
        },
        {
          heading: "2. Virtual Visualization Scope",
          body: "Decorative furniture, interior coves, and vegetation shown in 3D modes represent design concepts and do not form part of standard unfurnished specifications unless specified in the Agreement for Sale.",
        },
      ],
    },
    imageAlts: {
      brand_logo: "Rashi Real Estate official corporate emblem",
      hero_day:
        "Shree Tower twin Block A and Block B exterior daytime facade at Odalbakra, Guwahati",
      hero_night:
        "Shree Tower twin Block A and Block B twilight illumination view at Odalbakra, Guwahati",
      hero_aerial:
        "Shree Tower aerial courtyard view featuring podium gazebo, Ganesh Mandir, and Odalbakra road",
      block_a_2d:
        "Shree Tower Block A official CAD 2D floor plan covering Units A through H",
      block_a_3d:
        "Shree Tower Block A 3D isometric cutaway floor plan of furnished 2 BHK and 3 BHK apartments",
      block_b_2d:
        "Shree Tower Block B official CAD 2D floor plan covering Units I through N",
      block_b_3d:
        "Shree Tower Block B 3D isometric cutaway floor plan of spacious 3 BHK residences",
      terrace_garden:
        "Shree Tower rooftop terrace garden with landscaped seating lounge in Guwahati",
      entrance_gate:
        "Shree Tower sculpted entrance gate canopy with landscaped avenue driveway in Odalbakra",
      about_showcase:
        "Rashi Real Estate architectural quality and RERA approved construction in Guwahati, Assam",
    },
    faqs: faqs.map((f) => ({ question: f.question, answer: f.answer })),
    blog_meta: blog_posts.map((b) => ({
      slug: b.slug,
      title: b.title,
      summary: b.summary,
      category: b.category,
    })),
    testimonials: testimonials.map((t) => ({
      name: t.author,
      role: t.project,
      quote: t.review,
    })),
    seo: {
      meta_title: `${brand.company_name} | Shree Tower Residences, Guwahati`,
      meta_description:
        "RERA Approved 2 & 3 BHK luxury residences across Block A & B at Shree Tower, Odalbakra, Guwahati (5 km from Dispur). Interactive 3D walkthroughs & floor plans.",
      llms_summary:
        "Rashi Real Estate develops Shree Tower in Odalbakra, Guwahati (Assam RERA RERAA KM 183 OF 2023-2024): Block A (56 units, 2 BHK 1,031–1,045 sq ft & 3 BHK 1,005 sq ft) and Block B (36 units, 2 & 3 BHK 1,071–1,414 sq ft) just 5 km from Dispur.",
    },
    emiConfig: {
      pageEyebrow: "Financial Planning Tool",
      pageTitle: "Home Loan EMI Estimator",
      pageSubtitle:
        "Estimate monthly bank EMIs, Assam registration charges, and down payment splits across Block A & Block B apartment configurations.",
      defaultRatePerSqFt: 4800,
      minRatePerSqFt: 3800,
      maxRatePerSqFt: 7500,
      defaultDownPaymentPct: 20,
      defaultInterestRate: 8.65,
      defaultTenureYears: 20,
      stampDutyPct: 6,
      registrationFeePct: 1,
      disclaimerText:
        "Rates and monthly installments shown here are indicative planning figures only and do not represent a formal offer of allotment or bank sanction. Stamp duty, Assam registration charges, GST (as applicable), and exact unit pricing are issued in writing by Rashi Real Estate Sales Desk.",
      bankPresets: [
        { bankName: "SBI Home Loans", ratePct: 8.5, processingNote: "Approved PSU project slab" },
        { bankName: "HDFC Bank", ratePct: 8.7, processingNote: "Flexible step-up EMI option" },
        { bankName: "ICICI Bank", ratePct: 8.75, processingNote: "Digital sanction within 72 hrs" },
      ],
    },
    reraConfig: {
      authorityName: "Assam Real Estate Regulatory Authority (RERA)",
      authorityUrl: "https://rera.assam.gov.in/",
      escrowBankNote:
        "Project collections and construction milestones are maintained in compliance with Section 4(2)(l)(D) separate project account rules under Assam RERA.",
      carpetAreaNote:
        "Formal Agreement for Sale values use RERA Carpet Area under Section 2(k); Super Built-Up Area (SBUA) is shown alongside metric room dimensions for layout clarity.",
      structuralWarrantyYears: 5,
    },
    legalExtra: {
      cookiesTitle: "Cookie & Session Storage Notice",
      cookiesSubtitle: `Zero third-party ad tracking cookies. ${brand.company_name} uses strictly necessary functional storage.`,
      cookiesStrictNote:
        "When you accept our privacy notice or explore the interactive 3D viewer, only local functional consent and preloader state are saved in your browser.",
      cookiesAdminNote:
        "Staff signing into the restricted Superadmin portal receive HttpOnly, SameSite=Lax HMAC-SHA256 cookies. Public homebuyers never receive administrative or cross-site ad cookies.",
      privacyRightsIntro:
        "Submit a verified access, correction, erasure, or consent-withdrawal request under India's Digital Personal Data Protection Act, 2023 (DPDP Act).",
    },
    teamConfig: {
      leadershipMembers: siteData.team.map((m) => ({
        name: m.name,
        role: m.role,
        photoUrl: normalizeTeamPhotoUrl(m.photo_local),
        focus: "Assam RERA Governance & Guwahati Residential Delivery",
      })),
      testimonialsHeading: "Shree Tower Resident Testimonials",
    },
    galleryItems: [
      {
        id: "sides-day",
        title: "Twin-Wing Architectural Elevation",
        subtitle: "Block A & Block B Front Perspective",
        category: "exterior",
        src: "/assets/reel/shree-tower-sides-day.webp",
      },
      {
        id: "sides-night",
        title: "Twilight Blue-Hour Elevation",
        subtitle: "Warm Interior & Balcony Glow",
        category: "exterior",
        src: "/assets/reel/shree-tower-sides-night.webp",
      },
      {
        id: "aerial-day",
        title: "Aerial Site Masterplan",
        subtitle: "Dual Wing Configuration & Courtyard",
        category: "exterior",
        src: "/assets/projects/aeirial-view.webp",
      },
      {
        id: "front-lit",
        title: "Front Evening Facade",
        subtitle: "Classical Pediments & Ribbed Piers",
        category: "exterior",
        src: "/assets/reel/shree-tower-front-lit.webp",
      },
      {
        id: "terrace-garden",
        title: "Rooftop Landscaped Terrace",
        subtitle: "Crisscross Walkways & Sky Pergola",
        category: "campus",
        src: "/assets/projects/terrace-garden.webp",
      },
      {
        id: "entrance-gate",
        title: "Main Campus Security Portal",
        subtitle: "Chandra Path Odalbakra Entry",
        category: "campus",
        src: "/assets/projects/entrance-gate.webp",
      },
      {
        id: "courtyard-fountain",
        title: "Central Courtyard & Fountain Deck",
        subtitle: "Landscaped Drop-off Plaza",
        category: "campus",
        src: "/assets/pano/pano-courtyard.webp",
      },
      {
        id: "block-a-2d",
        title: "Block A Typical Floor CAD",
        subtitle: "Units A–H · 8 Apartments per Level",
        category: "floorplans",
        src: "/assets/projects/block-a-floor-plan.webp",
      },
      {
        id: "block-b-2d",
        title: "Block B Typical Floor CAD",
        subtitle: "Units I–N · 6 Apartments per Level",
        category: "floorplans",
        src: "/assets/projects/block-b-floor-plan.webp",
      },
    ],
    featureVisibility: {
      showEmiCalculator: true,
      showProcedural3DStudio: true,
      showReraLedger: true,
      showGallery360: true,
      showBlogJournal: true,
      showScheduleVisitCta: true,
      showWhatsAppFab: true,
    },
    procedural3D: {
      enabled: true,
      defaultStage: 8,
      autoRotate: false,
      wireframeOverlay: false,
      nightWindowGlow: true,
    },
    automationTemplates: {
      whatsappReplyTemplate:
        "Namaste {{name}}, thank you for enquiring about {{unit}} at Shree Tower (Odalbakra, Guwahati). Your site visit slot is requested for {{date}} ({{slot}}). Reply YES to receive our RERA brochure & exact location pin.",
      instagramAutoReply:
        "Thank you for messaging Rashi Real Estate! Explore Shree Tower 2 & 3 BHK RERA-approved homes in Odalbakra in live 3D or book a private site tour with our Lokhra Road sales desk.",
      aiQualificationPrompt:
        "You are Rashi Real Estate's buyer desk assistant in Guwahati. Extract preferred unit (2 BHK vs 3 BHK), wing (Block A vs Block B), estimated budget, visit date preference, and home-loan need. Respond concisely with verified Assam RERA facts (RERAA KM 183 OF 2023-2024).",
      aiKnowledgeBaseNotes:
        "Shree Tower sits on Chandra Path, Odalbakra, 5 km from Dispur Capital Complex. Block A has 56 flats (Units A–H, 1,005–1,045 sq ft); Block B has 36 flats (Units I–N, 1,071–1,414 sq ft). Seismic Zone V RCC frame, twin lifts per block, rooftop terrace, Ganesh Mandir courtyard.",
      visitReminderHoursBefore: 4,
    },
  };
}

const UNSAFE_JSON_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function sanitizeJsonStructure<T>(val: T, depth = 0): T {
  if (depth > 16 || val === null || typeof val !== "object") return val;
  if (Array.isArray(val)) {
    return val.map((item) => sanitizeJsonStructure(item, depth + 1)) as unknown as T;
  }
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    if (!UNSAFE_JSON_KEYS.has(k)) {
      clean[k] = sanitizeJsonStructure(v, depth + 1);
    }
  }
  return clean as T;
}

export function mergeCmsState(rawPartial: Partial<CmsState> | null | undefined): CmsState {
  const base = getDefaultCmsState();
  if (!rawPartial || typeof rawPartial !== "object") return base;
  const partial = sanitizeJsonStructure(rawPartial);

  const sanitizeTagline = (s?: string) =>
    (s || "").replace(
      /A Visionary Real Estate in North Eastern India/gi,
      "A Visionary Real Estate Developer in North Eastern India"
    );

  const sanitizedBrand = {
    ...base.brand,
    ...(partial.brand || {}),
    tagline: sanitizeTagline((partial.brand?.tagline) ?? base.brand.tagline),
    grievance_officer_name:
      partial.brand?.grievance_officer_name === "Subash Shah (MD & Compliance Officer)" ||
      !partial.brand?.grievance_officer_name
        ? base.brand.grievance_officer_name
        : partial.brand.grievance_officer_name,
  };

  const rawHero = { ...base.hero, ...(partial.hero || {}) };
  if (rawHero.subheadline === "Point at either tower to illuminate its floor lights · Click any storey to focus.") {
    rawHero.subheadline = base.hero.subheadline;
  }

  return {
    version: typeof partial.version === "number" ? partial.version : base.version,
    updatedAt: partial.updatedAt || base.updatedAt,
    brand: sanitizedBrand,
    hero: rawHero,
    shree_tower: {
      overview: partial.shree_tower?.overview ?? base.shree_tower.overview,
      possession_note:
        partial.shree_tower?.possession_note ?? base.shree_tower.possession_note,
      amenities_indoor: Array.isArray(partial.shree_tower?.amenities_indoor)
        ? partial.shree_tower.amenities_indoor
        : base.shree_tower.amenities_indoor,
      amenities_society: Array.isArray(partial.shree_tower?.amenities_society)
        ? partial.shree_tower.amenities_society
        : base.shree_tower.amenities_society,
    },
    floorAvailability: {
      "Block A": {
        ...base.floorAvailability["Block A"],
        ...(partial.floorAvailability?.["Block A"] || {}),
      },
      "Block B": {
        ...base.floorAvailability["Block B"],
        ...(partial.floorAvailability?.["Block B"] || {}),
      },
    },
    units:
      Array.isArray(partial.units) && partial.units.length > 0
        ? base.units.map((u) => {
            const ov = partial.units?.find((x) => x.id === u.id);
            return ov ? { ...u, ...ov } : u;
          })
        : base.units,
    projectsList:
      Array.isArray(partial.projectsList) && partial.projectsList.length > 0
        ? partial.projectsList
        : base.projectsList,
    bookingConfig: {
      ...base.bookingConfig,
      ...(partial.bookingConfig || {}),
      timeSlots:
        Array.isArray(partial.bookingConfig?.timeSlots) &&
        partial.bookingConfig.timeSlots.length > 0
          ? partial.bookingConfig.timeSlots
          : base.bookingConfig.timeSlots,
    },
    pages: {
      ...base.pages,
      ...(partial.pages || {}),
      aboutSubtitle: sanitizeTagline(partial.pages?.aboutSubtitle ?? base.pages.aboutSubtitle),
      privacySections:
        Array.isArray(partial.pages?.privacySections) &&
        partial.pages.privacySections.length > 0
          ? partial.pages.privacySections
          : base.pages.privacySections,
      termsSections:
        Array.isArray(partial.pages?.termsSections) &&
        partial.pages.termsSections.length > 0
          ? partial.pages.termsSections
          : base.pages.termsSections,
      reraSections:
        Array.isArray(partial.pages?.reraSections) &&
        partial.pages.reraSections.length > 0
          ? partial.pages.reraSections
          : base.pages.reraSections,
    },
    imageAlts: { ...base.imageAlts, ...(partial.imageAlts || {}) },
    faqs:
      Array.isArray(partial.faqs) && partial.faqs.length > 0
        ? partial.faqs
        : base.faqs,
    blog_meta:
      Array.isArray(partial.blog_meta) && partial.blog_meta.length > 0
        ? partial.blog_meta.map((b) => ({
            ...b,
            title: (b.title || "").replace(/`/g, ""),
            summary: (b.summary || "").replace(/`/g, ""),
          }))
        : base.blog_meta,
    testimonials:
      Array.isArray(partial.testimonials) && partial.testimonials.length > 0
        ? partial.testimonials
        : base.testimonials,
    seo: { ...base.seo, ...(partial.seo || {}) },
    emiConfig: {
      ...base.emiConfig,
      ...(partial.emiConfig || {}),
      bankPresets:
        Array.isArray(partial.emiConfig?.bankPresets) &&
        partial.emiConfig.bankPresets.length > 0
          ? partial.emiConfig.bankPresets
          : base.emiConfig.bankPresets,
    },
    reraConfig: { ...base.reraConfig, ...(partial.reraConfig || {}) },
    legalExtra: { ...base.legalExtra, ...(partial.legalExtra || {}) },
    teamConfig: {
      ...base.teamConfig,
      ...(partial.teamConfig || {}),
      leadershipMembers:
        Array.isArray(partial.teamConfig?.leadershipMembers) &&
        partial.teamConfig.leadershipMembers.length > 0
          ? partial.teamConfig.leadershipMembers.map((m) => ({
              ...m,
              photoUrl: normalizeTeamPhotoUrl(m.photoUrl),
            }))
          : base.teamConfig.leadershipMembers,
    },
    galleryItems:
      Array.isArray(partial.galleryItems) && partial.galleryItems.length > 0
        ? partial.galleryItems.map((item) => ({
            ...item,
            src: (item.src || "")
              .replace("/assets/floorplans/block-a-2d.webp", "/assets/projects/block-a-floor-plan.webp")
              .replace("/assets/floorplans/block-b-2d.webp", "/assets/projects/block-b-floor-plan.webp"),
          }))
        : base.galleryItems,
    featureVisibility: {
      ...base.featureVisibility,
      ...(partial.featureVisibility || {}),
    },
    procedural3D: {
      ...base.procedural3D,
      ...(partial.procedural3D || {}),
    },
    automationTemplates: {
      ...base.automationTemplates,
      ...(partial.automationTemplates || {}),
    },
  };
}
