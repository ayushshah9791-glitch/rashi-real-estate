import type { ReactNode } from "react";
import { makeRouteMetadata } from "@/lib/seo-metadata";

export const metadata = makeRouteMetadata(
  "Privacy Policy & DPDP Notice",
  "India DPDP Act 2023 and IT Rules privacy safeguards, purpose limitation, and 48-hour Grievance Officer SLA for Rashi Real Estate.",
  "/privacy-policy"
);

export default function PrivacyPolicyLayout({ children }: { children: ReactNode }) {
  return children;
}
