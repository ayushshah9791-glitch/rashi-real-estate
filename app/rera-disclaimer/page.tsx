"use client";

import React from "react";
import Link from "next/link";
import { siteData } from "@/lib/data";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import ArchitecturalReveal from "@/components/motion/ArchitecturalReveal";
import { ShieldCheck, MapPin, Building2, ArrowRight } from "lucide-react";

export default function ReraDisclaimerPage() {
  const { brand, projects } = siteData;
  const { shree_tower } = projects;

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen pb-24">
      <SubPageMotionHeader
        eyebrow="Regulatory Disclosure"
        title="RERA Compliance & Disclaimer"
        subtitle={`Official registration and buyer disclosure ledger for ${shree_tower.name}, Odalbakra, Guwahati.`}
        backHref="/"
      />
      <div className="w-[100%] max-w-4xl mx-auto px-5 sm:px-8 pt-14 space-y-8">
        <ArchitecturalReveal>
          <div className="bg-[#0B0B0D] text-[#F6F3EC] border-[1px] border-[#D4BE98]/35 rounded-[24px] p-7 sm:p-9 space-y-5 shadow-[0_18px_46px_rgba(17,18,20,0.16)]">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#161618] border-[1px] border-[#D4BE98]/40 text-[0.75rem] font-mono text-[#D4BE98]">
              <ShieldCheck className="w-4 h-4" />
              <span>{brand.rera_registration} · {brand.rera_status}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-[0.875rem] text-[#F6F3EC]/85">
              <div className="flex items-start gap-3">
                <Building2 className="w-4 h-4 text-[#D4BE98] shrink-0 mt-1" />
                <div>
                  <span className="text-[0.6875rem] font-mono uppercase text-[#D4BE98] block">Promoter</span>
                  <span>{brand.company_name}</span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#D4BE98] shrink-0 mt-1" />
                <div>
                  <span className="text-[0.6875rem] font-mono uppercase text-[#D4BE98] block">Project Site</span>
                  <span>{shree_tower.location.full_address}</span>
                </div>
              </div>
            </div>
          </div>
        </ArchitecturalReveal>

        <ArchitecturalReveal delayIndex={1}>
          <article className="bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-7 sm:p-11 rounded-[24px] space-y-6 text-[0.9375rem] text-[#484B52] leading-relaxed shadow-[0_12px_32px_rgba(17,18,20,0.06)]">
            <section className="space-y-2">
              <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                Official Regulatory Disclosure
              </h2>
              <p>
                {shree_tower.name} is developed by {brand.company_name} under registration {brand.rera_registration}. Homebuyers may inspect original sanctioned floor plans, title deeds, and statutory clearances directly at our Guwahati corporate office ({brand.contact.address.full_address}).
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                3D Visualization &amp; Measurement Disclaimer
              </h2>
              <p>
                The interactive 3D building exterior, interior walkthroughs, furniture arrangements, and landscaped courtyard animations on rashirealestate.com are digital visualizations designed for spatial comprehension. Unless expressly included in the executed Agreement for Sale, loose furniture, appliances, and decorative fittings shown in 3D walkthroughs are illustrative only.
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
            </div>
          </article>
        </ArchitecturalReveal>
      </div>
    </div>
  );
}
