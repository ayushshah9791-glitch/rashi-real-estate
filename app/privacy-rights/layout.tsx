import type { ReactNode } from "react";
import { makeRouteMetadata } from "@/lib/seo-metadata";

export const metadata = makeRouteMetadata(
  "Data Principal Rights & Grievance Desk",
  "Submit verified access, correction, erasure, or consent-withdrawal requests under India's DPDP Act 2023 to Subash Shah (Compliance Officer).",
  "/privacy-rights"
);

export default function PrivacyRightsLayout({ children }: { children: ReactNode }) {
  return children;
}
