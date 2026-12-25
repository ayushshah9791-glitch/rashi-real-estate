"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { siteData } from "@/lib/data";
import { useSiteData } from "@/components/SiteDataProvider";
import EditorialReveal from "@/components/ui/EditorialReveal";
import MagneticButton from "@/components/ui/MagneticButton";
import MotionMetricsStrip from "@/components/ui/MotionMetricsStrip";
import { ensureGsapRegistered, gsap, useGSAP } from "@/lib/motion/gsapSetup";
import { ShieldCheck, MapPin, Building2, Compass, ArrowRight } from "lucide-react";

const TRUST_PILLARS = [
  {
    eyebrow: "Statutory Registration",
    title: "RERA Sanctioned Project",
    metric: "RERAA KM 183",
    description:
      "Full regulatory compliance under 2023-2024 Assam RERA registration with verified land title and bank-approved documentation.",
    icon: ShieldCheck,
    featured: true,
  },
  {
    eyebrow: "Location",
    title: "Odalbakra Core, Guwahati",
    metric: "5 km to Dispur",
    description:
      "Positioned directly near Savitri Bharali High School with quick access to Lokhra Road, Kahilipara, and GS Road.",
    icon: MapPin,
    featured: false,
  },
  {
    eyebrow: "Structural Engineering",
    title: "Seismic Zone V RCC Frame",
    metric: "IS-Code Graded",
    description:
      "Built for Northeast Assam terrain using TMT reinforcement steel, AAC thermal-insulating blocks, and anti-skid stone lobbies.",
    icon: Building2,
    featured: false,
  },
  {
    eyebrow: "Spatial Planning",
    title: "Vastu & Cross-Ventilation",
    metric: "Block A & Block B",
    description:
      "East and West facing residences arranged around twin lift cores so every kitchen and bedroom draws natural daylight.",
    icon: Compass,
    featured: false,
  },
];

export default function AboutSection() {
  const ctx = useSiteData();
  const { brand } = siteData;
  const missionCopy = ctx?.cms.pages?.aboutMission || brand.mission;
  const reraReg = ctx?.cms.brand.rera_registration || brand.rera_registration;
  const bentoRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const grid = bentoRef.current;
      if (!grid) return;
      ensureGsapRegistered();
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".about-bento-card", {
          opacity: 0,
          scale: 0.96,
          y: 18,
          duration: 0.55,
          stagger: { each: 0.08, from: "start", grid: "auto" },
          ease: "back.out(1.2)",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: grid,
            start: "top 85%",
            once: true,
          },
        });
      });
      return () => mm.revert();
    },
    { scope: bentoRef }
  );

  return (
    <section
      id="about"
      className="bg-[#FBFBFD] text-[#1D1D1F] border-t-[1px] border-[#1D1D1F]/10 py-12 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-8"
    >
      <div className="max-w-7xl mx-auto space-y-8 sm:space-y-12">
        {/* Asymmetric Editorial Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-end">
          <div className="lg:col-span-7 space-y-3 sm:space-y-4">
            <EditorialReveal variant="clip">
              <span className="text-[0.75rem] font-mono text-[#A67C52] block">
                About Rashi Real Estate, Guwahati
              </span>
            </EditorialReveal>

            <EditorialReveal variant="clip" delay={0.08}>
              <h2 className="font-serif text-[1.875rem] sm:text-[3.25rem] font-semibold tracking-tight text-[#101E19] leading-[1.08]">
                Residential Architecture Built Around Guwahati Families.
              </h2>
            </EditorialReveal>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <EditorialReveal variant="fade-up" delay={0.14}>
              <p className="text-[0.9375rem] text-[#4A5A54] leading-relaxed">
                {missionCopy} Registered under{" "}
                <span className="font-mono text-[0.8125rem] text-[#101E19] font-semibold">
                  {reraReg}
                </span>
                , every residence pairs structural longevity with straightforward pricing.
              </p>
            </EditorialReveal>

            <EditorialReveal variant="fade-up" delay={0.2}>
              <div className="flex flex-wrap items-center gap-3">
                <MagneticButton
                  href="/about"
                  variant="obsidian"
                  className="text-[0.75rem] uppercase tracking-[0.08em]"
                >
                  <span>Company Profile</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#D4B483]" />
                </MagneticButton>

                <Link
                  href="/projects"
                  className="py-[0.65em] px-[1.25em] rounded-full border-[1px] border-[#101E19]/20 text-[0.75rem] font-medium uppercase tracking-[0.08em] text-[#101E19] hover:border-[#A67C52] transition-colors"
                >
                  All Developments
                </Link>
              </div>
            </EditorialReveal>
          </div>
        </div>

        {/* Asymmetric 4-Card Architectural Bento Grid */}
        <div ref={bentoRef} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
          {TRUST_PILLARS.map((card, idx) => {
            const Icon = card.icon;
            const colSpan =
              idx === 0
                ? "lg:col-span-5 bg-[#0B0B0D] text-[#F5F5F7] border-white/12"
                : idx === 1
                ? "lg:col-span-7 bg-[#F5F5F7] text-[#1D1D1F] border-[#1D1D1F]/10"
                : "lg:col-span-6 bg-[#FFFFFF] text-[#1D1D1F] border-[#1D1D1F]/10";

            return (
              <div
                key={card.title}
                className={`about-bento-card ${colSpan} rounded-[22px] border-[1px] p-6 sm:p-8 flex flex-col justify-between shadow-[0_12px_32px_rgba(0,0,0,0.06)] hover:border-[#8D7147]/60 hover:-translate-y-0.5 transition-[border-color,transform] duration-300`}
              >
                <div className="flex items-start justify-between gap-4 mb-6">
                  <div>
                    <span
                      className={`text-[0.6875rem] font-mono uppercase tracking-[0.16em] block ${
                        idx === 0 ? "text-[#D4B483]" : "text-[#A67C52]"
                      }`}
                    >
                      {card.eyebrow}
                    </span>
                    <span
                      className={`font-serif text-[1.75rem] sm:text-[2rem] font-semibold leading-none block mt-2 ${
                        idx === 0 ? "text-[#F7F5F0]" : "text-[#101E19]"
                      }`}
                    >
                      {card.metric}
                    </span>
                  </div>

                  <div
                    className={`w-11 h-11 rounded-xl border-[1px] flex items-center justify-center shrink-0 ${
                      idx === 0
                        ? "bg-[#15322A] border-[#D4B483]/35 text-[#D4B483]"
                        : "bg-[#ECE8DF]/70 border-[#101E19]/10 text-[#A67C52]"
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                </div>

                <div className="space-y-2">
                  <h3
                    className={`text-[1.0625rem] font-semibold ${
                      idx === 0 ? "text-[#F7F5F0]" : "text-[#101E19]"
                    }`}
                  >
                    {card.title}
                  </h3>
                  <p
                    className={`text-[0.875rem] leading-relaxed ${
                      idx === 0 ? "text-[#F7F5F0]/75" : "text-[#4A5A54]"
                    }`}
                  >
                    {card.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Animated Architectural Scale & Readiness Telemetry */}
        <MotionMetricsStrip />
      </div>
    </section>
  );
}
