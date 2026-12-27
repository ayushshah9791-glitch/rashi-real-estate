"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Box, CheckCircle2, Compass, Layers } from "lucide-react";
import { BLOCK_CONFIG } from "@/lib/shreeTower3DData";
import PillGlowButton from "@/components/ui/PillGlowButton";

interface ResidencesOverviewSectionProps {
  onOpenScheduleModal: () => void;
}

const WING_SUMMARIES = [
  {
    id: "Block A" as const,
    headline: "56 Contemporary 2 & 3 BHK Homes",
    areaRange: "1,005 - 1,071 sq ft Super Built-Up",
    highlights: [
      "Eight residences per level around twin elevator cores",
      "East and West Vastu-aligned entryways with cross ventilation",
      "Dedicated kitchen utility balconies overlooking internal grounds",
    ],
    image: "/assets/reel/shree-tower-sides-day.webp",
  },
  {
    id: "Block B" as const,
    headline: "36 Spacious 2 & 3 BHK Suites",
    areaRange: "1,045 - 1,414 sq ft Super Built-Up",
    highlights: [
      "Six residences per level overlooking courtyard and Ganesh Mandir",
      "Wide dining halls, master dress alcoves, and twin covered decks",
      "Immediate proximity to stilt parking ramp and rooftop walkway",
    ],
    image: "/assets/projects/shree-tower-8.webp",
  },
];

export default function ResidencesOverviewSection({
  onOpenScheduleModal,
}: ResidencesOverviewSectionProps) {
  return (
    <section
      id="residences"
      aria-label="Shree Tower Residences Overview"
      className="relative w-[100vw] bg-[#F5F5F7] text-[#1D1D1F] border-t-[1px] border-[#1D1D1F]/10 py-12 sm:py-20 lg:py-24 px-4 sm:px-8 lg:px-12"
    >
      <div className="w-[100%] max-w-[1440px] mx-auto space-y-8 sm:space-y-12">
        <div className="space-y-2.5 sm:space-y-3 border-b-[1px] border-[#111214]/10 pb-6 sm:pb-8">
          <span className="text-[0.6875rem] font-mono uppercase tracking-[0.26em] text-[#6E542B] font-semibold block">
            04 / Residences Collection
          </span>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
            <h2 className="font-sans font-light text-[1.875rem] sm:text-[3.5rem] leading-[1.05] tracking-[-0.025em] text-[#111214] max-w-2xl">
              Two Wings.{" "}
              <span className="font-serif italic text-[#6E542B]">Ninety-Two Residences.</span>
            </h2>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/shree-tower"
                className="btn-emerald-rect text-[0.6875rem]"
              >
                <Layers className="w-3.5 h-3.5 text-[#E5D2AA]" />
                <span>Interactive 3D Floor Plans</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Clean Two-Wing Real Estate Cards (Points Only, Full Floorplans on /shree-tower) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
          {WING_SUMMARIES.map((wing, idx) => (
            <motion.article
              key={wing.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-8%" }}
              transition={{ duration: 0.6, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="group rounded-[22px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 overflow-hidden flex flex-col justify-between shadow-[0_18px_46px_-22px_rgba(0,0,0,0.14)] hover:border-[#8D7147]/50 transition-colors"
            >
              <div className="relative w-[100%] aspect-[16/9] overflow-hidden bg-[#111214]">
                <img
                  src={wing.image}
                  alt={`${wing.id}: ${wing.headline}`}
                  loading="lazy"
                  className="w-[100%] h-[100%] object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#111214]/75 via-transparent to-transparent"
                />
                <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between text-[#FFFFFF]">
                  <span className="py-[0.35em] px-[0.95em] rounded-full bg-[#111214]/75 backdrop-blur-md border-[1px] border-white/20 text-[0.6875rem] font-mono uppercase tracking-[0.14em]">
                    {wing.id} · {BLOCK_CONFIG[wing.id].totalUnitsInBlock} Flats
                  </span>
                  <span className="text-[0.75rem] font-mono text-[#D4BE98]">
                    {wing.areaRange}
                  </span>
                </div>
              </div>

              <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <h3 className="font-sans font-medium text-[1.5rem] sm:text-[1.75rem] text-[#111214] leading-tight">
                    {wing.headline}
                  </h3>
                  <ul className="space-y-2.5 text-[0.875rem] text-[#484B52]">
                    {wing.highlights.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-[#8D7147] mt-0.5 shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t-[1px] border-[#111214]/10 flex flex-wrap items-center gap-3">
                  <Link
                    href="/shree-tower"
                    className="btn-emerald-rect text-[0.6875rem]"
                  >
                    <Box className="w-3.5 h-3.5 text-[#E5D2AA]" />
                    <span>Explore {wing.id} Floor Plans</span>
                  </Link>
                  <PillGlowButton
                    variant="champagne"
                    onClick={onOpenScheduleModal}
                    className="text-[0.6875rem]"
                  >
                    Enquire Now
                  </PillGlowButton>
                </div>
              </div>
            </motion.article>
          ))}
        </div>

        {/* Clean Single Titanium Callout Bar pointing to 360° & Real 3D Cutaways */}
        <div className="rounded-[22px] bg-[#0B0B0D] text-[#F5F5F7] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 border-[1px] border-white/10 shadow-[0_22px_50px_-20px_rgba(0,0,0,0.45)]">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-full bg-white/10 border-[1px] border-white/15 flex items-center justify-center shrink-0 text-[#D4BE98]">
              <Compass className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-sans font-medium text-[1.125rem] text-[#FFFFFF]">
                Interactive 3D Floor Plans &amp; 360° Room Tours
              </h3>
              <p className="text-[0.8125rem] text-[#F5F5F7]/75">
                Inspect every apartment layout (Unit A to N), customize finishes live, explore kitchen and bath fixtures, and take a smooth 3D walkthrough on our dedicated Shree Tower page.
              </p>
            </div>
          </div>

          <Link
            href="/shree-tower"
            className="rounded-full bg-[#FFFFFF] text-[#111214] hover:bg-[#EBE6DC] px-[1.6em] py-[0.75em] text-[0.6875rem] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-2 shrink-0 self-start md:self-auto transition-colors"
          >
            <span>Open Shree Tower 3D</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
