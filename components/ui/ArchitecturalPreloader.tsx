"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

export default function ArchitecturalPreloader() {
  // Always start visible on initial page load so visitors consistently see the animated brand logo
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(
      () => {
        setVisible(false);
      },
      reduced ? 220 : 1450
    );
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-label="Loading Rashi Real Estate Shree Tower"
          initial={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: "-4%" }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[140] bg-[#F6F3EC] text-[#111214] flex flex-col items-center justify-center px-6 pointer-events-none select-none"
        >
          <div className="relative flex flex-col items-center space-y-6">
            {/* Architectural Hairline Framing Around Official Brand Logo */}
            <div className="relative p-7 sm:p-9 bg-white/85 shadow-[0_24px_60px_-20px_rgba(17,18,20,0.12)] flex items-center justify-center">
              <motion.span
                aria-hidden="true"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                className="origin-left absolute top-0 left-0 right-0 h-[1px] bg-[#111214]/20"
              />
              <motion.span
                aria-hidden="true"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.55, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
                className="origin-right absolute bottom-0 left-0 right-0 h-[1px] bg-[#111214]/20"
              />
              <motion.span
                aria-hidden="true"
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 0.55, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
                className="origin-top absolute top-0 bottom-0 left-0 w-[1px] bg-[#111214]/20"
              />
              <motion.span
                aria-hidden="true"
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                className="origin-bottom absolute top-0 bottom-0 right-0 w-[1px] bg-[#111214]/20"
              />

              {/* Official Rashi Real Estate Brand Logo Immediate Reveal + Scale Settle */}
              <motion.div
                initial={{ opacity: 0.35, scale: 0.88, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
                className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center"
              >
                <img
                  src="/assets/branding/logo.png"
                  alt="Rashi Real Estate Official Logo"
                  className="w-[100%] h-[100%] object-contain"
                />
              </motion.div>
            </div>

            {/* Progress Bar & Property Descriptor */}
            <div className="flex flex-col items-center space-y-2.5">
              <div className="w-40 h-[2px] bg-[#111214]/10 overflow-hidden rounded-full">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
                  className="origin-left w-[100%] h-[100%] bg-[#B59461]"
                />
              </div>
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="text-[0.6875rem] font-mono uppercase tracking-[0.26em] text-[#5A5D64]"
              >
                Shree Tower · Odalbakra, Guwahati
              </motion.p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
