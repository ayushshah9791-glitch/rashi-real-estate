import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rashi Real Estate — Shree Tower Guwahati",
    short_name: "Shree Tower",
    description:
      "Assam RERA approved 2 & 3 BHK residences in Odalbakra, Guwahati (RERAA KM 183 OF 2023-2024) with interactive 3D floor plans and walkthroughs.",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF8F5",
    theme_color: "#0B0B0D",
    icons: [
      {
        src: "/assets/branding/favicon.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/assets/branding/logo.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
