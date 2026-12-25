"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, Box, Compass, Moon, RotateCcw, Sparkles, Sun, Sunrise, X } from "lucide-react";
import {
  BLOCK_CONFIG,
  EXTERIOR_FLOOR_BANDS,
  SHREE_TOWER_UNITS,
  getFloorPreviewCounts,
  type BlockId,
  type ExteriorFloorBand,
} from "@/lib/shreeTower3DData";
import { siteData } from "@/lib/data";
import PillGlowButton from "@/components/ui/PillGlowButton";

export interface HeroFloorSelection {
  block: BlockId;
  floor: 1 | 2 | 3 | 4 | 5 | 6;
}

interface TowerHeroInteractiveProps {
  selectedBlock: BlockId;
  selectedFloor: 1 | 2 | 3 | 4 | 5 | 6;
  onSelectTarget: (block: BlockId, floor: 1 | 2 | 3 | 4 | 5 | 6) => void;
  onOpenScheduleModal: () => void;
}

interface WindowGlowPoint {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

interface FloorLightGeometry {
  block: BlockId;
  floorNum: 1 | 2 | 3 | 4 | 5 | 6;
  /** Full non-gapped hover capture polygon for that tower & storey */
  hitPoints: [number, number][];
  /** Individual window & glass-balcony light spots (never smearing concrete fins) */
  windows: WindowGlowPoint[];
  /** Delicate hairline pointer callout coordinates */
  pointerStart: [number, number];
  pointerEnd: [number, number];
  centroid: [number, number];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function buildSideBySideFloorGeometry(): FloorLightGeometry[] {
  const result: FloorLightGeometry[] = [];
  const levels: (1 | 2 | 3 | 4 | 5 | 6)[] = [6, 5, 4, 3, 2, 1];

  // =========================================================================
  // BLOCK A — Left-Center Wing (56 Units) in `shree-tower-sides-day/night.webp`
  // Left corner pier x=17.6% -> Main corner x=34.4% -> Right courtyard corner x=61.3%
  // =========================================================================
  const aLX = 17.6;
  const aCX = 34.4;
  const aRX = 61.3;
  const aLT = 31.0;
  const aLB = 69.8;
  const aCT = 23.0;
  const aCB = 77.6;
  const aRT = 29.2;
  const aRB = 73.6;

  // Individual visible window & balcony bays (u = 0..1 across each face, skipping solid brown fins)
  const blockALeftBays = [0.16, 0.44, 0.78]; // side balcony, mid window, corner balcony
  const blockAFrontBays = [0.195, 0.378, 0.585, 0.755, 0.892]; // win, win, main balcony, win, win

  levels.forEach((flr, idx) => {
    const t0 = idx / 6;
    const t1 = (idx + 1) / 6;
    const tMid = (t0 + t1) / 2;

    const hitPoints: [number, number][] = [
      [aLX, lerp(aLT, aLB, t0)],
      [aCX, lerp(aCT, aCB, t0)],
      [aRX, lerp(aRT, aRB, t0)],
      [aRX, lerp(aRT, aRB, t1)],
      [aCX, lerp(aCT, aCB, t1)],
      [aLX, lerp(aLT, aLB, t1)],
    ];

    const floorHeightL = (aLB - aLT) / 6;
    const floorHeightC = (aCB - aCT) / 6;
    const floorHeightR = (aRB - aRT) / 6;

    const windows: WindowGlowPoint[] = [];

    for (const u of blockALeftBays) {
      const cx = lerp(aLX, aCX, u);
      const yT = lerp(aLT, aCT, u);
      const yB = lerp(aLB, aCB, u);
      const cy = lerp(yT, yB, tMid);
      const h = lerp(floorHeightL, floorHeightC, u);
      windows.push({ cx, cy, rx: 1.55, ry: h * 0.44 });
    }

    for (const u of blockAFrontBays) {
      const cx = lerp(aCX, aRX, u);
      const yT = lerp(aCT, aRT, u);
      const yB = lerp(aCB, aRB, u);
      const cy = lerp(yT, yB, tMid);
      const h = lerp(floorHeightC, floorHeightR, u);
      const isMainBalcony = Math.abs(u - 0.585) < 0.05;
      windows.push({ cx, cy, rx: isMainBalcony ? 2.2 : 1.35, ry: h * 0.46 });
    }

    const pY = lerp(aLT, aLB, tMid);
    result.push({
      block: "Block A",
      floorNum: flr,
      hitPoints,
      windows,
      pointerStart: [aLX, pY],
      pointerEnd: [aLX - 3.6, pY],
      centroid: [41.0, lerp(aCT, aCB, tMid)],
    });
  });

  // =========================================================================
  // BLOCK B — Right Wing (36 Units) in `shree-tower-sides-day/night.webp`
  // Inner gap edge x=60.6% -> Front corner x=63.0% -> Right corner x=85.9%
  // =========================================================================
  const bLX = 60.8;
  const bCX = 63.0;
  const bRX = 85.9;
  const bCT = 29.2;
  const bCB = 71.0;
  const bRT = 33.4;
  const bRB = 64.5;

  const blockBBays = [0.145, 0.365, 0.548, 0.715, 0.825, 0.935];

  levels.forEach((flr, idx) => {
    const t0 = idx / 6;
    const t1 = (idx + 1) / 6;
    const tMid = (t0 + t1) / 2;

    const hitPoints: [number, number][] = [
      [bLX, lerp(bCT, bCB, t0)],
      [bRX, lerp(bRT, bRB, t0)],
      [bRX, lerp(bRT, bRB, t1)],
      [bLX, lerp(bCT, bCB, t1)],
    ];

    const floorHeightC = (bCB - bCT) / 6;
    const floorHeightR = (bRB - bRT) / 6;

    const windows: WindowGlowPoint[] = [];
    for (const u of blockBBays) {
      const cx = lerp(bCX, bRX, u);
      const yT = lerp(bCT, bRT, u);
      const yB = lerp(bCB, bRB, u);
      const cy = lerp(yT, yB, tMid);
      const h = lerp(floorHeightC, floorHeightR, u);
      const isBalcony = u < 0.2 || Math.abs(u - 0.548) < 0.05 || Math.abs(u - 0.825) < 0.05;
      windows.push({ cx, cy, rx: isBalcony ? 1.85 : 1.15, ry: h * 0.45 });
    }

    const pY = lerp(bRT, bRB, tMid);
    result.push({
      block: "Block B",
      floorNum: flr,
      hitPoints,
      windows,
      pointerStart: [bRX, pY],
      pointerEnd: [bRX + 3.6, pY],
      centroid: [74.0, lerp(bCT, bRB, tMid)],
    });
  });

  return result;
}

const SIDE_BY_SIDE_GEOM = buildSideBySideFloorGeometry();

function svgPoints(pts: [number, number][]): string {
  return pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
}

export default function TowerHeroInteractive({
  selectedBlock,
  selectedFloor,
  onSelectTarget,
  onOpenScheduleModal,
}: TowerHeroInteractiveProps) {
  // Default golden twilight blend (65% night lights illuminated, smooth 0-100% slider)
  const [twilight, setTwilight] = useState<number>(68);
  const [hoveredTarget, setHoveredTarget] = useState<{
    block: BlockId;
    floor: 1 | 2 | 3 | 4 | 5 | 6;
  } | null>(null);
  const [zoomed, setZoomed] = useState<boolean>(false);
  const [floorSelectorOpen, setFloorSelectorOpen] = useState<boolean>(false);
  const [selectedUnitQuickId, setSelectedUnitQuickId] = useState<string>("Unit A");

  const activeBlock: BlockId = hoveredTarget?.block ?? selectedBlock;
  const activeFloor: 1 | 2 | 3 | 4 | 5 | 6 = hoveredTarget?.floor ?? selectedFloor;

  const activeWingUnits = useMemo(
    () => SHREE_TOWER_UNITS.filter((u) => u.block === activeBlock),
    [activeBlock]
  );

  const selectedQuickUnit = useMemo(
    () => activeWingUnits.find((u) => u.id === selectedUnitQuickId) || activeWingUnits[0],
    [activeWingUnits, selectedUnitQuickId]
  );

  const activeGeom = useMemo(() => {
    return (
      SIDE_BY_SIDE_GEOM.find(
        (g) => g.block === activeBlock && g.floorNum === activeFloor
      ) || SIDE_BY_SIDE_GEOM[2]
    );
  }, [activeBlock, activeFloor]);

  const activeBand: ExteriorFloorBand = useMemo(() => {
    return (
      EXTERIOR_FLOOR_BANDS.find((b) => b.levelId === activeFloor) ||
      EXTERIOR_FLOOR_BANDS.find((b) => b.levelId === 3)!
    );
  }, [activeFloor]);

  const previewCounts = useMemo(
    () => getFloorPreviewCounts(activeBlock, activeFloor),
    [activeBlock, activeFloor]
  );

  const floorRangeSummary =
    activeBlock === "Block A"
      ? "2 & 3 BHK · 1,005 – 1,071 sq ft"
      : "3 & 2 BHK · 1,045 – 1,414 sq ft";

  const zoomTransform = zoomed
    ? `scale(1.9) translate(${((50 - activeGeom.centroid[0]) * 0.42).toFixed(2)}%, ${(
        (50 - activeGeom.centroid[1]) *
        0.42
      ).toFixed(2)}%)`
    : "scale(1) translate(0%, 0%)";

  const handleFloorClick = (geom: FloorLightGeometry) => {
    setHoveredTarget({ block: geom.block, floor: geom.floorNum });
    onSelectTarget(geom.block, geom.floorNum);
    const wingFirst = SHREE_TOWER_UNITS.find((u) => u.block === geom.block);
    if (wingFirst) setSelectedUnitQuickId(wingFirst.id);
    setZoomed(true);
    setFloorSelectorOpen(true);
  };

  return (
    <section
      id="tower-hero"
      aria-label="Shree Tower Side-by-Side Twin Wing Interactive Hero"
      className="relative w-[100vw] min-h-[100dvh] bg-[#0B0B0D] text-[#F5F5F7] overflow-hidden flex flex-col justify-between"
    >
      {/* Top-Left Minimal Sky Lockup with Apple Space-Black Titanium Backing */}
      <div className="relative z-20 w-[100%] max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-20 pb-2 md:pb-0 sm:pt-24 lg:pt-28 pointer-events-none">
        <div className="max-w-[100%] md:max-w-sm space-y-1.5 sm:space-y-2.5 pointer-events-auto rounded-[18px] sm:rounded-[22px] bg-[#0B0B0D]/90 lg:bg-[#0B0B0D]/80 lg:backdrop-blur-xl border-[1px] border-white/15 px-4 py-3.5 sm:p-5 shadow-[0_24px_48px_rgba(0,0,0,0.45)]">
          <p className="inline-flex items-center gap-2 text-[0.5625rem] sm:text-[0.625rem] font-mono uppercase tracking-[0.2em] sm:tracking-[0.24em] text-[#E5D2AA]">
            <span className="w-3 sm:w-4 h-[1px] bg-[#E5D2AA]" aria-hidden="true" />
            <span>Odalbakra, Guwahati · {siteData.brand.rera_registration}</span>
          </p>
          <h1 className="font-sans font-light text-[1.75rem] sm:text-[3.25rem] lg:text-[3.75rem] leading-[1.03] tracking-[-0.025em] text-[#FFFFFF]">
            Shree Tower{" "}
            <span className="inline md:block font-serif italic font-normal text-[#F6F3EC]/95">
              Twin Residences.
            </span>
          </h1>
          <p className="hidden sm:block text-[0.8125rem] sm:text-[0.875rem] text-[#F6F3EC]/80 leading-snug">
            Point at either tower to illuminate its floor lights · Click any storey to focus.
          </p>
          <p className="block sm:hidden text-[0.75rem] text-[#F6F3EC]/75 leading-snug">
            Tap any Block A or Block B floor below to illuminate &amp; inspect in 3D.
          </p>
        </div>
      </div>

      {/* ================================================================= */}
      {/* SIDE-BY-SIDE ASPECT-LOCKED TWIN-TOWER VIEW                        */}
      {/* On mobile: clean 16:9 panoramic window showing BOTH towers cleanly */}
      {/* On desktop (md+): full-bleed 100dvh cinematic stage               */}
      {/* ================================================================= */}
      <div className="relative w-[100%] aspect-[16/9] my-auto md:my-0 md:aspect-auto md:absolute md:inset-0 flex items-center justify-center overflow-hidden">
        <div
          className="relative w-[100%] h-[100%] md:w-[max(100%,177.78vh)] md:h-[max(100%,56.25vw)] shrink-0 will-change-transform"
          style={{
            transform: zoomTransform,
            transition: "transform 850ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          {/* Buffer A: Unobstructed Side-by-Side Daylight Render */}
          <img
            src="/assets/reel/shree-tower-sides-day.webp"
            alt="Shree Tower Block A and Block B side by side daylight view in Odalbakra, Guwahati"
            className="absolute inset-0 w-[100%] h-[100%] object-cover select-none"
            draggable={false}
          />

          {/* Buffer B: Pixel-Locked Twilight Blue-Hour Render */}
          <img
            src="/assets/reel/shree-tower-sides-night.webp"
            alt="Shree Tower Block A and Block B illuminated blue-hour view"
            className="absolute inset-0 w-[100%] h-[100%] object-cover select-none transition-opacity duration-300"
            style={{ opacity: twilight / 100 }}
            draggable={false}
          />

          {/* LAYER 1: Active Floor Clipped Warm Window-Light Illumination from Pixel-Locked Night Buffer */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-300"
            style={{
              opacity: hoveredTarget ? 0.96 : 0.72,
              clipPath: `polygon(${activeGeom.hitPoints
                .map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`)
                .join(", ")})`,
            }}
          >
            <img
              src="/assets/reel/shree-tower-sides-night.webp"
              alt=""
              className="w-[100%] h-[100%] object-cover select-none"
              style={{
                filter: "brightness(1.34) contrast(1.08) saturate(1.28)",
              }}
              draggable={false}
            />
          </div>

          {/* LAYER 2: Window & Glass-Balcony Only Tungsten Radial Glows + Hairline Floor Tag */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-[100%] h-[100%] z-10"
            aria-label="Hover either tower to illuminate floor windows and inspect units"
          >
            <defs>
              <radialGradient id="windowTungstenBulb" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFF7DC" stopOpacity="0.92" />
                <stop offset="38%" stopColor="#FFD98A" stopOpacity="0.68" />
                <stop offset="72%" stopColor="#F0AE4A" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#F0AE4A" stopOpacity="0" />
              </radialGradient>
              <filter id="windowBloomSoft" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="0.55" />
              </filter>
            </defs>

            {/* Warm Tungsten Window & Balcony Light Ellipses ONLY at Glass Bays (Zero Smudge on Concrete Fins) */}
            <g
              style={{ mixBlendMode: "screen" }}
              filter="url(#windowBloomSoft)"
              className="pointer-events-none"
            >
              {activeGeom.windows.map((win, idx) => (
                <ellipse
                  key={`${activeGeom.block}-${activeGeom.floorNum}-w${idx}`}
                  cx={win.cx}
                  cy={win.cy}
                  rx={win.rx}
                  ry={win.ry}
                  fill="url(#windowTungstenBulb)"
                  opacity={hoveredTarget ? 0.92 : 0.65}
                />
              ))}
            </g>

            {/* Delicate Architectural Hairline Tag & Glowing Dot */}
            <g className="pointer-events-none">
              <line
                x1={activeGeom.pointerStart[0]}
                y1={activeGeom.pointerStart[1]}
                x2={activeGeom.pointerEnd[0]}
                y2={activeGeom.pointerEnd[1]}
                stroke="rgba(255,255,255,0.8)"
                strokeWidth="0.16"
              />
              <circle
                cx={activeGeom.pointerStart[0]}
                cy={activeGeom.pointerStart[1]}
                r="0.34"
                fill="#FFE6A8"
              />
              <text
                x={
                  activeBlock === "Block A"
                    ? activeGeom.pointerEnd[0] - 0.7
                    : activeGeom.pointerEnd[0] + 0.7
                }
                y={activeGeom.pointerEnd[1] + 0.65}
                textAnchor={activeBlock === "Block A" ? "end" : "start"}
                fill="#FFFFFF"
                fontSize="2.1"
                fontWeight="300"
                fontFamily="var(--font-sans), sans-serif"
                letterSpacing="0.06em"
                style={{ filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.85))" }}
              >
                0{activeFloor} · {activeBlock === "Block A" ? "BLK A" : "BLK B"}
              </text>
            </g>

            {/* Separate Gap-Free Invisible Hit Polygons across BOTH Block A (Left) & Block B (Right) */}
            {SIDE_BY_SIDE_GEOM.map((geom) => (
              <polygon
                key={`${geom.block}-${geom.floorNum}`}
                points={svgPoints(geom.hitPoints)}
                fill="transparent"
                stroke="none"
                className="cursor-pointer"
                onPointerEnter={() =>
                  setHoveredTarget({ block: geom.block, floor: geom.floorNum })
                }
                onPointerMove={() => {
                  if (
                    hoveredTarget?.block !== geom.block ||
                    hoveredTarget?.floor !== geom.floorNum
                  ) {
                    setHoveredTarget({ block: geom.block, floor: geom.floorNum });
                  }
                }}
                onClick={() => handleFloorClick(geom)}
              />
            ))}
          </svg>
        </div>

        {/* Restrained Top-Left & Bottom Atmospheric Contrast Scrims (Keeps Buildings Clear!) */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden md:block absolute inset-0 z-10"
          style={{
            background:
              "radial-gradient(circle at 14% 22%, rgba(17,18,20,0.68) 0%, rgba(17,18,20,0.22) 34%, rgba(17,18,20,0) 62%), linear-gradient(to top, rgba(17,18,20,0.88) 0%, rgba(17,18,20,0.16) 24%, rgba(17,18,20,0) 50%)",
          }}
        />
      </div>

      {/* Floating 3D Floor & Residence Selector Card (Opens on Storey Click) */}
      {floorSelectorOpen && (
        <div
          role="dialog"
          aria-label={`3D Floor Selector for ${activeBlock} Floor ${activeFloor}`}
          className="relative z-30 w-[100%] max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 mt-2 md:mt-auto mb-2 pointer-events-none"
        >
          <div className="pointer-events-auto max-w-2xl max-h-[42dvh] md:max-h-none overflow-y-auto rounded-[20px] sm:rounded-[24px] bg-[#0B0B0D]/95 lg:bg-[#0B0B0D]/90 lg:backdrop-blur-2xl border-[1px] border-[#D4BE98]/35 p-3.5 sm:p-5 shadow-[0_24px_64px_rgba(0,0,0,0.68)] space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <span className="inline-flex items-center gap-1.5 text-[0.625rem] font-mono uppercase tracking-[0.22em] text-[#D4BE98]">
                  <Sparkles className="w-3 h-3" />
                  <span>3D Floor Selector · {activeBlock}</span>
                </span>
                <h2 className="font-serif text-[1.375rem] sm:text-[1.625rem] font-normal text-[#FFFFFF] leading-tight">
                  Floor 0{activeFloor} — {activeBand.typeLabel} Residences
                </h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  setFloorSelectorOpen(false);
                  setZoomed(false);
                }}
                aria-label="Close 3D Floor Selector"
                className="w-8 h-8 rounded-full border-[1px] border-white/20 bg-white/[0.06] hover:bg-white hover:text-[#111214] text-[#F6F3EC] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Interactive Unit Pills for Selected Block & Storey */}
            <div className="flex flex-wrap gap-1.5">
              {activeWingUnits.map((unit) => {
                const isUnitActive = selectedQuickUnit?.id === unit.id;
                return (
                  <button
                    key={unit.id}
                    type="button"
                    onClick={() => setSelectedUnitQuickId(unit.id)}
                    className={`py-[0.42em] px-[0.95em] rounded-full text-[0.6875rem] font-mono transition-all cursor-pointer border-[1px] ${
                      isUnitActive
                        ? "bg-[#D4BE98] text-[#111214] border-[#D4BE98] font-semibold shadow-[0_6px_18px_rgba(212,190,152,0.3)]"
                        : "bg-white/[0.06] text-[#F6F3EC]/85 border-white/15 hover:bg-white/[0.14] hover:border-[#D4BE98]/50"
                    }`}
                  >
                    {unit.id} · {unit.bhk} ({unit.sbuaSqFt} sq ft)
                  </button>
                );
              })}
            </div>

            {/* Instant 3D Building Cutaway vs 3D Floorplan Launch Actions */}
            <div className="pt-1 flex flex-wrap items-center justify-between gap-3 border-t-[1px] border-white/10">
              <div className="text-[0.6875rem] font-mono text-[#F6F3EC]/75">
                {selectedQuickUnit ? (
                  <>
                    Selected:{" "}
                    <span className="text-[#FFFFFF] font-semibold">
                      {selectedQuickUnit.id} ({selectedQuickUnit.bhk})
                    </span>{" "}
                    · {selectedQuickUnit.facing} · {selectedQuickUnit.rooms.length} Furnished Rooms
                  </>
                ) : (
                  <span>Select any residence to inspect in interactive 3D</span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/shree-tower?block=${encodeURIComponent(activeBlock)}&floor=${activeFloor}&unit=${encodeURIComponent(
                    selectedQuickUnit?.id || "Unit A"
                  )}`}
                  className="rounded-full bg-[#FFFFFF] text-[#111214] hover:bg-[#EBE6DC] py-[0.55em] px-[1.2em] text-[0.6875rem] font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-1.5 transition-all hover:scale-[1.02]"
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>Open 3D Building (F0{activeFloor})</span>
                </Link>
                <Link
                  href={`/shree-tower?block=${encodeURIComponent(activeBlock)}&floor=${activeFloor}&unit=${encodeURIComponent(
                    selectedQuickUnit?.id || "Unit A"
                  )}&view=floorplan`}
                  className="rounded-full border-[1px] border-[#D4BE98]/60 bg-[#D4BE98]/15 text-[#F6F3EC] hover:bg-[#D4BE98] hover:text-[#111214] py-[0.55em] px-[1.15em] text-[0.6875rem] font-mono uppercase tracking-[0.12em] inline-flex items-center gap-1.5 transition-all"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>3D Floor Plan</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Sleek Architectural Command Dock (Leaves Center Windows Completely Free!) */}
      <div className="relative z-20 w-[100%] max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pb-4 sm:pb-7 space-y-2.5">
        {/* Frosted Twin-Wing & Floor Control Dock */}
        <div className="w-[100%] rounded-[20px] sm:rounded-[22px] bg-[#0B0B0D]/90 lg:bg-[#0B0B0D]/80 lg:backdrop-blur-2xl border-[1px] border-white/15 px-3.5 py-3 sm:px-6 sm:py-4 shadow-[0_24px_60px_rgba(0,0,0,0.55)] grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-center">
          {/* Col 1: Active Wing + Floor Summary */}
          <div className="lg:col-span-5 flex flex-wrap items-center justify-between sm:justify-start gap-2.5 sm:gap-4">
            <div className="inline-flex items-center gap-1 p-0.5 rounded-full bg-white/[0.06] border-[1px] border-white/14">
              {(["Block A", "Block B"] as BlockId[]).map((blk) => (
                <button
                  key={blk}
                  type="button"
                  onClick={() => {
                    setHoveredTarget(null);
                    setZoomed(false);
                    onSelectTarget(blk, activeFloor);
                  }}
                  className={`py-[0.35em] px-[0.95em] rounded-full text-[0.6875rem] font-mono transition-colors cursor-pointer ${
                    activeBlock === blk
                      ? "bg-[#FFFFFF] text-[#111214] font-semibold"
                      : "text-[#F6F3EC]/70 hover:text-[#FFFFFF]"
                  }`}
                >
                  {blk} ({BLOCK_CONFIG[blk].totalUnitsInBlock})
                </button>
              ))}
            </div>

            <div className="flex items-baseline gap-2.5">
              <span className="font-sans font-light text-[1.75rem] leading-none text-[#FFFFFF] tabular-nums">
                F0{activeFloor}
              </span>
              <div className="text-[0.6875rem] leading-tight">
                <span className="text-[#D4BE98] font-mono block">
                  {activeBand.typeLabel} · {previewCounts.openCount}/{previewCounts.total} Open
                </span>
                <span className="text-[#F6F3EC]/70 font-mono">{floorRangeSummary}</span>
              </div>
            </div>
          </div>

          {/* Col 2: Quick 01..06 Level Stepper + Day/Night */}
          <div className="lg:col-span-4 flex flex-wrap items-center gap-2 lg:justify-center">
            <div className="inline-flex items-center gap-1">
              {([1, 2, 3, 4, 5, 6] as const).map((flr) => (
                <button
                  key={flr}
                  type="button"
                  onClick={() => {
                    setHoveredTarget({ block: activeBlock, floor: flr });
                    onSelectTarget(activeBlock, flr);
                  }}
                  aria-label={`Select ${activeBlock} Floor ${flr}`}
                  className={`w-7 h-7 rounded-full text-[0.625rem] font-mono transition-colors cursor-pointer ${
                    activeFloor === flr
                      ? "bg-[#D9C7A3] text-[#111214] font-semibold"
                      : "bg-white/[0.06] text-[#F6F3EC]/75 hover:bg-white/[0.15] hover:text-white"
                  }`}
                >
                  0{flr}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1 p-0.5 rounded-full bg-white/[0.06] border-[1px] border-white/12">
              {[
                { label: "Day", val: 0, icon: Sun },
                { label: "Dusk", val: 58, icon: Sunrise },
                { label: "Night", val: 100, icon: Moon },
              ].map((preset) => {
                const Icon = preset.icon;
                const on =
                  (preset.val === 0 && twilight <= 18) ||
                  (preset.val === 100 && twilight >= 82) ||
                  (preset.val === 58 && twilight > 18 && twilight < 82);
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setTwilight(preset.val)}
                    aria-label={preset.label}
                    className={`inline-flex items-center gap-1 py-[0.3em] px-[0.65em] rounded-full text-[0.625rem] font-mono transition-colors cursor-pointer ${
                      on ? "bg-[#FFFFFF] text-[#111214] font-semibold" : "text-[#F6F3EC]/70 hover:text-white"
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span className="hidden sm:inline">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Col 3: Developer Real-Estate Conversion CTAs (Routes Floorplans Strictly to /shree-tower) */}
          <div className="lg:col-span-3 flex flex-wrap sm:flex-nowrap items-center gap-2 lg:justify-end">
            {zoomed && (
              <button
                type="button"
                onClick={() => setZoomed(false)}
                aria-label="Reset elevation zoom"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border-[1px] border-white/25 bg-white/[0.06] hover:bg-white hover:text-[#111214] text-[#F6F3EC] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
            <Link
              href={`/shree-tower?block=${encodeURIComponent(activeBlock)}&floor=${activeFloor}`}
              className="rounded-full bg-[#FFFFFF] text-[#111214] hover:bg-[#EBE6DC] py-[0.55em] px-[1em] sm:px-[1.25em] text-[0.6875rem] font-semibold uppercase tracking-[0.1em] inline-flex items-center gap-1.5 transition-all hover:scale-[1.02] whitespace-nowrap"
            >
              <Box className="w-3.5 h-3.5" />
              <span>3D View</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => {
                setZoomed(true);
                setFloorSelectorOpen((v) => !v);
              }}
              className="rounded-full border-[1px] border-[#D4BE98]/50 bg-[#D4BE98]/10 hover:bg-[#D4BE98] hover:text-[#111214] text-[#F6F3EC] py-[0.52em] px-[0.95em] sm:px-[1.1em] text-[0.6875rem] font-mono uppercase tracking-[0.1em] inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Floors</span>
            </button>
            <PillGlowButton
              variant="glass"
              onClick={onOpenScheduleModal}
              className="text-[0.6875rem] py-[0.52em] px-[1em]"
            >
              Visit
            </PillGlowButton>
          </div>
        </div>

        <div className="pr-14 sm:pr-16 flex items-center justify-between gap-2 text-[0.5625rem] sm:text-[0.625rem] font-mono uppercase tracking-[0.14em] sm:tracking-[0.2em] text-[#F6F3EC]/65">
          <span className="truncate">Block A (56 Left) · Block B (36 Right)</span>
          <a
            href="#story"
            className="inline-flex items-center gap-1 hover:text-[#FFFFFF] transition-colors shrink-0"
          >
            <span>Explore</span>
            <ArrowDown className="w-3 h-3" />
          </a>
        </div>
      </div>
    </section>
  );
}
