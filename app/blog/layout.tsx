import type { ReactNode } from "react";
import { makeRouteMetadata } from "@/lib/seo-metadata";

export const metadata = makeRouteMetadata(
  "Blog & Buyer Guides",
  "Homeowner insights on Guwahati neighbourhoods, Odalbakra connectivity, Assam RERA checks, and SBUA floor plan verification.",
  "/blog"
);

export default function BlogLayout({ children }: { children: ReactNode }) {
  return children;
}
