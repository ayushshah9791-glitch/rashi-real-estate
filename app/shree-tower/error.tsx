"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { RotateCcw, Compass } from "lucide-react";

export default function ShreeTowerError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.warn("Shree Tower recovered boundary:", error?.message || error);
  }, [error]);

  return (
    <section className="min-h-[82dvh] w-[100vw] bg-[#0B0B0D] text-[#F5F5F7] flex items-center justify-center px-6 py-24">
      <div className="max-w-lg w-[100%] rounded-[24px] bg-[#161618] border-[1px] border-white/15 p-8 text-center space-y-5 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
        <span className="text-[0.6875rem] font-mono uppercase tracking-[0.22em] text-[#D4BE98] block">
          Shree Tower · Interactive Stage
        </span>
        <h1 className="font-serif text-[2rem] text-[#FFFFFF] leading-tight">
          Refreshing 3D Explorer View
        </h1>
        <p className="text-[0.875rem] text-[#F5F5F7]/75 leading-relaxed">
          Your browser reset its graphics context while loading the 3D scene. Reload the stage below or inspect our gallery &amp; specifications directly.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="btn-bronze-rect text-[0.6875rem] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reload 3D Stage</span>
          </button>
          <Link
            href="/projects"
            className="btn-hairline-rect text-[0.6875rem]"
          >
            <Compass className="w-3.5 h-3.5 text-[#D4BE98]" />
            <span>Explore Floor Plans</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
