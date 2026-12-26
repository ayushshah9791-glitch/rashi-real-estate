"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import ShreeTowerReelStage from "@/components/ShreeTowerReelStage";
import FloorUnitChoiceExplorer from "@/components/FloorUnitChoiceExplorer";
import ConnectivitySection from "@/components/ConnectivitySection";
import ScheduleVisitModal from "@/components/ScheduleVisitModal";
import ArchitecturalReveal from "@/components/motion/ArchitecturalReveal";
import EditorialReveal from "@/components/ui/EditorialReveal";
import { useSiteData } from "@/components/SiteDataProvider";
import { siteData } from "@/lib/data";
import { buildSafeTelHref } from "@/lib/url-safety";
import { ShieldCheck, CheckCircle2, Calendar, Phone, Box, ExternalLink } from "lucide-react";

const PASCAL_EDITOR_URL = process.env.NEXT_PUBLIC_PASCAL_EDITOR_URL || "";

export default function ShreeTowerPage() {
  const ctx = useSiteData();
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [isStudioPreview, setIsStudioPreview] = useState<boolean | null>(null);
  const [selectedUnitPrefill, setSelectedUnitPrefill] = useState<string>(
    "Block A · Unit A - 2 BHK (1,045 Sq. Ft.)"
  );

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      (window.self !== window.top || window.location.search.includes("studioPreview=1"))
    ) {
      setIsStudioPreview(true);
    } else {
      setIsStudioPreview(false);
    }
  }, []);

  const { brand, projects } = siteData;
  const { shree_tower } = projects;
  const phonePrimary = ctx?.cms.brand.phone_primary || brand.contact.phone_primary;
  const reraNo = ctx?.cms.brand.rera_registration || shree_tower.rera_no;
  const overviewCopy = ctx?.cms.shree_tower.overview || shree_tower.overview;
  const heroTitle = ctx?.cms.hero.headline || shree_tower.name;
  const specsList = Object.entries(shree_tower.specifications);

  const handleEnquireUnit = (unitText?: string) => {
    if (unitText) setSelectedUnitPrefill(unitText);
    setScheduleModalOpen(true);
  };

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen">
      {/* Instant Hybrid Stage: Light Photoreal Stage inside Admin Studio iframe (<150ms), full 3D Engine on Public Route */}
      {isStudioPreview !== false ? (
        <section
          aria-label="Shree Tower Studio Preview Stage"
          className="relative w-[100%] min-h-[420px] lg:min-h-[100dvh] bg-[#0B0B0D] text-[#F6F3EC] flex items-end overflow-hidden pt-28 pb-10 px-6 sm:px-10"
        >
          <img
            src="/assets/reel/shree-tower-sides-day.webp"
            alt={ctx?.cms.imageAlts.hero_day || "Shree Tower elevation preview"}
            className="absolute inset-0 w-[100%] h-[100%] object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0D] via-[#0B0B0D]/45 to-transparent" />
          <div className="relative z-10 max-w-4xl space-y-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#0B0B0D]/85 border-[1px] border-[#D4BE98]/40 px-3.5 py-1 text-[0.6875rem] font-mono text-[#D4BE98]">
              <Box className="w-3.5 h-3.5" />
              <span>
                {isStudioPreview === true
                  ? "Studio Instant Preview (3D Walkthrough Loads on Public Site)"
                  : "Preparing Shree Tower 3D Twin Residences..."}
              </span>
            </span>
            <h2 className="font-serif text-[2.25rem] sm:text-[3rem] leading-tight text-[#FFFFFF]">
              {heroTitle} · Block A &amp; Block B
            </h2>
            <p className="text-[0.875rem] text-[#F6F3EC]/85 max-w-2xl">
              {overviewCopy}
            </p>
          </div>
        </section>
      ) : (
        <ShreeTowerReelStage
          defaultView="exterior"
          onOpenModal={handleEnquireUnit}
        />
      )}

      {/* Optional Pascal BIM Workspace Handoff (only shown when public env URL is configured) */}
      {PASCAL_EDITOR_URL && (
        <section className="bg-[#0B0B0D] text-[#F6F3EC] border-t-[1px] border-[#D4BE98]/20 py-10 sm:py-12 px-4 sm:px-6 lg:px-8">
          <div className="w-[100%] max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <ArchitecturalReveal className="space-y-1.5 max-w-2xl">
              <span className="inline-flex items-center gap-2 text-[0.6875rem] font-mono uppercase tracking-[0.22em] text-[#D4BE98]">
                <Box className="w-3.5 h-3.5" />
                <span>Optional Editable BIM / CAD Workspace</span>
              </span>
              <h2 className="font-serif text-[1.5rem] sm:text-[2rem] font-light text-[#F6F3EC] leading-tight">
                Need full CAD wall editing or furnished furniture inspection?
              </h2>
            </ArchitecturalReveal>
            <a
              href={PASCAL_EDITOR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-[#D4BE98] text-[#1D1D1F] hover:bg-[#FFFFFF] py-[0.65em] px-[1.45em] text-[0.6875rem] font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2 transition-all hover:scale-[1.02] self-start sm:self-auto shrink-0"
            >
              <span>Open in Pascal Editor</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </section>
      )}

      {/* Project Overview & RERA Credentials */}
      <section className="bg-[#FBFBFD] border-t-[1px] border-[#1D1D1F]/10 py-10 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
          <div className="lg:col-span-7 space-y-4 sm:space-y-5">
            <EditorialReveal variant="clip">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0B0B0D] text-[#D4BE98] text-[0.75rem] font-mono">
                <ShieldCheck className="w-4 h-4" />
                <span>{reraNo}</span>
              </div>
            </EditorialReveal>

            <EditorialReveal variant="clip" delay={0.08}>
              <h1 className="font-sans font-light text-[2.25rem] sm:text-[3.5rem] tracking-[-0.025em] text-[#1D1D1F] leading-[1.06]">
                {heroTitle},{" "}
                <span className="font-serif italic font-normal text-[#8D7147]">Odalbakra</span>
              </h1>
            </EditorialReveal>

            <EditorialReveal variant="fade-up" delay={0.14}>
              <p className="text-[1rem] text-[#5A5D64] leading-relaxed">
                {overviewCopy}
              </p>
            </EditorialReveal>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleEnquireUnit("Shree Tower Site Visit")}
                className="rounded-full bg-[#0B0B0D] text-[#F6F3EC] hover:bg-[#23262C] py-[0.72em] px-[1.5em] text-[0.75rem] font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer shadow-[0_12px_30px_rgba(17,18,20,0.18)]"
              >
                <Calendar className="w-4 h-4 text-[#D4BE98]" />
                <span>Book a Site Tour</span>
              </button>

              <a
                href={buildSafeTelHref(phonePrimary)}
                className="rounded-full border-[1px] border-[#1D1D1F]/25 bg-[#FFFFFF] hover:bg-[#0B0B0D] hover:text-[#FFFFFF] text-[#1D1D1F] py-[0.7em] px-[1.45em] text-[0.75rem] font-mono inline-flex items-center gap-2 transition-all active:scale-[0.98]"
              >
                <Phone className="w-3.5 h-3.5 text-[#8D7147]" />
                <span>+91 {phonePrimary}</span>
              </a>
            </div>
          </div>

          {/* Amenities Card */}
          <div className="lg:col-span-5 bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 sm:p-8 rounded-[24px] shadow-[0_16px_44px_rgba(17,18,20,0.06)] space-y-6">
            <div className="border-b-[1px] border-[#1D1D1F]/10 pb-4">
              <span className="text-[0.6875rem] font-mono uppercase tracking-[0.16em] text-[#8D7147] block">
                Residential Amenities
              </span>
              <h2 className="font-serif text-[1.5rem] font-normal text-[#1D1D1F] mt-1">
                In-Home &amp; Society Facilities
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-[0.8125rem]">
              <div className="space-y-2.5">
                <span className="text-[0.6875rem] font-mono uppercase tracking-wider text-[#8D7147] block">
                  Indoor Provisions
                </span>
                <ul className="space-y-2 text-[#1D1D1F]/85">
                  {(ctx?.cms.shree_tower?.amenities_indoor?.length
                    ? ctx.cms.shree_tower.amenities_indoor
                    : shree_tower.amenities.indoor
                  ).map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#8D7147] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2.5">
                <span className="text-[0.6875rem] font-mono uppercase tracking-wider text-[#8D7147] block">
                  Campus &amp; Society
                </span>
                <ul className="space-y-2 text-[#1D1D1F]/85">
                  {(ctx?.cms.shree_tower?.amenities_society?.length
                    ? ctx.cms.shree_tower.amenities_society
                    : shree_tower.amenities.society
                  ).map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#8D7147] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Complete Unit & Floor Plan Catalog */}
      <section className="bg-[#F5F5F7] border-t-[1px] border-[#1D1D1F]/10 py-10 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <FloorUnitChoiceExplorer
            showFullCatalog={true}
            onEnquireUnit={handleEnquireUnit}
          />
        </div>
      </section>

      {/* Structural & Material Specifications (Obsidian) */}
      <section className="bg-[#0B0B0D] text-[#F6F3EC] border-t-[1px] border-white/10 py-10 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6 sm:space-y-10">
          <div className="space-y-2 border-b-[1px] border-white/12 pb-5">
            <span className="text-[0.75rem] font-mono uppercase tracking-[0.2em] text-[#D4BE98] block">
              Engineering Standards
            </span>
            <h2 className="font-serif text-[2rem] sm:text-[2.75rem] font-normal text-[#FFFFFF]">
              Technical Specifications
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {specsList.map(([key, spec], idx) => (
              <div
                key={key}
                className="bg-[#161618] border-[1px] border-white/10 hover:border-[#D4BE98]/40 transition-colors p-5 rounded-[20px] space-y-3"
              >
                <div className="w-11 h-11 rounded-[12px] bg-white border-[1px] border-[#D4BE98]/40 flex items-center justify-center p-1">
                  <Image
                    src={`/assets/specifications/${idx + 1}.webp`}
                    alt={spec.title}
                    width={36}
                    height={36}
                    className="object-contain"
                  />
                </div>
                <h3 className="text-[0.9375rem] font-semibold text-[#FFFFFF]">
                  {spec.title}
                </h3>
                <ul className="space-y-1.5 text-[0.8125rem] text-[#F6F3EC]/70">
                  {spec.details.map((d, dIdx) => (
                    <li key={dIdx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#D4BE98] mt-1 shrink-0" />
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Location & Map */}
      <ConnectivitySection onOpenScheduleModal={() => handleEnquireUnit()} />

      <ScheduleVisitModal
        isOpen={scheduleModalOpen}
        onClose={() => setScheduleModalOpen(false)}
        initialUnit={selectedUnitPrefill}
      />
    </div>
  );
}
