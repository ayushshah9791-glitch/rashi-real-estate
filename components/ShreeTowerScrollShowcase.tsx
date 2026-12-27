"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import {
  ArrowRight,
  BrickWall,
  CheckCircle2,
  Compass,
  MapPin,
  ShieldCheck,
  Sunset,
  Wind,
  type LucideIcon,
} from "lucide-react";

const KEYPOINTS: readonly {
  index: string;
  title: string;
  headline: string;
  detail: string;
  Icon: LucideIcon;
}[] = [
  {
    index: "01",
    title: "Location",
    headline: "Odalbakra Ridge · 5 km Dispur",
    detail: "Direct main-road approach beside Sabitri Bharali High School.",
    Icon: MapPin,
  },
  {
    index: "02",
    title: "Architecture",
    headline: "Twin G+6 · Classical Piers",
    detail: "56 homes in Block A and 36 homes in Block B around stilt parking.",
    Icon: BrickWall,
  },
  {
    index: "03",
    title: "Ventilation",
    headline: "Natural Light & Vastu Design",
    detail: "Cross-ventilated 2 & 3 BHK plans with private glass balconies.",
    Icon: Wind,
  },
  {
    index: "04",
    title: "Structure & Approvals",
    headline: "RERAA KM 183 Of 2023-2024",
    detail: "Seismic Zone V RCC frame with rooftop turf garden and Mandir.",
    Icon: ShieldCheck,
  },
];

const SPACES: readonly {
  code: string;
  name: string;
  points: readonly string[];
  image: string;
  alt: string;
}[] = [
  {
    code: "01 · Arrival",
    name: "Entrance & Drive",
    points: ["Cantilevered granite gate", "24/7 guarded boundary", "Stilt parking bays"],
    image: "/assets/projects/entrance-gate.webp",
    alt: "Shree Tower stone and granite entrance gate at Odalbakra",
  },
  {
    code: "02 · Sanctuary",
    name: "Courtyard & Mandir",
    points: ["Ganesh Mandir shrine", "Inter-block breezeway", "Paved evening seating"],
    image: "/assets/extracted/shree-tower-view.webp",
    alt: "Shree Tower front road approach and white domed Ganesh Mandir",
  },
  {
    code: "03 · Skyline",
    name: "Rooftop Garden",
    points: ["Manicured turf lawns", "Stone walking tracks", "Guwahati hill horizon"],
    image: "/assets/projects/terrace-garden.webp",
    alt: "Shree Tower landscaped rooftop terrace garden and walkways",
  },
  {
    code: "04 · Suites",
    name: "Furnished Living",
    points: ["Vastu hall proportions", "Separate utility decks", "Twin lift access"],
    image: "/assets/pano/pano-living.webp",
    alt: "Furnished living and dining interior suite at Shree Tower",
  },
];

const gentle = (t: number) => t * t * (3 - 2 * t);
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const risen = (s: number, i: number) =>
  i <= 0 ? 1 : gentle(clamp((s - (i - 1) - 0.2) / 0.6));

function StillSheet({
  step,
  i,
  image,
  alt,
}: {
  step: MotionValue<number>;
  i: number;
  image: string;
  alt: string;
}) {
  const isLast = i === SPACES.length - 1;
  const y = useTransform(step, (s) => {
    const up = (1 - risen(s, i)) * 100;
    const next = isLast ? 0 : risen(s, i + 1) * 12;
    return `${(up - next).toFixed(3)}%`;
  });
  const innerY = useTransform(step, (s) => `${(-(1 - risen(s, i)) * 55).toFixed(3)}%`);
  const scale = useTransform(step, (s) => 1.08 - 0.08 * risen(s, i));
  const shadow = useTransform(step, (s) => (isLast ? 0 : risen(s, i + 1) * 0.5));

  return (
    <motion.div
      style={{ y, zIndex: i }}
      className="absolute inset-0 overflow-hidden will-change-transform"
    >
      <motion.img
        src={image}
        alt={alt}
        loading={i === 0 ? "eager" : "lazy"}
        decoding="async"
        style={{ y: innerY, scale }}
        className="absolute inset-0 w-[100%] h-[100%] object-cover will-change-transform"
      />
      <motion.span
        aria-hidden="true"
        style={{ opacity: shadow }}
        className="absolute inset-0 bg-[#111214]"
      />
    </motion.div>
  );
}

/**
 * Adapted from @systra-tools StoneHouseScrollHero aesthetic & Residence sticky stack:
 * - Replaces wordy prose paragraphs with scannable architectural keypoints + 4-stage sticky film stack
 * - Strictly routes interactive 3D/2D floorplans to `/shree-tower` (keeping Home `/` clean)
 */
export default function ShreeTowerScrollShowcase({
  onOpenScheduleModal,
}: {
  onOpenScheduleModal?: () => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start start", "end end"],
  });
  const soft = useSpring(scrollYProgress, {
    stiffness: 170,
    damping: 32,
    mass: 0.4,
    restDelta: 0.0004,
  });
  const step = useTransform(soft, (v) => v * (SPACES.length - 1));
  const [active, setActive] = useState(0);

  useMotionValueEvent(step, "change", (s) => {
    const idx = Math.min(SPACES.length - 1, Math.max(0, Math.floor(s + 0.48)));
    setActive((prev) => (prev === idx ? prev : idx));
  });

  const activeSpace = SPACES[active] || SPACES[0];

  return (
    <section
      id="story"
      aria-label="Shree Tower Keypoints & Architectural Spaces"
      className="relative w-[100vw] bg-[#0B0B0D] text-[#F5F5F7] border-t-[1px] border-white/10"
    >
      {/* Part 1: Structured Architectural Keypoints Row (Zero Walls of Boring Text) */}
      <div className="w-[100%] max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-12 sm:pt-24 pb-10 sm:pb-16 border-b-[1px] border-white/10 space-y-8 sm:space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-end">
          <div className="lg:col-span-7 space-y-2.5 sm:space-y-3">
            <span className="text-[0.6875rem] font-mono uppercase tracking-[0.26em] text-[#D4BE98] block">
              02 / Architectural Highlights
            </span>
            <h2 className="font-sans font-light text-[1.875rem] sm:text-[3.5rem] leading-[1.06] tracking-[-0.025em] text-[#FFFFFF]">
              Engineered For{" "}
              <span className="font-serif italic text-[#D4BE98]">Guwahati Living.</span>
            </h2>
          </div>
          <div className="lg:col-span-5 flex flex-wrap items-center gap-3 lg:justify-end">
            <span className="inline-flex items-center gap-2 py-[0.45em] px-[1em] rounded-full border-[1px] border-white/15 text-[0.6875rem] font-mono text-[#F6F3EC]/80">
              <Sunset className="w-3.5 h-3.5 text-[#D4BE98]" />
              <span>West Sun &amp; Hill Breezes</span>
            </span>
          </div>
        </div>

        {/* 4 Clean Animated Keypoint Pillars (Semantic UL/H3 List for Screen Readers & WCAG Contrast >= 4.5:1) */}
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6 lg:gap-8">
          {KEYPOINTS.map(({ index, title, headline, detail, Icon }) => (
            <motion.li
              key={index}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-10%" }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="group rounded-[22px] bg-[#161618] border-[1px] border-white/12 hover:border-[#D4BE98]/55 p-4 sm:p-6 space-y-3 sm:space-y-4 transition-colors duration-300 shadow-[0_14px_40px_rgba(0,0,0,0.35)]"
            >
              <div className="flex items-center justify-between">
                <Icon
                  className="w-5 h-5 text-[#D4BE98] transition-transform duration-500 group-hover:-translate-y-0.5"
                  strokeWidth={1.4}
                />
                <span className="text-[0.6875rem] font-mono text-[#A3A3A3]">{index}</span>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-[0.625rem] font-mono uppercase tracking-[0.2em] text-[#D4BE98]">
                  {title}
                </h3>
                <p className="font-sans font-medium text-[1.0625rem] text-[#FFFFFF] leading-snug">
                  {headline}
                </p>
                <p className="text-[0.8125rem] text-[#D4D4D8] leading-relaxed">
                  {detail}
                </p>
              </div>
            </motion.li>
          ))}
        </ul>
      </div>

      {/* Part 2A: Mobile Compact Tap Showcase (Zero sticky clipping on phones) */}
      <div className="block lg:hidden w-[100%] px-4 py-12 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[0.6875rem] font-mono uppercase tracking-[0.22em] text-[#D4BE98]">
            Inside The Compound
          </span>
          <span className="text-[0.6875rem] font-mono text-[#A3A3A3]">
            0{active + 1} / 0{SPACES.length}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {SPACES.map((sp, idx) => {
            const isOn = idx === active;
            return (
              <button
                key={sp.name}
                type="button"
                onClick={() => setActive(idx)}
                className={`py-[0.55em] px-[0.8em] rounded-[12px] border-[1px] text-left transition-colors cursor-pointer ${
                  isOn
                    ? "bg-[#D4BE98] text-[#111214] border-[#D4BE98] font-semibold"
                    : "bg-[#181A1E] text-[#F6F3EC]/80 border-white/12"
                }`}
              >
                <span className={`text-[0.5625rem] font-mono uppercase block ${isOn ? "text-[#111214]/70" : "text-[#D4BE98]"}`}>
                  0{idx + 1}
                </span>
                <span className="text-[0.8125rem] block truncate">{sp.name}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-[100%] aspect-[16/10] rounded-[16px] overflow-hidden border-[1px] border-white/15 bg-[#0C0B09]">
          <img
            src={activeSpace.image}
            alt={activeSpace.alt}
            loading="lazy"
            decoding="async"
            className="w-[100%] h-[100%] object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111214]/80 via-transparent to-transparent" />
          <div className="absolute bottom-3 left-3.5 right-3.5">
            <span className="text-[0.625rem] font-mono uppercase tracking-[0.18em] text-[#D4BE98] block">
              {activeSpace.code}
            </span>
            <p className="font-serif text-[1.375rem] text-[#FFFFFF]">{activeSpace.name}</p>
          </div>
        </div>

        <ul className="space-y-1.5 pt-1">
          {activeSpace.points.map((pt) => (
            <li key={pt} className="flex items-center gap-2 text-[0.8125rem] text-[#F6F3EC]/85">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#D4BE98] shrink-0" />
              <span>{pt}</span>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <Link
            href="/shree-tower"
            className="rounded-full bg-[#FFFFFF] text-[#111214] px-[1.35em] py-[0.65em] text-[0.6875rem] font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-1.5"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Explore Site Plan</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          {onOpenScheduleModal && (
            <button
              type="button"
              onClick={onOpenScheduleModal}
              className="rounded-full border-[1px] border-white/50 bg-white/10 hover:bg-white/20 hover:border-white text-[#FFFFFF] px-[1.35em] py-[0.65em] text-[0.6875rem] font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer"
            >
              <span>Schedule a Visit</span>
            </button>
          )}
        </div>
      </div>

      {/* Part 2B: Desktop Sticky 4-Space Architectural Frame + Index */}
      <div
        ref={stageRef}
        className="hidden lg:block relative w-[100%] h-[320svh]"
      >
        <div className="sticky top-0 h-[100dvh] w-[100%] max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center py-20">
          {/* Left 7 Cols: Rising Framed Still Window */}
          <div className="lg:col-span-7 relative w-[100%] h-[38vh] sm:h-[48vh] lg:h-[70vh] rounded-[16px] overflow-hidden border-[1px] border-white/15 bg-[#0C0B09] shadow-[0_30px_80px_rgba(0,0,0,0.6)]">
            {SPACES.map((space, i) => (
              <StillSheet
                key={space.name}
                step={step}
                i={i}
                image={space.image}
                alt={space.alt}
              />
            ))}
          </div>

          {/* Right 5 Cols: Scannable Index + Keypoint Bullets + Explorer Link */}
          <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
            <span className="text-[0.6875rem] font-mono uppercase tracking-[0.24em] text-[#A3A3A3]">
              Inside The Compound
            </span>

            <ol className="space-y-1.5">
              {SPACES.map((sp, idx) => {
                const isOn = idx === active;
                return (
                  <li key={sp.name}>
                    <button
                      type="button"
                      onClick={() => {
                        setActive(idx);
                        const el = stageRef.current;
                        if (el) {
                          const rect = el.getBoundingClientRect();
                          const stageTop = window.scrollY + rect.top;
                          const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
                          const targetY = stageTop + (idx / Math.max(1, SPACES.length - 1)) * scrollable;
                          window.scrollTo({ top: targetY, behavior: "smooth" });
                        }
                      }}
                      aria-current={isOn ? "step" : undefined}
                      className={`group w-[100%] flex items-center justify-between gap-4 py-[0.35em] px-[0.6em] rounded-[12px] border-[1px] text-left transition-all duration-300 cursor-pointer ${
                        isOn
                          ? "border-[#D4BE98]/50 bg-white/[0.06] text-[#FFFFFF]"
                          : "border-transparent hover:border-white/25 hover:bg-white/[0.03] text-[#A3A3A3] hover:text-[#FFFFFF]"
                      }`}
                    >
                      <span className="flex items-baseline gap-4 min-w-0">
                        <span className="text-[0.6875rem] font-mono w-7 shrink-0 text-[#D4BE98]">
                          0{idx + 1}
                        </span>
                        <span
                          className={`font-sans font-light text-[1.65rem] xl:text-[2.5rem] leading-[1.12] tracking-[-0.025em] truncate ${
                            isOn ? "underline decoration-[#D4BE98]/70 underline-offset-8" : "group-hover:underline group-hover:decoration-white/40 underline-offset-8"
                          }`}
                        >
                          {sp.name}
                        </span>
                      </span>
                      <ArrowRight
                        className={`w-4 h-4 shrink-0 transition-all duration-300 ${
                          isOn
                            ? "text-[#D4BE98] opacity-100 translate-x-0"
                            : "text-white/60 opacity-0 group-hover:opacity-100 -translate-x-1 group-hover:translate-x-0"
                        }`}
                      />
                    </button>
                  </li>
                );
              })}
            </ol>

            {/* Concise Bullet Highlights Instead of Prose Paragraph */}
            <ul className="space-y-2 pt-2 border-t-[1px] border-white/12">
              {activeSpace.points.map((pt) => (
                <li
                  key={pt}
                  className="flex items-center gap-2.5 text-[0.875rem] text-[#F6F3EC]/85"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#D4BE98] shrink-0" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/shree-tower"
                className="rounded-full bg-[#FFFFFF] text-[#111214] hover:bg-[#EBE6DC] px-[1.55em] py-[0.75em] text-[0.6875rem] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-2 transition-colors"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Explore Site Plan</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              {onOpenScheduleModal && (
                <button
                  type="button"
                  onClick={onOpenScheduleModal}
                  className="rounded-full border-[1px] border-white/50 bg-white/10 hover:bg-white/20 hover:border-white text-[#FFFFFF] px-[1.5em] py-[0.75em] text-[0.6875rem] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer"
                >
                  <span>Schedule a Visit</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
