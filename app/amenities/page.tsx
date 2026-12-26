"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { siteData, getAssetUrl } from "@/lib/data";
import { useSiteData } from "@/components/SiteDataProvider";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import ArchitecturalReveal from "@/components/motion/ArchitecturalReveal";
import ScheduleVisitModal from "@/components/ScheduleVisitModal";
import {
  Sparkles,
  Trees,
  Building2,
  ShieldCheck,
  Zap,
  Compass,
  CheckCircle2,
  ArrowRight,
  Layers,
} from "lucide-react";

export default function AmenitiesPage() {
  const ctx = useSiteData();
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const { projects, brand } = siteData;
  const { shree_tower } = projects;
  const reraReg = ctx?.cms.brand.rera_registration || brand.rera_registration;
  const indoorAmenities =
    ctx?.cms.shree_tower?.amenities_indoor?.length
      ? ctx.cms.shree_tower.amenities_indoor
      : shree_tower.amenities.indoor;
  const societyAmenities =
    ctx?.cms.shree_tower?.amenities_society?.length
      ? ctx.cms.shree_tower.amenities_society
      : shree_tower.amenities.society;
  const specsList = Object.entries(shree_tower.specifications);

  const campusHighlights = [
    {
      title: "Rooftop Landscaped Terrace",
      subtitle: "Twin-Wing Sky Garden",
      detail:
        "Crisscross limestone walkway lawns, pergolas, and evening bollard illumination atop both Block A & Block B.",
      img: getAssetUrl(shree_tower.hero_renders.terrace_garden.local_path),
      icon: Trees,
    },
    {
      title: "Central Lotus Fountain Courtyard",
      subtitle: "Podium Arrival Oasis",
      detail:
        "Tiered classical fountain surrounded by palm avenues, vehicular drop-off paving, and serene pedestrian seating.",
      img: "/assets/reel/shree-tower-sides-day.webp",
      icon: Sparkles,
    },
    {
      title: "Grand Entrance Portal & Security",
      subtitle: "Gated Odalbakra Campus",
      detail:
        "Cantilevered entry canopy, CCTV monitored compound perimeter, boom barrier access, and dedicated visitor bays.",
      img: getAssetUrl(shree_tower.hero_renders.entrance_gate.local_path),
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen pb-24">
      <SubPageMotionHeader
        eyebrow={`${reraReg} · Shree Tower Campus`}
        title="Amenities & Structural Specs"
        subtitle="Designed for multi-generational Guwahati families with seismic-safe RCC engineering, twin lift lobbies, rooftop gardens, and sacred courtyard spaces."
        backHref="/"
      >
        <div className="flex flex-wrap gap-3">
          <Link href="/shree-tower" className="btn-bronze-rect text-[0.75rem]">
            <Layers className="w-4 h-4" />
            <span>Explore 3D Building</span>
          </Link>
          <button
            type="button"
            onClick={() => setScheduleOpen(true)}
            className="btn-hairline-rect text-[0.75rem] cursor-pointer"
          >
            <span>Schedule Campus Tour</span>
            <ArrowRight className="w-4 h-4 text-[#D4BE98]" />
          </button>
        </div>
      </SubPageMotionHeader>

      <div className="w-[100%] max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 pt-10 sm:pt-14 space-y-12 sm:space-y-20">
        {/* Three Signature Campus Spaces */}
        <section className="space-y-8">
          <ArchitecturalReveal className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b-[1px] border-[#1D1D1F]/12 pb-6">
            <div>
              <span className="text-[0.6875rem] font-mono uppercase tracking-[0.22em] text-[#8D7147] block">
                01 / Outdoor &amp; Community Life
              </span>
              <h2 className="font-serif text-[2rem] sm:text-[2.75rem] font-normal text-[#1D1D1F] mt-1">
                Campus Shared Spaces
              </h2>
            </div>
            <p className="text-[0.875rem] text-[#5A5D64] max-w-md">
              Generous setback walkways, stilt car parking, temple pavilion, and landscaped terraces free from traffic congestion.
            </p>
          </ArchitecturalReveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {campusHighlights.map((item, idx) => {
              const Icon = item.icon;
              return (
                <ArchitecturalReveal key={item.title} delayIndex={idx} variant="scale">
                  <div className="h-[100%] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 rounded-[22px] overflow-hidden shadow-[0_14px_38px_rgba(17,18,20,0.06)] hover:border-[#B59461] transition-all flex flex-col">
                    <div className="relative w-[100%] h-[220px] bg-[#0B0B0D] overflow-hidden">
                      <Image
                        src={item.img}
                        alt={item.title}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover"
                      />
                    </div>
                    <div className="p-6 sm:p-7 space-y-3 flex-1 flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[0.6875rem] font-mono uppercase tracking-wider text-[#6E542B] font-semibold">
                            {item.subtitle}
                          </span>
                          <Icon className="w-4 h-4 text-[#B59461]" />
                        </div>
                        <h3 className="font-serif text-[1.5rem] text-[#1D1D1F] leading-snug">
                          {item.title}
                        </h3>
                        <p className="text-[0.875rem] text-[#484B52] leading-relaxed">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  </div>
                </ArchitecturalReveal>
              );
            })}
          </div>
        </section>

        {/* Indoor vs Society Amenity Bento */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ArchitecturalReveal variant="rise">
            <div className="h-[100%] bg-[#0B0B0D] text-[#F6F3EC] border-[1px] border-white/12 rounded-[26px] p-7 sm:p-10 space-y-6 shadow-[0_20px_54px_rgba(17,18,20,0.18)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#161618] border-[1px] border-[#D4BE98]/35 flex items-center justify-center text-[#D4BE98]">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[0.6875rem] font-mono uppercase tracking-[0.2em] text-[#D4BE98] block">
                    02 / Inside Every Apartment
                  </span>
                  <h2 className="font-serif text-[1.75rem] font-normal text-[#FFFFFF]">
                    Indoor Comforts &amp; Provisions
                  </h2>
                </div>
              </div>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                {indoorAmenities.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-[0.875rem] text-[#F6F3EC]/85 p-3 rounded-[14px] bg-white/[0.04] border-[1px] border-white/10"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#D4BE98] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </ArchitecturalReveal>

          <ArchitecturalReveal variant="rise" delayIndex={1}>
            <div className="h-[100%] bg-[#FFFFFF] text-[#1D1D1F] border-[1px] border-[#1D1D1F]/10 rounded-[26px] p-7 sm:p-10 space-y-6 shadow-[0_14px_38px_rgba(17,18,20,0.06)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 flex items-center justify-center text-[#6E542B]">
                  <Compass className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[0.6875rem] font-mono uppercase tracking-[0.2em] text-[#6E542B] font-semibold block">
                    03 / Society &amp; Estate Services
                  </span>
                  <h2 className="font-serif text-[1.75rem] font-normal text-[#1D1D1F]">
                    Community Infrastructure
                  </h2>
                </div>
              </div>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                {societyAmenities.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-[0.875rem] text-[#484B52] p-3 rounded-[14px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10"
                  >
                    <Zap className="w-4 h-4 text-[#B59461] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </ArchitecturalReveal>
        </section>

        {/* Full Engineering Specifications Ledger */}
        <section className="space-y-8">
          <ArchitecturalReveal className="border-b-[1px] border-[#1D1D1F]/12 pb-6">
            <span className="text-[0.6875rem] font-mono uppercase tracking-[0.22em] text-[#8D7147] block">
              04 / Technical Materiality
            </span>
            <h2 className="font-serif text-[2rem] sm:text-[2.75rem] font-normal text-[#1D1D1F] mt-1">
              Engineering &amp; Finish Schedule
            </h2>
          </ArchitecturalReveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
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
                  className="bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 rounded-[20px] p-6 space-y-3 shadow-[0_8px_26px_rgba(17,18,20,0.04)]"
                >
                  <span className="text-[0.6875rem] font-mono uppercase tracking-[0.16em] text-[#6E542B] font-semibold block">
                    0{idx + 1} · {title}
                  </span>
                  <ul className="space-y-2 text-[0.8125rem] text-[#484B52] leading-relaxed">
                    {details.map((line, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 text-[#8D7147] shrink-0" aria-hidden="true" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </ArchitecturalReveal>
              );
            })}
          </div>
        </section>
      </div>

      <ScheduleVisitModal
        isOpen={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        initialUnit="Shree Tower Campus & Amenities Inspection"
      />
    </div>
  );
}
