import type { ReactNode } from "react";
import { makeRouteMetadata } from "@/lib/seo-metadata";

export const metadata = makeRouteMetadata(
  "Our Team & Resident Testimonials",
  "Meet Rashi Real Estate directors Hajari Shah, Subash Shah, and Rajesh Saha alongside verified Shree Tower homeowner reviews.",
  "/team"
);

export default function TeamLayout({ children }: { children: ReactNode }) {
  return children;
}
