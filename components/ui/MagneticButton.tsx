"use client";

import React, { useRef } from "react";
import Link from "next/link";

interface MagneticButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
  variant?: "obsidian" | "bronze" | "outline-editorial" | "outline-obsidian";
  className?: string;
  ariaLabel?: string;
  type?: "button" | "submit";
  disabled?: boolean;
}

export default function MagneticButton({
  children,
  onClick,
  href,
  variant = "obsidian",
  className = "",
  ariaLabel,
  type = "button",
  disabled = false,
}: MagneticButtonProps) {
  const ref = useRef<HTMLElement>(null);

  const variantClass =
    variant === "bronze"
      ? "btn-bronze"
      : variant === "outline-editorial"
      ? "btn-outline-editorial"
      : variant === "outline-obsidian"
      ? "btn-outline-obsidian"
      : "btn-obsidian";

  const handleMouseMove = (e: React.MouseEvent) => {
    if (disabled) return;
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    const dx = nx * 9;
    const dy = ny * 7;
    const rx = -ny * 7.5;
    const ry = nx * 9.0;
    el.style.transform = `perspective(700px) translate3d(${dx.toFixed(1)}px, ${(dy - 1.5).toFixed(1)}px, 0) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg)`;
  };

  const handleMouseLeave = () => {
    if (ref.current) {
      ref.current.style.transform = "translate3d(0, 0, 0)";
    }
  };

  const sharedClass = `group relative overflow-hidden inline-flex items-center justify-center gap-2 cursor-pointer transition-[background-color,color,border-color,box-shadow,transform] duration-200 will-change-transform disabled:opacity-55 disabled:pointer-events-none ${variantClass} ${className}`;

  const innerContent = (
    <>
      <span
        aria-hidden="true"
        className="btn-border-orbit pointer-events-none absolute -inset-[1px] rounded-full opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {children}
      </span>
    </>
  );

  if (href) {
    return (
      <Link
        ref={ref as React.RefObject<HTMLAnchorElement>}
        href={href}
        aria-label={ariaLabel}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className={sharedClass}
      >
        {innerContent}
      </Link>
    );
  }

  return (
    <button
      ref={ref as React.RefObject<HTMLButtonElement>}
      type={type}
      disabled={disabled}
      onClick={onClick}
      aria-label={ariaLabel}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={sharedClass}
    >
      {innerContent}
    </button>
  );
}
