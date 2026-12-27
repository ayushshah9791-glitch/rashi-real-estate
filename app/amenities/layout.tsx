import type { ReactNode } from "react";
import { makeRouteMetadata } from "@/lib/seo-metadata";

export const metadata = makeRouteMetadata(
  "Amenities & Courtyard",
  "Explore rooftop terrace gardens, Ganesh Mandir courtyard, stilt parking, 24/7 security, and Seismic Zone V RCC engineering at Shree Tower.",
  "/amenities"
);

export default function AmenitiesLayout({ children }: { children: ReactNode }) {
  return children;
}
