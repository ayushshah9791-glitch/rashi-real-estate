"use client";

import React, { useEffect, useRef, useState } from "react";

interface MetricItem {
  value: number;
  suffix: string;
  label: string;
  detail: string;
}

const METRICS: MetricItem[] = [
  { value: 92, suffix: "", label: "Total Homes", detail: "Block A (56) and Block B (36)" },
  { value: 6, suffix: " Floors", label: "Above Stilt", detail: "Twin vertical residential wings" },
  { value: 5, suffix: " km", label: "From Dispur", detail: "Direct Odalbakra main road access" },
  { value: 11, suffix: " Views", label: "360° Walkthroughs", detail: "Furnished rooms and rooftop lawns" },
];

export default function MotionMetricsStrip() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setProgress(1);
      return;
    }

    let rafId = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        const start = performance.now();
        const duration = 900;

        const step = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          setProgress(eased);
          if (t < 1) {
            rafId = requestAnimationFrame(step);
          }
        };
        rafId = requestAnimationFrame(step);
      },
      { threshold: 0.25 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="rounded-2xl bg-[#111214] text-[#F6F3EC] border-[1px] border-white/10 p-6 sm:p-8 shadow-[0_14px_38px_rgba(17,18,20,0.12)]"
    >
      <div className="flex items-center justify-between gap-4 pb-5 mb-6 border-b-[1px] border-[#F7F5F0]/12">
        <span className="text-[0.75rem] font-mono uppercase tracking-[0.18em] text-[#D4B483]">
          Project Scale &amp; Readiness
        </span>

        {/* Architectural SVG Compass Rule */}
        <svg
          aria-hidden="true"
          width="112"
          height="16"
          viewBox="0 0 112 16"
          fill="none"
          className="text-[#D4B483] shrink-0 hidden sm:block"
        >
          <line
            x1="0"
            y1="8"
            x2="88"
            y2="8"
            stroke="currentColor"
            strokeOpacity="0.45"
            strokeWidth="1"
            strokeDasharray="88"
            strokeDashoffset={Math.round(88 * (1 - progress))}
          />
          <circle cx="96" cy="8" r="4" stroke="currentColor" strokeWidth="1.25" />
          <circle cx="96" cy="8" r="1.5" fill="currentColor" />
        </svg>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {METRICS.map((item) => {
          const displayed = Math.round(item.value * progress);
          return (
            <div key={item.label} className="space-y-1">
              <div className="font-serif text-3xl sm:text-4xl font-semibold text-[#D4B483] tabular-nums leading-none">
                {displayed}
                {item.suffix}
              </div>
              <div className="text-[0.875rem] font-semibold text-[#F7F5F0] pt-1">
                {item.label}
              </div>
              <p className="text-[0.75rem] text-[#F7F5F0]/65 text-pretty">{item.detail}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
