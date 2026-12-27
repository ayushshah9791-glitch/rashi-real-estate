import type { ReactNode } from "react";
import { makeRouteMetadata } from "@/lib/seo-metadata";

export const metadata = makeRouteMetadata(
  "Terms & Conditions",
  "Website terms of use, RERA visual representation disclaimers, and booking guidelines for Rashi Real Estate.",
  "/terms-and-conditions"
);

export default function TermsLayout({ children }: { children: ReactNode }) {
  return children;
}
