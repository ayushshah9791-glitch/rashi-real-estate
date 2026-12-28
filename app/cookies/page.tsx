import React from "react";
import Link from "next/link";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import { getCmsData } from "@/lib/cms";
import { makeRouteMetadata } from "@/lib/seo-metadata";
import { Cookie, Lock, ShieldCheck } from "lucide-react";

export const metadata = makeRouteMetadata(
  "Cookie & Consent Notice",
  "Strictly necessary cookies, security tokens, and DPDP Act 2023 consent notice for Rashi Real Estate.",
  "/cookies"
);

export default async function CookiesPage() {
  const cms = await getCmsData();
  const extra = cms.legalExtra;
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#111214] pt-28 pb-20 px-4 sm:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <SubPageMotionHeader
          eyebrow="DPDP Act 2023 Transparency"
          title={extra?.cookiesTitle || "Cookie & Session Storage Notice"}
          subtitle={
            extra?.cookiesSubtitle ||
            `Zero third-party ad tracking cookies. ${cms.brand.company_name} uses only strictly necessary functional storage.`
          }
        />

        <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#111214]/12 p-6 sm:p-8 space-y-6 text-[0.9375rem] leading-relaxed text-[#424245]">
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

          <section className="space-y-2">
            <h2 className="font-serif text-[1.375rem] text-[#111214] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#8D7147]" />
              <span>3. DPDP Rules 2025 Consent Manager &amp; Withdrawal Rights</span>
            </h2>
            <p>
              In accordance with <strong>DPDP Act 2023 Section 6</strong> and{" "}
              <strong>DPDP Rules 2025 Rules 3, 4 &amp; 8</strong>, you may accept all categories, reject non-essential storage, inspect your Consent Receipt ID, or withdraw consent at any time using the{" "}
              <strong>Cookie &amp; Consent Preferences</strong> control in the site footer, our{" "}
              <Link href="/privacy-rights" className="text-[#6E542B] font-semibold underline">
                DPDP Data Principal Rights Desk
              </Link>
              , or by contacting {cms.brand.grievance_officer_email}. Non-transactional browser preferences are automatically cleared or erasable on request without affecting your access to statutory RERA brochures.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
