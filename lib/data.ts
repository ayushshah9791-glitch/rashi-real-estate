import siteDataJson from "@/site_data.json";

export interface BrandDetails {
  company_name: string;
  tagline: string;
  subtitle: string;
  rera_registration: string;
  rera_status: string;
  contact: {
    phone_primary: string;
    phone_secondary: string;
    phone_display: string;
    email: string;
    address: {
      building: string;
      street: string;
      city: string;
      state: string;
      pincode: string;
      full_address: string;
    };
  };
  social_links: {
    facebook: string;
    instagram: string;
    whatsapp: string;
  };
  logo: string;
  favicon: string;
  brand_pillars: Array<{
    title: string;
    description: string;
  }>;
  mission: string;
  vision: string;
}

export interface FloorPlan {
  title: string;
  block: string;
  original_url: string;
  local_path: string;
  public_url: string;
}

export interface SpecificationItem {
  title: string;
  icon: string;
  details: string[];
}

export interface ShreeTowerProject {
  name: string;
  developer: string;
  rera_no: string;
  taglines: string[];
  location: {
    area: string;
    landmark: string;
    city: string;
    state: string;
    pincode: string;
    plus_code?: string;
    coordinates?: {
      lat: number;
      lng: number;
    };
    distance_from_dispur: string;
    connectivity: string;
    full_address: string;
  };
  configurations: string[];
  overview: string;
  floor_plans: FloorPlan[];
  hero_renders: {
    aerial_view: { title: string; original_url: string; local_path: string };
    terrace_garden: { title: string; original_url: string; local_path: string };
    entrance_gate: { title: string; original_url: string; local_path: string };
    project_logo: { title: string; original_url: string; local_path: string };
  };
  gallery: Array<{
    id: string;
    title: string;
    original_url: string;
    local_path: string;
  }>;
  amenities: {
    indoor: string[];
    society: string[];
  };
  specifications: Record<string, SpecificationItem>;
}

export interface FAQItem {
  question: string;
  answer: string;
}

export interface TeamMember {
  name: string;
  role: string;
  photo_original: string;
  photo_local: string;
}

export interface TestimonialItem {
  author: string;
  project: string;
  review: string;
}

export interface BlogPost {
  title: string;
  slug: string;
  url: string;
  date: string;
  category: string;
  author: string;
  featured_image: {
    original_url: string;
    local_path: string;
  };
  secondary_image?: {
    original_url: string;
    local_path: string;
  };
  summary: string;
  content_markdown: string;
}

const rawSiteData = siteDataJson as {
  metadata: any;
  brand: BrandDetails;
  projects: {
    shree_tower: ShreeTowerProject;
  };
  faqs: FAQItem[];
  team: TeamMember[];
  testimonials: TestimonialItem[];
  blog_posts: BlogPost[];
  media_assets: any[];
  pages_archive: any;
};

const supplementaryBuyerGuides: BlogPost[] = [
  {
    title: "Living in Odalbakra, Guwahati: Connectivity Near Lokhra Road & Dispur",
    slug: "odalbakra-guwahati-connectivity-lokhra-road-dispur",
    url: "https://rashirealestate.com/blog/odalbakra-guwahati-connectivity-lokhra-road-dispur",
    date: "December 2026",
    category: "Guwahati Neighbourhoods",
    author: "Rashi Real Estate Advisory",
    featured_image: {
      original_url: "",
      local_path: "./public/assets/projects/aeirial-view.webp",
    },
    secondary_image: {
      original_url: "",
      local_path: "./public/assets/projects/entrance-gate.webp",
    },
    summary:
      "Why families looking for peaceful residential living in Guwahati choose Odalbakra near Savitri Bharali High School—just 0.8 km from Lokhra Road and 5 km from Dispur Capital Complex.",
    content_markdown:
      "Odalbakra has emerged as one of South Guwahati's most practical residential pockets for families seeking calm neighbourhood streets without sacrificing access to GS Road, Lokhra Road, or Dispur.\n\nPositioned right beside Sabitri Bharali High School (0.2 km), Shree Tower connects within 4 minutes to the Lokhra Road commercial spine, 6 minutes to Barsapara Cricket Stadium, 10 minutes to Hayat & Ayursundra Hospitals, 12 minutes to ISBT Guwahati, and 14 minutes (5.0 km) to the Dispur Capital Complex.\n\nWith twin G+6 residential wings arranged around a central landscaped courtyard, stilt parking, and roof garden decks, Block A and Block B offer East and West facing 2 BHK and 3 BHK layouts tailored for Assam's daylight and monsoon cross-ventilation.",
  },
  {
    title: "How to Check Assam RERA Approval & SBUA Floor Plans Before Buying in Guwahati",
    slug: "check-assam-rera-registration-sbua-floor-plans-guwahati",
    url: "https://rashirealestate.com/blog/check-assam-rera-registration-sbua-floor-plans-guwahati",
    date: "December 2026",
    category: "Buyer Checklist",
    author: "Rashi Real Estate Compliance Desk",
    featured_image: {
      original_url: "",
      local_path: "./public/assets/floorplans/floorplan-typical-3d.webp",
    },
    secondary_image: {
      original_url: "",
      local_path: "./public/assets/projects/terrace-garden.webp",
    },
    summary:
      "A clear homeowner checklist for verifying Assam RERA registration (RERAA KM 183 OF 2023-2024), comparing Block A 2 BHK vs Block B 3 BHK room dimensions, and inspecting Zone V RCC specifications.",
    content_markdown:
      "Every residential purchase in Assam should start with verifying the project's Real Estate Regulatory Authority (RERA) registration—for Shree Tower by Rashi Real Estate, that registration is RERAA KM 183 OF 2023-2024.\n\nSecond, inspect exact room-level CAD dimensions alongside Super Built-Up Area (SBUA). Across Shree Tower, Block A features 2 BHK configurations from 1,031 to 1,045 Sq. Ft. and compact 3 BHK homes at 1,005 Sq. Ft., while Block B offers spacious 3 BHK layouts up to 1,414 Sq. Ft. around dedicated 2.55 m and 2.40 m central corridors.\n\nFinally, request structural engineering details directly at Arindam Building, Lokhra Road, Addagodam, Guwahati—confirming Seismic Zone V RCC framing, anti-skid stone lobbies, and sanctioned water/power backups.",
  },
];

export const siteData = {
  ...rawSiteData,
  blog_posts: [
    ...rawSiteData.blog_posts,
    ...supplementaryBuyerGuides.filter(
      (g) => !rawSiteData.blog_posts.some((existing) => existing.slug === g.slug)
    ),
  ],
};

// Indexed Map for O(1) article & FAQ lookups (avoids repeated linear scans)
export const blogPostBySlug = new Map<string, BlogPost>(
  siteData.blog_posts.map((post) => [post.slug, post])
);

export const faqIndexedTokens = siteData.faqs.map((faq, index) => ({
  index,
  faq,
  searchBlob: `${faq.question} ${faq.answer}`.toLowerCase(),
}));

const KEEP_EXACT_EXTENSIONS = [
  "/assets/branding/favicon.png",
  "/assets/branding/logo.png",
  "/assets/og-shree-tower.jpg",
  "/assets/shree-tower-final.png",
  "/assets/shree-tower-sketch.png",
];

// Clean helper to convert local path `./public/assets/...` to WebP browser public path `/assets/...`
export function getAssetUrl(path: string | undefined): string {
  if (!path) return "/assets/branding/logo.webp";
  let cleaned = path;
  if (cleaned.startsWith("./public")) {
    cleaned = cleaned.replace("./public", "");
  } else if (cleaned.startsWith("/public")) {
    cleaned = cleaned.replace("/public", "");
  }
  if (
    /\.(jpe?g|png)$/i.test(cleaned) &&
    !KEEP_EXACT_EXTENSIONS.some((keep) => cleaned.endsWith(keep))
  ) {
    cleaned = cleaned.replace(/\.(jpe?g|png)$/i, ".webp");
  }
  return cleaned;
}
