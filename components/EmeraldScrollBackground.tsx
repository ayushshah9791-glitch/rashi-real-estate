"use client";

import React, { useEffect, useRef } from "react";

/**
 * Lightweight GPU-friendly animated architectural contour backdrop across pages.
 * Zero WebGL context overhead so @pascal-app/viewer & 360° panorama keep full GPU budget.
 */
export default function EmeraldScrollBackground() {
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = glowRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        const y = window.scrollY;
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const pct = Math.min(1, Math.max(0, y / max));
        el.style.transform = `translate3d(${(pct * 12 - 6).toFixed(2)}%, ${(pct * 20).toFixed(2)}%, 0)`;
        rafId = 0;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="hidden lg:block pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #0E231D 1px, transparent 1px), linear-gradient(to bottom, #0E231D 1px, transparent 1px)",
          backgroundSize: "72px 72px",
        }}
      />
      <div
        ref={glowRef}
        className="arch-contour-drift absolute -top-[18vh] -left-[12vw] w-[62vw] h-[62vw] max-w-[760px] max-h-[760px] rounded-full border-[1px] border-[#A67C52]/10"
        style={{ willChange: "transform" }}
      />
    </div>
  );
}
