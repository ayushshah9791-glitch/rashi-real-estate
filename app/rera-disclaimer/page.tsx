"use client";

import React from "react";
import Link from "next/link";
import { siteData } from "@/lib/data";
import { useSiteData } from "@/components/SiteDataProvider";
import { sanitizeExternalHref } from "@/lib/url-safety";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import ArchitecturalReveal from "@/components/motion/ArchitecturalReveal";
import { ShieldCheck, MapPin, Building2, ArrowRight, ExternalLink, FileCheck2 } from "lucide-react";

export default function ReraDisclaimerPage() {
  const ctx = useSiteData();
  const { brand, projects } = siteData;
  const { shree_tower } = projects;
  const companyName = ctx?.cms.brand.company_name || brand.company_name;
  const reraReg = ctx?.cms.brand.rera_registration || brand.rera_registration;
  const reraStatus = ctx?.cms.brand.rera_status || brand.rera_status;
  const siteAddress = ctx?.cms.brand.site_address || shree_tower.location.full_address;
  const reraIntro = ctx?.cms.pages?.reraIntro;
  const reraSections = ctx?.cms.pages?.reraSections;
  const reraCfg = ctx?.cms.reraConfig;

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen pb-24">
      <SubPageMotionHeader
        eyebrow="Assam RERA Statutory Disclosure"
        title="RERA Compliance & Buyer Disclaimer"
        subtitle={`Official regulatory ledger and area measurement disclosures for ${shree_tower.name}, Odalbakra, Guwahati.`}
        backHref="/"
      />
      <div className="w-[100%] max-w-4xl mx-auto px-5 sm:px-8 pt-14 space-y-8">
        <ArchitecturalReveal>
          <div className="bg-[#0B0B0D] text-[#F6F3EC] border-[1px] border-[#D4BE98]/35 rounded-[24px] p-7 sm:p-9 space-y-5 shadow-[0_18px_46px_rgba(17,18,20,0.16)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#161618] border-[1px] border-[#D4BE98]/40 text-[0.75rem] font-mono text-[#D4BE98]">
                <ShieldCheck className="w-4 h-4" />
                <span>{reraReg} · {reraStatus}</span>
              </div>
              <a
                href={sanitizeExternalHref(reraCfg?.authorityUrl, "rera", "https://rera.assam.gov.in/")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[0.75rem] font-mono text-[#FFFFFF] hover:text-[#D4BE98] underline underline-offset-4"
              >
                <span>Verify on {reraCfg?.authorityName || "Assam RERA Portal"}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-[0.875rem] text-[#F6F3EC]/85">
              <div className="flex items-start gap-3">
                <Building2 className="w-4 h-4 text-[#D4BE98] shrink-0 mt-1" />
                <div>
                  <span className="text-[0.6875rem] font-mono uppercase text-[#D4BE98] block">Promoter &amp; Warranty</span>
                  <span>{companyName} · {reraCfg?.structuralWarrantyYears ?? 5}-Year RERA Defect Liability</span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#D4BE98] shrink-0 mt-1" />
                <div>
                  <span className="text-[0.6875rem] font-mono uppercase text-[#D4BE98] block">Project Site</span>
                  <span>{siteAddress}</span>
                </div>
              </div>
            </div>
            {reraCfg && (
              <div className="pt-4 border-t-[1px] border-white/12 grid grid-cols-1 sm:grid-cols-2 gap-4 text-[0.8125rem] text-[#F6F3EC]/75">
                <p>{reraCfg.escrowBankNote}</p>
                <p>{reraCfg.carpetAreaNote}</p>
              </div>
            )}
          </div>
        </ArchitecturalReveal>

        <ArchitecturalReveal delayIndex={1}>
          <article className="bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-7 sm:p-11 rounded-[24px] space-y-6 text-[0.9375rem] text-[#484B52] leading-relaxed shadow-[0_12px_32px_rgba(17,18,20,0.06)]">
            {reraIntro && (
              <p className="p-4 rounded-[14px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 text-[#1D1D1F]">
                {reraIntro}
              </p>
            )}
            {reraSections && reraSections.length > 0 && (
              <div className="space-y-4 border-b-[1px] border-[#1D1D1F]/10 pb-5">
                {reraSections.map((sec, idx) => (
                  <section key={idx} className="space-y-1.5">
                    <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                      {sec.heading}
                    </h2>
                    <p>{sec.body}</p>
                  </section>
                ))}
              </div>
            )}
            <section className="space-y-2">
              <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                1. Mandatory RERA Disclosures Under Section 11
              </h2>
              <p>
                {shree_tower.name} is developed by {brand.company_name} under registration <strong>{brand.rera_registration}</strong>. Prospective buyers are encouraged to inspect original sanctioned building plans, structural clearances, land title deeds, encumbrance certificates, and quarterly construction updates directly at our Guwahati corporate office ({brand.contact.address.full_address}) or via the official{" "}
                <a
                  href="https://rera.assam.gov.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#8D7147] underline underline-offset-4"
                >
                  Assam RERA portal
                </a>
                .
              </p>
            </section>

            <section className="space-y-2 rounded-[16px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 p-5">
              <div className="flex items-center gap-2 text-[#1D1D1F] font-semibold">
                <FileCheck2 className="w-4 h-4 text-[#8D7147]" />
                <h2 className="font-serif text-[1.25rem] font-normal">
                  2. RERA Carpet Area vs. Super Built-Up Area (SBUA)
                </h2>
              </div>
              <p className="text-[0.875rem]">
                Under Section 2(k) of the Real Estate (Regulation and Development) Act, 2016, apartment sales and allotments are strictly governed by <strong>RERA Carpet Area</strong> (net usable internal floor area plus internal partition walls, excluding external walls, common lobbies, and open balconies). Floor plan cards and brochures reference both <strong>Super Built-Up Area (SBUA)</strong> for project layout comparison and exact room metric dimensions (`m`) for buyer clarity. Request your unit&apos;s exact statutory RERA Carpet Area breakdown sheet before booking.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                3. 3D Visualization, Furniture &amp; Surrounding Context Disclaimer
              </h2>
              <p>
                Interactive 3D building exteriors, balcony horizon views, courtyard landscaping animations, lighting sliders, and interior furniture in the 3D walkthrough are architectural illustrations for buyer comprehension. Loose furniture, ceiling coves, decorative lighting, and appliances shown in virtual rooms do not form part of standard builder specifications unless expressly committed in the executed Agreement for Sale.
              </p>
            </section>

            <div className="pt-4 border-t-[1px] border-[#1D1D1F]/10 flex flex-wrap gap-3">
              <a
                href="/api/brochure"
                download="Shree-Tower-Official-Dossier.html"
                className="btn-emerald-rect text-[0.75rem]"
              >
                <span>Download Official Dossier</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#D4BE98]" />
              </a>
              <Link href="/contact" className="btn-hairline-dark text-[0.75rem]">
                <span>Request Document Inspection</span>
              </Link>
              <Link href="/privacy-policy" className="btn-hairline-dark text-[0.75rem]">
                <span>DPDP Privacy Notice</span>
              </Link>
            </div>
          </article>
        </ArchitecturalReveal>
      </div>
    </div>
  );
}
