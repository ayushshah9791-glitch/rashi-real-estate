import type { ReactNode } from "react";
import { makeRouteMetadata } from "@/lib/seo-metadata";

export const metadata = makeRouteMetadata(
  "Shree Tower — 3D Building & Floor Plan Explorer",
  "Explore Shree Tower's Block A & Block B twin wings in 3D, inspect cutaway floor plans, walk furnished rooms, and simulate Guwahati sunlight.",
  "/shree-tower"
);

export default function ShreeTowerLayout({ children }: { children: ReactNode }) {
  return children;
}
