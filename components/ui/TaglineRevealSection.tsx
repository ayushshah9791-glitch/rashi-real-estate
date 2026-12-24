"use client";

import React, { useEffect, useRef, useState } from "react";

interface TaglineRevealSectionProps {
  eyebrow?: string;
  statement?: string;
  supportingCopy?: string;
}

const DEFAULT_STATEMENT =
  "Two sunlit wings in Odalbakra, designed for quiet mornings and lasting family peace.";

export default function TaglineRevealSection({
  eyebrow = "Architectural Promise",
  statement = DEFAULT_STATEMENT,
  supportingCopy = "Six residential floors across Block A and Block B, arranged for cross ventilation, Vastu alignment, and five minute proximity to Dispur.",
}: TaglineRevealSectionProps) {
  const words = statement.split(" ");
  const sectionRef = useRef<HTMLElement>(null);
  const [revealedCount, setRevealedCount] = useState(0);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRevealedCount(words.length);
      return;
    }

    let rafId = 0;

    const updateProgress = () => {
      rafId = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const start = vh * 0.85;
      const end = vh * 0.34;
      const raw = (start - rect.top) / Math.max(1, start - end);
      const clamped = Math.max(0, Math.min(1, raw));
      const count = Math.round(clamped * words.length);
      setRevealedCount((prev) => (prev === count ? prev : count));
    };

    const scheduleUpdate = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(updateProgress);
      }
    };

    let active = false;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          active = entry.isIntersecting;
          if (active) {
            scheduleUpdate();
            window.addEventListener("scroll", scheduleUpdate, { passive: true });
          } else {
            window.removeEventListener("scroll", scheduleUpdate);
          }
        }
      },
      { threshold: 0, rootMargin: "120px 0px 120px 0px" }
    );

    observer.observe(el);
    updateProgress();

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", scheduleUpdate);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [words.length]);

  return (
    <section
      ref={sectionRef}
      aria-label="Shree Tower Design Philosophy"
      className="bg-[#FFFFFF] text-[#111214] border-t-[1px] border-[#111214]/10 py-20 sm:py-28 px-4 sm:px-6 lg:px-8"
    >
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <svg
            aria-hidden="true"
            width="28"
            height="14"
            viewBox="0 0 28 14"
            fill="none"
            className="text-[#6E542B] shrink-0"
          >
            <line
              x1="0"
              y1="7"
              x2="20"
              y2="7"
              stroke="currentColor"
              strokeWidth="1.25"
            />
            <circle cx="24" cy="7" r="3" stroke="currentColor" strokeWidth="1.25" />
          </svg>
          <span className="text-[0.75rem] font-mono uppercase tracking-[0.2em] text-[#6E542B] font-semibold">
            {eyebrow}
          </span>
        </div>

        <h2
          className="font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.08] max-w-[680px] text-balance"
          aria-label={statement}
        >
          {words.map((word, idx) => {
            const isActive = idx < revealedCount;
            return (
              <span
                key={`${word}-${idx}`}
                style={{
                  opacity: isActive ? 1 : 0.24,
                  transition: "opacity 500ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
                className="inline-block mr-[0.26em] text-[#111214]"
              >
                {word}
              </span>
            );
          })}
        </h2>

        <p className="text-[0.9375rem] sm:text-[1rem] text-[#484B52] max-w-[680px] leading-relaxed text-pretty pt-2">
          {supportingCopy}
        </p>
      </div>
    </section>
  );
}
