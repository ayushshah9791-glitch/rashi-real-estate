"use client";

import React from "react";
import Link from "next/link";
import { siteData } from "@/lib/data";
import { useSiteData } from "@/components/SiteDataProvider";
import { buildSafeTelHref } from "@/lib/url-safety";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import ArchitecturalReveal from "@/components/motion/ArchitecturalReveal";
import { ShieldCheck, UserCheck, Mail, Phone } from "lucide-react";

export default function PrivacyPolicyPage() {
  const ctx = useSiteData();
  const { brand } = siteData;
  const companyName = ctx?.cms.brand.company_name || brand.company_name;
  const reraReg = ctx?.cms.brand.rera_registration || brand.rera_registration;
  const email = ctx?.cms.brand.grievance_officer_email || ctx?.cms.brand.email || brand.contact.email;
  const phone = ctx?.cms.brand.phone_primary || brand.contact.phone_primary;
  const officeAddr = ctx?.cms.brand.office_address || brand.contact.address.full_address;
  const officerName =
    ctx?.cms.brand.grievance_officer_name ||
    "Subash Shah (MD, Data Protection Officer (DPO) & Grievance Officer)";
  const privacyIntro = ctx?.cms.pages?.privacyIntro;
  const extraSections = ctx?.cms.pages?.privacySections;

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen pb-24">
      <SubPageMotionHeader
        eyebrow="DPDP Act 2023, DPDP Rules 2025 & IT Rules 2011 Compliant"
        title="Privacy Policy & Data Protection Notice"
        subtitle={`${companyName} · Official Data Fiduciary Notice · ${reraReg}`}
        backHref="/"
      />
      <div className="w-[100%] max-w-4xl mx-auto px-5 sm:px-8 pt-14 space-y-8">
        <ArchitecturalReveal>
          <div className="bg-[#0B0B0D] text-[#F6F3EC] border-[1px] border-[#D4BE98]/35 rounded-[24px] p-7 sm:p-9 space-y-4 shadow-[0_18px_46px_rgba(17,18,20,0.16)]">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#161618] border-[1px] border-[#D4BE98]/40 text-[0.75rem] font-mono text-[#D4BE98]">
              <UserCheck className="w-4 h-4" />
              <span>Designated Data Protection Officer (DPO) &amp; Grievance Officer (DPDP Act S.8(9))</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[0.875rem] text-[#F6F3EC]/85">
              <div>
                <p className="text-[0.6875rem] font-mono uppercase text-[#D4BE98]">Officer &amp; Role</p>
                <p className="font-semibold text-[#FFFFFF]">{officerName}</p>
                <p className="text-[0.8125rem] text-[#F6F3EC]/70 mt-1">{officeAddr}</p>
              </div>
              <div className="space-y-2">
                <a
                  href={`mailto:${email}`}
                  className="flex items-center gap-2 text-[#F6F3EC] hover:text-[#D4BE98]"
                >
                  <Mail className="w-4 h-4 text-[#D4BE98]" />
                  <span>{email}</span>
                </a>
                <a
                  href={buildSafeTelHref(phone)}
                  className="flex items-center gap-2 text-[#F6F3EC] hover:text-[#D4BE98]"
                >
                  <Phone className="w-4 h-4 text-[#D4BE98]" />
                  <span>+91 {phone} (Redressal SLA: Within 48 Hours)</span>
                </a>
              </div>
            </div>
          </div>
        </ArchitecturalReveal>

        <ArchitecturalReveal delayIndex={1}>
          <article className="bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-7 sm:p-11 rounded-[24px] space-y-7 text-[0.9375rem] text-[#484B52] leading-relaxed shadow-[0_12px_32px_rgba(17,18,20,0.06)]">
            {privacyIntro && (
              <p className="p-4 rounded-[14px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 text-[#1D1D1F]">
                {privacyIntro}
              </p>
            )}
            {extraSections && extraSections.length > 0 ? (
              <div className="space-y-6">
                {extraSections.map((sec, idx) => (
                  <section key={idx} className="space-y-2">
                    <h2 className="font-serif text-[1.4375rem] font-normal text-[#1D1D1F]">
                      {sec.heading}
                    </h2>
                    <p>{sec.body}</p>
                  </section>
                ))}
              </div>
            ) : (
              <>
                <section className="space-y-2.5">
                  <h2 className="font-serif text-[1.5rem] font-normal text-[#1D1D1F]">
                    1. Data Fiduciary Identity &amp; Purpose Limitation
                  </h2>
                  <p>
                    This Privacy Notice is issued by <strong>{companyName}</strong> ({officeAddr}) as a Data Fiduciary under the{" "}
                    <strong>Digital Personal Data Protection Act, 2023 (DPDP Act)</strong> and the Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011.
                  </p>
                  <p>
                    We collect personal contact data (Name, Mobile Number, Email Address, Preferred Apartment Configuration, Visit Date, and Inquiry Notes) strictly with your explicit consent when you submit a site visit booking, price inquiry, or technical support request on this website.
                  </p>
                </section>

                <section className="space-y-2.5">
                  <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                    2. Specific Lawful Uses of Collected Data
                  </h2>
                  <ul className="list-disc pl-5 space-y-1.5">
                    <li>Coordinating requested site visits at Shree Tower (Odalbakra Main Road, Guwahati) or office consultations at Arindam Building.</li>
                    <li>Providing requested floor plans, Carpet Area / SBUA documentation, official price quotations, and home loan documentation support.</li>
                    <li>Resolving technical support or website accessibility feedback submitted via our Contact Desk.</li>
                    <li>We <strong>never</strong> sell, rent, or syndicate buyer contact numbers to unrelated third-party ad networks or telemarketing brokers.</li>
                  </ul>
                </section>

                <section className="space-y-2.5">
                  <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                    3. Essential Browser Storage &amp; Server Security
                  </h2>
                  <p>
                    We do not deploy invasive third-party advertising trackers. Essential browser session storage is used solely to remember your notification dismissal, 3D viewer preferences, and protected Admin Desk cookie session (`HttpOnly`, `SameSite=Lax`). Form submissions are guarded by rate limiting, idempotency protection, and encrypted HTTPS transport.
                  </p>
                </section>

                <section className="space-y-2.5">
                  <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                    4. Data Protection for Minors (Under 18 Years — Section 9 &amp; DPDP Rules 2025 Rule 10)
                  </h2>
                  <p>
                    In compliance with Section 9 of the DPDP Act, 2023 and Rule 10 of the DPDP Rules, 2025, real estate inquiries and property booking contracts on our platform are intended exclusively for adults aged <strong>18 years and above</strong>. {companyName} does not knowingly collect personal data from minors or engage in behavioral monitoring or targeted advertising directed at children without verifiable parental or lawful guardian consent.
                  </p>
                </section>

                <section className="space-y-2.5">
                  <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                    5. Retention Schedule, Erasure &amp; 72-Hour Breach Notification (DPDP Rules 2025 Rules 6, 7, 8 &amp; 14)
                  </h2>
                  <ul className="list-disc pl-5 space-y-1.5">
                    <li>
                      <strong>Security Safeguards (Rule 6):</strong> Strict HTTPS/TLS 1.3 transport with HSTS Preload, AES-256-GCM at-rest webhook encryption, scrypt admin hashing, SSRF/CSRF defenses, and automated PII redaction in AI security logs.
                    </li>
                    <li>
                      <strong>Retention &amp; Erasure (Rule 8):</strong> Prospective inquiry records inactive after purpose completion are slated for erasure within <strong>12 months</strong> unless an allotment contract or Assam RERA statutory accounting schedule requires retention. Baseline consent &amp; audit logs are maintained for at least 1 year as mandated under DPDP Rules 2025 schedules.
                    </li>
                    <li>
                      <strong>72-Hour Personal Data Breach Intimation (Rule 7 &amp; CERT-In):</strong> In the unlikely event of a personal data breach, {companyName} notifies affected individuals without undue delay and submits a technical report to the <strong>Data Protection Board of India (DPBI)</strong> within <strong>72 hours</strong> of awareness, alongside CERT-In reporting where applicable.
                    </li>
                    <li>
                      <strong>Consent Withdrawal &amp; DPBI Appeal (Rules 3 &amp; 14):</strong> Withdraw consent or request access, correction, or erasure anytime via our Consent Manager or{" "}
                      <Link href="/privacy-rights" className="text-[#8D7147] underline underline-offset-4">
                        DPDP Privacy Rights
                      </Link>{" "}
                      (target resolution within <strong>48 business hours</strong>, well inside the 90-day statutory cap). Unresolved complaints may be escalated to the Data Protection Board of India (DPBI).
                    </li>
                  </ul>
                </section>
              </>
            )}

            <section className="space-y-4 pt-4 border-t-[1px] border-[#1D1D1F]/10">
              <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F]">
                Mandatory DPDP Act 2023 &amp; Rules 2025 Statutory Disclosures
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[0.875rem]">
                <div className="p-4 rounded-[14px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 space-y-1.5">
                  <h3 className="font-serif text-[1.125rem] text-[#1D1D1F]">
                    Lawful Basis &amp; Purpose of Processing
                  </h3>
                  <p>
                    Processing relies exclusively on free, specific, informed consent (DPDP Act Section 6) for homebuyer site visits, RERA documentation sharing, and customer support. Zero third-party data brokerage or ad tracking.
                  </p>
                </div>
                <div className="p-4 rounded-[14px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 space-y-1.5">
                  <h3 className="font-serif text-[1.125rem] text-[#1D1D1F]">
                    Data Retention Period &amp; Erasure Schedule
                  </h3>
                  <p>
                    Prospective inquiries and visit bookings are retained for up to <strong>12 months</strong> after last active interaction (plus statutory 1-year consent/audit log retention under Rule 8), or longer only when an Assam RERA allotment contract executes.
                  </p>
                </div>
                <div className="p-4 rounded-[14px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 space-y-1.5">
                  <h3 className="font-serif text-[1.125rem] text-[#1D1D1F]">
                    Cross-Border Data Transfer &amp; Processors (Section 16)
                  </h3>
                  <p>
                    No third-party marketing pixels are loaded. Hosting, database, and transactional email processors operate exclusively under HTTPS/TLS 1.3 + AES-256-GCM encryption and only within jurisdictions permitted under DPDP Act Section 16.
                  </p>
                </div>
                <div className="p-4 rounded-[14px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 space-y-1.5">
                  <h3 className="font-serif text-[1.125rem] text-[#1D1D1F]">
                    Children&apos;s Data &amp; Verifiable Parental Consent (Section 9)
                  </h3>
                  <p>
                    Booking and property inquiries are restricted to adults aged 18+ years. Under DPDP Act Section 9 &amp; Rule 10, minor submissions require verifiable parental/guardian consent, with zero behavioral profiling of children.
                  </p>
                </div>
              </div>
              <p>
                <strong>Rule 6 &amp; Rule 7 (Security &amp; Breach Reporting):</strong> Protected via HTTPS/TLS 1.3 + HSTS Preload. Any personal data breach is notified promptly to affected individuals and reported to the <strong>Data Protection Board of India (DPBI)</strong> within <strong>72 hours</strong> of awareness alongside CERT-In coordination.
              </p>
              <p className="p-3 rounded-[12px] bg-[#FEF3E2] border-[1px] border-[#D4A574]/40 text-[0.875rem] text-[#8B5A3C]">
                <strong>Rule 3 — Right to File Complaint with Data Protection Board of India (DPBI):</strong> If your grievance regarding data processing is not resolved satisfactorily through our Data Protection Officer (DPO) or Grievance Officer within 30 days, you have the right to file a formal complaint with the <strong>Data Protection Board of India</strong> under the DPDP Act 2023. Contact: <strong>dpbi@dpdpa.gov.in</strong> or the official DPBI portal at <strong>https://www.dpdbi.gov.in</strong>.
              </p>
              <h3 className="font-serif text-[1.25rem] font-normal text-[#1D1D1F] pt-2">
                Data Protection Officer (DPO), Data Principal Rights &amp; Grievance Redressal
              </h3>
              <p>
                Contact Data Protection Officer (DPO) <strong>{officerName}</strong> at{" "}
                <a href={`mailto:${email}`} className="text-[#8D7147] underline underline-offset-4">
                  {email}
                </a>{" "}
                or +91 {phone}, or submit a request via{" "}
                <Link href="/privacy-rights" className="text-[#8D7147] underline underline-offset-4">
                  DPDP Privacy Rights
                </Link>{" "}
                to access, correct, erase, or withdraw consent under Sections 11–14. Also review our{" "}
                <Link href="/cookies" className="text-[#8D7147] underline underline-offset-4">
                  Cookie Policy
                </Link>
                ,{" "}
                <Link href="/terms-and-conditions" className="text-[#8D7147] underline underline-offset-4">
                  Terms &amp; Conditions
                </Link>{" "}
                and{" "}
                <Link href="/rera-disclaimer" className="text-[#8D7147] underline underline-offset-4">
                  RERA Disclaimer
                </Link>
                .
              </p>
              <p className="inline-flex items-center gap-2 text-[0.8125rem] font-mono text-[#6E542B] pt-3 border-t-[1px] border-[#1D1D1F]/10">
                <ShieldCheck className="w-4 h-4" />
                <span>{companyName} · {reraReg} · Last Legal Review: December 2026</span>
              </p>
            </section>
          </article>
        </ArchitecturalReveal>
      </div>
    </div>
  );
}
