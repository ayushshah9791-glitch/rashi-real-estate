"use client";

import React, { useMemo, useState } from "react";
import { faqIndexedTokens, siteData } from "@/lib/data";
import { useSiteData } from "@/components/SiteDataProvider";
import { useDebounce } from "@/lib/useDebounce";
import { buildSafeTelHref, sanitizeExternalHref } from "@/lib/url-safety";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import ArchitecturalReveal from "@/components/motion/ArchitecturalReveal";
import { Search, ChevronDown, Phone, MessageCircle, SearchX, RotateCcw } from "lucide-react";

export default function FaqsPage() {
  const ctx = useSiteData();
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedQuery = useDebounce(searchQuery, 200);
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const { brand } = siteData;
  const phonePrimary = ctx?.cms.brand.phone_primary || brand.contact.phone_primary;
  const safeTelHref = buildSafeTelHref(phonePrimary);
  const whatsappUrl = sanitizeExternalHref(
    ctx?.cms.brand.whatsapp || brand.social_links.whatsapp,
    "whatsapp",
    "https://wa.me/917099032601"
  );
  const faqs = ctx?.cms.faqs && ctx.cms.faqs.length > 0 ? ctx.cms.faqs : siteData.faqs;

  const isDebouncing = searchQuery.trim() !== debouncedQuery.trim();

  const indexed = useMemo(
    () =>
      faqs === siteData.faqs
        ? faqIndexedTokens
        : faqs.map((faq, index) => ({
            index,
            faq,
            searchBlob: `${faq.question} ${faq.answer}`.toLowerCase(),
          })),
    [faqs]
  );

  const filteredFaqs = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return faqs;
    return indexed.filter((item) => item.searchBlob.includes(q)).map((item) => item.faq);
  }, [faqs, indexed, debouncedQuery]);

  const faqSchema = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: f.answer,
        },
      })),
    }),
    [faqs]
  );

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen pb-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c"),
        }}
      />
      <SubPageMotionHeader
        eyebrow="Buyer Support Desk"
        title="Frequently Asked Questions"
        subtitle="Direct answers regarding RERA compliance, Odalbakra pricing slabs, home loans, and floor availability at Shree Tower."
        backHref="/"
      />
      <div className="w-[100%] max-w-4xl mx-auto px-5 sm:px-8 pt-14 space-y-10">
        <ArchitecturalReveal>
          {/* Debounced Filter Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#6E542B] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Filter frequently asked questions"
              placeholder="Filter questions (RERA, Odalbakra, 2 BHK, loan, possession)..."
              className="w-[100%] pl-11 pr-24 py-3.5 rounded-full bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/15 text-[0.875rem] text-[#1D1D1F] focus:border-[#B59461] focus:outline-none shadow-[0_4px_18px_rgba(17,18,20,0.04)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[0.6875rem] font-mono uppercase tracking-wider text-[#6E542B] hover:text-[#1D1D1F] py-[0.35em] px-[0.85em] rounded-full bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {/* Skeleton Shimmer while Debouncing OR Live Accordion / Empty State */}
          <div className="space-y-3 mt-6">
            {isDebouncing ? (
              <div aria-busy="true" aria-label="Filtering questions" className="space-y-3">
                {[0, 1, 2].map((sk) => (
                  <div
                    key={sk}
                    className="h-[68px] w-[100%] rounded-[20px] border-[1px] border-[#1D1D1F]/8 bg-[#FFFFFF]/70 animate-pulse px-6 flex items-center justify-between"
                  >
                    <div className="h-3.5 w-[62%] rounded bg-[#0B0B0D]/10" />
                    <div className="h-4 w-4 rounded-full bg-[#0B0B0D]/10" />
                  </div>
                ))}
              </div>
            ) : filteredFaqs.length === 0 ? (
              <div className="rounded-[24px] border-[1px] border-[#1D1D1F]/12 bg-[#FFFFFF] p-8 sm:p-10 text-center space-y-4 shadow-[0_10px_28px_rgba(17,18,20,0.05)]">
                <div className="w-12 h-12 mx-auto rounded-full bg-[#FBFBFD] border-[1px] border-[#B59461]/40 flex items-center justify-center text-[#6E542B]">
                  <SearchX className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-serif text-[1.5rem] text-[#1D1D1F]">
                    No Matching Questions Found
                  </h2>
                  <p className="text-[0.875rem] text-[#5A5D64] max-w-md mx-auto">
                    Nothing matched &ldquo;{debouncedQuery}&rdquo;. Try searching RERA, Odalbakra, parking, or speak with our Guwahati sales desk directly.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0B0B0D] text-[#F6F3EC] text-[0.75rem] font-mono py-[0.55em] px-[1.3em] cursor-pointer hover:bg-[#6E542B] transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Show All FAQs</span>
                  </button>
                  <a
                    href={safeTelHref}
                    className="inline-flex items-center gap-1.5 rounded-full border-[1px] border-[#1D1D1F]/20 bg-[#FBFBFD] text-[#1D1D1F] text-[0.75rem] font-mono py-[0.55em] px-[1.3em]"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#6E542B]" />
                    <span>Ask Sales Desk</span>
                  </a>
                </div>
              </div>
            ) : (
              filteredFaqs.map((faq, idx) => {
                const isOpen = openIndex === idx;
                return (
                  <div
                    key={faq.question}
                    className={`rounded-[20px] border-[1px] transition-all duration-300 ${
                      isOpen
                        ? "bg-[#FFFFFF] border-[#8D7147] shadow-[0_14px_34px_rgba(17,18,20,0.09)]"
                        : "bg-[#FFFFFF] border-[#1D1D1F]/16 hover:border-[#8D7147]/60"
                    }`}
                  >
                    <button
                      onClick={() => setOpenIndex(isOpen ? null : idx)}
                      className="w-[100%] px-6 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                      aria-expanded={isOpen}
                    >
                      <span className="text-[0.9375rem] font-semibold text-[#1D1D1F]">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#6E542B] shrink-0 transition-transform duration-200 ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-6 pb-5 pt-1 text-[0.875rem] text-[#484B52] leading-relaxed border-t-[1px] border-[#1D1D1F]/8">
                        <p>{faq.answer}</p>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Direct Sales Help Panel */}
          <div className="bg-[#0B0B0D] text-[#F6F3EC] p-8 sm:p-10 mt-10 rounded-[28px] border-[1px] border-[#D4BE98]/30 text-center space-y-4 shadow-[0_22px_54px_rgba(17,18,20,0.2)]">
            <h2 className="font-serif text-[1.75rem] font-normal text-[#FFFFFF]">
              Direct Sales Coordinator Assistance
            </h2>
            <p className="text-[0.875rem] text-[#F6F3EC]/75 max-w-lg mx-auto">
              Need customized payment schedules or bank loan eligibility checks in Guwahati? Reach our team directly.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <a
                href={safeTelHref}
                className="btn-bronze-rect text-[0.75rem] font-mono"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Call +91 {phonePrimary}</span>
              </a>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-hairline-rect text-[0.75rem] font-mono"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#D4BE98]" />
                <span>WhatsApp Chat</span>
              </a>
            </div>
          </div>
        </ArchitecturalReveal>
      </div>
    </div>
  );
}
