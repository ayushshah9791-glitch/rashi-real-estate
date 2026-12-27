import type { ReactNode } from "react";
import { makeRouteMetadata } from "@/lib/seo-metadata";

export const metadata = makeRouteMetadata(
  "Home Loan EMI Calculator",
  "Calculate monthly home loan EMIs, SBI/HDFC/ICICI interest presets, and Assam 6% stamp duty + 1% registration charges for Shree Tower.",
  "/emi-calculator"
);

export default function EmiCalculatorLayout({ children }: { children: ReactNode }) {
  return children;
}
