"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { siteData, getAssetUrl } from "@/lib/data";
import { Phone, ArrowUpRight } from "lucide-react";

interface NavbarProps {
  onOpenScheduleModal?: () => void;
}

export default function Navbar({ onOpenScheduleModal }: NavbarProps) {
  const pathname = usePathname();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isSolidAlabaster = isScrolled;

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 44);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileMenuOpen]);

  // Complete dedicated multi-page site navigation (no hash-scroll shortcuts)
  const navLinks = [
    { name: "Home", href: "/" },
    { name: "Shree Tower", href: "/shree-tower" },
    { name: "Projects", href: "/projects" },
    { name: "Amenities", href: "/amenities" },
    { name: "Gallery", href: "/gallery" },
    { name: "About", href: "/about" },
    { name: "FAQs", href: "/faqs" },
    { name: "Blog", href: "/blog" },
    { name: "Contact", href: "/contact" },
  ];

  const allDrawerLinks = [
    { name: "Home", href: "/" },
    { name: "Shree Tower 3D Explorer", href: "/shree-tower" },
    { name: "Projects Overview", href: "/projects" },
    { name: "Amenities & Engineering", href: "/amenities" },
    { name: "Visual Gallery & 360°", href: "/gallery" },
    { name: "About Rashi Real Estate", href: "/about" },
    { name: "Leadership & Reviews", href: "/team" },
    { name: "Buyer FAQs", href: "/faqs" },
    { name: "Real Estate Journal", href: "/blog" },
    { name: "Schedule Site Visit", href: "/schedule-site-visit" },
    { name: "Contact Desk", href: "/contact" },
    { name: "Privacy Policy", href: "/privacy-policy" },
    { name: "Terms & Conditions", href: "/terms-and-conditions" },
    { name: "RERA & Disclaimer", href: "/rera-disclaimer" },
  ];

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-[96] transition-colors duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isSolidAlabaster
            ? "bg-[#FBFBFD]/95 lg:bg-[#FBFBFD]/90 lg:backdrop-blur-2xl lg:backdrop-saturate-[180%] border-b-[1px] border-[#1D1D1F]/[0.08] py-2 sm:py-2.5 shadow-[0_6px_28px_rgba(0,0,0,0.06)]"
            : "bg-[#0B0B0D]/95 lg:bg-[#0B0B0D]/80 lg:backdrop-blur-2xl lg:backdrop-saturate-[180%] border-b-[1px] border-white/[0.1] py-2.5 sm:py-3.5 shadow-[0_8px_28px_rgba(0,0,0,0.3)]"
        }`}
      >
        <div className="w-[94%] max-w-[90rem] mx-auto flex items-center justify-between gap-3 sm:gap-4">
          {/* Left: Official Logo + Monastic Wordmark */}
          <Link href="/" className="flex items-center gap-3 shrink-0 group">
            <div
              className={`relative w-9 h-9 rounded-[8px] bg-white p-1 border-[1px] flex items-center justify-center transition-colors duration-300 ${
                isSolidAlabaster ? "border-[#111214]/15" : "border-white/30"
              }`}
            >
              <Image
                src={getAssetUrl(siteData.brand.logo)}
                alt={siteData.brand.company_name}
                width={32}
                height={32}
                className="object-contain"
                priority
              />
            </div>
            <div className="flex flex-col leading-none">
              <span
                className={`font-serif text-[1.125rem] sm:text-[1.25rem] font-medium tracking-[0.06em] transition-colors ${
                  isSolidAlabaster ? "text-[#111214]" : "text-[#F6F3EC]"
                }`}
              >
                RASHI
              </span>
              <span
                className={`text-[0.625rem] font-mono uppercase tracking-[0.22em] mt-1 transition-colors ${
                  isSolidAlabaster ? "text-[#6E542B]" : "text-[#E5D2AA]"
                }`}
              >
                Shree Tower
              </span>
            </div>
          </Link>

          {/* Center: Single-Row Dedicated Page Links (visible lg+ with clean spacing) */}
          <nav
            aria-label="Main Navigation"
            className="hidden lg:flex items-center gap-3.5 xl:gap-5"
          >
            {navLinks.map((link) => {
              const isActive =
                link.href === "/"
                  ? pathname === "/"
                  : pathname?.startsWith(link.href);

              return (
                <Link
                  key={link.name}
                  href={link.href}
                  className={`group relative py-1 text-[0.75rem] font-mono uppercase tracking-[0.11em] transition-colors whitespace-nowrap ${
                    isSolidAlabaster
                      ? isActive
                        ? "text-[#111214] font-semibold"
                        : "text-[#484B52] hover:text-[#111214]"
                      : isActive
                      ? "text-[#FFFFFF] font-semibold"
                      : "text-[#F6F3EC]/95 hover:text-[#E5D2AA]"
                  }`}
                >
                  {link.name}
                  <span
                    className={`block h-[1px] mt-1 transition-transform duration-300 origin-left ${
                      isSolidAlabaster ? "bg-[#111214]" : "bg-[#D4BE98]"
                    } ${
                      isActive
                        ? "scale-x-100"
                        : "scale-x-0 group-hover:scale-x-100"
                    }`}
                  />
                </Link>
              );
            })}
          </nav>

          {/* Right: Phone (2xl+) + CTA Pill + 3-Line Mobile Hamburger */}
          <div className="flex items-center gap-3 shrink-0">
            <a
              href={`tel:+91${siteData.brand.contact.phone_primary}`}
              className={`hidden 2xl:inline-flex items-center gap-1.5 text-[0.75rem] font-mono tracking-[0.06em] transition-colors whitespace-nowrap ${
                isSolidAlabaster
                  ? "text-[#484B52] hover:text-[#111214]"
                  : "text-[#F6F3EC]/95 hover:text-[#E5D2AA]"
              }`}
              aria-label={`Call +91 ${siteData.brand.contact.phone_primary}`}
            >
              <Phone
                className={`w-3.5 h-3.5 ${
                  isSolidAlabaster ? "text-[#6E542B]" : "text-[#E5D2AA]"
                }`}
              />
              <span>+91 {siteData.brand.contact.phone_primary}</span>
            </a>

            <button
              type="button"
              onClick={onOpenScheduleModal}
              className={`hidden sm:inline-flex text-[0.625rem] xl:text-[0.6875rem] whitespace-nowrap cursor-pointer ${
                isSolidAlabaster
                  ? "btn-emerald-rect"
                  : "rounded-full bg-[#FFFFFF] text-[#111214] hover:bg-[#F3EFE6] px-[1.35em] py-[0.62em] font-medium uppercase tracking-[0.12em] transition-all duration-300 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.45)]"
              }`}
            >
              <span>Schedule Visit</span>
            </button>

            {/* Mobile 3-Line Hamburger Toggle (shows below lg) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className={`inline-flex lg:hidden items-center justify-center p-[0.65em] rounded-full border-[1px] transition-colors cursor-pointer ${
                isSolidAlabaster
                  ? "border-[#1D1D1F]/20 bg-[#FFFFFF] text-[#1D1D1F] hover:border-[#1D1D1F]"
                  : "border-white/25 bg-[#161618] text-[#F5F5F7] hover:border-white"
              }`}
              aria-label={mobileMenuOpen ? "Close Menu" : "Open Menu"}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation-drawer"
            >
              <span className="flex flex-col justify-center items-center w-4 h-4 gap-[3.5px]" aria-hidden="true">
                <span
                  className={`block w-4 h-[1.5px] bg-current rounded-[2px] transition-transform duration-300 ${
                    mobileMenuOpen ? "translate-y-[5px] rotate-45" : ""
                  }`}
                />
                <span
                  className={`block w-4 h-[1.5px] bg-current rounded-[2px] transition-all duration-200 ${
                    mobileMenuOpen ? "opacity-0 scale-x-0" : "opacity-100 scale-x-100"
                  }`}
                />
                <span
                  className={`block w-4 h-[1.5px] bg-current rounded-[2px] transition-transform duration-300 ${
                    mobileMenuOpen ? "-translate-y-[5px] -rotate-45" : ""
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Full-Directory Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-navigation-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Site Directory"
          className="fixed inset-0 z-[95] bg-[#0B0B0D] pt-20 px-6 pb-8 flex flex-col justify-between lg:hidden border-t-[1px] border-white/10 overflow-y-auto h-[100svh]"
        >
          <div className="space-y-0.5 max-w-md w-[100%] mx-auto">
            <div className="mb-3 pb-2 border-b-[1px] border-white/10">
              <span className="text-[0.6875rem] font-mono uppercase tracking-[0.24em] text-[#D4B483]">
                All Pages Directory
              </span>
            </div>
            {allDrawerLinks.map((link, idx) => {
              const active = link.href === "/" ? pathname === "/" : pathname?.startsWith(link.href);
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  style={{ animationDelay: `${Math.min(360, idx * 35)}ms` }}
                  className={`mobile-nav-stagger flex items-center justify-between py-2.5 border-b-[1px] border-[#F7F5F0]/10 font-serif text-[1.375rem] transition-colors ${
                    active ? "text-[#D4B483]" : "text-[#F7F5F0] hover:text-[#D4B483]"
                  }`}
                >
                  <span>{link.name}</span>
                  <ArrowUpRight className="w-4 h-4 text-[#D4B483]/80" />
                </Link>
              );
            })}
          </div>

          <div className="space-y-3 pt-5 border-t-[1px] border-[#F7F5F0]/15 max-w-md w-[100%] mx-auto">
            <a
              href={`tel:+91${siteData.brand.contact.phone_primary}`}
              className="w-[100%] btn-hairline-rect text-[0.75rem]"
            >
              <Phone className="w-4 h-4 text-[#D4B483]" />
              <span>+91 {siteData.brand.contact.phone_primary}</span>
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenScheduleModal?.();
              }}
              className="w-[100%] btn-bronze-rect text-[0.75rem] cursor-pointer"
            >
              <span>Schedule a Visit</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
