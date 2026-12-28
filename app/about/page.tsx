"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { siteData, getAssetUrl } from "@/lib/data";
import { toUrlSlug } from "@/lib/informative-pages";
import { useSiteData } from "@/components/SiteDataProvider";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import { ArrowRight, Compass, Target } from "lucide-react";

export default function AboutPage() {
  const ctx = useSiteData();
  const { brand, team } = siteData;
  const leadershipMembers =
    ctx?.cms.teamConfig?.leadershipMembers && ctx.cms.teamConfig.leadershipMembers.length > 0
      ? ctx.cms.teamConfig.leadershipMembers.map((m) => ({
          name: m.name,
          role: m.role,
          photoSrc: m.photoUrl,
        }))
      : team.map((m) => ({
          name: m.name,
          role: m.role,
          photoSrc: getAssetUrl(m.photo_local),
        }));
  const companyName = ctx?.cms.brand.company_name || brand.company_name;
  const reraReg = ctx?.cms.brand.rera_registration || brand.rera_registration;
  const reraStatus = ctx?.cms.brand.rera_status || brand.rera_status;
  const aboutSubtitle =
    ctx?.cms.pages?.aboutSubtitle ||
    `${brand.tagline}. Based on Lokhra Road in Guwahati, we build residential apartments defined by honest paperwork, seismic-safe RCC engineering, and direct customer transparency.`;
  const aboutMission = ctx?.cms.pages?.aboutMission || brand.mission;
  const aboutVision = ctx?.cms.pages?.aboutVision || brand.vision;

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen pb-20">
      <SubPageMotionHeader
        eyebrow={`${reraReg} · ${reraStatus}`}
        title={companyName}
        subtitle={aboutSubtitle}
        backHref="/"
      >
        <Link href="/shree-tower" className="btn-bronze-rect text-[0.75rem]">
          <span>Inspect Shree Tower 3D</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </SubPageMotionHeader>

      {/* Header Chapter */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 pt-10 sm:pt-14 space-y-8 sm:space-y-10 pb-10 sm:pb-16 border-b-[1px] border-[#1D1D1F]/12">
        {/* Mission & Vision Bento Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-[#0B0B0D] text-[#F6F3EC] rounded-[24px] border-[1px] border-white/10 p-7 sm:p-9 space-y-3 shadow-[0_18px_46px_rgba(17,18,20,0.16)] transition-transform duration-300 hover:-translate-y-1">
            <div className="w-10 h-10 rounded-full bg-[#161618] border-[1px] border-[#D4BE98]/35 flex items-center justify-center text-[#D4BE98]">
              <Target className="w-5 h-5" />
            </div>
            <span className="text-[0.6875rem] font-mono uppercase tracking-[0.16em] text-[#D4BE98] block pt-1">
              Our Mission
            </span>
            <h2 className="font-serif text-[1.625rem] font-normal text-[#FFFFFF]">Built for Generations</h2>
            <p className="text-[0.9375rem] text-[#F6F3EC]/75 leading-relaxed">
              {aboutMission}
            </p>
          </div>

          <div className="bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 rounded-[24px] p-7 sm:p-9 space-y-3 shadow-[0_14px_36px_rgba(17,18,20,0.06)] transition-transform duration-300 hover:-translate-y-1">
            <div className="w-10 h-10 rounded-full bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 flex items-center justify-center text-[#6E542B]">
              <Compass className="w-5 h-5" />
            </div>
            <span className="text-[0.6875rem] font-mono uppercase tracking-[0.16em] text-[#6E542B] font-semibold block pt-1">
              Our Vision
            </span>
            <h2 className="font-serif text-[1.625rem] font-normal text-[#1D1D1F]">
              Raising Assam Residential Standards
            </h2>
            <p className="text-[0.9375rem] text-[#484B52] leading-relaxed">
              {aboutVision}
            </p>
          </div>
        </div>
      </section>

      {/* Core Pillars */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 space-y-8 sm:space-y-10 border-b-[1px] border-[#1D1D1F]/12">
        <div className="space-y-2">
          <span className="text-[0.75rem] font-mono uppercase tracking-[0.2em] text-[#6E542B] font-semibold block">
            Core Principles
          </span>
          <h2 className="font-serif text-[2rem] sm:text-[2.75rem] font-normal text-[#1D1D1F]">
            How Every Project Is Delivered
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {brand.brand_pillars.map((pillar, idx) => (
            <div
              key={pillar.title}
              className="bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 rounded-[20px] space-y-3 hover:border-[#B59461] transition-all duration-300 hover:-translate-y-1 shadow-[0_10px_28px_rgba(17,18,20,0.05)]"
            >
              <span className="font-serif text-[1.75rem] font-normal text-[#6E542B] block leading-none">
                0{idx + 1}
              </span>
              <h3 className="text-[1rem] font-semibold text-[#1D1D1F]">
                {pillar.title}
              </h3>
              <p className="text-[0.8125rem] text-[#5A5D64] leading-relaxed">
                {pillar.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Executive Leadership Board */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-16 space-y-8 sm:space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <span className="text-[0.75rem] font-mono uppercase tracking-[0.2em] text-[#8D7147] block">
              Leadership Team
            </span>
            <h2 className="font-serif text-[2rem] sm:text-[2.75rem] font-normal text-[#1D1D1F]">
              Executive Board
            </h2>
          </div>

          <Link
            href="/team"
            className="btn-outline-editorial text-[0.75rem] inline-flex items-center gap-2 shrink-0"
          >
            <span>Meet Our Team</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#8D7147]" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {leadershipMembers.map((member) => (
            <Link
              key={member.name}
              href={`/team/${toUrlSlug(member.name)}`}
              aria-label={`View ${member.name} (${member.role}) profile`}
              className="block bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-7 rounded-[24px] text-center space-y-4 hover:border-[#B59461] transition-all duration-300 hover:-translate-y-1 group shadow-[0_12px_32px_rgba(17,18,20,0.05)]"
            >
              <div className="relative w-32 h-32 mx-auto rounded-full overflow-hidden border-[2px] border-[#B59461]/55 p-1 bg-[#F5F5F7]">
                <div className="relative w-[100%] h-[100%] rounded-full overflow-hidden">
                  <Image
                    src={member.photoSrc}
                    alt={`${member.name} — ${member.role}`}
                    fill
                    loading="lazy"
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
              </div>
              <div>
                <h3 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                  {member.name}
                </h3>
                <span className="text-[0.75rem] font-mono uppercase tracking-[0.14em] text-[#8D7147] block mt-1">
                  {member.role}
                </span>
                <span className="inline-flex items-center gap-1 text-[0.6875rem] font-mono text-[#6E542B] mt-3 group-hover:underline">
                  <span>View Governance Profile</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
