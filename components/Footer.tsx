"use client";

import React from "react";
import Link from "next/link";
import { siteData } from "@/lib/data";
import { useSiteData } from "@/components/SiteDataProvider";
import { openDpdpConsentManager } from "@/lib/dpdp-consent";
import { buildSafeTelHref, sanitizeExternalHref } from "@/lib/url-safety";
import { ArrowUpRight, Phone, Mail, MapPin, ShieldCheck } from "lucide-react";

export default function Footer() {
  const ctx = useSiteData();
  const vis = ctx?.cms.featureVisibility;
  const companyName = ctx?.cms.brand.company_name || siteData.brand.company_name;
  const reraReg = ctx?.cms.brand.rera_registration || siteData.brand.rera_registration;
  const officeAddr = ctx?.cms.brand.office_address || siteData.brand.contact.address.full_address;
  const phonePrimary = ctx?.cms.brand.phone_primary || siteData.brand.contact.phone_primary;
  const safeTelHref = buildSafeTelHref(phonePrimary);
  const email = ctx?.cms.brand.email || siteData.brand.contact.email;
  const facebookUrl = sanitizeExternalHref(
    ctx?.cms.brand.facebook || siteData.brand.social_links.facebook,
    "facebook",
    ""
  );
  const instagramUrl = sanitizeExternalHref(
    ctx?.cms.brand.instagram || siteData.brand.social_links.instagram,
    "instagram",
    ""
  );
  const grievanceOfficer = ctx?.cms.brand.grievance_officer_name || "Subash Shah (MD & Compliance Officer)";
  const grievanceEmail = ctx?.cms.brand.grievance_officer_email || email;

  return (
    <footer className="relative z-10 w-[100%] bg-[#F5F5F7] text-[#1D1D1F] border-t-[1px] border-[#1D1D1F]/10 overflow-hidden">
      <div className="relative w-[100%] max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-10 sm:pt-16 pb-24 sm:pb-12">
        {/* Apple-Style Top Specification & RERA Footnote Strip */}
        <div className="pb-8 sm:pb-12 border-b-[1px] border-[#1D1D1F]/10 flex flex-col lg:flex-row lg:items-end justify-between gap-5 sm:gap-8">
          <div>
            <p className="text-[0.6875rem] font-mono uppercase tracking-[0.22em] sm:tracking-[0.26em] text-[#6E542B] mb-2 sm:mb-3">
              Rashi Real Estate · Odalbakra, Guwahati
            </p>
            <h2 className="font-serif text-[2.375rem] sm:text-[4.5rem] lg:text-[5.5rem] leading-[0.94] tracking-[-0.03em] font-semibold text-[#1D1D1F]">
              SHREE <span className="text-[#8D7147]">TOWER</span>
            </h2>
          </div>

          <div className="flex flex-col items-start lg:items-end gap-3 sm:gap-4">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/12 px-3.5 py-1.5 text-[0.6875rem] font-mono uppercase tracking-[0.12em] text-[#1D1D1F] shadow-[0_4px_14px_rgba(0,0,0,0.04)]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#8D7147]" />
              {reraReg}
            </span>
            <Link
              href="/schedule-site-visit"
              className="btn-emerald-rect text-[0.6875rem]"
            >
              <span>Book Private Site Visit</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* 4 Clean Apple-Grade Directory Columns */}
        <div className="py-8 sm:py-12 grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-10 border-b-[1px] border-[#1D1D1F]/10">
          {/* Column 1: Residences & Architecture */}
          <div>
            <h3 className="text-[0.6875rem] font-mono uppercase tracking-[0.18em] text-[#1D1D1F] font-semibold mb-4">
              Architecture &amp; 3D
            </h3>
            <ul className="space-y-2.5 text-[0.875rem] text-[#424245]">
              {[
                { label: "Home", href: "/" },
                { label: "Shree Tower 3D Explorer", href: "/shree-tower" },
                { label: "Projects Overview", href: "/projects" },
                { label: "Amenities & Specs", href: "/amenities" },
                ...(vis?.showGallery360 !== false ? [{ label: "Visual Gallery & 360°", href: "/gallery" }] : []),
                ...(vis?.showEmiCalculator !== false ? [{ label: "Home Loan EMI Calculator", href: "/emi-calculator" }] : []),
              ].map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    prefetch={false}
                    className="group inline-flex items-center gap-1.5 hover:text-[#1D1D1F] transition-colors"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 text-[#8D7147]" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 2: Company & Legal */}
          <div>
            <h3 className="text-[0.6875rem] font-mono uppercase tracking-[0.18em] text-[#1D1D1F] font-semibold mb-4">
              Company &amp; Policies
            </h3>
            <ul className="space-y-2.5 text-[0.875rem] text-[#424245]">
              {[
                { label: "About Rashi Real Estate", href: "/about" },
                { label: "Leadership & Testimonials", href: "/team" },
                { label: "Buyer FAQs", href: "/faqs" },
                ...(vis?.showBlogJournal !== false ? [{ label: "Real Estate Journal", href: "/blog" }] : []),
                { label: "Schedule Site Visit", href: "/schedule-site-visit" },
                { label: "Contact Sales Desk", href: "/contact" },
                { label: "Privacy Policy", href: "/privacy-policy" },
                { label: "DPDP Privacy Rights", href: "/privacy-rights" },
                { label: "Cookie Notice", href: "/cookies" },
                { label: "Terms & Conditions", href: "/terms-and-conditions" },
                ...(vis?.showReraLedger !== false ? [{ label: "RERA & Disclaimer", href: "/rera-disclaimer" }] : []),
              ].map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    prefetch={false}
                    className="group inline-flex items-center gap-1.5 hover:text-[#1D1D1F] transition-colors"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 text-[#8D7147]" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Guwahati Addresses */}
          <div className="space-y-5">
            <h3 className="text-[0.6875rem] font-mono uppercase tracking-[0.18em] text-[#1D1D1F] font-semibold">
              Guwahati Addresses
            </h3>
            <div className="flex items-start gap-2.5 text-[0.875rem] text-[#424245] leading-relaxed">
              <MapPin className="w-4 h-4 text-[#8D7147] shrink-0 mt-1" />
              <div>
                <p className="text-[0.625rem] font-mono uppercase tracking-[0.14em] text-[#6E542B] mb-1">
                  Corporate Office
                </p>
                <p>{officeAddr}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 text-[0.875rem] text-[#424245] leading-relaxed">
              <MapPin className="w-4 h-4 text-[#8D7147] shrink-0 mt-1" />
              <div>
                <p className="text-[0.625rem] font-mono uppercase tracking-[0.14em] text-[#6E542B] mb-1">
                  Project Site
                </p>
                <p>
                  Shree Tower, {siteData.projects.shree_tower.location.area},{" "}
                  {siteData.projects.shree_tower.location.landmark},{" "}
                  {siteData.projects.shree_tower.location.city}
                </p>
              </div>
            </div>
          </div>

          {/* Column 4: Direct Channels */}
          <div className="space-y-4">
            <h3 className="text-[0.6875rem] font-mono uppercase tracking-[0.18em] text-[#1D1D1F] font-semibold">
              Direct Channels
            </h3>
            <div className="space-y-2.5 text-[0.875rem]">
              <a
                href={safeTelHref}
                className="flex items-center gap-2.5 text-[#1D1D1F] hover:text-[#8D7147] transition-colors font-medium"
              >
                <Phone className="w-4 h-4 text-[#8D7147]" />
                <span className="tabular-nums">+91 {phonePrimary}</span>
              </a>
              <a
                href={`mailto:${email}`}
                className="flex items-center gap-2.5 text-[#424245] hover:text-[#1D1D1F] transition-colors"
              >
                <Mail className="w-4 h-4 text-[#8D7147]" />
                <span>{email}</span>
              </a>
            </div>
            <div className="pt-2 flex flex-wrap gap-2.5">
              {facebookUrl && (
                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-hairline-dark text-[0.625rem]"
                >
                  Facebook
                </a>
              )}
              {instagramUrl && (
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-hairline-dark text-[0.625rem]"
                >
                  Instagram
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Apple Legal & Copyright Row */}
        <div className="pt-7 pr-0 sm:pr-16 flex flex-col gap-3 text-[0.75rem] text-[#6E6E73]">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <p suppressHydrationWarning>
              Copyright © {new Date().getFullYear()} {companyName}. All rights reserved.
            </p>
            <div className="flex flex-wrap items-center gap-4 sm:gap-5">
              <Link href="/privacy-policy" className="hover:text-[#1D1D1F] transition-colors">
                Privacy Policy
              </Link>
              <Link href="/privacy-rights" className="hover:text-[#1D1D1F] transition-colors">
                Privacy Rights
              </Link>
              <Link href="/cookies" className="hover:text-[#1D1D1F] transition-colors">
                Cookies
              </Link>
              <button
                type="button"
                onClick={openDpdpConsentManager}
                className="hover:text-[#1D1D1F] underline underline-offset-2 transition-colors cursor-pointer"
              >
                Cookie &amp; Consent Preferences
              </button>
              <Link href="/terms-and-conditions" className="hover:text-[#1D1D1F] transition-colors">
                Terms &amp; Conditions
              </Link>
              {vis?.showReraLedger !== false && (
                <Link href="/rera-disclaimer" className="hover:text-[#1D1D1F] transition-colors">
                  RERA Disclaimer
                </Link>
              )}
              <Link href="/contact" className="hover:text-[#1D1D1F] transition-colors">
                Contact Desk
              </Link>
            </div>
          </div>
          <p className="text-[0.6875rem] text-[#484B52]">
            DPDP Act 2023 &amp; DPDP Rules 2025 Data Protection Officer (DPO) &amp; Grievance Officer: {grievanceOfficer} ·{" "}
            <a href={`mailto:${grievanceEmail}`} className="underline underline-offset-2 hover:text-[#1D1D1F]">
              {grievanceEmail}
            </a>{" "}
            · +91 {phonePrimary}
          </p>
        </div>
      </div>
    </footer>
  );
}
