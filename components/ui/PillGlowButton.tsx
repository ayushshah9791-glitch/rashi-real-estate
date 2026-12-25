"use client";

import React, { useRef } from "react";
import { ArrowRight } from "lucide-react";

interface PillGlowButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
  /**
   * Monastic Architectural Luxury Variants:
   * - alabaster: solid pure white capsule with crisp espresso ink (DffwH61ONlf hero primary)
   * - charcoal: solid matte slate-obsidian capsule with ivory ink (editorial light bands)
   * - glass: translucent dark slate outline capsule with frosted blur (DffwH61ONlf secondary)
   * - champagne: quiet muted warm sand capsule (DfC25-KtwRq accent)
   */
  variant?: "alabaster" | "charcoal" | "glass" | "champagne" | "gold" | "obsidian";
  showArrow?: boolean;
  className?: string;
  type?: "button" | "submit" | "reset";
  ariaLabel?: string;
}

export default function PillGlowButton({
  children,
  onClick,
  href,
  variant = "alabaster",
  showArrow = false,
  className = "",
  type = "button",
  ariaLabel,
}: PillGlowButtonProps) {
  const elRef = useRef<HTMLAnchorElement | HTMLButtonElement | null>(null);

  const handleMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const node = elRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const nx = (e.clientX - (rect.left + rect.width / 2)) / Math.max(1, rect.width / 2);
    const ny = (e.clientY - (rect.top + rect.height / 2)) / Math.max(1, rect.height / 2);
    const dx = nx * 5.0;
    const dy = ny * 3.5;
    const rx = -ny * 4.5;
    const ry = nx * 5.5;
    node.style.transform = `perspective(700px) translate3d(${dx.toFixed(2)}px, ${(dy - 1.5).toFixed(2)}px, 0) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
  };

  const handleLeave = () => {
    const node = elRef.current;
    if (node) node.style.transform = "";
  };

  // Map backward-compatible "gold"/"obsidian" aliases cleanly into Monastic Luxury
  const normalized =
    variant === "gold" ? "alabaster" : variant === "obsidian" ? "charcoal" : variant;

  const toneCls =
    normalized === "alabaster"
      ? "bg-[#FFFFFF] text-[#111214] border-[1px] border-white/90 hover:bg-[#F3EFE6] shadow-[0_8px_24px_-8px_rgba(0,0,0,0.42)]"
      : normalized === "champagne"
      ? "bg-[#D9C7A3] text-[#111214] border-[1px] border-[#E8DAC0] hover:bg-[#E4D5B8] shadow-[0_8px_24px_-8px_rgba(0,0,0,0.35)]"
      : normalized === "glass"
      ? "bg-[#0B0B0D]/80 lg:bg-[#0B0B0D]/50 lg:backdrop-blur-xl text-[#F5F5F7] border-[1px] border-white/25 hover:bg-[#FFFFFF] hover:text-[#1D1D1F] hover:border-white shadow-[0_8px_24px_-12px_rgba(0,0,0,0.45)]"
      : "bg-[#1D1D1F] text-[#F5F5F7] border-[1px] border-[#1D1D1F]/90 hover:bg-[#2C2C2E] shadow-[0_10px_24px_-10px_rgba(0,0,0,0.4)]";

  const baseCls = `group relative inline-flex items-center justify-center gap-2.5 overflow-hidden rounded-full px-[1.6em] py-[0.72em] font-medium uppercase tracking-[0.14em] transition-[background-color,color,border-color,box-shadow,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4BE98] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111214] cursor-pointer ${toneCls} ${className}`;

  const content = (
    <>
      {/* Animated Conic Orbit Moving-Border Beam (Aceternity / Yojimbo Style) */}
      <span
        aria-hidden="true"
        className="btn-border-orbit pointer-events-none absolute -inset-[1px] rounded-full opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
      {/* Diagonal Specular Sheen Sweep on Hover */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -translate-x-[190%] skew-x-[-18deg] bg-white/35 transition-transform duration-700 ease-out group-hover:translate-x-[520%]"
      />
      <span className="relative z-10 inline-flex items-center gap-2 whitespace-nowrap">
        <span>{children}</span>
        {showArrow && (
          <ArrowRight className="w-3.5 h-3.5 shrink-0 transition-transform duration-300 group-hover:translate-x-1.5" />
        )}
      </span>
    </>
  );

  if (href) {
    return (
      <a
        ref={elRef as React.RefObject<HTMLAnchorElement>}
        href={href}
        aria-label={ariaLabel}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        className={baseCls}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      ref={elRef as React.RefObject<HTMLButtonElement>}
      type={type}
      onClick={onClick}
      aria-label={ariaLabel}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={baseCls}
    >
      {content}
    </button>
  );
}
