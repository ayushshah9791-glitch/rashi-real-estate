"use client";

import React, { useEffect, useRef } from "react";

/**
 * Ambient Monastic Luxury Cursor Spotlight:
 * - Compositor-safe GPU transform updates synced via rAF on fine-pointer desktops
 * - Disabled automatically on touch devices and when prefers-reduced-motion is active
 */
export default function LuxuryCursorSpotlight() {
  const spotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = spotRef.current;
    if (!fine || reduced || !el) return;

    let targetX = -400;
    let targetY = -400;
    let curX = -400;
    let curY = -400;
    let rafId = 0;
    let visible = false;

    const tick = () => {
      curX += (targetX - curX) * 0.16;
      curY += (targetY - curY) * 0.16;
      el.style.transform = `translate3d(${curX}px, ${curY}px, 0)`;
      if (Math.abs(targetX - curX) > 0.25 || Math.abs(targetY - curY) > 0.25) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX - 180;
      targetY = e.clientY - 180;
      if (!visible) {
        visible = true;
        curX = targetX;
        curY = targetY;
        el.style.opacity = "1";
      }
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    const onLeave = () => {
      visible = false;
      el.style.opacity = "0";
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return (
    <div
      ref={spotRef}
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-[55] w-[360px] h-[360px] rounded-full opacity-0 transition-opacity duration-500 will-change-transform hidden lg:block"
      style={{
        background:
          "radial-gradient(circle, rgba(212,190,152,0.09) 0%, rgba(212,190,152,0.03) 38%, rgba(212,190,152,0) 70%)",
      }}
    />
  );
}
