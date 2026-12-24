"use client";

import React from "react";
import Link from "next/link";
import { siteData } from "@/lib/data";
import { ArrowUpRight, Phone, Mail, MapPin, ShieldCheck } from "lucide-react";

export default function Footer() {
  return (
    <footer className="relative z-10 w-[100%] bg-[#111214] text-[#F6F3EC] border-t-[1px] border-white/10 overflow-hidden">
      <div
        aria-hidden="true"
        className="w-[100%] h-[1px] bg-gradient-to-r from-transparent via-[#D4BE98]/40 to-transparent"
      />

      <div className="relative w-[100%] max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-12 sm:pt-20 pb-10 sm:pb-12">
        {/* Oversized Editorial Wordmark */}
        <div className="pb-8 sm:pb-14 border-b-[1px] border-[#F7F5F0]/10 flex flex-col lg:flex-row lg:items-end justify-between gap-5 sm:gap-8">
          <div>
            <p className="text-[0.6875rem] font-mono uppercase tracking-[0.22em] sm:tracking-[0.26em] text-[#D4B483] mb-2 sm:mb-3">
              Rashi Real Estate · Guwahati, Assam
            </p>
            <h2 className="font-serif text-[2.375rem] sm:text-[5rem] lg:text-[6.25rem] leading-[0.92] tracking-[-0.02em] font-semibold text-[#F7F5F0]">
              SHREE <span className="text-[#D4B483]">TOWER</span>
            </h2>
          </div>

          <div className="flex flex-col items-start lg:items-end gap-3 sm:gap-4">
            <span className="inline-flex items-center gap-2 border-[1px] border-[#D4B483]/35 px-3 py-1.5 text-[0.6875rem] font-mono uppercase tracking-[0.12em] text-[#D4B483]">
              <ShieldCheck className="w-3.5 h-3.5" />
              {siteData.brand.rera_registration}
            </span>
            <Link
              href="/schedule-site-visit"
              className="btn-bronze-rect text-[0.6875rem]"
            >
              <span>Book Private Site Visit</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* 4 Clean Architectural Directory & Address Columns */}
        <div className="py-8 sm:py-14 grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-10 border-b-[1px] border-[#F7F5F0]/10">
          {/* Column 1: Residences & Architecture */}
          <div>
            <h3 className="text-[0.6875rem] font-mono uppercase tracking-[0.22em] text-[#D4B483] mb-5">
              Architecture &amp; 3D
            </h3>
            <ul className="space-y-3 text-[0.9375rem] text-[#F7F5F0]/80">
              {[
                { label: "Home", href: "/" },
                { label: "Shree Tower 3D Explorer", href: "/shree-tower" },
                { label: "Projects Overview", href: "/projects" },
                { label: "Amenities & Specs", href: "/amenities" },
                { label: "Visual Gallery & 360°", href: "/gallery" },
              ].map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="group inline-flex items-center gap-2 hover:text-[#D4B483] transition-colors"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 text-[#D4B483]" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 2: Company & Legal */}
          <div>
            <h3 className="text-[0.6875rem] font-mono uppercase tracking-[0.22em] text-[#D4B483] mb-5">
              Company &amp; Policies
            </h3>
            <ul className="space-y-3 text-[0.9375rem] text-[#F7F5F0]/80">
              {[
                { label: "About Rashi Real Estate", href: "/about" },
                { label: "Leadership & Testimonials", href: "/team" },
                { label: "Buyer FAQs", href: "/faqs" },
                { label: "Real Estate Journal", href: "/blog" },
                { label: "Schedule Site Visit", href: "/schedule-site-visit" },
                { label: "Contact Sales Desk", href: "/contact" },
                { label: "Privacy Policy", href: "/privacy-policy" },
                { label: "Terms & Conditions", href: "/terms-and-conditions" },
                { label: "RERA & Disclaimer", href: "/rera-disclaimer" },
              ].map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="group inline-flex items-center gap-2 hover:text-[#D4B483] transition-colors"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 text-[#D4B483]" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Guwahati Addresses */}
          <div className="space-y-6">
            <h3 className="text-[0.6875rem] font-mono uppercase tracking-[0.22em] text-[#D4B483]">
              Guwahati Addresses
            </h3>
            <div className="flex items-start gap-3 text-[0.9375rem] text-[#F7F5F0]/80 leading-relaxed">
              <MapPin className="w-4 h-4 text-[#D4B483] shrink-0 mt-1" />
              <div>
                <p className="text-[0.6875rem] font-mono uppercase tracking-[0.14em] text-[#D4B483]/85 mb-1">
                  Corporate Office
                </p>
                <p>{siteData.brand.contact.address.full_address}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 text-[0.9375rem] text-[#F7F5F0]/80 leading-relaxed">
              <MapPin className="w-4 h-4 text-[#D4B483] shrink-0 mt-1" />
              <div>
                <p className="text-[0.6875rem] font-mono uppercase tracking-[0.14em] text-[#D4B483]/85 mb-1">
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
          <div className="space-y-5">
            <h3 className="text-[0.6875rem] font-mono uppercase tracking-[0.22em] text-[#D4B483]">
              Direct Channels
            </h3>
            <div className="space-y-3 text-[0.9375rem]">
              <a
                href={`tel:+91${siteData.brand.contact.phone_primary}`}
                className="flex items-center gap-3 text-[#F7F5F0]/85 hover:text-[#D4B483] transition-colors"
              >
                <Phone className="w-4 h-4 text-[#D4B483]" />
                <span>+91 {siteData.brand.contact.phone_primary}</span>
              </a>
              <a
                href={`mailto:${siteData.brand.contact.email}`}
                className="flex items-center gap-3 text-[#F7F5F0]/85 hover:text-[#D4B483] transition-colors"
              >
                <Mail className="w-4 h-4 text-[#D4B483]" />
                <span>{siteData.brand.contact.email}</span>
              </a>
            </div>
            <div className="pt-2 flex flex-wrap gap-3">
              {siteData.brand.social_links.facebook && (
                <a
                  href={siteData.brand.social_links.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-hairline-rect text-[0.625rem]"
                >
                  Facebook
                </a>
              )}
              {siteData.brand.social_links.instagram && (
                <a
                  href={siteData.brand.social_links.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-hairline-rect text-[0.625rem]"
                >
                  Instagram
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Legal Row */}
        <div className="pt-8 pr-0 sm:pr-16 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[0.75rem] text-[#F7F5F0]/60">
          <p>
            © {new Date().getFullYear()} {siteData.brand.company_name}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-6">
            <Link href="/privacy-policy" className="hover:text-[#D4B483] transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms-and-conditions" className="hover:text-[#D4B483] transition-colors">
              Terms &amp; Conditions
            </Link>
            <Link href="/rera-disclaimer" className="hover:text-[#D4B483] transition-colors">
              RERA Disclaimer
            </Link>
            <Link href="/contact" className="hover:text-[#D4B483] transition-colors">
              Contact Desk
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
