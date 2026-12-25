"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { siteData } from "@/lib/data";
import { useSiteData } from "@/components/SiteDataProvider";
import { MessageCircle } from "lucide-react";

interface FloatingWidgetsProps {
  onOpenScheduleModal?: () => void;
}

export default function FloatingWidgets(_props: FloatingWidgetsProps) {
  const pathname = usePathname();
  const ctx = useSiteData();
  const whatsappUrl = ctx?.cms.brand.whatsapp || siteData.brand.social_links.whatsapp;
  const showFab = ctx?.cms.featureVisibility?.showWhatsAppFab ?? true;

  // Hide global WhatsApp widget on /shree-tower full-viewport 3D explorer or when disabled in Superadmin
  if (!showFab || pathname?.startsWith("/shree-tower")) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-40">
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp with Rashi Real Estate"
        className="p-[0.75em] rounded-full bg-[#111214] border-[1.5px] border-[#D4BE98] shadow-[0_8px_24px_rgba(17,18,20,0.35)] text-[#F6F3EC] flex items-center justify-center active:scale-95 hover:bg-[#22252A] transition-transform group relative"
      >
        <MessageCircle className="w-5 h-5 text-[#D4BE98]" />
        <span className="absolute right-full mr-3 px-3 py-1.5 rounded-full bg-[#111214] border-[1px] border-[#D4BE98]/40 text-[0.75rem] font-mono text-[#F6F3EC] whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none shadow-[0_4px_16px_rgba(0,0,0,0.3)]">
          WhatsApp Sales Desk
        </span>
      </a>
    </div>
  );
}
