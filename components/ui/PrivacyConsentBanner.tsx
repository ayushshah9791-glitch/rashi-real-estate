"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck, X } from "lucide-react";

const STORAGE_KEY = "rashi_dpdp_notice_ack_v1";

export default function PrivacyConsentBanner() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!window.localStorage.getItem(STORAGE_KEY)) {
        setVisible(true);
      }
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const acknowledge = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, "1");
    } catch {}
    setVisible(false);
  };

  if (!visible || pathname === "/shree-tower") return null;

  return (
    <aside
      aria-label="Privacy and RERA Notice"
      className="fixed bottom-4 left-4 right-20 sm:right-auto sm:max-w-md z-40 rounded-[18px] bg-[#0B0B0D]/95 text-[#F6F3EC] border-[1px] border-[#D4BE98]/35 p-4 shadow-[0_18px_46px_rgba(0,0,0,0.45)] flex items-start gap-3"
    >
      <ShieldCheck className="w-4 h-4 text-[#D4BE98] shrink-0 mt-0.5" />
      <div className="space-y-2 text-[0.75rem] leading-relaxed">
        <p className="text-[#F6F3EC]/85">
          We use essential session storage only (no ad trackers) per India DPDP Act 2023. Review our{" "}
          <Link href="/privacy-policy" className="text-[#D4BE98] underline underline-offset-2">
            Privacy Notice
          </Link>{" "}
          &amp;{" "}
          <Link href="/rera-disclaimer" className="text-[#D4BE98] underline underline-offset-2">
            RERA Disclosures
          </Link>
          .
        </p>
        <button
          type="button"
          onClick={acknowledge}
          className="rounded-full bg-[#FFFFFF] text-[#111214] hover:bg-[#EBE6DC] py-[0.35em] px-[0.95em] text-[0.6875rem] font-mono font-semibold cursor-pointer transition-colors"
        >
          Acknowledge
        </button>
      </div>
      <button
        type="button"
        onClick={acknowledge}
        aria-label="Dismiss privacy notice"
        className="text-[#F6F3EC]/60 hover:text-white p-1 cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </aside>
  );
}
