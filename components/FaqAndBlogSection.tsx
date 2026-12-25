"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { siteData, getAssetUrl } from "@/lib/data";
import { useSiteData } from "@/components/SiteDataProvider";
import EditorialReveal from "@/components/ui/EditorialReveal";
import MagneticButton from "@/components/ui/MagneticButton";
import { ChevronDown, ArrowRight, BookOpen } from "lucide-react";

export default function FaqAndBlogSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const ctx = useSiteData();
  const faqs = ctx?.cms.faqs && ctx.cms.faqs.length > 0 ? ctx.cms.faqs : siteData.faqs;
  const { blog_posts } = siteData;

  const featuredPost = blog_posts[0];
  const featuredImg = getAssetUrl(featuredPost.featured_image.local_path);

  return (
    <section
      id="faq-journal"
      className="bg-[#F5F5F7] text-[#1D1D1F] border-t-[1px] border-[#1D1D1F]/10 py-12 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-8"
    >
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Buyer Questions Column */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-end justify-between border-b-[1px] border-[#111214]/12 pb-5">
            <div className="space-y-2">
              <EditorialReveal variant="clip">
                <span className="text-[0.75rem] font-mono uppercase tracking-[0.2em] text-[#8D7147] block">
                  Buyer Guidance
                </span>
              </EditorialReveal>
              <EditorialReveal variant="clip" delay={0.08}>
                <h2 className="font-sans font-light text-[2rem] sm:text-[2.75rem] tracking-[-0.025em] text-[#111214] leading-[1.1]">
                  Frequently Asked{" "}
                  <span className="font-serif italic text-[#8D7147]">Questions</span>
                </h2>
              </EditorialReveal>
            </div>

            <Link
              href="/faqs"
              className="hidden sm:inline-flex items-center gap-1.5 text-[0.75rem] font-mono uppercase tracking-wider text-[#8D7147] hover:text-[#111214] transition-colors shrink-0"
            >
              <span>All FAQs</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {faqs.slice(0, 6).map((faq, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div
                  key={faq.question}
                  className={`rounded-[20px] border-[1px] transition-all duration-300 ${
                    isOpen
                      ? "bg-[#FFFFFF] border-[#B59461] shadow-[0_12px_30px_rgba(17,18,20,0.08)]"
                      : "bg-[#FFFFFF]/80 border-[#111214]/10 hover:border-[#111214]/25"
                  }`}
                >
                  <button
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="w-[100%] px-5 sm:px-6 py-4.5 flex items-center justify-between gap-4 text-left cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <span className="text-[0.9375rem] font-semibold text-[#111214]">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#8D7147] shrink-0 transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-5 sm:px-6 pb-5 pt-1 text-[0.875rem] text-[#5A5D64] leading-relaxed border-t-[1px] border-[#111214]/8">
                      <p>{faq.answer}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Featured Journal Article Column */}
        <div className="lg:col-span-5 space-y-6">
          <div className="flex items-end justify-between border-b-[1px] border-[#111214]/12 pb-5">
            <div className="space-y-2">
              <EditorialReveal variant="clip">
                <span className="text-[0.75rem] font-mono uppercase tracking-[0.2em] text-[#8D7147] block">
                  From the Journal
                </span>
              </EditorialReveal>
              <EditorialReveal variant="clip" delay={0.08}>
                <h2 className="font-sans font-light text-[2rem] sm:text-[2.75rem] tracking-[-0.025em] text-[#111214] leading-[1.1]">
                  Editorial{" "}
                  <span className="font-serif italic text-[#8D7147]">Note</span>
                </h2>
              </EditorialReveal>
            </div>

            <Link
              href="/blog"
              className="inline-flex items-center gap-1.5 text-[0.75rem] font-mono uppercase tracking-wider text-[#8D7147] hover:text-[#111214] transition-colors shrink-0"
            >
              <span>All Posts</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <article className="bg-[#FFFFFF] border-[1px] border-[#111214]/10 rounded-[24px] overflow-hidden flex flex-col shadow-[0_14px_38px_rgba(17,18,20,0.06)] hover:border-[#B59461] transition-colors">
            <div className="relative w-[100%] h-[230px] overflow-hidden border-b-[1px] border-[#111214]/10 bg-[#EBE6DC]">
              <Image
                src={featuredImg}
                alt={featuredPost.title}
                fill
                loading="lazy"
                decoding="async"
                className="object-cover"
              />
            </div>

            <div className="p-6 sm:p-7 space-y-4">
              <div className="flex items-center gap-2 text-[0.75rem] font-mono text-[#8D7147]">
                <BookOpen className="w-3.5 h-3.5" />
                <span>{featuredPost.category}</span>
                <span aria-hidden="true">/</span>
                <span>{featuredPost.date}</span>
              </div>

              <h3 className="font-serif text-[1.5rem] font-normal text-[#111214] leading-snug">
                {featuredPost.title}
              </h3>

              <p className="text-[0.875rem] text-[#5A5D64] leading-relaxed line-clamp-3">
                {featuredPost.summary}
              </p>

              <div className="pt-2">
                <MagneticButton
                  href={`/blog/${featuredPost.slug}`}
                  variant="obsidian"
                  className="text-[0.75rem] uppercase tracking-[0.08em]"
                >
                  <span>Read Full Article</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#D4BE98]" />
                </MagneticButton>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
