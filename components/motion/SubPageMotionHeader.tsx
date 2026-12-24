"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  ensureGsapRegistered,
  gsap,
  useGSAP,
} from "@/lib/motion/gsapSetup";

interface SubPageMotionHeaderProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  backHref?: string;
  backLabel?: string;
  dark?: boolean;
  children?: React.ReactNode;
}

/**
 * Shared architectural hero header for all secondary routes (/about, /projects,
 * /blog, /blog/[slug], /faqs, /contact, /schedule-site-visit, /privacy-policy).
 * Uses subtle compositor-only GSAP parallax and animated hairline rule.
 */
export default function SubPageMotionHeader({
  eyebrow,
  title,
  subtitle,
  backHref,
  backLabel = "Back to Home",
  dark = true,
  children,
}: SubPageMotionHeaderProps) {
  const headerRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      ensureGsapRegistered();

      gsap.fromTo(
        ".subpage-hero-stagger",
        { opacity: 0.72, y: 18 },
        {
          opacity: 1,
          y: 0,
          duration: 0.72,
          stagger: 0.06,
          ease: "power3.out",
          clearProps: "transform",
        }
      );

      gsap.fromTo(
        ".subpage-hairline",
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 0.9,
          ease: "power3.out",
          delay: 0.12,
        }
      );

      gsap.to(".subpage-contour-parallax", {
        yPercent: 18,
        ease: "none",
        scrollTrigger: {
          trigger: headerRef.current,
          start: "top top",
          end: "bottom top",
          scrub: 0.5,
        },
      });
    },
    { scope: headerRef }
  );

  return (
    <section
      ref={headerRef}
      className={`relative w-[100%] overflow-hidden pt-24 pb-10 sm:pt-32 sm:pb-20 border-b-[1px] ${
        dark
          ? "bg-[#111214] text-[#F6F3EC] border-[#D4BE98]/20"
          : "bg-[#EBE6DC] text-[#111214] border-[#111214]/15"
      }`}
    >
      {/* Fine Architectural Contour Lines with Subtle Scroll Parallax */}
      <div
        aria-hidden="true"
        className="subpage-contour-parallax pointer-events-none absolute inset-0 opacity-30"
      >
        <div
          className="h-[120%] w-[100%]"
          style={{
            backgroundImage: dark
              ? "linear-gradient(to right, rgba(212,190,152,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(212,190,152,0.08) 1px, transparent 1px)"
              : "linear-gradient(to right, rgba(17,18,20,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(17,18,20,0.06) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
          }}
        />
      </div>
      <div
        aria-hidden="true"
        className="hidden sm:block arch-contour-drift pointer-events-none absolute -top-24 -right-24 w-[42vw] h-[42vw] max-w-[520px] max-h-[520px] rounded-full border-[1px] border-[#B59461]/20"
      />

      <div className="relative z-10 w-[100%] max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
        {backHref && (
          <Link
            href={backHref}
            className={`subpage-hero-stagger inline-flex items-center gap-2 text-[0.75rem] font-mono uppercase tracking-[0.16em] mb-6 transition-colors ${
              dark
                ? "text-[#D4BE98] hover:text-[#FFFFFF]"
                : "text-[#111214] hover:text-[#8D7147]"
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{backLabel}</span>
          </Link>
        )}

        <p
          className={`subpage-hero-stagger text-[0.6875rem] font-mono uppercase tracking-[0.24em] ${
            dark ? "text-[#D4BE98]" : "text-[#8D7147]"
          }`}
        >
          {eyebrow}
        </p>

        <h1 className="subpage-hero-stagger mt-2.5 sm:mt-3 max-w-4xl font-sans font-light text-[1.875rem] sm:text-[3.25rem] lg:text-[4rem] leading-[1.08] tracking-[-0.025em]">
          {title}
        </h1>

        <div
          aria-hidden="true"
          className={`subpage-hairline origin-left mt-4 sm:mt-6 h-[1px] w-20 sm:w-24 ${
            dark ? "bg-[#D4BE98]" : "bg-[#B59461]"
          }`}
        />

        {subtitle && (
          <p
            className={`subpage-hero-stagger mt-3.5 sm:mt-5 max-w-2xl text-[0.9375rem] sm:text-[1.0625rem] leading-relaxed ${
              dark ? "text-[#F6F3EC]/80" : "text-[#5A5D64]"
            }`}
          >
            {subtitle}
          </p>
        )}

        {children && <div className="subpage-hero-stagger mt-5 sm:mt-8">{children}</div>}
      </div>
    </section>
  );
}
