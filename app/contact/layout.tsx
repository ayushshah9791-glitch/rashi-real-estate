import type { ReactNode } from "react";
import { makeRouteMetadata } from "@/lib/seo-metadata";

export const metadata = makeRouteMetadata(
  "Contact Us",
  "Reach Rashi Real Estate Sales & Technical Desks at Lokhra Road, Addagodam or Shree Tower, Odalbakra, Guwahati.",
  "/contact"
);

export default function ContactLayout({ children }: { children: ReactNode }) {
  return children;
}
