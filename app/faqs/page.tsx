"use client";

import React, { useState } from "react";
import { siteData } from "@/lib/data";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import ArchitecturalReveal from "@/components/motion/ArchitecturalReveal";
import { Search, ChevronDown, Phone, MessageCircle } from "lucide-react";

export default function FaqsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const { faqs, brand } = siteData;

  const filteredFaqs = faqs.filter(
    (f) =>
      f.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.answer.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="bg-[#F6F3EC] text-[#111214] min-h-screen pb-20">
      <SubPageMotionHeader
        eyebrow="Buyer Support Desk"
        title="Frequently Asked Questions"
        subtitle="Direct answers regarding RERA compliance, Odalbakra pricing slabs, home loans, and floor availability at Shree Tower."
        backHref="/"
      />
      <div className="max-w-4xl mx-auto px-5 sm:px-8 pt-14 space-y-10">
        <ArchitecturalReveal>

        {/* Filter Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#6E542B] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter questions (RERA, Odalbakra, 2 BHK, loan, possession)..."
            className="w-[100%] pl-11 pr-4 py-3.5 rounded-full bg-[#FFFFFF] border-[1px] border-[#111214]/15 text-[0.875rem] text-[#111214] focus:border-[#B59461] focus:outline-none shadow-[0_4px_18px_rgba(17,18,20,0.04)]"
          />
        </div>

        {/* Accordion List */}
        <div className="space-y-3">
          {filteredFaqs.map((faq, idx) => {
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
                  className="w-[100%] px-6 py-4.5 flex items-center justify-between gap-4 text-left cursor-pointer"
                  aria-expanded={isOpen}
                >
                  <span className="text-[0.9375rem] font-semibold text-[#111214]">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#6E542B] shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 pt-1 text-[0.875rem] text-[#484B52] leading-relaxed border-t-[1px] border-[#111214]/8">
                    <p>{faq.answer}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Direct Sales Help Panel */}
        <div className="bg-[#111214] text-[#F6F3EC] p-8 sm:p-10 rounded-[28px] border-[1px] border-[#D4BE98]/30 text-center space-y-4 shadow-[0_22px_54px_rgba(17,18,20,0.2)]">
          <h2 className="font-serif text-[1.75rem] font-normal text-[#FFFFFF]">
            Direct Sales Coordinator Assistance
          </h2>
          <p className="text-[0.875rem] text-[#F6F3EC]/75 max-w-lg mx-auto">
            Need customized payment schedules or bank loan eligibility checks in Guwahati? Reach our team directly.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <a
              href={`tel:+91${brand.contact.phone_primary}`}
              className="btn-bronze-rect text-[0.75rem] font-mono"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call +91 {brand.contact.phone_primary}</span>
            </a>
            <a
              href={brand.social_links.whatsapp}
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
