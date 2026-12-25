"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

export default function ArchitecturalPreloader() {
  const [visible, setVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const dismiss = useCallback(() => {
    setVisible(false);
  }, []);

  useEffect(() => {
    const isReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (isReduced) {
      setReducedMotion(true);
      const t = window.setTimeout(dismiss, 260);
      return () => window.clearTimeout(t);
    }

    const vid = videoRef.current;
    if (vid) {
      const p = vid.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          setVideoFailed(true);
        });
      }
    }

    // Hard safety cap slightly beyond the 2.4s H.264 clip so the overlay never stalls
    const fallbackTimer = window.setTimeout(dismiss, 2850);
    return () => window.clearTimeout(fallbackTimer);
  }, [dismiss]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-label="Loading Rashi Real Estate Shree Tower"
          initial={{ clipPath: "inset(0% 0% 0% 0%)", opacity: 1 }}
          exit={{ clipPath: "inset(0% 0% 100% 0%)", opacity: 1 }}
          transition={{ duration: 0.78, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[140] w-[100vw] h-[100dvh] bg-[#FFFFFF] text-[#1D1D1F] flex flex-col items-center justify-center select-none overflow-hidden will-change-[clip-path]"
        >
          {/* Seamless #FFFFFF Studio Film Reveal (clips outer slight ivory directly to #FFFFFF) */}
          <motion.div
            initial={{ scale: 0.96, y: 10, opacity: 0.94 }}
            animate={{ scale: 1.03, y: 0, opacity: 1 }}
            exit={{ y: "-6vh", scale: 0.98, opacity: 0.85 }}
            transition={{ duration: reducedMotion ? 0.2 : 2.35, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-[92%] md:w-[58%] lg:w-[46%] flex flex-col items-center justify-center will-change-transform"
          >
            {!reducedMotion && !videoFailed ? (
              <div
                className="relative w-[100%] aspect-video overflow-hidden flex items-center justify-center bg-[#FFFFFF]"
                style={{
                  maskImage:
                    "radial-gradient(ellipse 82% 76% at 50% 50%, #000 54%, transparent 100%)",
                  WebkitMaskImage:
                    "radial-gradient(ellipse 82% 76% at 50% 50%, #000 54%, transparent 100%)",
                }}
              >
                <video
                  ref={videoRef}
                  src="/assets/branding/rashi-logo-intro.mp4"
                  autoPlay
                  muted
                  playsInline
                  preload="auto"
                  onEnded={() => window.setTimeout(dismiss, 140)}
                  onError={() => setVideoFailed(true)}
                  className="w-[100%] h-[100%] object-contain mix-blend-multiply"
                  style={{ filter: "brightness(1.022) contrast(1.02)" }}
                />
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0.4, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="w-[46%] sm:w-[34%] aspect-square flex items-center justify-center"
              >
                <img
                  src="/assets/branding/logo.png"
                  alt="Rashi Real Estate Official Logo"
                  className="w-[100%] h-[100%] object-contain"
                />
              </motion.div>
            )}

            {/* Minimal hairline progress bar + property caption (No Skip button) */}
            <div className="w-[42%] sm:w-[28%] flex flex-col items-center gap-[0.65rem] mt-[0.5rem]">
              <div className="w-[100%] h-[1.5px] bg-[#1D1D1F]/10 overflow-hidden rounded-[999px]">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: reducedMotion ? 0.2 : 2.25, ease: [0.22, 1, 0.36, 1] }}
                  className="origin-left w-[100%] h-[100%] bg-[#B59461]"
                />
              </div>
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
                className="text-[0.6875rem] font-mono uppercase tracking-[0.24em] text-[#6E6E73] text-center"
              >
                Shree Tower · Odalbakra, Guwahati
              </motion.p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
