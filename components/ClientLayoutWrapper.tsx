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

export default function ClientLayoutWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);

  return (
    <MotionConfig reducedMotion="user">
      <ArchitecturalPreloader />
      <LuxuryCursorSpotlight />
      <ScrollProgressRail />
      <EmeraldScrollBackground />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-full focus:bg-[#111214] focus:text-[#F6F3EC] focus:text-xs focus:font-mono focus:ring-2 focus:ring-[#D4BE98]"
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
      <FloatingWidgets onOpenScheduleModal={() => setScheduleModalOpen(true)} />
      <ScheduleVisitModal
        isOpen={scheduleModalOpen}
        onClose={() => setScheduleModalOpen(false)}
      />
    </MotionConfig>
  );
}
