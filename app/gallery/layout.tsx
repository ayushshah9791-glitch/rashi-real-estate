import type { ReactNode } from "react";
import { makeRouteMetadata } from "@/lib/seo-metadata";

export const metadata = makeRouteMetadata(
  "Architectural Gallery",
  "Inspect Shree Tower facade elevations, entrance gate, courtyard landscaping, and interior daylight photography.",
  "/gallery"
);

export default function GalleryLayout({ children }: { children: ReactNode }) {
  return children;
}
