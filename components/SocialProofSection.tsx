"use client";

import React from "react";
import Link from "next/link";
import { siteData } from "@/lib/data";
import { toUrlSlug } from "@/lib/informative-pages";
import { useSiteData } from "@/components/SiteDataProvider";
import {
  Quote,
  ShieldCheck,
  Star,
  ArrowUpRight,
} from "lucide-react";

export default function SocialProofSection() {
  const ctx = useSiteData();
  const reraReg = ctx?.cms.brand.rera_registration || siteData.brand.rera_registration;
  const testimonials =
    ctx?.cms.testimonials && ctx.cms.testimonials.length > 0
      ? ctx.cms.testimonials.map((t) => ({ author: t.name, project: t.role, review: t.quote }))
      : siteData.testimonials;

  return (
    <section
      id="social-proof"
      aria-label="Homeowner Reviews and Social Share Card"
      className="relative w-[100%] bg-[#FFFFFF] text-[#1D1D1F] border-t-[1px] border-[#1D1D1F]/10 py-12 sm:py-20 lg:py-24 px-4 sm:px-8 lg:px-12"
    >
      <div className="w-[100%] max-w-[1440px] mx-auto space-y-10 sm:space-y-14">
        {/* Section Header + RERA Trust Bar */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 border-b-[1px] border-[#111214]/10 pb-6 sm:pb-8">
          <div className="space-y-2.5 max-w-2xl">
            <span className="text-[0.6875rem] font-mono uppercase tracking-[0.24em] text-[#6E542B] font-semibold block">
              Trusted Across Guwahati
            </span>
            <h2 className="font-sans font-light text-[1.875rem] sm:text-[3rem] leading-[1.08] tracking-[-0.025em] text-[#111214]">
              Homeowner Voices &amp;{" "}
              <span className="font-serif italic text-[#6E542B]">Verified Proof.</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 py-[0.45em] px-[1em] rounded-full bg-[#F6F3EC] border-[1px] border-[#111214]/12 text-[0.6875rem] font-mono text-[#111214]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#6E542B]" />
              <span>{reraReg}</span>
            </span>
            <Link
              href="/team"
              className="inline-flex items-center gap-1.5 py-[0.45em] px-[1em] rounded-full border-[1px] border-[#111214]/15 hover:border-[#6E542B] text-[0.6875rem] font-mono text-[#111214] transition-colors"
            >
              <span>Leadership &amp; Reviews</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#6E542B]" />
            </Link>
          </div>
        </div>

        {/* Homeowner Testimonials Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {testimonials.map((t) => (
            <article
              key={t.author}
              className="rounded-[22px] bg-[#F5F5F7] border-[1px] border-[#1D1D1F]/10 p-5 sm:p-6 flex flex-col justify-between space-y-4 shadow-[0_10px_28px_rgba(0,0,0,0.04)]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div role="img" className="flex items-center gap-0.5 text-[#A67C52]" aria-label="5 out of 5 stars">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                  <Quote className="w-4 h-4 text-[#111214]/20" />
                </div>
                <p className="text-[0.875rem] text-[#111214]/85 leading-relaxed">
                  &ldquo;{t.review}&rdquo;
                </p>
              </div>

              <div className="pt-3 border-t-[1px] border-[#111214]/10 flex items-end justify-between gap-2">
                <div>
                  <p className="font-serif text-[1.0625rem] font-semibold text-[#111214] leading-tight">
                    {t.author}
                  </p>
                  <p className="text-[0.6875rem] font-mono text-[#6E542B] mt-0.5">
                    {t.project}
                  </p>
                </div>
                <Link
                  href={`/testimonials/${toUrlSlug(t.author)}`}
                  className="min-h-[28px] inline-flex items-center px-1.5 text-[0.6875rem] font-mono text-[#6E542B] hover:underline shrink-0"
                >
                  Story &rarr;
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
