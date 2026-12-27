import { NextResponse } from "next/server";
import { siteData } from "@/lib/data";
import {
  BLOG_CATEGORIES,
  DIRECTOR_PROFILES,
  HOMEOWNER_STORIES,
  PROJECT_TOUR_CHAPTERS,
} from "@/lib/informative-pages";
import { getCanonicalSiteOrigin } from "@/lib/site-origin";

const SITE_ORIGIN = getCanonicalSiteOrigin();

export async function GET() {
  const routes = [
    "/",
    "/shree-tower",
    "/projects",
    ...PROJECT_TOUR_CHAPTERS.map((c) => `/project/${c.slug}`),
    "/amenities",
    "/gallery",
    "/emi-calculator",
    "/about",
    "/team",
    ...DIRECTOR_PROFILES.map((d) => `/team/${d.slug}`),
    ...HOMEOWNER_STORIES.map((s) => `/testimonials/${s.slug}`),
    "/faqs",
    "/blog",
    ...BLOG_CATEGORIES.map((c) => `/blog/category/${c.slug}`),
    ...siteData.blog_posts.map((p) => `/blog/${p.slug}`),
    "/schedule-site-visit",
    "/contact",
    "/privacy-policy",
    "/privacy-rights",
    "/cookies",
    "/terms-and-conditions",
    "/rera-disclaimer",
  ];

  const text = routes.map((r) => `${SITE_ORIGIN}${r === "/" ? "" : r}`).join("\n") + "\n";

  return new NextResponse(text, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
