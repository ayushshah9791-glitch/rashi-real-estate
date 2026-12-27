import type { ReactNode } from "react";
import { makeRouteMetadata } from "@/lib/seo-metadata";

export const metadata = makeRouteMetadata(
  "Frequently Asked Questions",
  "Answers on Assam RERA approval (RERAA KM 183 OF 2023-2024), 2 & 3 BHK sizes, Odalbakra connectivity, and home loans.",
  "/faqs"
);

export default function FaqsLayout({ children }: { children: ReactNode }) {
  return children;
}
