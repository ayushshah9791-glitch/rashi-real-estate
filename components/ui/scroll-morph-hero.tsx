"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useScroll, useVelocity } from "framer-motion";
import { ChevronLeft, ChevronRight, Rotate3D, Sparkles } from "lucide-react";

export interface MorphGalleryCard {
  src: string;
  tag: string;
  title: string;
  metric?: string;
}

const DEFAULT_RASHI_CARDS: MorphGalleryCard[] = [
  { src: "/assets/reel/shree-tower-sides-day.webp", tag: "Twin Elevation", title: "Block A & B Daylight", metric: "92 Homes" },
  { src: "/assets/reel/shree-tower-sides-night.webp", tag: "Twilight Horizon", title: "2700K Facade Glow", metric: "Blue Hour" },
  { src: "/assets/projects/terrace-garden.webp", tag: "Rooftop Sanctuary", title: "Terrace Turf Lawn", metric: "Level 6+" },
  { src: "/assets/projects/entrance-gate.webp", tag: "Grand Arrival", title: "Cantilevered Gate", metric: "24x7 Guard" },
  { src: "/assets/projects/aeirial-view.webp", tag: "Aerial Campus", title: "Odalbakra Spine", metric: "5 km Dispur" },
  { src: "/assets/projects/shree-tower-1.webp", tag: "Sacred Court", title: "Ganesh Mandir", metric: "Courtyard" },
  { src: "/assets/projects/shree-tower-7.webp", tag: "Active Club", title: "Modern Gymnasium", metric: "Equipped" },
  { src: "/assets/pano/pano-living.webp", tag: "Interiors", title: "Vastu Living Hall", metric: "Cross-Vent" },
  { src: "/assets/pano/pano-master.webp", tag: "Master Suite", title: "Private Balcony Bedroom", metric: "South Sun" },
  { src: "/assets/pano/pano-kitchen.webp", tag: "Culinary", title: "Daylit Utility Kitchen", metric: "Open Plan" },
  { src: "/assets/pano/pano-dining.webp", tag: "Dining Wing", title: "Family Alcove Table", metric: "Hardwood" },
  { src: "/assets/pano/pano-balcony.webp", tag: "Observation", title: "Glass Railing Deck", metric: "Hills View" },
  { src: "/assets/extracted/shree-tower-view.webp", tag: "Approach", title: "Paved Campus Drive", metric: "Stilt Park" },
  { src: "/assets/projects/shree-tower-3.webp", tag: "Recreation", title: "Kids Play Podium", metric: "Gated Safe" },
];

const SCATTER_OFFSETS = [
  { x: -320, y: -32, rz: -12, ry: 20, s: 0.78 },
  { x: -230, y: 24, rz: 8, ry: 13, s: 0.84 },
  { x: -120, y: -18, rz: -6, ry: 7, s: 0.90 },
  { x: 0, y: -4, rz: 0, ry: 0, s: 1.0 },
  { x: 125, y: 22, rz: 7, ry: -8, s: 0.90 },
  { x: 235, y: -26, rz: -9, ry: -14, s: 0.84 },
  { x: 325, y: 30, rz: 11, ry: -20, s: 0.78 },
];

interface ScrollMorphHeroProps {
  cards?: MorphGalleryCard[];
  eyebrow?: string;
  title?: string;
  subtitle?: string;
}

/**
 * Zero-React-Rerender 60 FPS Spatial Morph Carousel (Scatter Deck -> 3D Orbital Halo -> Kinetic Coverflow Arch)
 * - Drives card transform/opacity directly via DOM refs on scroll so scrolling `/` has zero React diffing lag
 * - React only re-renders on manual click/flip or integer pagination index changes
 */
export function IntroAnimation({
  cards = DEFAULT_RASHI_CARDS,
  eyebrow = "Architectural Mosaic",
  title = "Every Space, Choreographed.",
  subtitle = "Explore the residences, amenities, and surroundings. Click or hover on any space to view details.",
}: ScrollMorphHeroProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const planeRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const phaseLabelRef = useRef<HTMLSpanElement>(null);

  const [flippedIdx, setFlippedIdx] = useState<number | null>(null);
  const [activeDot, setActiveDot] = useState(2);
  const [reducedMotion, setReducedMotion] = useState(false);

  const animStateRef = useRef({
    containerW: 1280,
    manualOffset: 0,
    smoothedCursor: 2.0,
    smoothedScatter: 0.65,
    smoothedVel: 0,
    targetRx: 0,
    targetRy: 0,
    curRx: 0,
    curRy: 0,
    isVisible: true,
    rafId: 0,
  });

  const total = cards.length;

  const { scrollYProgress } = useScroll({
    target: wrapperRef,
    offset: ["start end", "end start"],
  });
  const scrollVelocity = useVelocity(scrollYProgress);

  const applyCardLayout = useCallback(() => {
    const st = animStateRef.current;
    st.rafId = 0;
    const isMobile = st.containerW < 768;
    const stepX = isMobile ? 148 : 230;
    const rawProg = scrollYProgress.get();
    const rawVel = Math.max(-6, Math.min(6, scrollVelocity.get() * 11));

    const targetScatter = reducedMotion ? 1 : Math.max(0, Math.min(1, (rawProg - 0.12) / 0.24));
    const targetSweep = Math.max(0, Math.min(total - 1, (rawProg - 0.16) * (total * 1.15)));
    const targetCursor = targetSweep + st.manualOffset;

    st.smoothedScatter += (targetScatter - st.smoothedScatter) * 0.14;
    st.smoothedCursor += (targetCursor - st.smoothedCursor) * 0.14;
    st.smoothedVel += (rawVel - st.smoothedVel) * 0.15;
    st.curRx += (st.targetRx - st.curRx) * 0.12;
    st.curRy += (st.targetRy - st.curRy) * 0.12;

    if (planeRef.current && !reducedMotion) {
      planeRef.current.style.transform = `rotateX(${st.curRx.toFixed(2)}deg) rotateY(${st.curRy.toFixed(2)}deg)`;
    }

    if (phaseLabelRef.current) {
      const nextPhase =
        rawProg < 0.25 ? "Residences Preview" : rawProg < 0.45 ? "Spaces & Surroundings" : "Interactive Tour";
      if (phaseLabelRef.current.textContent !== nextPhase) {
        phaseLabelRef.current.textContent = nextPhase;
      }
    }

    const wrappedCursor = ((st.smoothedCursor % total) + total) % total;
    const nearestIdx = ((Math.round(wrappedCursor) % total) + total) % total;
    setActiveDot((prev) => (prev === nearestIdx ? prev : nearestIdx));

    for (let i = 0; i < total; i++) {
      const el = cardRefs.current[i];
      if (!el) continue;

      let delta = i - wrappedCursor;
      if (delta > total / 2) delta -= total;
      if (delta < -total / 2) delta += total;

      const absD = Math.abs(delta);
      const maxSpan = isMobile ? 2.6 : 4.2;
      if (absD > maxSpan) {
        el.style.opacity = "0";
        el.style.pointerEvents = "none";
        el.style.visibility = "hidden";
        continue;
      }

      el.style.visibility = "visible";
      el.style.pointerEvents = "auto";

      const archX = delta * stepX;
      const archY = Math.pow(absD, 1.45) * (isMobile ? 10 : 14);
      const archRotY = Math.max(-36, Math.min(36, -delta * 11.2));
      const archRotZ = delta * 2.1 + st.smoothedVel;
      const archScale = Math.max(0.68, 1 - absD * 0.11);

      const scIdx = Math.max(0, Math.min(SCATTER_OFFSETS.length - 1, Math.round(delta) + 3));
      const sc = SCATTER_OFFSETS[scIdx];
      const scX = (isMobile ? 0.55 : 1) * sc.x;
      const scY = (isMobile ? 0.65 : 1) * sc.y;

      const k = st.smoothedScatter;
      const tx = reducedMotion ? archX : scX + (archX - scX) * k;
      const ty = reducedMotion ? 0 : scY + (archY - scY) * k;
      const rotY = reducedMotion ? 0 : sc.ry + (archRotY - sc.ry) * k;
      const rotZ = reducedMotion ? 0 : sc.rz + (archRotZ - sc.rz) * k;
      const scale = reducedMotion ? (absD < 0.55 ? 1 : 0.9) : sc.s + (archScale - sc.s) * k;
      const tz = reducedMotion ? 0 : (1 - Math.min(1, absD * 0.35)) * 45;
      const opacity = Math.max(0.28, 1 - absD * 0.21);

      el.style.zIndex = String(40 - Math.round(absD * 6));
      el.style.opacity = opacity.toFixed(3);
      el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) rotateY(${rotY.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
    }

    const settling =
      Math.abs(targetCursor - st.smoothedCursor) > 0.004 ||
      Math.abs(targetScatter - st.smoothedScatter) > 0.004 ||
      Math.abs(st.smoothedVel) > 0.05 ||
      Math.abs(st.targetRx - st.curRx) > 0.05 ||
      Math.abs(st.targetRy - st.curRy) > 0.05;

    if (settling && st.isVisible && !document.hidden) {
      st.rafId = requestAnimationFrame(applyCardLayout);
    }
  }, [reducedMotion, scrollVelocity, scrollYProgress, total]);

  const scheduleFrame = useCallback(() => {
    const st = animStateRef.current;
    if (!st.rafId && st.isVisible) {
      st.rafId = requestAnimationFrame(applyCardLayout);
    }
  }, [applyCardLayout]);

  useEffect(() => {
    setReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const el = stageRef.current;
    if (!el) return;

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          animStateRef.current.containerW = entry.contentRect.width;
          scheduleFrame();
        }
      }
    });
    ro.observe(el);

    const io = new IntersectionObserver(
      (entries) => {
        animStateRef.current.isVisible = entries[0]?.isIntersecting ?? true;
        if (animStateRef.current.isVisible) scheduleFrame();
      },
      { threshold: 0.01 }
    );
    io.observe(wrapperRef.current!);

    const unsubScroll = scrollYProgress.on("change", scheduleFrame);
    animStateRef.current.containerW = el.clientWidth || 1280;
    scheduleFrame();

    return () => {
      ro.disconnect();
      io.disconnect();
      unsubScroll();
      if (animStateRef.current.rafId) cancelAnimationFrame(animStateRef.current.rafId);
    };
  }, [scheduleFrame, scrollYProgress]);

  const nudgeCarousel = (dir: number) => {
    setFlippedIdx(null);
    animStateRef.current.manualOffset += dir;
    scheduleFrame();
  };

  const handleStageMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || animStateRef.current.containerW < 768 || e.pointerType !== "mouse") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    animStateRef.current.targetRx = -ny * 3.8;
    animStateRef.current.targetRy = nx * 4.6;
    scheduleFrame();
  };

  return (
    <section
      ref={wrapperRef}
      aria-label="Shree Tower Interactive 3D Perspective Carousel"
      className="relative w-[100%] h-[118vh] sm:h-[175vh] bg-[#FBFBFD] text-[#1D1D1F] border-t-[1px] border-[#1D1D1F]/10"
    >
      <div
        ref={stageRef}
        onPointerMove={handleStageMove}
        onPointerLeave={() => {
          animStateRef.current.targetRx = 0;
          animStateRef.current.targetRy = 0;
          scheduleFrame();
        }}
        className="sticky top-0 w-[100%] h-[100dvh] overflow-hidden flex flex-col justify-between py-6 sm:py-14 px-4 sm:px-8"
      >
        <div className="relative z-20 max-w-3xl mx-auto text-center space-y-1.5 sm:space-y-2 pt-14 sm:pt-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111214]/[0.06] border-[1px] border-[#111214]/12 text-[0.625rem] sm:text-[0.6875rem] font-mono uppercase tracking-[0.2em] text-[#6E542B]">
            <Sparkles className="w-3 h-3 text-[#8D7147]" />
            <span>{eyebrow}</span>
            <span className="text-[#111214]/30">·</span>
            <span ref={phaseLabelRef} className="text-[#111214] font-semibold">
              Interactive Tour
            </span>
          </div>
          <h2 className="font-sans font-light text-[1.75rem] sm:text-[3.15rem] leading-[1.06] tracking-[-0.025em] text-[#111214] text-balance">
            {title}
          </h2>
          <p className="text-[0.8125rem] sm:text-[0.9375rem] text-[#484B52] max-w-xl mx-auto leading-relaxed">
            {subtitle}
          </p>
        </div>

        <div
          className="relative w-[100%] flex-1 flex items-center justify-center my-1"
          style={{ perspective: "1550px" }}
        >
          <div
            ref={planeRef}
            className="relative w-[100%] h-[100%] flex items-center justify-center will-change-transform"
            style={{ transformStyle: "preserve-3d" }}
          >
            {cards.map((card, i) => {
              const isFront = activeDot === i;
              const isFlipped = flippedIdx === i;

              return (
                <div
                  key={card.src + i}
                  ref={(el) => {
                    cardRefs.current[i] = el;
                  }}
                  style={{
                    position: "absolute",
                    transformStyle: "preserve-3d",
                    willChange: "transform, opacity",
                  }}
                  className="w-[178px] h-[232px] sm:w-[204px] sm:h-[268px] md:w-[284px] md:h-[372px] cursor-pointer select-none"
                  onClick={() => {
                    if (isFront) {
                      setFlippedIdx((prev) => (prev === i ? null : i));
                    } else {
                      setFlippedIdx(null);
                      let diff = i - activeDot;
                      if (diff > total / 2) diff -= total;
                      if (diff < -total / 2) diff += total;
                      animStateRef.current.manualOffset += diff;
                      scheduleFrame();
                    }
                  }}
                >
                  <div
                    className={`relative h-[100%] w-[100%] group transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isFlipped ? "[transform:rotateY(180deg)]" : "group-hover:[transform:rotateY(180deg)]"
                    }`}
                    style={{ transformStyle: "preserve-3d" }}
                  >
                    <div
                      className={`absolute inset-0 h-[100%] w-[100%] overflow-hidden rounded-[22px] bg-[#111214] border-[1px] ${
                        isFront
                          ? "border-[#D4BE98]/90 shadow-[0_24px_56px_rgba(17,18,20,0.32)]"
                          : "border-white/55 shadow-[0_12px_28px_rgba(17,18,20,0.18)]"
                      }`}
                      style={{ backfaceVisibility: "hidden" }}
                    >
                      <img
                        src={card.src}
                        alt={card.title}
                        loading="lazy"
                        decoding="async"
                        className="h-[100%] w-[100%] object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#111214]/90 via-[#111214]/15 to-transparent" />
                      <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-2 text-[#F6F3EC]">
                        <div className="min-w-0">
                          <span className="text-[0.625rem] font-mono uppercase tracking-[0.2em] text-[#E5D2AA] block">
                            {card.tag}
                          </span>
                          <p className="font-serif text-[1.25rem] leading-tight text-[#FFFFFF] truncate">
                            {card.title}
                          </p>
                        </div>
                        <span className="shrink-0 w-7 h-7 rounded-full bg-[#0B0B0D]/65 lg:bg-white/15 lg:backdrop-blur-md border-[1px] border-white/25 inline-flex items-center justify-center text-[#E5D2AA]">
                          <Rotate3D className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>

                    <div
                      className="absolute inset-0 h-[100%] w-[100%] overflow-hidden rounded-[22px] shadow-[0_28px_68px_rgba(0,0,0,0.42)] bg-[#0B0B0D] text-[#F5F5F7] flex flex-col items-center justify-center p-6 text-center border-[1px] border-[#D4BE98]/65"
                      style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
                    >
                      <span className="text-[0.6875rem] font-mono text-[#E5D2AA] uppercase tracking-[0.24em] mb-2">
                        {card.tag}
                      </span>
                      <h3 className="text-[1.5rem] font-serif text-[#FFFFFF] leading-snug">
                        {card.title}
                      </h3>
                      {card.metric && (
                        <span className="mt-4 py-[0.42em] px-[1.2em] rounded-full bg-white/[0.08] border-[1px] border-[#D4BE98]/45 text-[0.75rem] font-mono text-[#E5D2AA]">
                          {card.metric}
                        </span>
                      )}
                      <span className="mt-5 text-[0.625rem] font-mono uppercase tracking-[0.2em] text-[#F6F3EC]/65">
                        Shree Tower · Odalbakra
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-20 flex items-center justify-center gap-4 pb-2">
          <button
            type="button"
            onClick={() => nudgeCarousel(-1)}
            aria-label="Previous perspective"
            className="w-11 h-11 rounded-full bg-[#FFFFFF] border-[1px] border-[#111214]/15 hover:bg-[#111214] hover:text-[#F6F3EC] text-[#111214] inline-flex items-center justify-center shadow-[0_6px_18px_rgba(17,18,20,0.08)] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="inline-flex sm:hidden px-3 py-1.5 rounded-full bg-[#FFFFFF]/90 border-[1px] border-[#111214]/12 text-[0.6875rem] font-mono text-[#111214]">
            {activeDot + 1} / {total}
          </span>

          <div className="hidden sm:flex items-center gap-0.5 px-2.5 py-1 rounded-full bg-[#FFFFFF]/90 border-[1px] border-[#111214]/12 backdrop-blur-md">
            {cards.map((c, idx) => {
              const active = activeDot === idx;
              return (
                <button
                  key={c.title}
                  type="button"
                  onClick={() => {
                    setFlippedIdx(null);
                    let diff = idx - activeDot;
                    if (diff > total / 2) diff -= total;
                    if (diff < -total / 2) diff += total;
                    animStateRef.current.manualOffset += diff;
                    scheduleFrame();
                  }}
                  aria-label={`Jump to ${c.title}`}
                  className="group min-w-[24px] min-h-[24px] p-2 inline-flex items-center justify-center rounded-full cursor-pointer"
                >
                  <span
                    aria-hidden="true"
                    className={`block h-[8px] rounded-full transition-[width,background-color] duration-300 ${
                      active ? "w-[22px] bg-[#111214]" : "w-[8px] bg-[#111214]/40 group-hover:bg-[#6E542B]"
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => nudgeCarousel(1)}
            aria-label="Next perspective"
            className="w-11 h-11 rounded-full bg-[#FFFFFF] border-[1px] border-[#111214]/15 hover:bg-[#111214] hover:text-[#F6F3EC] text-[#111214] inline-flex items-center justify-center shadow-[0_6px_18px_rgba(17,18,20,0.08)] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}

export default IntroAnimation;
