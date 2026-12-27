import type { ReactNode } from "react";
import { makeRouteMetadata } from "@/lib/seo-metadata";

export const metadata = makeRouteMetadata(
  "About Us",
  "Learn about Rashi Real Estate in Guwahati — our mission, vision, RERA accountability, and Arindam Building Lokhra Road headquarters.",
  "/about"
);

export default function AboutLayout({ children }: { children: ReactNode }) {
  return children;
}
