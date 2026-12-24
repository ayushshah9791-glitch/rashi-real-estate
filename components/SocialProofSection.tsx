"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { siteData } from "@/lib/data";
import {
  Check,
  Copy,
  MessageCircle,
  Quote,
  Share2,
  ShieldCheck,
  Star,
  ArrowUpRight,
} from "lucide-react";

const SHARE_URL = "https://rashi-real-estate.vercel.app";

export default function SocialProofSection() {
  const [copied, setCopied] = useState(false);
  const { brand, testimonials } = siteData;

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(SHARE_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(
    `Explore Shree Tower by Rashi Real Estate (Odalbakra, Guwahati • RERA Approved 2 & 3 BHK):\n${SHARE_URL}`
  )}`;

  return (
    <section
      id="social-proof"
      aria-label="Homeowner Reviews and Social Share Card"
      className="relative w-[100%] bg-[#FFFFFF] text-[#111214] border-t-[1px] border-[#111214]/10 py-12 sm:py-20 lg:py-24 px-4 sm:px-8 lg:px-12"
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
              <span>{brand.rera_registration}</span>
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
              className="rounded-[18px] bg-[#F6F3EC] border-[1px] border-[#111214]/10 p-5 sm:p-6 flex flex-col justify-between space-y-4 shadow-[0_8px_24px_rgba(17,18,20,0.04)]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-0.5 text-[#A67C52]" aria-label="5 out of 5 stars">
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

              <div className="pt-3 border-t-[1px] border-[#111214]/10">
                <p className="font-serif text-[1.0625rem] font-semibold text-[#111214] leading-tight">
                  {t.author}
                </p>
                <p className="text-[0.6875rem] font-mono text-[#6E542B] mt-0.5">
                  {t.project}
                </p>
              </div>
            </article>
          ))}
        </div>

        {/* Shareable Link Preview Banner (Live WhatsApp / Social Link Preview Card) */}
        <div className="rounded-[22px] bg-[#111214] text-[#F6F3EC] border-[1px] border-[#D4BE98]/30 overflow-hidden shadow-[0_20px_56px_rgba(17,18,20,0.18)] grid grid-cols-1 lg:grid-cols-12 items-center">
          <div className="lg:col-span-5 relative w-[100%] aspect-[1200/630] bg-[#0D0E12] border-b-[1px] lg:border-b-0 lg:border-r-[1px] border-white/10">
            <Image
              src="/assets/og-shree-tower.jpg"
              alt="Shree Tower social share link preview banner"
              fill
              sizes="(max-width: 1024px) 100vw, 42vw"
              className="object-cover"
            />
          </div>

          <div className="lg:col-span-7 p-5 sm:p-8 lg:p-10 space-y-4">
            <div className="inline-flex items-center gap-2 text-[0.6875rem] font-mono uppercase tracking-[0.2em] text-[#D4BE98]">
              <Share2 className="w-3.5 h-3.5" />
              <span>Official Business Share Banner</span>
            </div>

            <div className="space-y-1.5">
              <h3 className="font-serif text-[1.5rem] sm:text-[2rem] text-[#FFFFFF] leading-tight">
                {brand.company_name} — Shree Tower, Guwahati
              </h3>
              <p className="text-[0.875rem] text-[#F6F3EC]/80 leading-relaxed max-w-2xl">
                Share this link directly on WhatsApp, Instagram, or Facebook — the architectural photo of Shree Tower and RERA-approved project overview appear automatically.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="rounded-full bg-[#FFFFFF] text-[#111214] hover:bg-[#EBE6DC] py-[0.62em] px-[1.35em] text-[0.75rem] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "Link Copied!" : "Copy Share Link"}</span>
              </button>

              <a
                href={whatsappShareHref}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-[#D4BE98] text-[#111214] hover:bg-[#E5D2AA] py-[0.62em] px-[1.35em] text-[0.75rem] font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Share on WhatsApp</span>
              </a>

              <a
                href={brand.social_links.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border-[1px] border-white/25 hover:border-[#D4BE98] text-[#F6F3EC] py-[0.58em] px-[1.15em] text-[0.75rem] font-mono inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Instagram</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#D4BE98]" />
              </a>

              <a
                href={brand.social_links.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border-[1px] border-white/25 hover:border-[#D4BE98] text-[#F6F3EC] py-[0.58em] px-[1.15em] text-[0.75rem] font-mono inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Facebook</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#D4BE98]" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
