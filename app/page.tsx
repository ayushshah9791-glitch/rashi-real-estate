"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import TowerHeroInteractive from "@/components/TowerHeroInteractive";

const ThreeSunMotesOverlay = dynamic(
  () => import("@/components/ui/ThreeSunMotesOverlay"),
  { ssr: false }
);
import ShreeTowerScrollShowcase from "@/components/ShreeTowerScrollShowcase";
import IntroAnimation from "@/components/ui/scroll-morph-hero";
import ResidencesOverviewSection from "@/components/ResidencesOverviewSection";
import AboutSection from "@/components/AboutSection";
import SocialProofSection from "@/components/SocialProofSection";
import ConnectivitySection from "@/components/ConnectivitySection";
import FaqAndBlogSection from "@/components/FaqAndBlogSection";
import ScheduleVisitModal from "@/components/ScheduleVisitModal";
import ArchitecturalReveal from "@/components/motion/ArchitecturalReveal";
import TaglineRevealSection from "@/components/ui/TaglineRevealSection";
import BlueprintDividerDraw from "@/components/ui/BlueprintDividerDraw";
import PillGlowButton from "@/components/ui/PillGlowButton";
import { siteData, getAssetUrl } from "@/lib/data";
import { buildSafeTelHref } from "@/lib/url-safety";
import type { BlockId } from "@/lib/shreeTower3DData";
import { useSiteData } from "@/components/SiteDataProvider";
import { Maximize2, X, ShieldCheck, ArrowUpRight, CheckCircle2 } from "lucide-react";

/**
 * Pure Real Estate Developer Homepage (`/`):
 * - Zero floorplan clutter on Home `/` (all 2D/3D floorplans live on `/shree-tower`)
 * - Side-by-side dual-block floor-light hero -> Architectural keypoints & sticky stills
 *   -> Interactive 3D ScrollMorph gallery -> Two-wing Residences overview -> About -> Archive -> Connectivity -> FAQs & Journal -> CTA
 */
export default function HomePage() {
  const ctx = useSiteData();
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [selectedUnitForVisit, setSelectedUnitForVisit] = useState<string>(
    "Block A · Unit A - 2 BHK (1,045 Sq. Ft.)"
  );
  const [lightboxItem, setLightboxItem] = useState<{ src: string; title: string } | null>(null);
  const [activeBlock, setActiveBlock] = useState<BlockId>("Block A");
  const [activeFloor, setActiveFloor] = useState<1 | 2 | 3 | 4 | 5 | 6>(3);

  useEffect(() => {
    if (!lightboxItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxItem(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxItem]);

  const { brand, projects } = siteData;
  const reraReg = ctx?.cms.brand.rera_registration || brand.rera_registration;
  const phonePrimary = ctx?.cms.brand.phone_primary || brand.contact.phone_primary;
  const safeTelHref = buildSafeTelHref(phonePrimary);
  const companyName = ctx?.cms.brand.company_name || brand.company_name;
  const ctaPrimary = ctx?.cms.hero.cta_primary || "Schedule A Visit";
  const specsList = Object.entries(projects.shree_tower.specifications);

  const handleEnquireUnit = (unitText?: string) => {
    if (unitText) setSelectedUnitForVisit(unitText);
    setScheduleModalOpen(true);
  };

  const photoGallery = [
    {
      title: "Shree Tower Twin Elevation (Blue Hour)",
      src: "/assets/reel/shree-tower-sides-night.webp",
      tag: "Twilight Perspective",
      span: "lg:col-span-6 lg:row-span-2 min-h-[210px] sm:min-h-[300px] lg:min-h-[480px]",
    },
    {
      title: "Dual-Wing Aerial Overview",
      src: "/assets/reel/shree-tower-aerial-lit.webp",
      tag: "Master Layout",
      span: "lg:col-span-6 min-h-[200px] sm:min-h-[230px]",
    },
    {
      title: "Rooftop Terrace Garden",
      src: getAssetUrl(projects.shree_tower.hero_renders.terrace_garden.local_path),
      tag: "Terrace Level",
      span: "lg:col-span-3 min-h-[200px] sm:min-h-[230px]",
    },
    {
      title: "Secured Entrance Gate",
      src: getAssetUrl(projects.shree_tower.hero_renders.entrance_gate.local_path),
      tag: "Entry Arrival",
      span: "lg:col-span-3 min-h-[200px] sm:min-h-[230px]",
    },
  ];

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen">
      {/* 01. SIDE-BY-SIDE DUAL-BLOCK WINDOW-LIGHT HERO */}
      <TowerHeroInteractive
        selectedBlock={activeBlock}
        selectedFloor={activeFloor}
        onSelectTarget={(blk, flr) => {
          setActiveBlock(blk);
          setActiveFloor(flr);
        }}
        onOpenScheduleModal={() => handleEnquireUnit(`${activeBlock} · Floor 0${activeFloor} Site Tour`)}
      />

      {/* 02. ARCHITECTURAL KEYPOINTS & STICKY 4-STILL SHOWCASE (@systra-tools StoneHouse cadence) */}
      <ShreeTowerScrollShowcase
        onOpenScheduleModal={() => handleEnquireUnit("Shree Tower Private Tour")}
      />

      {/* 03. SCROLL MORPH GALLERY (@prashantsom75 ScrollMorphHero adapted to Shree Tower renders) */}
      <IntroAnimation />

      {/* 04. RESIDENCES COLLECTION OVERVIEW (Zero floorplans on `/`, directs cleanly to `/shree-tower`) */}
      <ResidencesOverviewSection
        onOpenScheduleModal={() => handleEnquireUnit("Shree Tower 2 & 3 BHK Enquiry")}
      />

      {/* 05. ABOUT RASHI REAL ESTATE */}
      <div className="bg-[#FBFBFD] text-[#1D1D1F] border-t-[1px] border-[#1D1D1F]/10">
        <AboutSection />
      </div>

      {/* 05B. VERIFIED SOCIAL PROOF & SHAREABLE BUSINESS BANNER */}
      <SocialProofSection />

      {/* TAGLINE REVEAL */}
      <TaglineRevealSection />

      {/* BLUEPRINT DIVIDER */}
      <div className="bg-[#FBFBFD] border-t-[1px] border-[#1D1D1F]/10">
        <BlueprintDividerDraw />
      </div>

      {/* 06. VISUAL ARCHIVE & ENGINEERING KEYPOINTS */}
      <section className="relative bg-[#0B0B0D] text-[#F5F5F7] border-t-[1px] border-white/10 py-12 sm:py-20 lg:py-24 px-4 sm:px-8 lg:px-12 overflow-hidden">
        <ThreeSunMotesOverlay />
        <div className="relative z-10 w-[100%] max-w-[1440px] mx-auto space-y-10 sm:space-y-16">
          <ArchitecturalReveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b-[1px] border-white/12 pb-8">
            <div className="space-y-3">
              <span className="text-[0.6875rem] font-mono uppercase tracking-[0.26em] text-[#D4BE98] block">
                06 / Gallery &amp; Engineering
              </span>
              <h2 className="font-sans font-light text-[2.25rem] sm:text-[3.25rem] tracking-[-0.025em] text-[#FFFFFF] leading-[1.06]">
                Renders &amp; Specifications
              </h2>
            </div>

            <Link
              href="/shree-tower"
              className="btn-hairline-rect text-[0.6875rem] self-start md:self-auto"
            >
              <span>Inspect Floor Plans &amp; 3D</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#D4BE98]" />
            </Link>
          </ArchitecturalReveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
            {photoGallery.map((img, i) => (
              <ArchitecturalReveal
                key={img.title}
                delayIndex={i}
                variant="scale"
                className={`flex ${img.span}`}
              >
                <button
                  type="button"
                  onClick={() => setLightboxItem({ src: img.src, title: img.title })}
                  className="group relative w-[100%] h-[100%] aspect-[4/3] overflow-hidden rounded-[16px] border-[1px] border-white/12 hover:border-[#D4BE98]/60 transition-colors cursor-pointer text-left"
                >
                  <Image
                    src={img.src}
                    alt={img.title}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#111214]/90 via-transparent to-transparent"
                  />
                  <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-2">
                    <div>
                      <span className="text-[0.625rem] font-mono uppercase tracking-[0.2em] text-[#D4BE98] block">
                        {img.tag}
                      </span>
                      <span className="font-serif text-[1.375rem] text-[#F6F3EC] leading-tight">
                        {img.title}
                      </span>
                    </div>
                    <Maximize2 className="w-4 h-4 text-[#D4BE98] opacity-75 group-hover:opacity-100 shrink-0" />
                  </div>
                </button>
              </ArchitecturalReveal>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t-[1px] border-l-[1px] border-white/12">
            {specsList.map(([key, rawVal], idx) => {
              const spec = rawVal as { title?: string; details?: string[] } | string;
              const title =
                typeof spec === "object" && spec?.title
                  ? spec.title
                  : key.replace(/_/g, " ");
              const details =
                typeof spec === "object" && Array.isArray(spec?.details)
                  ? spec.details
                  : [String(spec)];

              return (
                <ArchitecturalReveal
                  key={key}
                  delayIndex={idx % 4}
                  className="p-6 border-r-[1px] border-b-[1px] border-white/12 space-y-3"
                >
                  <span className="text-[0.625rem] font-mono uppercase tracking-[0.2em] text-[#D4BE98] block">
                    {title}
                  </span>
                  <ul className="space-y-2 text-[0.8125rem] text-[#F6F3EC]/80 leading-relaxed">
                    {details.map((line, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2
                          className="w-3.5 h-3.5 mt-0.5 text-[#D4BE98] shrink-0"
                          aria-hidden="true"
                        />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </ArchitecturalReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* 07. CONNECTIVITY, FAQS & JOURNAL */}
      <div className="bg-[#FBFBFD] text-[#1D1D1F]">
        <ConnectivitySection />
        <FaqAndBlogSection />
      </div>

      {/* FINAL CONVERSION BAND */}
      <section className="relative bg-[#0B0B0D] text-[#F5F5F7] border-t-[1px] border-white/12 py-14 sm:py-24 px-4 sm:px-8 lg:px-12 text-center">
        <ArchitecturalReveal className="max-w-3xl mx-auto space-y-5 sm:space-y-6">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border-[1px] border-white/20 text-[0.6875rem] font-mono text-[#D4BE98]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{reraReg}</span>
          </div>
          <h2 className="font-sans font-light text-[2rem] sm:text-[3.75rem] leading-[1.04] text-[#FFFFFF]">
            Experience Shree Tower{" "}
            <span className="font-serif italic text-[#D4BE98]">In Person.</span>
          </h2>
          <p className="text-[0.9375rem] text-[#F6F3EC]/75 max-w-xl mx-auto font-light">
            Walk the Odalbakra site, review RERA records, and tour finished residences with {companyName}.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <PillGlowButton
              variant="alabaster"
              showArrow
              onClick={() => handleEnquireUnit("Shree Tower Private Tour")}
              className="text-[0.75rem]"
            >
              {ctaPrimary}
            </PillGlowButton>
            <PillGlowButton
              variant="glass"
              href={safeTelHref}
              className="text-[0.75rem]"
            >
              Call +91 {phonePrimary}
            </PillGlowButton>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            {ctx?.cms.featureVisibility?.showEmiCalculator !== false && (
              <Link
                href="/emi-calculator"
                className="rounded-full border-[1px] border-white/20 bg-[#161618] hover:border-[#D4BE98] text-[#F6F3EC] py-[0.45em] px-[1em] text-[0.6875rem] font-mono inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Home Loan EMI Estimator</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#D4BE98]" />
              </Link>
            )}
            {ctx?.cms.featureVisibility?.showReraLedger !== false && (
              <Link
                href="/rera-disclaimer"
                className="rounded-full border-[1px] border-white/20 bg-[#161618] hover:border-[#D4BE98] text-[#F6F3EC] py-[0.45em] px-[1em] text-[0.6875rem] font-mono inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Assam RERA Ledger</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#D4BE98]" />
              </Link>
            )}
          </div>
        </ArchitecturalReveal>
      </section>

      {/* Lightbox Modal (portaled above Navbar stacking context) */}
      {lightboxItem &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={lightboxItem.title}
            className="fixed inset-0 z-[150] bg-[#0B0B0D]/95 lg:backdrop-blur-xl flex items-center justify-center p-4"
            onClick={() => setLightboxItem(null)}
          >
            <button
              type="button"
              onClick={() => setLightboxItem(null)}
              aria-label="Close image preview"
              className="fixed top-6 right-6 z-[160] p-2.5 rounded-full bg-[#161618] border-[1px] border-white/25 text-[#F6F3EC] hover:border-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxItem.src}
              alt={lightboxItem.title}
              loading="lazy"
              decoding="async"
              className="max-w-[94vw] max-h-[86vh] object-contain rounded-[14px] border-[1px] border-white/15"
              onClick={(e) => e.stopPropagation()}
            />
          </div>,
          document.body
        )}

      {/* Site Visit Booking Modal */}
      <ScheduleVisitModal
        isOpen={scheduleModalOpen}
        onClose={() => setScheduleModalOpen(false)}
        initialUnit={selectedUnitForVisit}
      />
    </div>
  );
}
