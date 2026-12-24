import React from "react";
import Link from "next/link";
import MagneticButton from "@/components/ui/MagneticButton";
import { ArrowLeft, Layers } from "lucide-react";

export default function NotFound() {
  return (
    <div className="bg-[#F7F5F0] text-[#101E19] min-h-[82vh] flex items-center justify-center px-4 sm:px-6 lg:px-8 pt-28 pb-20">
      <div className="max-w-xl w-[100%] editorial-card p-8 sm:p-12 rounded-3xl text-center space-y-6">
        <span className="text-[0.75rem] font-mono uppercase tracking-[0.2em] text-[#A67C52] block">
          Page Not Found · 404
        </span>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#101E19] leading-tight text-balance">
          This residence page has moved.
        </h1>
        <p className="text-[0.9375rem] text-[#4A5A54] leading-relaxed text-pretty">
          Return to Shree Tower&rsquo;s 2-Block Aerial explorer or inspect Block A and Block B unit plans directly.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <MagneticButton
            href="/"
            variant="obsidian"
            className="text-[0.75rem] uppercase tracking-[0.08em]"
          >
            <ArrowLeft className="w-4 h-4 text-[#D4B483]" />
            <span>Back to Home</span>
          </MagneticButton>
          <Link
            href="/shree-tower"
            className="btn-outline-editorial text-[0.75rem] uppercase tracking-[0.08em] inline-flex items-center gap-2"
          >
            <Layers className="w-4 h-4 text-[#A67C52]" />
            <span>Shree Tower Plans</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
