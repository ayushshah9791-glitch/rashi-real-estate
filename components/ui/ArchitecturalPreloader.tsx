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
          initial={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: "-3%" }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[140] w-[100vw] h-[100dvh] bg-[#F6F3EC] text-[#111214] flex flex-col items-center justify-center select-none overflow-hidden"
        >
          {/* Option 1: Warm Ivory 3D Rise Architectural Logo Video (matched #F6F3EC studio) */}
          <div className="relative w-[92%] md:w-[58%] lg:w-[44%] flex flex-col items-center justify-center">
            {!reducedMotion && !videoFailed ? (
              <div className="relative w-[100%] aspect-video overflow-hidden flex items-center justify-center">
                <video
                  ref={videoRef}
                  src="/assets/branding/rashi-logo-intro.mp4"
                  autoPlay
                  muted
                  playsInline
                  preload="auto"
                  onEnded={() => window.setTimeout(dismiss, 180)}
                  onError={() => setVideoFailed(true)}
                  className="w-[100%] h-[100%] object-contain"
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

            {/* Subtle champagne progress line + property location cue */}
            <div className="w-[45%] sm:w-[32%] flex flex-col items-center gap-[0.625rem] mt-[0.5rem]">
              <div className="w-[100%] h-[2px] bg-[#111214]/10 overflow-hidden rounded-[999px]">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: reducedMotion ? 0.2 : 2.35, ease: [0.22, 1, 0.36, 1] }}
                  className="origin-left w-[100%] h-[100%] bg-[#F06024]"
                />
              </div>
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="text-[0.6875rem] font-mono uppercase tracking-[0.24em] text-[#5A5D64] text-center"
              >
                Shree Tower · Odalbakra, Guwahati
              </motion.p>
            </div>
          </div>

          {/* Interactive Skip Pill for Immediate Entry */}
          <motion.button
            type="button"
            onClick={dismiss}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.35 }}
            aria-label="Skip architectural intro animation"
            className="mt-[1.75rem] rounded-[999px] border-[1px] border-[#111214]/15 bg-white/75 hover:bg-[#F06024] hover:border-[#F06024] hover:text-white text-[#111214] text-[0.75rem] font-mono uppercase tracking-[0.18em] py-[0.55em] px-[1.35em] shadow-[0_10px_28px_rgba(17,18,20,0.08)] backdrop-blur-md transition-colors duration-200 cursor-pointer"
          >
            Skip Intro →
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
