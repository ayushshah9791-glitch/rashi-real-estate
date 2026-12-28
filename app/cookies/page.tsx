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
    type: "Essential Preference (HTTP Cookie & Storage)",
    provider: "First-party (Rashi Real Estate)",
    purpose:
      "Remembers your explicit DPDP Act 2023 cookie choice, selected language across 22 Indian languages + English, 18+ age verification gate status, and timestamped Consent Receipt ID.",
    expiry: "12 months (365 days, or deleted immediately on withdrawal)",
  },
  {
    name: "rashi_superadmin",
    type: "Strictly Necessary Security (HttpOnly Cookie)",
    provider: "First-party (Rashi Real Estate)",
    purpose:
      "Authenticates authorized Rashi Real Estate staff inside the restricted /superadmin portal and blocks unauthorized API edits.",
    expiry: "8 hours (session-bound, staff only)",
  },
  {
    name: "rashi_admin_session",
    type: "Strictly Necessary Security (HttpOnly Cookie)",
    provider: "First-party (Rashi Real Estate)",
    purpose:
      "Carries HMAC-SHA256 signed RBAC session claims and CSRF defense tokens for protected CMS and CRM actions.",
    expiry: "8 hours (session-bound, staff only)",
  },
  {
    name: "rashi_preloader_seen",
    type: "Essential Functional (Session Storage)",
    provider: "First-party (Rashi Real Estate)",
    purpose:
      "Prevents repeating the Shree Tower architectural curtain animation while navigating between pages in the same browser tab.",
    expiry: "Session (expires immediately when browser tab closes)",
  },
  {
    name: "rashi_3d_quality_pref",
    type: "Functional Preference (Opt-in Storage)",
    provider: "First-party (Rashi Real Estate)",
    purpose:
      "Saves your selected 3D walkthrough lighting, sun-time preset, and frame-rate tier across Shree Tower floor plan views.",
    expiry: "6 months (180 days; stored only with consent)",
  },
  {
    name: "rashi_chat_history_v1",
    type: "Functional Assistant (Opt-in Storage)",
    provider: "First-party (Rashi Real Estate)",
    purpose:
      "Preserves your recent Shree AI Concierge property Q&A transcript locally on your device so questions remain visible as you browse.",
    expiry: "7 days (or deleted immediately on clear)",
  },
];

const COOKIE_PURPOSES = [
  {
    title: "Essential & Security Purpose (Strictly Necessary)",
    detail:
      "Protects form submissions, prevents CSRF/session hijacking, enforces HTTPS security, and isolates staff portal sessions (rashi_superadmin, rashi_admin_session). The website cannot safely authenticate staff without these cookies.",
  },
  {
    title: "Consent & Language Preference Purpose (DPDP Section 5 & 6)",
    detail:
      "Records your granular consent preferences, 18+ age affirmation, Receipt ID, and selected language from 22 scheduled Indian languages + English (rashi_dpdp_consent_v2) so we honor your privacy choice across visits.",
  },
  {
    title: "Functional Experience & 3D Walkthrough Purpose",
    detail:
      "Remembers in-tab curtain intro completion (rashi_preloader_seen), 3D render quality (rashi_3d_quality_pref), and local AI assistant context (rashi_chat_history_v1) for smooth desktop and mobile performance.",
  },
  {
    title: "Analytics, Performance & Zero Third-Party Advertising",
    detail:
      "We do NOT set third-party advertising, behavioral profiling, retargeting, or cross-site tracking cookies (such as _ga or _fbp). All listed items are strictly first-party.",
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
          title={extra?.cookiesTitle || "Cookie Policy & Specific Cookies Used"}
          subtitle={
            extra?.cookiesSubtitle ||
            `Zero third-party ad tracking cookies. ${cms.brand.company_name} explains why we use cookies and lists every specific cookie, purpose, and duration below.`
          }
        />

        <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#111214]/15 p-6 sm:p-8 space-y-6 text-[0.9375rem] leading-relaxed text-[#424245]">
          <section className="space-y-3">
            <h2 className="font-serif text-[1.375rem] text-[#111214] flex items-center gap-2">
              <Cookie className="w-4 h-4 text-[#8D7147]" />
              <span>1. Why We Use Cookies (Cookie Purposes Explained)</span>
            </h2>
            <p>
              Cookies and equivalent browser storage keys are small text records saved on your device when you visit a website. Under India&apos;s DPDP Act 2023 and DPDP Rules 2025, every first-party cookie and browser key on{" "}
              <strong>{cms.brand.company_name}</strong> serves one of the specific documented purposes below:
            </p>
            <ul className="space-y-2.5 list-disc pl-5 text-[0.875rem] text-[#424245]">
              {COOKIE_PURPOSES.map((item) => (
                <li key={item.title}>
                  <strong className="text-[#111214]">{item.title}:</strong> {item.detail}
                </li>
              ))}
            </ul>
            <p className="text-[0.875rem] text-[#484B52]">
              {extra?.cookiesStrictNote ||
                "Essential functional storage only preserves consent acknowledgement and intro preloader completion."}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-[1.375rem] text-[#111214] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#8D7147]" />
              <span>2. HttpOnly Administrative Security Cookies</span>
            </h2>
            <p>
              {extra?.cookiesAdminNote ||
                "Staff signing into the restricted Superadmin portal receive HttpOnly, SameSite=Lax HMAC-SHA256 cookies (rashi_superadmin and rashi_admin_session). Public homebuyers never receive administrative or cross-site tracking cookies."}
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-[1.375rem] text-[#111214] flex items-center gap-2">
              <Cookie className="w-4 h-4 text-[#8D7147]" />
              <span>3. Specific Cookies Listed (Cookie Names, Purposes &amp; Expiry Durations)</span>
            </h2>
            <p className="text-[0.875rem] text-[#484B52]">
              Below is the complete, exact list of specific cookies and storage keys used on this website — including{" "}
              <code>rashi_dpdp_consent_v2</code>, <code>rashi_superadmin</code>,{" "}
              <code>rashi_admin_session</code>, <code>rashi_preloader_seen</code>,{" "}
              <code>rashi_3d_quality_pref</code>, and <code>rashi_chat_history_v1</code> — along with each cookie&apos;s category, provider, purpose, and exact expiry duration:
            </p>
            <div className="overflow-x-auto rounded-[16px] border-[1px] border-[#111214]/15">
              <table aria-label="Specific Cookies List and Expiry Table" className="w-[100%] text-left border-collapse text-[0.8125rem]">
                <thead className="bg-[#FAF8F5] text-[#111214] font-mono uppercase text-[0.6875rem] tracking-wider border-b-[1px] border-[#111214]/15">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Cookie Name</th>
                    <th className="py-3 px-4 font-semibold">Type / Category</th>
                    <th className="py-3 px-4 font-semibold">Provider</th>
                    <th className="py-3 px-4 font-semibold">Cookie Purpose</th>
                    <th className="py-3 px-4 font-semibold">Duration / Expiry</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#111214]/10 text-[#424245]">
                  {COOKIE_INVENTORY.map((item) => (
                    <tr key={item.name} className="hover:bg-[#FAF8F5]/60">
                      <td className="py-3 px-4 font-mono text-[0.75rem] text-[#111214] whitespace-nowrap">
                        <code>{item.name}</code>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap font-medium text-[#6E542B]">
                        {item.type}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-[0.75rem]">
                        {item.provider}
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
              <strong>DPDP Rules 2025 Rules 3, 4 &amp; 8</strong>, you may accept all categories, reject non-essential cookies, inspect your Consent Receipt ID, or withdraw consent at any time using the{" "}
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
