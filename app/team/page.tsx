"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { siteData, getAssetUrl } from "@/lib/data";
import { useSiteData } from "@/components/SiteDataProvider";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import ArchitecturalReveal from "@/components/motion/ArchitecturalReveal";
import { toUrlSlug } from "@/lib/informative-pages";
import { Quote, ArrowRight, ShieldCheck } from "lucide-react";

export default function TeamAndTestimonialsPage() {
  const ctx = useSiteData();
  const { brand, team } = siteData;
  const companyName = ctx?.cms.brand.company_name || brand.company_name;
  const reraReg = ctx?.cms.brand.rera_registration || brand.rera_registration;
  const teamMembers =
    ctx?.cms.teamConfig?.leadershipMembers?.length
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
  const testimonialsHeading =
    ctx?.cms.teamConfig?.testimonialsHeading || "Shree Tower Resident Testimonials";
  const testimonials =
    ctx?.cms.testimonials && ctx.cms.testimonials.length > 0
      ? ctx.cms.testimonials.map((t) => ({ author: t.name, project: t.role, review: t.quote }))
      : siteData.testimonials;

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen pb-24">
      <SubPageMotionHeader
        eyebrow={`${companyName} · Leadership & Community`}
        title="Leadership & Homeowners"
        subtitle="Meet the leadership board guiding Rashi Real Estate in Guwahati alongside verified Shree Tower homeowner perspectives."
        backHref="/"
      />
      <div className="w-[100%] max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 pt-14 space-y-20">
        {/* Leadership Board */}
        <section className="space-y-8">
          <ArchitecturalReveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-[1px] border-[#1D1D1F]/12 pb-6">
            <div>
              <span className="text-[0.6875rem] font-mono uppercase tracking-[0.22em] text-[#8D7147] block">
                01 / Executive Leadership
              </span>
              <h2 className="font-serif text-[2rem] sm:text-[2.75rem] font-normal text-[#1D1D1F] mt-1">
                Directors &amp; Management
              </h2>
            </div>
            <span className="inline-flex items-center gap-2 text-[0.75rem] font-mono text-[#6E542B]">
              <ShieldCheck className="w-4 h-4" />
              <span>{reraReg}</span>
            </span>
          </ArchitecturalReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {teamMembers.map((member, idx) => (
              <ArchitecturalReveal key={member.name} delayIndex={idx} variant="scale">
                <Link
                  href={`/team/${toUrlSlug(member.name)}`}
                  className="block bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 rounded-[24px] p-7 text-center space-y-4 shadow-[0_12px_32px_rgba(17,18,20,0.06)] hover:border-[#B59461] transition-colors group"
                >
                  <div className="relative w-28 h-28 mx-auto rounded-full overflow-hidden border-[2px] border-[#D4BE98]/60 bg-[#F5F5F7]">
                    <Image
                      src={member.photoSrc}
                      alt={`${member.name} - ${member.role}`}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div>
                    <h3 className="font-serif text-[1.5rem] text-[#1D1D1F]">{member.name}</h3>
                    <span className="text-[0.75rem] font-mono uppercase tracking-[0.16em] text-[#8D7147] block mt-1">
                      {member.role}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[0.6875rem] font-mono text-[#6E542B] mt-3 group-hover:underline">
                      <span>View Governance Profile</span>
                      <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </Link>
              </ArchitecturalReveal>
            ))}
          </div>
        </section>

        {/* Homeowner Testimonials */}
        <section className="space-y-8">
          <ArchitecturalReveal className="border-b-[1px] border-[#1D1D1F]/12 pb-6">
            <span className="text-[0.6875rem] font-mono uppercase tracking-[0.22em] text-[#8D7147] block">
              02 / Homeowner Experiences
            </span>
            <h2 className="font-serif text-[2rem] sm:text-[2.75rem] font-normal text-[#1D1D1F] mt-1">
              {testimonialsHeading}
            </h2>
          </ArchitecturalReveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {testimonials.map((t, idx) => (
              <ArchitecturalReveal key={t.author} delayIndex={idx % 2} variant="rise">
                <blockquote className="h-[100%] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 rounded-[24px] p-7 sm:p-8 flex flex-col justify-between space-y-5 shadow-[0_12px_32px_rgba(17,18,20,0.05)]">
                  <div className="space-y-3">
                    <Quote className="w-6 h-6 text-[#D4BE98]" />
                    <p className="text-[0.9375rem] text-[#484B52] leading-relaxed">
                      &ldquo;{t.review}&rdquo;
                    </p>
                  </div>
                  <footer className="pt-4 border-t-[1px] border-[#1D1D1F]/10 flex items-center justify-between gap-3">
                    <cite className="not-italic font-serif text-[1.25rem] text-[#1D1D1F]">
                      {t.author}
                    </cite>
                    <Link
                      href={`/testimonials/${toUrlSlug(t.author)}`}
                      className="inline-flex items-center gap-1 text-[0.6875rem] font-mono uppercase tracking-wider text-[#6E542B] hover:underline"
                    >
                      <span>{t.project} · Read Story</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </footer>
                </blockquote>
              </ArchitecturalReveal>
            ))}
          </div>
        </section>

        <div className="flex justify-center pt-4">
          <Link href="/schedule-site-visit" className="btn-emerald-rect text-[0.75rem]">
            <span>Meet Our Sales Desk in Guwahati</span>
            <ArrowRight className="w-4 h-4 text-[#D4BE98]" />
          </Link>
        </div>
      </div>
    </div>
  );
}
