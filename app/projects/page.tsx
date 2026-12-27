"use client";

import React, { useState } from "react";
import Link from "next/link";
import { siteData } from "@/lib/data";
import { PROJECT_TOUR_CHAPTERS } from "@/lib/informative-pages";
import { useSiteData } from "@/components/SiteDataProvider";
import ScheduleVisitModal from "@/components/ScheduleVisitModal";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import ArchitecturalReveal from "@/components/motion/ArchitecturalReveal";
import { ShieldCheck, MapPin, Layers, Calendar } from "lucide-react";

export default function ProjectsPage() {
  const ctx = useSiteData();
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [selectedProjectUnit, setSelectedProjectUnit] = useState(
    "Block A · Unit A - 2 BHK (1,045 Sq. Ft.)"
  );
  const [activeSlideByProject, setActiveSlideByProject] = useState<Record<string, number>>({});
  const { projects } = siteData;
  const { shree_tower } = projects;
  const portfolioProjects =
    ctx?.cms.projectsList && ctx.cms.projectsList.length > 0
      ? ctx.cms.projectsList
      : [
          {
            id: "shree-tower",
            name: shree_tower.name,
            location: `${shree_tower.location.area}, ${shree_tower.location.city}`,
            reraNo: shree_tower.rera_no,
            statusBadge: "Ongoing · 92 Units",
            configurations: "2, 3 & 4 BHK",
            architecture: "Dual-Wing G+6",
            overview: shree_tower.overview,
            ctaLabel: "Launch 3D Configurator",
            isFlagship: true,
            gallery: [
              {
                url: "/assets/projects/shree-tower.webp",
                alt: "Shree Tower Guwahati",
              },
            ],
          },
        ];

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen pb-20">
      <SubPageMotionHeader
        eyebrow="Residential Portfolio"
        title="Developments in Guwahati"
        subtitle="Verified Assam RERA approved residences engineered with structural permanence and generous daylit floor plans."
        backHref="/"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 pt-10 sm:pt-14 space-y-8 sm:space-y-12">
        {portfolioProjects.map((proj, pIdx) => {
          const slideIdx = activeSlideByProject[proj.id] || 0;
          const gallery = proj.gallery?.length
            ? proj.gallery
            : [{ url: "/assets/projects/shree-tower.webp", alt: proj.name }];
          const activeImg = gallery[Math.min(slideIdx, gallery.length - 1)];

          return (
            <ArchitecturalReveal key={proj.id} variant="scale" delayIndex={pIdx}>
              <div className="bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 rounded-[28px] overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-[0_24px_60px_rgba(17,18,20,0.08)]">
                <div className="lg:col-span-6 relative min-h-[260px] sm:min-h-[340px] lg:min-h-[480px] bg-[#0B0B0D]">
                  <img
                    src={activeImg.url}
                    alt={activeImg.alt || proj.name}
                    loading={pIdx === 0 ? "eager" : "lazy"}
                    decoding="async"
                    className="w-[100%] h-[100%] object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111214]/80 via-transparent to-transparent" />
                  <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0B0B0D]/90 border-[1px] border-[#D4BE98]/50 text-[0.6875rem] font-mono text-[#D4BE98]">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{proj.reraNo}</span>
                    </span>
                    {proj.statusBadge && (
                      <span className="px-3 py-1 rounded-full bg-[#FFFFFF]/95 text-[#111214] text-[0.6875rem] font-mono uppercase tracking-wider">
                        {proj.statusBadge}
                      </span>
                    )}
                  </div>
                  {gallery.length > 1 && (
                    <div className="absolute bottom-4 left-4 right-4 flex flex-wrap gap-2">
                      {gallery.map((g, gIdx) => (
                        <button
                          key={`${proj.id}-g-${gIdx}`}
                          type="button"
                          onClick={() =>
                            setActiveSlideByProject((prev) => ({
                              ...prev,
                              [proj.id]: gIdx,
                            }))
                          }
                          aria-label={`View photo ${gIdx + 1} of ${proj.name}`}
                          className={`w-14 h-10 rounded-[8px] overflow-hidden border-[1.5px] transition-all cursor-pointer ${
                            slideIdx === gIdx
                              ? "border-[#D4BE98] scale-105"
                              : "border-white/35 opacity-75 hover:opacity-100"
                          }`}
                        >
                          <img
                            src={g.url}
                            alt={g.alt || `${proj.name} photo ${gIdx + 1}`}
                            loading="lazy"
                            decoding="async"
                            className="w-[100%] h-[100%] object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-6 p-7 sm:p-11 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-[0.75rem] font-mono text-[#8D7147]">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{proj.location}</span>
                    </div>

                    <h2 className="font-serif text-[2.25rem] sm:text-[2.75rem] font-normal text-[#1D1D1F] leading-[1.08]">
                      {proj.name}
                    </h2>

                    <p className="text-[0.9375rem] text-[#5A5D64] leading-relaxed">
                      {proj.overview}
                    </p>

                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <div className="p-4 rounded-[16px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10">
                        <span className="text-[0.6875rem] font-mono uppercase text-[#5A5D64] block">
                          Configurations
                        </span>
                        <span className="font-serif text-[1.25rem] font-normal text-[#1D1D1F] block mt-0.5">
                          {proj.configurations}
                        </span>
                      </div>
                      <div className="p-4 rounded-[16px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10">
                        <span className="text-[0.6875rem] font-mono uppercase text-[#5A5D64] block">
                          Block Architecture
                        </span>
                        <span className="font-serif text-[1.25rem] font-normal text-[#1D1D1F] block mt-0.5">
                          {proj.architecture}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3 pt-5 border-t-[1px] border-[#1D1D1F]/10">
                    {proj.isFlagship ? (
                      <Link href="/shree-tower" className="btn-emerald-rect text-[0.75rem]">
                        <Layers className="w-4 h-4 text-[#D4BE98]" />
                        <span>{proj.ctaLabel || "Launch 3D Configurator"}</span>
                      </Link>
                    ) : (
                      <Link href="/contact" className="btn-emerald-rect text-[0.75rem]">
                        <Layers className="w-4 h-4 text-[#D4BE98]" />
                        <span>{proj.ctaLabel || "Request Floor Plan"}</span>
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProjectUnit(`${proj.name} — ${proj.configurations}`);
                        setScheduleModalOpen(true);
                      }}
                      className="btn-hairline-dark text-[0.75rem] cursor-pointer"
                    >
                      <Calendar className="w-4 h-4 text-[#8D7147]" />
                      <span>Book Tour</span>
                    </button>
                  </div>
                </div>
              </div>
            </ArchitecturalReveal>
          );
        })}

        {/* Dedicated Shree Tower Visual Tour Chapters */}
        <ArchitecturalReveal delayIndex={1}>
          <section className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b-[1px] border-[#1D1D1F]/12 pb-4">
              <div>
                <span className="text-[0.6875rem] font-mono uppercase tracking-[0.2em] text-[#8D7147] block">
                  Architectural Chapters
                </span>
                <h2 className="font-serif text-[1.875rem] sm:text-[2.25rem] font-normal text-[#1D1D1F] mt-1">
                  Shree Tower Visual Photo Tours
                </h2>
              </div>
              <Link
                href="/shree-tower"
                className="text-[0.75rem] font-mono text-[#6E542B] hover:underline"
              >
                Open Full 3D Studio &rarr;
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {PROJECT_TOUR_CHAPTERS.map((chapter) => (
                <Link
                  key={chapter.slug}
                  href={`/project/${chapter.slug}`}
                  className="group bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 hover:border-[#B59461] rounded-[22px] overflow-hidden shadow-[0_10px_28px_rgba(17,18,20,0.05)] transition-colors"
                >
                  <div className="aspect-[16/10] bg-[#0B0B0D] overflow-hidden">
                    <img
                      src={chapter.imageSrc}
                      alt={chapter.imageAlt}
                      loading="lazy"
                      decoding="async"
                      className="w-[100%] h-[100%] object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="p-5 space-y-1.5">
                    <span className="text-[0.6875rem] font-mono text-[#8D7147] uppercase block">
                      {chapter.eyebrow}
                    </span>
                    <h3 className="font-serif text-[1.2rem] text-[#1D1D1F]">
                      {chapter.title}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </ArchitecturalReveal>

        {/* NRI, Outstation Buyer & Document Inspection Guide */}
        <ArchitecturalReveal delayIndex={1}>
          <section className="bg-[#0B0B0D] text-[#F6F3EC] border-[1px] border-[#D4BE98]/30 rounded-[28px] p-7 sm:p-11 space-y-6 shadow-[0_24px_60px_rgba(17,18,20,0.18)]">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b-[1px] border-white/12 pb-5">
              <div>
                <span className="text-[0.6875rem] font-mono uppercase tracking-[0.2em] text-[#D4BE98] block">
                  NRI &amp; Outstation Homebuyers
                </span>
                <h2 className="font-serif text-[1.875rem] sm:text-[2.375rem] font-normal text-[#FFFFFF] mt-1">
                  Remote Inspection &amp; Legal Verification Desk
                </h2>
              </div>
              <Link
                href="/emi-calculator"
                className="rounded-full bg-[#FFFFFF] text-[#111214] hover:bg-[#EBE6DC] py-[0.55em] px-[1.25em] text-[0.75rem] font-semibold uppercase tracking-[0.08em] self-start md:self-auto"
              >
                Open EMI Calculator
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-[0.875rem]">
              <div className="p-5 rounded-[18px] bg-white/[0.04] border-[1px] border-white/12 space-y-2">
                <span className="text-[0.6875rem] font-mono text-[#D4BE98] uppercase">01 / Live 3D Site Walk</span>
                <p className="text-[#F6F3EC]/80 leading-relaxed">
                  Explore Block A &amp; B floor plans, sunlight sliders (3:30 PM–10:00 PM), and request a guided WhatsApp video walkthrough with our Guwahati team.
                </p>
              </div>
              <div className="p-5 rounded-[18px] bg-white/[0.04] border-[1px] border-white/12 space-y-2">
                <span className="text-[0.6875rem] font-mono text-[#D4BE98] uppercase">02 / Document Verification</span>
                <p className="text-[#F6F3EC]/80 leading-relaxed">
                  Verify Assam RERA ({shree_tower.rera_no}), Carpet Area vs. SBUA breakdown, and sanctioned drawings before executing any Agreement for Sale.
                </p>
              </div>
              <div className="p-5 rounded-[18px] bg-white/[0.04] border-[1px] border-white/12 space-y-2">
                <span className="text-[0.6875rem] font-mono text-[#D4BE98] uppercase">03 / Bank &amp; FEMA Clarity</span>
                <p className="text-[#F6F3EC]/80 leading-relaxed">
                  Purchase via domestic home loan EMIs or NRE/NRO accounts with direct assistance from our Lokhra Road office.
                </p>
              </div>
            </div>
          </section>
        </ArchitecturalReveal>
      </div>

      <ScheduleVisitModal
        isOpen={scheduleModalOpen}
        onClose={() => setScheduleModalOpen(false)}
        initialUnit={selectedProjectUnit}
      />
    </div>
  );
}
