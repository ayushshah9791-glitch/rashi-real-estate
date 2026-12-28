import { getAssetUrl, siteData, type BlogPost } from "@/lib/data";

export function toUrlSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export interface DirectorProfile {
  slug: string;
  name: string;
  role: string;
  photoSrc: string;
  portfolioSummary: string;
  responsibilities: string[];
  directContactEmail: string;
  officeAddress: string;
}

const DIRECTOR_DETAILS: Record<
  string,
  { portfolioSummary: string; responsibilities: string[] }
> = {
  "hajari-shah": {
    portfolioSummary:
      "Chief Executive Officer guiding residential quality benchmarks, land diligence, and architectural vision across Rashi Real Estate developments in Guwahati.",
    responsibilities: [
      "Overall corporate governance, land acquisition diligence, and builder credibility across Assam",
      "Structural quality supervision with Seismic Zone V RCC engineering compliance",
      "Strategic project execution and transparent handover milestones at Shree Tower, Odalbakra",
    ],
  },
  "subash-shah": {
    portfolioSummary:
      "Managing Director, CFO & Statutory Compliance Officer overseeing Assam RERA reporting, buyer escrow clarity, and India DPDP Act 2023 Data Principal grievances.",
    responsibilities: [
      "Assam RERA compliance monitoring (RERAA KM 183 OF 2023-2024) and statutory quarterly disclosures",
      "Designated Grievance Officer for privacy, access, correction & erasure requests (48-hour SLA)",
      "Financial transparency, bank loan tie-ups, and RERA Section 4 escrow discipline",
    ],
  },
  "rajesh-saha": {
    portfolioSummary:
      "Chief Operating Officer directing day-to-day site operations at Odalbakra, vendor quality audits, and guided buyer site visits across Block A and Block B.",
    responsibilities: [
      "On-site civil execution, material testing, and twin-wing G+6 construction coordination",
      "Buyer site-visit coordination, flat walkthrough scheduling, and handover readiness",
      "Vendor quality assurance for vitrified flooring, twin passenger lifts, and courtyard amenities",
    ],
  },
};

export const DIRECTOR_PROFILES: DirectorProfile[] = siteData.team.map((member) => {
  const slug = toUrlSlug(member.name);
  const extra = DIRECTOR_DETAILS[slug] || {
    portfolioSummary: `${member.role} at ${siteData.brand.company_name}, Guwahati.`,
    responsibilities: [
      `Overseeing ${member.role} responsibilities for Shree Tower in Odalbakra, Guwahati.`,
    ],
  };
  return {
    slug,
    name: member.name,
    role: member.role,
    photoSrc: getAssetUrl(member.photo_local),
    portfolioSummary: extra.portfolioSummary,
    responsibilities: extra.responsibilities,
    directContactEmail: siteData.brand.contact.email,
    officeAddress: siteData.brand.contact.address.full_address,
  };
});

export const directorProfileBySlug = new Map<string, DirectorProfile>(
  DIRECTOR_PROFILES.map((d) => [d.slug, d])
);
const subashAlias = directorProfileBySlug.get("subash-shah");
if (subashAlias && !directorProfileBySlug.has("subhash-shah")) {
  directorProfileBySlug.set("subhash-shah", subashAlias);
}

export interface HomeownerStory {
  slug: string;
  author: string;
  project: string;
  review: string;
  locationNote: string;
}

export const HOMEOWNER_STORIES: HomeownerStory[] = siteData.testimonials.map((t) => ({
  slug: toUrlSlug(t.author),
  author: t.author,
  project: t.project,
  review: t.review,
  locationNote: "Shree Tower, Chandra Path, Odalbakra Main Road, Guwahati 781034",
}));

export const homeownerStoryBySlug = new Map<string, HomeownerStory>(
  HOMEOWNER_STORIES.map((s) => [s.slug, s])
);

export interface ProjectTourChapter {
  slug: string;
  title: string;
  eyebrow: string;
  subtitle: string;
  imageSrc: string;
  imageAlt: string;
  overview: string;
  highlights: string[];
  ctaLabel: string;
  ctaHref: string;
}

export const PROJECT_TOUR_CHAPTERS: ProjectTourChapter[] = [
  {
    slug: "aerial-view",
    title: "Shree Tower Aerial View",
    eyebrow: "Compound Overview · Dual G+6 Wings",
    subtitle:
      "Elevated compound perspective showing Block A (56 homes), Block B (36 homes), central courtyard driveway, and South Guwahati approach.",
    imageSrc: "/assets/projects/aeirial-view.webp",
    imageAlt: "Shree Tower Odalbakra aerial elevation view of Block A and Block B wings",
    overview:
      "From above, Shree Tower balances two independent G+6 residential wings around an open daylight spine just 5 km from Dispur Capital Complex and steps from Sabitri Bharali High School.",
    highlights: [
      "92 total residences split cleanly across Block A (56 units) and Block B (36 units)",
      "Direct approach from Odalbakra Main Road connecting Lokhra Road and Kahilipara",
      "Twin stilt parking zones keeping vehicular circulation safely separated below residential levels",
    ],
    ctaLabel: "Open 3D Exterior & Courtyard",
    ctaHref: "/shree-tower",
  },
  {
    slug: "entrance-gate",
    title: "Shree Tower Entrance Gate",
    eyebrow: "Arrival Experience · 24/7 Guarded Portal",
    subtitle:
      "Cantilevered granite-finished entry archway with dedicated security post, wide vehicular turning radius, and adjacent Ganesh Mandir.",
    imageSrc: "/assets/projects/entrance-gate.webp",
    imageAlt: "Shree Tower cantilevered granite entrance gate and driveway in Odalbakra",
    overview:
      "Designed for uncluttered everyday arrival and emergency access, the main gate opens directly onto a landscaped compound drive leading to both passenger lifts, stilt bays, and the resident courtyard.",
    highlights: [
      "Cantilevered granite entrance arch with illuminated Shree Tower signage",
      "Dedicated 24/7 manned security desk and monitored compound perimeter fencing",
      "Immediate adjacency to Ganesh Mandir and calm landscaped side setbacks",
    ],
    ctaLabel: "Schedule an On-Site Visit",
    ctaHref: "/schedule-site-visit",
  },
  {
    slug: "shree-tower",
    title: "Shree Tower — Architecture & Specs",
    eyebrow: `Flagship Residence · ${siteData.brand.rera_registration}`,
    subtitle:
      "Earthquake-resistant Seismic Zone V RCC twin residences offering 2 BHK & 3 BHK floor plans from 1,005 to 1,414 sq ft SBUA.",
    imageSrc: "/assets/projects/shree-tower.webp",
    imageAlt: "Shree Tower twin residential facade view in Guwahati, Assam",
    overview:
      "Engineered for Guwahati's climate and seismic zone, Shree Tower pairs modern elevation bands, wide glazed balconies, cross-ventilated bedrooms, and dedicated puja/dining spaces.",
    highlights: [
      "Block A: 8 apartments per floor (6x 2 BHK & 2x 3 BHK, 1,005–1,045 sq ft)",
      "Block B: 6 corner-ventilated 3 BHK apartments per floor (1,071–1,414 sq ft)",
      "Verified Assam RERA registration with 5-year statutory structural defect liability",
    ],
    ctaLabel: "Launch Interactive 3D Walkthrough",
    ctaHref: "/shree-tower",
  },
  {
    slug: "terrace-garden",
    title: "Shree Tower Terrace Garden",
    eyebrow: "Rooftop Lifestyle · Sky Pavilion",
    subtitle:
      "Landscaped rooftop turf deck engineered for morning walks, evening family gatherings, and unobstructed panoramic views across Guwahati.",
    imageSrc: "/assets/projects/terrace-garden.webp",
    imageAlt: "Shree Tower rooftop terrace turf garden and evening seating deck",
    overview:
      "Occupying the crowning deck above the residential floors, the terrace garden transforms unused roof slab area into a calm community sanctuary away from street noise.",
    highlights: [
      "All-weather green turf seating zones and shaded pergola sit-outs",
      "Full safety parapets and elevator access directly from residential corridors",
      "Inspect daylight vs. sunset rooftop illumination inside the live 3D Studio",
    ],
    ctaLabel: "Inspect Rooftop in 3D",
    ctaHref: "/shree-tower",
  },
];

export const projectTourBySlug = new Map<string, ProjectTourChapter>(
  PROJECT_TOUR_CHAPTERS.map((c) => [c.slug, c])
);

export interface BlogCategoryArchive {
  slug: string;
  name: string;
  description: string;
  posts: BlogPost[];
}

const CATEGORY_MAP = new Map<string, BlogCategoryArchive>();
for (const post of siteData.blog_posts) {
  const catSlug = toUrlSlug(post.category);
  const existing = CATEGORY_MAP.get(catSlug);
  if (existing) {
    existing.posts.push(post);
  } else {
    CATEGORY_MAP.set(catSlug, {
      slug: catSlug,
      name: post.category,
      description: `Verified homeowner guides, RERA insights, and Guwahati neighbourhood updates under ${post.category}.`,
      posts: [post],
    });
  }
}

export const BLOG_CATEGORIES: BlogCategoryArchive[] = Array.from(CATEGORY_MAP.values());
export const blogCategoryBySlug = CATEGORY_MAP;
