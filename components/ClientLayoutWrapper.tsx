"use client";

import React, { useState } from "react";
import { usePathname } from "next/navigation";
import { MotionConfig } from "framer-motion";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ScheduleVisitModal from "@/components/ScheduleVisitModal";
import FloatingWidgets from "@/components/FloatingWidgets";
import ScrollProgressRail from "@/components/ui/ScrollProgressRail";
import ArchitecturalPreloader from "@/components/ui/ArchitecturalPreloader";
import LuxuryCursorSpotlight from "@/components/ui/LuxuryCursorSpotlight";
import EmeraldScrollBackground from "@/components/EmeraldScrollBackground";
import PrivacyConsentBanner from "@/components/ui/PrivacyConsentBanner";
import OfflinePwaController from "@/components/OfflinePwaController";
import ShortlistCompareDrawer from "@/components/ShortlistCompareDrawer";
import { SiteDataProvider } from "@/components/SiteDataProvider";
import type { CmsState } from "@/lib/cms";

export default function ClientLayoutWrapper({
  initialCms,
  isAdminSubdomain = false,
  children,
}: {
  initialCms: CmsState;
  isAdminSubdomain?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [inStudioPreview, setInStudioPreview] = useState(false);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      if (
        window.self !== window.top ||
        window.location.search.includes("studioPreview=1")
      ) {
        setInStudioPreview(true);
      }
    }
  }, []);

  const isConsoleRoute =
    isAdminSubdomain ||
    pathname.startsWith("/superadmin") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/vault") ||
    pathname.startsWith("/honeypot-trap");

  return (
    <SiteDataProvider initialCms={initialCms}>
      <MotionConfig reducedMotion="user">
        {isConsoleRoute ? (
          <main id="main-content" className="min-h-screen bg-[#FBFBFD] text-[#1D1D1F]">
            {children}
          </main>
        ) : (
          <>
            {!inStudioPreview && <ArchitecturalPreloader />}
            <PrivacyConsentBanner />
            <LuxuryCursorSpotlight />
            <ScrollProgressRail />
            <EmeraldScrollBackground />
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[140] focus:px-4 focus:py-2 focus:rounded-full focus:bg-[#111214] focus:text-[#F6F3EC] focus:text-xs focus:font-mono focus:ring-2 focus:ring-[#D4BE98]"
            >
              Skip to main content
            </a>
            <Navbar onOpenScheduleModal={() => setScheduleModalOpen(true)} />
            <main
              id="main-content"
              key={pathname}
              className="relative z-10 min-h-screen bg-[#FBFBFD] text-[#1D1D1F] route-fade-only"
            >
              {children}
            </main>
            <Footer />
            <OfflinePwaController />
            <ShortlistCompareDrawer onOpenScheduleModal={() => setScheduleModalOpen(true)} />
            <FloatingWidgets onOpenScheduleModal={() => setScheduleModalOpen(true)} />
            <ScheduleVisitModal
              isOpen={scheduleModalOpen}
              onClose={() => setScheduleModalOpen(false)}
            />
          </>
        )}
      </MotionConfig>
    </SiteDataProvider>
  );
}
