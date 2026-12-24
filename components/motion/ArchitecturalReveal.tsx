"use client";

import React, { useEffect, useRef } from "react";

interface ArchitecturalRevealProps {
  children: React.ReactNode;
  className?: string;
  /** Subtle stagger index (0..8) for sibling cards */
  delayIndex?: number;
  /** Optional subtle rise vs horizontal architectural reveal */
  variant?: "rise" | "scale" | "line";
}

/**
 * Site-wide compositor-only reveal primitive following modern-web-guidance:
 * - Native CSS scroll-driven animation (`animation-timeline: view()`) where supported
 * - Lightweight IntersectionObserver fallback (no scroll-timeline-polyfill)
 * - Strictly honors `prefers-reduced-motion` (ends at visible opacity: 1)
 */
export default function ArchitecturalReveal({
  children,
  className = "",
  delayIndex = 0,
  variant = "rise",
}: ArchitecturalRevealProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersNoMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersNoMotion) {
      el.dataset.revealState = "shown";
      return;
    }

    const supportsViewTimeline =
      typeof CSS !== "undefined" &&
      CSS.supports("(animation-timeline: view()) and (animation-range: entry)");

    if (supportsViewTimeline) {
      el.dataset.revealMode = "native";
      return;
    }

    el.dataset.revealMode = "observer";
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.dataset.revealState = "shown";
            observer.unobserve(el);
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -32px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-arch-reveal={variant}
      style={
        {
          "--reveal-delay": `${Math.min(delayIndex, 8) * 55}ms`,
        } as React.CSSProperties
      }
      className={`arch-reveal-item ${className}`}
    >
      {children}
    </div>
  );
}
