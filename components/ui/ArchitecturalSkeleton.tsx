"use client";

import React from "react";

interface ArchitecturalSkeletonProps {
  busy: boolean;
  statusMessage: string;
  variant?: "floorplan" | "panorama" | "card";
}

export default function ArchitecturalSkeleton({
  busy,
  statusMessage,
  variant = "floorplan",
}: ArchitecturalSkeletonProps) {
  if (!busy) return null;

  return (
    <>
      <p className="sr-only" role="status" aria-live="polite">
        {statusMessage}
      </p>
      <div
        className="skeleton pointer-events-none fixed inset-0 z-30 flex items-center justify-center bg-[#0E231D]/85 backdrop-blur-sm text-[#FFFFFF] px-6"
        aria-busy="true"
        aria-hidden="true"
        inert={true as unknown as boolean}
      >
        {variant === "floorplan" ? (
          <div className="w-[100%] max-w-3xl space-y-5 p-8 rounded-2xl border-[1px] border-white/10 bg-[#0E231D]/90">
            <div className="flex items-center justify-between gap-4">
              <div className="skel-block h-4 w-[38%] rounded-full" />
              <div className="skel-block h-4 w-[20%] rounded-full" />
            </div>
            <div className="grid grid-cols-12 gap-3 h-52 sm:h-64">
              <div className="skel-block col-span-4 rounded-xl" />
              <div className="skel-block col-span-5 rounded-xl" />
              <div className="skel-block col-span-3 rounded-xl" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="skel-block h-8 w-[42%] rounded-lg" />
              <div className="skel-block h-8 w-[24%] rounded-full" />
            </div>
          </div>
        ) : (
          <div className="w-[100%] max-w-2xl space-y-4 p-8 rounded-2xl border-[1px] border-white/10 bg-[#0E231D]/90 text-center">
            <div className="skel-block h-3 w-[32%] mx-auto rounded-full" />
            <div className="skel-block aspect-[2/1] w-[100%] rounded-xl" />
            <div className="flex justify-center gap-2 pt-2">
              <div className="skel-block h-7 w-[14%] rounded-full" />
              <div className="skel-block h-7 w-[14%] rounded-full" />
              <div className="skel-block h-7 w-[14%] rounded-full" />
            </div>
          </div>
        )}
      </div>
    </>
  );
}
