import type { ReactNode } from "react";
import { makeRouteMetadata } from "@/lib/seo-metadata";

export const metadata = makeRouteMetadata(
  "Our Projects",
  "Explore RERA-approved residential developments in Guwahati including flagship Shree Tower Twin Residences in Odalbakra.",
  "/projects"
);

export default function ProjectsLayout({ children }: { children: ReactNode }) {
  return children;
}
