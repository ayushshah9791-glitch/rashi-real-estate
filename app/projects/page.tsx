"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { siteData } from "@/lib/data";
import ScheduleVisitModal from "@/components/ScheduleVisitModal";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import ArchitecturalReveal from "@/components/motion/ArchitecturalReveal";
import { ShieldCheck, MapPin, Layers, Calendar } from "lucide-react";

export default function ProjectsPage() {
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const { projects } = siteData;
  const { shree_tower } = projects;

  return (
    <div className="bg-[#F6F3EC] text-[#111214] min-h-screen pb-20">
      <SubPageMotionHeader
        eyebrow="Residential Portfolio"
        title="Developments in Guwahati"
        subtitle="Verified Assam RERA approved residences engineered with structural permanence and generous daylit floor plans."
        backHref="/"
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 pt-10 sm:pt-14 space-y-8 sm:space-y-12">
        <ArchitecturalReveal variant="scale">

        {/* Flagship Shree Tower Bento Feature Card */}
        <div className="bg-[#FFFFFF] border-[1px] border-[#111214]/10 rounded-[28px] overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-[0_24px_60px_rgba(17,18,20,0.08)]">
          <div className="lg:col-span-6 relative min-h-[240px] sm:min-h-[340px] lg:min-h-[480px] bg-[#111214]">
            <Image
              src="/assets/projects/shree-tower.webp"
              alt="Shree Tower Guwahati"
              fill
              decoding="async"
              className="object-cover"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#111214]/80 via-transparent to-transparent" />
            <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#111214]/90 border-[1px] border-[#D4BE98]/50 text-[0.6875rem] font-mono text-[#D4BE98]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{shree_tower.rera_no}</span>
            </div>
          </div>

          <div className="lg:col-span-6 p-7 sm:p-11 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-[0.75rem] font-mono text-[#8D7147]">
                <MapPin className="w-3.5 h-3.5" />
                <span>
                  {shree_tower.location.area}, {shree_tower.location.city}
                </span>
              </div>

              <h2 className="font-serif text-[2.25rem] sm:text-[2.75rem] font-normal text-[#111214] leading-[1.08]">
                {shree_tower.name}
              </h2>

              <p className="text-[0.9375rem] text-[#5A5D64] leading-relaxed">
                {shree_tower.overview}
              </p>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="p-4 rounded-[16px] bg-[#F6F3EC] border-[1px] border-[#111214]/10">
                  <span className="text-[0.6875rem] font-mono uppercase text-[#5A5D64] block">
                    Configurations
                  </span>
                  <span className="font-serif text-[1.25rem] font-normal text-[#111214] block mt-0.5">
                    2, 3 &amp; 4 BHK
                  </span>
                </div>
                <div className="p-4 rounded-[16px] bg-[#F6F3EC] border-[1px] border-[#111214]/10">
                  <span className="text-[0.6875rem] font-mono uppercase text-[#5A5D64] block">
                    Block Architecture
                  </span>
                  <span className="font-serif text-[1.25rem] font-normal text-[#111214] block mt-0.5">
                    Dual-Wing G+6
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-5 border-t-[1px] border-[#111214]/10">
              <Link
                href="/shree-tower"
                className="btn-emerald-rect text-[0.75rem]"
              >
                <Layers className="w-4 h-4 text-[#D4BE98]" />
                <span>Launch 3D Configurator</span>
              </Link>

              <button
                type="button"
                onClick={() => setScheduleModalOpen(true)}
                className="btn-hairline-dark text-[0.75rem] cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-[#8D7147]" />
                <span>Book Tour</span>
              </button>
            </div>
          </div>
        </div>
        </ArchitecturalReveal>
      </div>

      <ScheduleVisitModal
        isOpen={scheduleModalOpen}
        onClose={() => setScheduleModalOpen(false)}
        initialUnit="Block A · Unit A - 2 BHK (1,045 Sq. Ft.)"
      />
    </div>
  );
}
