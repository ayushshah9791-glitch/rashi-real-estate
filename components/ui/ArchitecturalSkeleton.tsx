"use client";

import React from "react";

interface ArchitecturalSkeletonProps {
  busy: boolean;
  statusMessage: string;
  variant?: "floorplan" | "panorama" | "card";
  progress?: number;
  anchorImageSrc?: string;
}

export default function ArchitecturalSkeleton({
  busy,
  statusMessage,
  variant = "floorplan",
  progress,
  anchorImageSrc = "/assets/reel/shree-tower-sides-day.webp",
}: ArchitecturalSkeletonProps) {
  if (!busy) return null;

  const pct = typeof progress === "number" ? Math.max(8, Math.min(100, Math.round(progress))) : null;
  const stageLabel =
    pct === null
      ? statusMessage
      : pct < 45
      ? "Streaming sculpted Block A & B wings"
      : pct < 82
      ? "Applying courtyards, palm & bark PBR textures"
      : "Calibrating golden-hour sunlight & camera";

  return (
    <>
      <p className="sr-only" role="status" aria-live="polite">
        {statusMessage}
      </p>
      <div
        className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden bg-[#0B0B0D] text-[#F6F3EC] px-4 sm:px-6"
        aria-busy="true"
        aria-hidden="true"
        inert={true as unknown as boolean}
      >
        {/* Immediate First-Paint Photoreal Anchor (prevents blank screen anxiety) */}
        <img
          src={anchorImageSrc}
          alt="Shree Tower architectural elevation preview while 3D workspace loads"
          className="absolute inset-0 w-[100%] h-[100%] object-cover opacity-45 scale-[1.02] transition-opacity duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0D]/90 via-[#0B0B0D]/60 to-[#0B0B0D]/75 backdrop-blur-[4px]" />

        {variant === "floorplan" ? (
          <div className="relative z-10 w-[100%] max-w-2xl space-y-5 p-6 sm:p-8 rounded-[24px] border-[1px] border-white/15 bg-[#0B0B0D]/80 backdrop-blur-xl shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <span className="text-[0.625rem] font-mono uppercase tracking-[0.22em] text-[#D4BE98] block">
                  Shree Tower · Interactive 3D
                </span>
                <p className="font-serif text-[1.25rem] sm:text-[1.5rem] text-[#FFFFFF]">
                  {stageLabel}
                </p>
              </div>
              {pct !== null && (
                <span className="rounded-full border-[1px] border-[#D4BE98]/40 bg-[#161618] px-3 py-1 text-[0.75rem] font-mono text-[#D4BE98] tabular-nums">
                  {pct}%
                </span>
              )}
            </div>

            {pct !== null && (
              <div className="w-[100%] h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#D4BE98] via-[#E8D5B3] to-[#C59B27] transition-all duration-300 ease-out"
                  style={{ width: `${pct}%` }}
                />
              </div>
            )}

            <div className="grid grid-cols-12 gap-3 h-28 sm:h-36">
              <div className="col-span-4 rounded-[14px] bg-white/[0.07] animate-pulse" />
              <div className="col-span-5 rounded-[14px] bg-white/[0.1] animate-pulse" />
              <div className="col-span-3 rounded-[14px] bg-white/[0.07] animate-pulse" />
            </div>

            <div className="flex items-center justify-between text-[0.6875rem] font-mono text-[#F6F3EC]/65">
              <span>Twin Wings · Block A &amp; B</span>
              <span>Preparing Floor Cutaways &amp; Walkthrough</span>
            </div>
          </div>
        ) : (
          <div className="relative z-10 w-[100%] max-w-2xl space-y-4 p-8 rounded-[24px] border-[1px] border-white/15 bg-[#0B0B0D]/80 text-center">
            <div className="h-3 w-[32%] mx-auto rounded-full bg-white/10 animate-pulse" />
            <div className="aspect-[2/1] w-[100%] rounded-xl bg-white/10 animate-pulse" />
            <div className="flex justify-center gap-2 pt-2">
              <div className="h-7 w-[14%] rounded-full bg-white/10 animate-pulse" />
              <div className="h-7 w-[14%] rounded-full bg-white/10 animate-pulse" />
              <div className="h-7 w-[14%] rounded-full bg-white/10 animate-pulse" />
            </div>
          </div>
        )}
      </div>
    </>
  );
}
