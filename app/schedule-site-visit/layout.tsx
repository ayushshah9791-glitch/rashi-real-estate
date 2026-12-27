import type { ReactNode } from "react";
import { makeRouteMetadata } from "@/lib/seo-metadata";

export const metadata = makeRouteMetadata(
  "Schedule Site Visit",
  "Book a guided site tour of Shree Tower, Odalbakra, Guwahati with instant Sales Coordinator confirmation.",
  "/schedule-site-visit"
);

export default function ScheduleSiteVisitLayout({ children }: { children: ReactNode }) {
  return children;
}
