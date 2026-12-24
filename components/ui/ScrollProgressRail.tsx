"use client";

import React, { useEffect, useRef } from "react";
import { ensureGsapRegistered, gsap, ScrollTrigger } from "@/lib/motion/gsapSetup";

/**
 * Ultra-light compositor-only (scaleX) top reading progress bar driven cleanly by GSAP ScrollTrigger.
 */
export default function ScrollProgressRail() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      bar.style.display = "none";
      return;
    }

    ensureGsapRegistered();
    const ctx = gsap.context(() => {
      gsap.fromTo(
        bar,
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: "none",
          scrollTrigger: {
            trigger: document.documentElement,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.25,
          },
        }
      );
    });

    return () => {
      ctx.revert();
      ScrollTrigger.refresh();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-[60] h-[2px] pointer-events-none bg-transparent"
    >
      <div
        ref={barRef}
        className="w-[100%] h-[100%] origin-left bg-gradient-to-r from-[#0E231D] via-[#A67C52] to-[#D4B483]"
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  );
}
