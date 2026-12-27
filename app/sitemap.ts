import type { MetadataRoute } from "next";
import { siteData } from "@/lib/data";
import {
  BLOG_CATEGORIES,
  DIRECTOR_PROFILES,
  HOMEOWNER_STORIES,
  PROJECT_TOUR_CHAPTERS,
} from "@/lib/informative-pages";
import { getCanonicalSiteOrigin } from "@/lib/site-origin";

const SITE_ORIGIN = getCanonicalSiteOrigin();

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes = [
    "",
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
    "/schedule-site-visit",
    "/contact",
    "/privacy-policy",
    "/privacy-rights",
    "/cookies",
    "/terms-and-conditions",
    "/rera-disclaimer",
  ];

  const entries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: `${SITE_ORIGIN}${route}`,
    lastModified: new Date("2026-12-25"),
    changeFrequency: route === "" || route === "/shree-tower" ? "weekly" : "monthly",
    priority: route === "" ? 1.0 : route === "/shree-tower" ? 0.95 : 0.8,
  }));

  for (const post of siteData.blog_posts) {
    entries.push({
      url: `${SITE_ORIGIN}/blog/${post.slug}`,
      lastModified: new Date("2026-12-25"),
      changeFrequency: "monthly",
      priority: 0.75,
    });
  }

  return entries;
}
