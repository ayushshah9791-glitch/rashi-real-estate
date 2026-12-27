import type { ReactNode } from "react";
import { makeRouteMetadata } from "@/lib/seo-metadata";

export const metadata = makeRouteMetadata(
  "RERA Compliance & Buyer Disclaimer",
  "Assam RERA registration RERAA KM 183 OF 2023-2024 disclosures, 5-year defect liability, escrow, and carpet area guidelines.",
  "/rera-disclaimer"
);

export default function ReraDisclaimerLayout({ children }: { children: ReactNode }) {
  return children;
}
