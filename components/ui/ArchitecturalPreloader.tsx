"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";

/**
 * Luxury Real Estate Zoom-Out Logo Curtain (~1.50s total on `/` loads & reloads):
 * - Starts visible on `/` SSR/initial paint so hero content never flashes underneath.
 * - Shows the official Rashi Real Estate emblem immediately with smooth entrance scale,
 *   cross-blending in the studio emblem film when decoded, then lifting with an
 *   exponential zoom-out curtain exit (`scale: 1 -> 1.16`, opacity fade out).
 */
const LUXURY_ZOOM_EASE: [number, number, number, number] = [0.77, 0, 0.175, 1];

export default function ArchitecturalPreloader() {
  const pathname = usePathname();
  const isHome = pathname === "/";

  const [visible, setVisible] = useState<boolean>(isHome);
  const [exiting, setExiting] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const dismissedRef = useRef(false);

  const dismiss = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    setExiting(true);
    window.setTimeout(() => {
      setVisible(false);
    }, 580);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const isIframePreview =
      window.self !== window.top ||
      window.location.search.includes("studioPreview=1");

    if (window.location.pathname !== "/" || isIframePreview) {
      setVisible(false);
      return;
    }

    dismissedRef.current = false;
    setVisible(true);
    setExiting(false);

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

    const exitTimer = window.setTimeout(dismiss, 920);
    return () => {
      window.clearTimeout(exitTimer);
    };
  }, [dismiss, pathname]);

  if (!isHome) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-label="Loading Rashi Real Estate Shree Tower"
          initial={{ opacity: 1, scale: 1 }}
          animate={exiting ? { opacity: 0, scale: 1.16 } : { opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.16 }}
          transition={{ duration: reducedMotion ? 0.15 : 0.56, ease: LUXURY_ZOOM_EASE }}
          className={`fixed inset-0 z-[140] w-[100vw] h-[100dvh] bg-[#FFFFFF] text-[#1D1D1F] flex flex-col items-center justify-center select-none overflow-hidden will-change-[transform,opacity] ${
            exiting ? "pointer-events-none" : ""
          }`}
        >
          {/* Seamless #FFFFFF Studio Film + Official Logo Reveal (Zero Blank Frame) */}
          <motion.div
            initial={{ scale: 0.92, y: 10, opacity: 1 }}
            animate={
              exiting
                ? { scale: 1.08, y: -10, opacity: 0 }
                : { scale: 1.0, y: 0, opacity: 1 }
            }
            transition={{ duration: reducedMotion ? 0.15 : 0.55, ease: LUXURY_ZOOM_EASE }}
            className="relative w-[88%] md:w-[52%] lg:w-[40%] flex flex-col items-center justify-center will-change-transform"
          >
            <div
              className="relative w-[100%] aspect-video overflow-hidden flex items-center justify-center bg-[#FFFFFF]"
              style={{
                maskImage:
                  "radial-gradient(ellipse 84% 78% at 50% 50%, #000 56%, transparent 100%)",
                WebkitMaskImage:
                  "radial-gradient(ellipse 84% 78% at 50% 50%, #000 56%, transparent 100%)",
              }}
            >
              {/* Crisp Immediate Official Rashi Emblem Layer */}
              <motion.img
                src="/assets/branding/logo.png"
                alt="Rashi Real Estate Official Logo"
                initial={{ opacity: 0.85, scale: 0.9 }}
                animate={{
                  opacity: videoPlaying && !videoFailed ? 0 : 1,
                  scale: 1,
                }}
                transition={{ duration: 0.35, ease: LUXURY_ZOOM_EASE }}
                className="relative z-10 w-[44%] sm:w-[34%] h-auto object-contain"
              />

              {/* Animated Studio Logo Reveal Film */}
              {!reducedMotion && !videoFailed && (
                <video
                  ref={videoRef}
                  src="/assets/branding/rashi-logo-intro.mp4"
                  autoPlay
                  muted
                  playsInline
                  preload="auto"
                  onPlaying={() => setVideoPlaying(true)}
                  onError={() => setVideoFailed(true)}
                  className={`absolute inset-0 z-20 w-[100%] h-[100%] object-contain mix-blend-multiply transition-opacity duration-200 ${
                    videoPlaying ? "opacity-100" : "opacity-0"
                  }`}
                  style={{ filter: "brightness(1.022) contrast(1.02)" }}
                />
              )}
            </div>

            {/* Minimal Hairline Timing Gauge + Caption */}
            <div className="w-[46%] sm:w-[28%] flex flex-col items-center gap-[0.6rem] mt-[0.45rem]">
              <div className="w-[100%] h-[1.5px] bg-[#1D1D1F]/10 overflow-hidden rounded-[999px]">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: reducedMotion ? 0.15 : 0.88, ease: LUXURY_ZOOM_EASE }}
                  className="origin-left w-[100%] h-[100%] bg-[#B59461]"
                />
              </div>
              <motion.p
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: LUXURY_ZOOM_EASE }}
                className="text-[0.6875rem] font-mono uppercase tracking-[0.22em] text-[#6E6E73] text-center"
              >
                Rashi Real Estate · Shree Tower, Guwahati
              </motion.p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}