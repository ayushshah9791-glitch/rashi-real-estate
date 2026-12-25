"use client";

import React from "react";
import Link from "next/link";
import { siteData } from "@/lib/data";
import { useSiteData } from "@/components/SiteDataProvider";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import ArchitecturalReveal from "@/components/motion/ArchitecturalReveal";

export default function TermsAndConditionsPage() {
  const ctx = useSiteData();
  const { brand, projects } = siteData;
  const { shree_tower } = projects;
  const companyName = ctx?.cms.brand.company_name || brand.company_name;
  const reraReg = ctx?.cms.brand.rera_registration || brand.rera_registration;
  const officeAddr = ctx?.cms.brand.office_address || brand.contact.address.full_address;
  const email = ctx?.cms.brand.email || brand.contact.email;
  const phone1 = ctx?.cms.brand.phone_primary || brand.contact.phone_primary;
  const phone2 = ctx?.cms.brand.phone_secondary || brand.contact.phone_secondary;
  const termsIntro = ctx?.cms.pages?.termsIntro;
  const termsSections = ctx?.cms.pages?.termsSections;

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen pb-24">
      <SubPageMotionHeader
        eyebrow="Website Usage & Buyer Terms"
        title="Terms & Conditions"
        subtitle={`${companyName} · rashirealestate.com · ${reraReg}`}
        backHref="/"
      />
      <div className="w-[100%] max-w-4xl mx-auto px-5 sm:px-8 pt-14 space-y-8">
        <ArchitecturalReveal>
          <article className="bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-7 sm:p-11 rounded-[24px] space-y-7 text-[0.9375rem] text-[#484B52] leading-relaxed shadow-[0_12px_32px_rgba(17,18,20,0.06)]">
            {termsIntro && (
              <p className="p-4 rounded-[14px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 text-[#1D1D1F]">
                {termsIntro}
              </p>
            )}
            {termsSections && termsSections.length > 0 && (
              <div className="space-y-4 border-b-[1px] border-[#1D1D1F]/10 pb-6">
                {termsSections.map((sec, idx) => (
                  <section key={idx} className="space-y-1.5">
                    <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                      {sec.heading}
                    </h2>
                    <p>{sec.body}</p>
                  </section>
                ))}
              </div>
            )}
            <section className="space-y-2.5">
              <h2 className="font-serif text-[1.5rem] font-normal text-[#1D1D1F]">
                Office &amp; Agreement Summary
              </h2>
              <p>
                Operated by {companyName} ({officeAddr}) under {reraReg}. For direct inquiries, call +91 {phone1} / +91 {phone2} or write to {email}.
              </p>
            </section>
            <section className="space-y-2.5">
              <h2 className="font-serif text-[1.5rem] font-normal text-[#1D1D1F]">
                1. Acceptance of Terms
              </h2>
              <p>
                By accessing rashirealestate.com, operated by {brand.company_name} ({brand.contact.address.full_address}), you agree to be bound by these Terms &amp; Conditions and our{" "}
                <Link href="/privacy-policy" className="text-[#8D7147] underline underline-offset-4">
                  Privacy Policy
                </Link>
                .
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                2. Project Representation &amp; Architectural Illustrations
              </h2>
              <p>
                Information published on this website for {shree_tower.name} ({shree_tower.location.full_address})—including 3D building views, interactive floorplans, walkthrough proportions, interior renders, and landscaping—is provided to assist homebuyers in understanding the planned residential layout of Block A and Block B.
              </p>
              <p>
                All formal allotment terms, Super Built-Up Area (SBUA) measurements, payment schedules, and specifications are governed solely by the final Agreement for Sale executed between the buyer and {brand.company_name} in accordance with Assam Real Estate Regulatory Authority ({brand.rera_registration}) filings.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                3. Pricing, Availability &amp; Site Visits
              </h2>
              <p>
                Unit availability badges displayed in the 3D configurator are indicative snapshots and are confirmed directly by our sales desk at {brand.contact.address.building}, {brand.contact.address.street}, {brand.contact.address.city}. Submitting a Site Visit or Contact form does not constitute a unit allotment or financial commitment.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                4. Intellectual Property
              </h2>
              <p>
                All brand marks, official logos, project renders, CAD floor plans, copy, and interactive 3D assets on this website remain the property of {brand.company_name} and may not be reproduced or redistributed commercially without prior written consent.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                5. Governing Jurisdiction, DPDP Grievance &amp; Official Contact
              </h2>
              <p>
                These terms are governed by the applicable laws of India and the State of Assam, with the Assam Real Estate Regulatory Authority and competent courts in Guwahati having jurisdiction over statutory disputes.
              </p>
              <p>
                For data privacy rights under the DPDP Act 2023 or technical grievances, contact Grievance Officer{" "}
                <strong>Subash Shah (MD &amp; Compliance Officer)</strong> at {brand.contact.email} or +91 {brand.contact.phone_primary}.
              </p>
              <p className="text-[0.8125rem] font-mono text-[#6E542B] pt-2 border-t-[1px] border-[#1D1D1F]/10">
                Contact: +91 {brand.contact.phone_primary} / +91 {brand.contact.phone_secondary} · {brand.contact.email}
              </p>
            </section>
          </article>
        </ArchitecturalReveal>
      </div>
    </div>
  );
}
