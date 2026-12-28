import React from "react";
import Link from "next/link";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import { getCmsData } from "@/lib/cms";
import { makeRouteMetadata } from "@/lib/seo-metadata";
import { Cookie, Lock, ShieldCheck } from "lucide-react";

export const metadata = makeRouteMetadata(
  "Cookie Policy & Consent Notice",
  "Cookie Policy detailing strictly necessary storage, purposes, expiry durations, security tokens, and DPDP Act 2023 consent notice for Rashi Real Estate.",
  "/cookies"
);

const COOKIE_INVENTORY = [
  {
    name: "rashi_dpdp_consent_v2",
    category: "Essential Preference",
    purpose: "Stores your DPDP Act consent choice, preferred notice language (22 scheduled Indian languages + English), 18+ age verification status, and Consent Receipt ID.",
    expiry: "12 months (or immediately upon withdrawal)",
  },
  {
    name: "rashi_preloader_seen",
    category: "Essential Functional",
    purpose: "Remembers within the active browser tab that the Shree Tower intro curtain has already played so page navigation remains instant.",
    expiry: "Session (cleared when tab closes)",
  },
  {
    name: "rashi_3d_quality_pref",
    category: "Functional (Opt-in)",
    purpose: "Preserves your preferred 3D walkthrough lighting and frame-rate tier on mobile and desktop viewports.",
    expiry: "6 months (only stored if Functional cookies accepted)",
  },
  {
    name: "rashi_chat_history_v1",
    category: "Functional (Opt-in)",
    purpose: "Keeps your ongoing Rashi AI Concierge Q&A transcript locally in your browser so questions persist across Shree Tower pages.",
    expiry: "7 days (or on manual clear)",
  },
  {
    name: "rashi_superadmin",
    category: "Strictly Necessary Security",
    purpose: "HttpOnly, SameSite=Lax, Secure cryptographic session token issued strictly to authorized staff logging into the protected Superadmin portal.",
    expiry: "8 hours (staff accounts only)",
  },
  {
    name: "rashi_admin_session",
    category: "Strictly Necessary Security",
    purpose: "Signed RBAC role verification cookie protecting Superadmin API mutations against CSRF and unauthorized access.",
    expiry: "8 hours (staff accounts only)",
  },
];

export default async function CookiesPage() {
  const cms = await getCmsData();
  const extra = cms.legalExtra;
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#111214] pt-28 pb-20 px-4 sm:px-8">
      <div className="w-[100%] max-w-4xl mx-auto space-y-8">
        <SubPageMotionHeader
          eyebrow="DPDP Act 2023 & Rules 2025 Cookie Policy"
          title={extra?.cookiesTitle || "Cookie Policy & Session Storage Notice"}
          subtitle={
            extra?.cookiesSubtitle ||
            `Zero third-party ad tracking cookies. ${cms.brand.company_name} uses only strictly necessary functional storage.`
          }
        />

        <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#111214]/15 p-6 sm:p-8 space-y-6 text-[0.9375rem] leading-relaxed text-[#424245]">
          <section className="space-y-2">
            <h2 className="font-serif text-[1.375rem] text-[#111214] flex items-center gap-2">
              <Cookie className="w-4 h-4 text-[#8D7147]" />
              <span>1. Strictly Necessary Session &amp; Preference Storage</span>
            </h2>
            <p>
              {extra?.cookiesStrictNote ||
                "When you accept our privacy notice or explore the interactive 3D viewer, only local functional state (consent acknowledgement and preloader completion) is saved in your browser."}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-[1.375rem] text-[#111214] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#8D7147]" />
              <span>2. HttpOnly Administrative Security Cookies</span>
            </h2>
            <p>
              {extra?.cookiesAdminNote ||
                "Staff signing into the restricted Superadmin portal receive HttpOnly, SameSite=Lax HMAC-SHA256 cookies (rashi_superadmin / rashi_admin_session). Public homebuyers never receive administrative or cross-site tracking cookies."}
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-[1.375rem] text-[#111214] flex items-center gap-2">
              <Cookie className="w-4 h-4 text-[#8D7147]" />
              <span>3. Specific Cookies &amp; Browser Storage Inventory (Purposes &amp; Expiry)</span>
            </h2>
            <p className="text-[0.875rem] text-[#484B52]">
              No third-party marketing, behavioral advertising, or cross-site analytics cookies are set on this domain. Below is the complete inventory of cookies and browser storage keys, their specific purpose, and exact expiry duration:
            </p>
            <div className="overflow-x-auto rounded-[16px] border-[1px] border-[#111214]/15">
              <table className="w-[100%] text-left border-collapse text-[0.8125rem]">
                <thead className="bg-[#FAF8F5] text-[#111214] font-mono uppercase text-[0.6875rem] tracking-wider border-b-[1px] border-[#111214]/15">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Cookie / Storage Name</th>
                    <th className="py-3 px-4 font-semibold">Category</th>
                    <th className="py-3 px-4 font-semibold">Specific Purpose</th>
                    <th className="py-3 px-4 font-semibold">Expiry / Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#111214]/10 text-[#424245]">
                  {COOKIE_INVENTORY.map((item) => (
                    <tr key={item.name} className="hover:bg-[#FAF8F5]/60">
                      <td className="py-3 px-4 font-mono text-[0.75rem] text-[#111214] whitespace-nowrap">
                        <code>{item.name}</code>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap font-medium text-[#6E542B]">
                        {item.category}
                      </td>
                      <td className="py-3 px-4 leading-snug">{item.purpose}</td>
                      <td className="py-3 px-4 whitespace-nowrap font-mono text-[0.75rem]">
                        {item.expiry}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-[1.375rem] text-[#111214] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#8D7147]" />
              <span>4. DPDP Rules 2025 Consent Manager &amp; Withdrawal Rights</span>
            </h2>
            <p>
              In accordance with <strong>DPDP Act 2023 Section 6</strong> and{" "}
              <strong>DPDP Rules 2025 Rules 3, 4 &amp; 8</strong>, you may accept all categories, reject non-essential storage, inspect your Consent Receipt ID, or withdraw consent at any time using the{" "}
              <strong>Cookie &amp; Consent Preferences</strong> control in the site footer, our{" "}
              <Link href="/privacy-rights" className="text-[#6E542B] font-semibold underline">
                DPDP Data Principal Rights Desk
              </Link>
              , or by contacting Data Protection Officer (DPO) {cms.brand.grievance_officer_name} at{" "}
              <a href={`mailto:${cms.brand.grievance_officer_email}`} className="text-[#6E542B] font-semibold underline">
                {cms.brand.grievance_officer_email}
              </a>
              . Also review our{" "}
              <Link href="/privacy-policy" className="text-[#6E542B] font-semibold underline">
                Privacy Policy
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
