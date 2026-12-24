"use client";

import React, { useRef } from "react";
import { ensureGsapRegistered, gsap, useGSAP } from "@/lib/motion/gsapSetup";

interface BlueprintDividerDrawProps {
  label?: string;
}

/**
 * GSAP SVG architectural ruler & twin-wing roofline stroke-draw transition.
 * Instant visible final strokes under prefers-reduced-motion.
 */
export default function BlueprintDividerDraw({
  label = "Block A (56 Homes) · Block B (36 Homes)",
}: BlueprintDividerDrawProps) {
  const wrapRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const container = wrapRef.current;
      if (!container) return;
      ensureGsapRegistered();

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const paths = container.querySelectorAll<SVGGeometryElement>(".bp-draw");
        paths.forEach((p) => {
          const len = p.getTotalLength ? p.getTotalLength() : 260;
          gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
        });

        gsap.to(paths, {
          strokeDashoffset: 0,
          duration: 1.15,
          stagger: 0.12,
          ease: "power3.out",
          scrollTrigger: {
            trigger: container,
            start: "top 88%",
            once: true,
          },
        });
      });

      return () => mm.revert();
    },
    { scope: wrapRef }
  );

  return (
    <div
      ref={wrapRef}
      className="max-w-7xl mx-auto py-8 px-4 flex flex-col sm:flex-row items-center justify-between gap-4"
    >
      <span className="text-[0.6875rem] font-mono uppercase tracking-[0.18em] text-[#A67C52]">
        {label}
      </span>

      <svg
        aria-hidden="true"
        viewBox="0 0 360 36"
        className="w-[100%] sm:w-[320px] h-8 text-[#A67C52]"
        fill="none"
      >
        <line
          x1="4"
          y1="28"
          x2="356"
          y2="28"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1"
          className="bp-draw"
        />
        {/* Block A Classical Gable Roofline Profile */}
        <polyline
          points="36,28 36,12 68,6 100,12 100,28"
          stroke="currentColor"
          strokeWidth="1.4"
          className="bp-draw"
        />
        {/* Courtyard Podium Bridge */}
        <line
          x1="100"
          y1="22"
          x2="176"
          y2="22"
          stroke="currentColor"
          strokeWidth="1"
          strokeOpacity="0.65"
          className="bp-draw"
        />
        {/* Block B Wing Profile */}
        <polyline
          points="176,28 176,10 212,4 248,10 248,28"
          stroke="currentColor"
          strokeWidth="1.4"
          className="bp-draw"
        />
        {/* North Datum Marker */}
        <circle
          cx="320"
          cy="16"
          r="7"
          stroke="currentColor"
          strokeWidth="1.15"
          className="bp-draw"
        />
      </svg>
    </div>
  );
}
