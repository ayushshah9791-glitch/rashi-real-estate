"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

/**
 * Researched Luxury Real Estate Zoom-Out Curtain Timing (`1.35s` total):
 * - Phase 1 (`0.00s – 0.45s`): Slow deliberate settle (`scale: 0.94 -> 1.0`) so the Rashi emblem registers.
 * - Phase 2 (`0.45s – 0.72s`): Fast acceleration across the 1.5px architectural hairline (`[0.77, 0, 0.175, 1]`).
 * - Phase 3 (`0.72s – 1.35s`): Fast exponential zoom-out curtain exit (`scale: 1 -> 1.16`, opacity fade out)
 *   revealing the hero in spatial depth without blocking pointer interactions (`pointer-events-none`).
 * Plays cleanly on every fresh load / hard refresh of `/` (skipped on subpages & in-app `<Link href="/">`).
 */
const LUXURY_ZOOM_EASE: [number, number, number, number] = [0.77, 0, 0.175, 1];
let homeCurtainPlayedThisLoad = false;

export default function ArchitecturalPreloader() {
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const dismiss = useCallback(() => {
    setExiting(true);
    window.setTimeout(() => {
      setVisible(false);
    }, 640);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.pathname !== "/" || homeCurtainPlayedThisLoad) {
      return;
    }
    homeCurtainPlayedThisLoad = true;
    setVisible(true);

    const isReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (isReduced) {
      setReducedMotion(true);
      const t = window.setTimeout(() => setVisible(false), 180);
      return () => window.clearTimeout(t);
    }

    const vid = videoRef.current;
    if (vid) {
      vid.playbackRate = 1.65;
      const p = vid.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          setVideoFailed(true);
        });
      }
    }

    // Begin fast zoom-out curtain lift at 760ms so full transition completes ~1.38s cleanly
    const exitTimer = window.setTimeout(dismiss, 760);
    return () => window.clearTimeout(exitTimer);
  }, [dismiss]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-label="Loading Rashi Real Estate Shree Tower"
          initial={{ opacity: 1, scale: 1 }}
          animate={exiting ? { opacity: 0, scale: 1.16 } : { opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.16 }}
          transition={{ duration: reducedMotion ? 0.15 : 0.62, ease: LUXURY_ZOOM_EASE }}
          className={`fixed inset-0 z-[140] w-[100vw] h-[100dvh] bg-[#FFFFFF] text-[#1D1D1F] flex flex-col items-center justify-center select-none overflow-hidden will-change-[transform,opacity] ${
            exiting ? "pointer-events-none" : ""
          }`}
        >
          {/* Seamless #FFFFFF Studio Film Emblem Reveal */}
          <motion.div
            initial={{ scale: 0.94, y: 8, opacity: 0.92 }}
            animate={
              exiting
                ? { scale: 1.08, y: -10, opacity: 0 }
                : { scale: 1.0, y: 0, opacity: 1 }
            }
            transition={{ duration: reducedMotion ? 0.15 : 0.55, ease: LUXURY_ZOOM_EASE }}
            className="relative w-[90%] md:w-[54%] lg:w-[42%] flex flex-col items-center justify-center will-change-transform"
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
                  onError={() => setVideoFailed(true)}
                  className="w-[100%] h-[100%] object-contain mix-blend-multiply"
                  style={{ filter: "brightness(1.022) contrast(1.02)" }}
                />
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0.5, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.35, ease: LUXURY_ZOOM_EASE }}
                className="w-[44%] sm:w-[30%] aspect-square flex items-center justify-center"
              >
                <img
                  src="/assets/branding/logo.png"
                  alt="Rashi Real Estate Official Logo"
                  className="w-[100%] h-[100%] object-contain"
                />
              </motion.div>
            )}

            {/* Minimal Hairline Timing Gauge + Caption */}
            <div className="w-[40%] sm:w-[26%] flex flex-col items-center gap-[0.6rem] mt-[0.45rem]">
              <div className="w-[100%] h-[1.5px] bg-[#1D1D1F]/10 overflow-hidden rounded-[999px]">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: reducedMotion ? 0.15 : 0.72, ease: LUXURY_ZOOM_EASE }}
                  className="origin-left w-[100%] h-[100%] bg-[#B59461]"
                />
              </div>
              <motion.p
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: LUXURY_ZOOM_EASE }}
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
