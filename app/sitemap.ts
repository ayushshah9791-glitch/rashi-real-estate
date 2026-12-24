import type { MetadataRoute } from "next";
import { siteData } from "@/lib/data";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://rashirealestate.com";
  const staticRoutes = [
    "",
    "/shree-tower",
    "/projects",
    "/amenities",
    "/gallery",
    "/about",
    "/team",
    "/faqs",
    "/blog",
    "/schedule-site-visit",
    "/contact",
    "/privacy-policy",
    "/terms-and-conditions",
    "/rera-disclaimer",
  ];

  const entries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date("2026-12-24"),
    changeFrequency: route === "" || route === "/shree-tower" ? "weekly" : "monthly",
    priority: route === "" ? 1.0 : route === "/shree-tower" ? 0.95 : 0.8,
  }));

  for (const post of siteData.blog_posts) {
    entries.push({
      url: `${baseUrl}/blog/${post.slug}`,
      lastModified: new Date("2026-12-24"),
      changeFrequency: "monthly",
      priority: 0.75,
    });
  }

  return entries;
}
