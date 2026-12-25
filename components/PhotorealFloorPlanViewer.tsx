"use client";

import React, { useMemo, useState } from "react";
import { Compass, Maximize2, Minimize2 } from "lucide-react";
import {
  BLOCK_CONFIG,
  SHREE_TOWER_UNITS,
  type BlockId,
  type RoomSpec3D,
  type UnitSpec3D,
} from "@/lib/shreeTower3DData";

interface PhotorealFloorPlanViewerProps {
  selectedBlock: BlockId;
  selectedFloor: 1 | 2 | 3 | 4 | 5 | 6;
  selectedUnitId: string;
  selectedRoomId: string;
  onSelectUnit: (unitId: string) => void;
  onHoverRoom?: (
    payload: { unit: UnitSpec3D; room: RoomSpec3D } | null
  ) => void;
  onSelectRoom: (unit: UnitSpec3D, room: RoomSpec3D) => void;
}

interface UnitRegionRect {
  /** Left percentage (0..100) relative to brochure image */
  x: number;
  /** Top percentage (0..100) relative to brochure image */
  y: number;
  /** Width percentage (0..100) */
  w: number;
  /** Height percentage (0..100) */
  h: number;
}

/**
 * Calibrated apartment regions aligned to:
 * - Block A: /assets/floorplans/floorplan-typical-3d.webp (Units F, G, H, A top; E, D, C, B bottom)
 * - Block B: /assets/floorplans/block-b-floorplan-3d.webp (Units M, I, K top; N, J, L bottom — matched format!)
 */
const UNIT_BROCHURE_REGIONS: Record<string, UnitRegionRect> = {
  // Block A (Top Row left-to-right: F, G, H, A)
  "Unit F": { x: 4.5, y: 11.5, w: 17.5, h: 35.5 },
  "Unit G": { x: 26.5, y: 11.5, w: 22.0, h: 35.0 },
  "Unit H": { x: 49.0, y: 11.5, w: 20.5, h: 35.0 },
  "Unit A": { x: 70.0, y: 11.5, w: 21.5, h: 35.0 },
  // Block A (Bottom Row left-to-right: E, D, C, B)
  "Unit E": { x: 4.5, y: 51.0, w: 17.5, h: 37.5 },
  "Unit D": { x: 26.5, y: 52.5, w: 22.0, h: 35.5 },
  "Unit C": { x: 49.0, y: 52.5, w: 20.5, h: 35.5 },
  "Unit B": { x: 70.0, y: 52.5, w: 21.5, h: 35.5 },

  // Block B (Unified Top Row: M, I, K across 2.40m corridor; plate spans x: 19.6%..80.4%, y: 13%..87%)
  "Unit M": { x: 20.5, y: 15.0, w: 19.2, h: 31.0 },
  "Unit I": { x: 40.4, y: 15.0, w: 19.2, h: 31.0 },
  "Unit K": { x: 60.2, y: 15.0, w: 19.2, h: 31.0 },
  // Block B (Unified Bottom Row: N, J, L across 2.40m corridor)
  "Unit N": { x: 20.5, y: 54.0, w: 19.2, h: 31.5 },
  "Unit J": { x: 40.4, y: 54.0, w: 19.2, h: 31.5 },
  "Unit L": { x: 60.2, y: 54.0, w: 19.2, h: 31.5 },
};

// Staggered pin slots inside the selected unit box covering all rooms (01..10)
const ROOM_SLOT_OFFSETS: ReadonlyArray<[number, number]> = [
  [0.24, 0.2],
  [0.74, 0.2],
  [0.24, 0.42],
  [0.74, 0.42],
  [0.24, 0.64],
  [0.74, 0.64],
  [0.26, 0.84],
  [0.74, 0.84],
  [0.5, 0.16],
  [0.5, 0.88],
];

export default function PhotorealFloorPlanViewer({
  selectedBlock,
  selectedFloor,
  selectedUnitId,
  selectedRoomId,
  onSelectUnit,
  onHoverRoom,
  onSelectRoom,
}: PhotorealFloorPlanViewerProps) {
  const [focusUnitZoom, setFocusUnitZoom] = useState<boolean>(false);
  const [imgLoaded, setImgLoaded] = useState<boolean>(false);

  const blockUnits = useMemo(
    () => SHREE_TOWER_UNITS.filter((u) => u.block === selectedBlock),
    [selectedBlock]
  );

  const activeUnit = useMemo(
    () => blockUnits.find((u) => u.id === selectedUnitId) || blockUnits[0],
    [blockUnits, selectedUnitId]
  );

  const activeRegion =
    UNIT_BROCHURE_REGIONS[activeUnit?.id] || UNIT_BROCHURE_REGIONS["Unit A"];

  const accentHex = selectedBlock === "Block A" ? "#D4B483" : "#94B8D8";
  const accentTextDark = selectedBlock === "Block A" ? "#1F190E" : "#0F1822";

  const zoomTransform = useMemo(() => {
    if (!focusUnitZoom || !activeRegion) {
      return {
        transform: "scale(1)",
        transformOrigin: "50% 50%",
      };
    }
    const cx = activeRegion.x + activeRegion.w / 2;
    const cy = activeRegion.y + activeRegion.h / 2;
    return {
      transform: "scale(1.85)",
      transformOrigin: `${cx.toFixed(1)}% ${cy.toFixed(1)}%`,
    };
  }, [focusUnitZoom, activeRegion]);

  return (
    <div className="relative w-[100%] h-[100%] bg-[#0E231D] flex flex-col items-center justify-center overflow-hidden p-3 sm:p-5 rounded-[2px]">
      {/* Clean Top Zoom & Hint Row */}
      <div className="relative z-20 mb-3 w-[100%] max-w-5xl flex flex-wrap items-center justify-between gap-2">
        <span className="text-[0.6875rem] font-mono uppercase tracking-[0.16em] text-[#D4B483]">
          {selectedBlock} · Floor 0{selectedFloor} Official 3D Plan
        </span>
        <button
          type="button"
          onClick={() => setFocusUnitZoom((z) => !z)}
          className="py-[0.42em] px-[1.05em] rounded-[2px] bg-[#0A1A15]/90 border-[1px] border-[#D4B483]/45 hover:border-[#D4B483] text-[0.6875rem] font-mono uppercase tracking-[0.14em] text-[#F7F5F0] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          {focusUnitZoom ? (
            <>
              <Minimize2 className="w-3 h-3 text-[#D4B483]" />
              <span>Full Wing Sheet</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-3 h-3 text-[#D4B483]" />
              <span>Focus {activeUnit.id}</span>
            </>
          )}
        </button>
      </div>

      {/* Exact Aspect-Locked Real Brochure Container */}
      <div className="relative w-[100%] flex-1 min-h-0 flex items-center justify-center overflow-hidden rounded-[2px] border-[1px] border-[#D4B483]/25 bg-[#091612] shadow-[0_24px_60px_rgba(7,18,15,0.5)]">
        {!imgLoaded && (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[#161512] animate-pulse"
          />
        )}

        <div
          className="relative inline-flex max-w-[100%] max-h-[100%] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={zoomTransform}
        >
          <img
            src={BLOCK_CONFIG[selectedBlock].plan3DSrc}
            alt={`Shree Tower ${selectedBlock} Official 3D Brochure Floor Plan`}
            loading="lazy"
            decoding="async"
            onLoad={() => setImgLoaded(true)}
            className="block max-w-[100%] max-h-[260px] sm:max-h-[340px] lg:max-h-[66vh] w-auto h-auto object-contain select-none"
          />

          {/* Interactive Unit Hit Zones Across the Brochure */}
          {blockUnits.map((unit) => {
            const box = UNIT_BROCHURE_REGIONS[unit.id];
            if (!box) return null;
            const isSelected = unit.id === activeUnit.id;
            return (
              <button
                key={unit.id}
                type="button"
                onClick={() => onSelectUnit(unit.id)}
                aria-label={`Select ${unit.id} (${unit.bhk}, ${unit.sbuaSqFt} Sq Ft)`}
                style={{
                  left: `${box.x}%`,
                  top: `${box.y}%`,
                  width: `${box.w}%`,
                  height: `${box.h}%`,
                  borderColor: isSelected ? accentHex : "rgba(255,255,255,0.22)",
                  backgroundColor: isSelected
                    ? selectedBlock === "Block A"
                      ? "rgba(214, 183, 122, 0.14)"
                      : "rgba(148, 184, 216, 0.14)"
                    : "rgba(15, 14, 12, 0.08)",
                }}
                className={`absolute rounded-[2px] border-[1px] transition-colors duration-300 cursor-pointer group ${
                  isSelected
                    ? "z-10 shadow-[0_0_24px_rgba(235,208,145,0.28)]"
                    : "z-[5] hover:bg-white/[0.08] hover:border-white/60"
                }`}
              >
                <span
                  style={{
                    backgroundColor: isSelected ? accentHex : "rgba(7,11,20,0.9)",
                    color: isSelected ? accentTextDark : "#F7F5F0",
                  }}
                  className="absolute -top-2.5 left-1.5 px-1.5 py-[1px] rounded-[2px] text-[0.625rem] font-mono font-bold shadow border-[1px] border-white/25 whitespace-nowrap"
                >
                  {unit.shortCode} · {unit.bhk}
                </span>
              </button>
            );
          })}

          {/* Numbered Interactive Room Dive Pins Inside the Active Flat (All Rooms Incl. Balcony) */}
          {activeUnit &&
            activeRegion &&
            activeUnit.rooms.slice(0, ROOM_SLOT_OFFSETS.length).map((room, idx) => {
              const slot = ROOM_SLOT_OFFSETS[idx] || [0.5, 0.5];
              const leftPct = activeRegion.x + slot[0] * activeRegion.w;
              const topPct = activeRegion.y + slot[1] * activeRegion.h;
              const isRoomSel = room.id === selectedRoomId;

              return (
                <button
                  key={`${activeUnit.id}-${room.id}`}
                  type="button"
                  onMouseEnter={() => onHoverRoom?.({ unit: activeUnit, room })}
                  onMouseLeave={() => onHoverRoom?.(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectRoom(activeUnit, room);
                  }}
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                  }}
                  title={`${room.name} — Walk Inside 3D`}
                  aria-label={`Walk inside ${room.name} in ${activeUnit.id}`}
                  className={`group/pin absolute -translate-x-1/2 -translate-y-1/2 ${
                    isRoomSel ? "z-30" : "z-20 hover:z-30 focus-visible:z-30"
                  } ${
                    focusUnitZoom
                      ? "py-[0.22em] px-[0.55em]"
                      : "min-w-[1.6rem] h-[1.6rem] px-[0.38em] justify-center"
                  } rounded-full text-[0.625rem] font-mono font-semibold border-[1px] shadow-xl inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-transform duration-300 hover:scale-110 ${
                    isRoomSel
                      ? "bg-[#D4B483] text-[#1F190E] border-white"
                      : "bg-[#0E231D]/90 text-[#FFFFFF] border-[#D4B483]/70 hover:bg-[#D4B483] hover:text-[#1F190E]"
                  }`}
                >
                  {focusUnitZoom && (
                    <Compass className="w-2.5 h-2.5 shrink-0" />
                  )}
                  <span>0{idx + 1}</span>
                  {focusUnitZoom ? (
                    <span>{room.shortLabel}</span>
                  ) : (
                    <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 rounded-[2px] border-[1px] border-[#D4B483]/40 bg-[#0E231D]/95 px-2 py-0.5 text-[0.625rem] font-mono font-medium text-[#F7F5F0] opacity-0 group-hover/pin:opacity-100 group-focus-visible/pin:opacity-100 transition-opacity duration-200 whitespace-nowrap shadow-lg">
                      {room.shortLabel}
                    </span>
                  )}
                </button>
              );
            })}
        </div>
      </div>
    </div>
  );
}
