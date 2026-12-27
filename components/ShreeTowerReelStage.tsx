"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import gsap from "gsap";
import {
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Layers,
  Compass,
  FileText,
  Eye,
  X,
  Sparkles,
  RefreshCw,
  Play,
  Box,
  Hammer,
  Move3d,
  Footprints,
} from "lucide-react";
import { computeGuwahatiSolarState } from "@/lib/guwahatiSolar";
import PhotorealFloorPlanViewer from "@/components/PhotorealFloorPlanViewer";
import PhotoSphere360Modal, {
  type SphereSpecialSpace,
} from "@/components/PhotoSphere360Modal";
import {
  BLOCK_CONFIG,
  EXTERIOR_FLOOR_BANDS,
  SHREE_TOWER_UNITS,
  getFloorConfigurationSummary,
  type BlockId,
  type ExteriorFloorBand,
  type ExteriorLevelId,
  type RoomSpec3D,
  type UnitSpec3D,
} from "@/lib/shreeTower3DData";
import { siteData } from "@/lib/data";
import { useSiteData } from "@/components/SiteDataProvider";

const ShreeTowerUnified3D = dynamic(
  () => import("@/components/ShreeTowerUnified3D"),
  {
    ssr: false,
    loading: () => (
      <div className="relative w-[100%] h-[100%] bg-[#0B0B0D] flex items-center justify-center overflow-hidden px-6">
        <img
          src="/assets/reel/shree-tower-sides-day.webp"
          alt="Shree Tower elevation preview while 3D workspace initializes"
          className="absolute inset-0 w-[100%] h-[100%] object-cover opacity-40"
        />
        <div className="relative z-10 max-w-md w-[100%] rounded-[20px] border-[1px] border-white/15 bg-[#0B0B0D]/80 p-6 text-center space-y-2">
          <span className="text-[0.625rem] font-mono uppercase tracking-[0.22em] text-[#D4BE98] block">
            Preparing 3D Workspace
          </span>
          <p className="text-[0.875rem] text-[#FFFFFF]">Loading Shree Tower Twin Residences...</p>
        </div>
      </div>
    ),
  }
);

class WebGL3DErrorBoundary extends React.Component<
  { children: React.ReactNode; onFallback: () => void },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; onFallback: () => void }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch() {
    this.props.onFallback();
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export type StageViewMode =
  | "exterior"
  | "floorplan"
  | "firstPersonRoom"
  | "cad"
  | "podium"
  | "rooftop";

interface ShreeTowerReelStageProps {
  onOpenModal?: (unitString?: string) => void;
  defaultView?: StageViewMode;
}

const RESIDENTIAL_LEVELS = [6, 5, 4, 3, 2, 1] as const;

export default function ShreeTowerReelStage({
  onOpenModal,
  defaultView = "exterior",
}: ShreeTowerReelStageProps) {
  const ctx = useSiteData();
  const reraRegistration =
    ctx?.cms.brand.rera_registration || siteData.brand.rera_registration;
  const stageRef = useRef<HTMLDivElement>(null);

  // 3-Stage Workflow State: Exterior 3D Tower -> Isolated Block 3D Floorplan -> First-Person 360 Room
  const [viewMode, setViewMode] = useState<StageViewMode>(defaultView);
  const [selectedBlock, setSelectedBlock] = useState<BlockId>("Block A");
  const [selectedFloor, setSelectedFloor] = useState<1 | 2 | 3 | 4 | 5 | 6>(3);
  const [hoveredExteriorLevel, setHoveredExteriorLevel] = useState<ExteriorLevelId | null>(null);

  const [selectedUnitId, setSelectedUnitId] = useState<string>("Unit A");
  const [selectedRoomId, setSelectedRoomId] = useState<string>("living");
  const [hoveredRoomInfo, setHoveredRoomInfo] = useState<{
    unit: UnitSpec3D;
    room: RoomSpec3D;
  } | null>(null);
  const [sphereOpen, setSphereOpen] = useState<boolean>(false);
  const [sphereSpace, setSphereSpace] = useState<SphereSpecialSpace>("room");

  // Real Brochure Photo Modal (for comparing against original site renders)
  const [refPhotoModal, setRefPhotoModal] = useState<{
    src: string;
    title: string;
  } | null>(null);

  // Lighting & Measurements (0 = 7:00 AM Crisp Morning -> 0.45 = 12:00 PM Noon -> 1 = 6:00 PM Dusk & Room Lamps ON)
  const [sunRatio, setSunRatio] = useState<number>(0.22);
  const [unitMeasure, setUnitMeasure] = useState<"ft2" | "m2">("ft2");
  const [floorDisplayMode, setFloorDisplayMode] = useState<"unified" | "photoreal">("unified");
  const [unitStripExpanded, setUnitStripExpanded] = useState<boolean>(false);
  const railTrackRef = useRef<HTMLDivElement>(null);
  const draggingRailRef = useRef<boolean>(false);

  // Orbit zoom & reset
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [resetTick, setResetTick] = useState<number>(0);
  const [autoOrbit, setAutoOrbit] = useState<boolean>(false);

  // Unified Stage 1 Default: Real Sculpted Blender Exterior -> Unified 3D Plan -> Eye-Level Walk
  const [orbitCameraFocus, setOrbitCameraFocus] = useState<"tower" | "arrival">("tower");
  const [orbitColorMode, setOrbitColorMode] = useState<"model" | "status">("model");
  const [orbitBuildTick, setOrbitBuildTick] = useState<number>(0);
  const [orbitTourActive, setOrbitTourActive] = useState<boolean>(false);
  const [webglFallbackError, setWebglFallbackError] = useState<boolean>(false);
  const [webglRetryTick, setWebglRetryTick] = useState<number>(0);

  // Optional OpenHiggsfield GPU-rendered Real-Photo Orbit Video Slot
  const [reelVideoAvailable, setReelVideoAvailable] = useState<boolean>(false);
  const [reelVideoActive, setReelVideoActive] = useState<boolean>(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const blkParam = params.get("block");
    const flrParam = Number(params.get("floor"));
    const unitParam = params.get("unit");
    const viewParam = params.get("view");
    const tourParam = params.get("tour");

    if (blkParam === "Block A" || blkParam === "Block B") {
      handleSelectBlock(blkParam);
    }
    if (flrParam >= 1 && flrParam <= 6) {
      setSelectedFloor(flrParam as 1 | 2 | 3 | 4 | 5 | 6);
    }
    if (unitParam) {
      setSelectedUnitId(unitParam);
    }
    if (tourParam === "1" || tourParam === "true") {
      setReelVideoActive(false);
      setOrbitTourActive(true);
    } else if (viewParam === "floorplan") {
      setViewMode("floorplan");
    } else if (viewParam === "walk") {
      setViewMode("firstPersonRoom");
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/assets/reel/open_higgsfield_manifest.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.reel_video_ready) setReelVideoAvailable(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!refPhotoModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setRefPhotoModal(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [refPhotoModal]);

  const blockUnits = useMemo(
    () => SHREE_TOWER_UNITS.filter((u) => u.block === selectedBlock),
    [selectedBlock]
  );

  const activeUnit: UnitSpec3D = useMemo(() => {
    return blockUnits.find((u) => u.id === selectedUnitId) || blockUnits[0];
  }, [blockUnits, selectedUnitId]);

  const activeRoom: RoomSpec3D = useMemo(() => {
    return activeUnit.rooms.find((r) => r.id === selectedRoomId) || activeUnit.rooms[0];
  }, [activeUnit, selectedRoomId]);

  // Seamless 3D transition: skip DOM wrapper transform thrashing when WebGL Canvas handles camera/cutaway directly
  const transitionToView = (
    nextView: StageViewMode,
    action?: () => void,
    wingDirection?: BlockId
  ) => {
    const el = stageRef.current;
    const targetWing = wingDirection ?? selectedBlock;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isNativeWebGL =
      nextView === "floorplan" ||
      nextView === "firstPersonRoom" ||
      nextView === "exterior";

    if (!el || reduced || isNativeWebGL) {
      action?.();
      setViewMode(nextView);
      return;
    }

    const exitX = targetWing === "Block A" ? -28 : 28;
    const enterX = targetWing === "Block A" ? 28 : -28;

    gsap.to(el, {
      opacity: 0.68,
      x: exitX,
      scale: 1.03,
      duration: 0.22,
      ease: "power2.in",
      onComplete: () => {
        action?.();
        setViewMode(nextView);
        gsap.fromTo(
          el,
          {
            opacity: 0.72,
            x: enterX,
            scale: 0.96,
          },
          {
            opacity: 1,
            x: 0,
            scale: 1,
            duration: 0.45,
            ease: "power3.out",
            clearProps: "transform,opacity",
          }
        );
      },
    });
  };

  const handleSelectBlock = (blk: BlockId) => {
    setSelectedBlock(blk);
    const first = SHREE_TOWER_UNITS.find((u) => u.block === blk);
    if (first) {
      setSelectedUnitId(first.id);
      setSelectedRoomId(first.rooms[0]?.id || "living");
    }
    setHoveredRoomInfo(null);
  };

  const handleSelectExteriorTarget = (blk: BlockId, band: ExteriorFloorBand) => {
    if (blk !== selectedBlock) {
      handleSelectBlock(blk);
    }
    if (band.targetView === "rooftop") {
      transitionToView("rooftop", undefined, blk);
      return;
    }
    if (band.targetView === "podium") {
      transitionToView("podium", undefined, blk);
      return;
    }
    const floorNum = (typeof band.levelId === "number" ? band.levelId : 3) as
      | 1
      | 2
      | 3
      | 4
      | 5
      | 6;
    transitionToView(
      "floorplan",
      () => {
        setSelectedFloor(floorNum);
      },
      blk
    );
  };

  const handleFloorNumberSelect = (flr: 1 | 2 | 3 | 4 | 5 | 6) => {
    setHoveredExteriorLevel(null);
    setSelectedFloor(flr);
    if (viewMode === "exterior") {
      setOrbitCameraFocus("tower");
      setFloorDisplayMode("unified");
      transitionToView("floorplan", undefined, selectedBlock);
    }
  };

  const enterFirstPersonRoom = (
    unitId: string,
    roomId: string,
    space: SphereSpecialSpace = "room"
  ) => {
    setSelectedUnitId(unitId);
    setSelectedRoomId(roomId);
    setSphereSpace(space);
    setSphereOpen(true);
  };

  const formatArea = (sqFt: number) => {
    if (unitMeasure === "ft2") return `${sqFt.toLocaleString()} ft²`;
    return `${(sqFt * 0.092903).toFixed(1)} m²`;
  };

  const activeExteriorBand: ExteriorFloorBand = useMemo(() => {
    const id = hoveredExteriorLevel ?? selectedFloor;
    return (
      EXTERIOR_FLOOR_BANDS.find((b) => b.levelId === id) ||
      EXTERIOR_FLOOR_BANDS.find((b) => b.levelId === 3)!
    );
  }, [hoveredExteriorLevel, selectedFloor]);

  const floorConfigSummary = useMemo(
    () => getFloorConfigurationSummary(selectedBlock),
    [selectedBlock]
  );

  const floorFromRailPointer = (clientY: number): 1 | 2 | 3 | 4 | 5 | 6 => {
    const el = railTrackRef.current;
    if (!el) return selectedFloor;
    const rect = el.getBoundingClientRect();
    const rel = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
    const idx = Math.min(5, Math.max(0, Math.round(rel * 5)));
    return (6 - idx) as 1 | 2 | 3 | 4 | 5 | 6;
  };

  const solarStudy = useMemo(
    () => computeGuwahatiSolarState(sunRatio, activeUnit.facing),
    [sunRatio, activeUnit.facing]
  );

  const show3DEngine = viewMode === "floorplan" || viewMode === "firstPersonRoom";
  const showUnifiedCanvas =
    (viewMode === "exterior" && !reelVideoActive) ||
    (show3DEngine && (viewMode === "firstPersonRoom" || floorDisplayMode === "unified"));
  const unifiedMode: "exterior" | "floorplan" | "walk" =
    viewMode === "firstPersonRoom"
      ? "walk"
      : viewMode === "floorplan"
      ? "floorplan"
      : "exterior";

  return (
    <section
      className="relative w-[100vw] lg:h-[100dvh] overflow-x-clip lg:overflow-hidden bg-[#111214] text-[#FFFFFF] select-none flex flex-col lg:block pb-6 lg:pb-0"
      aria-label="Shree Tower Real Building, Divided Block 3D Floorplan & Interactive Walk Explorer"
    >
      {/* ============================================================ */}
      {/* VISUAL STAGE LAYER (SINGLE UNIFIED 3D CANVAS ACROSS ALL MODES) */}
      {/* ============================================================ */}
      <div
        ref={stageRef}
        className={
          showUnifiedCanvas
            ? "order-2 lg:order-none relative w-[100%] h-[340px] sm:h-[420px] lg:absolute lg:inset-0 lg:h-[100%] shrink-0"
            : viewMode === "exterior"
            ? "order-2 lg:order-none relative w-[100%] h-[235px] sm:h-[325px] lg:absolute lg:inset-0 lg:h-[100%] shrink-0"
            : "order-2 lg:order-none relative w-[100%] h-[320px] sm:h-[420px] lg:absolute lg:inset-0 lg:h-[100%] shrink-0"
        }
      >
        {/* PERSISTENT UNIFIED THREE.JS ENGINE (EXTERIOR GLB -> REAL HOUSE.JSON 3D FLOOR -> WALK) */}
        {showUnifiedCanvas && (
          <div className="relative w-[100%] h-[100%]">
            <WebGL3DErrorBoundary
              key={webglRetryTick}
              onFallback={() => {
                setWebglFallbackError(true);
              }}
            >
              {webglFallbackError ? (
                <div className="w-[100%] h-[100%] bg-[#0B0B0D] flex flex-col items-center justify-center p-6 text-center space-y-3">
                  <p className="text-[0.875rem] text-[#F6F3EC]">
                    3D WebGL context interrupted on this device.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setWebglFallbackError(false);
                      setWebglRetryTick((t) => t + 1);
                    }}
                    className="py-[0.5em] px-[1.2em] rounded-full bg-[#D4BE98] text-[#111214] text-[0.75rem] font-semibold cursor-pointer"
                  >
                    Reload 3D Tower Viewer
                  </button>
                </div>
              ) : (
                <ShreeTowerUnified3D
                mode={unifiedMode}
                selectedBlock={selectedBlock}
                selectedFloor={selectedFloor}
                selectedUnitId={selectedUnitId}
                selectedRoomId={selectedRoomId}
                colorMode={orbitColorMode}
                cameraFocus={orbitCameraFocus}
                sunRatio={sunRatio}
                zoomLevel={zoomLevel}
                autoOrbit={autoOrbit}
                tourActive={orbitTourActive}
                buildSignal={orbitBuildTick}
                resetSignal={resetTick}
                onStopTour={() => setOrbitTourActive(false)}
                onHoverFloor={(_blk, flr) => {
                  setHoveredExteriorLevel(flr ? (flr as ExteriorLevelId) : null);
                }}
                onSelectFloorCutaway={(blk, flr) => {
                  if (blk !== selectedBlock) handleSelectBlock(blk);
                  setSelectedFloor(flr);
                  setOrbitCameraFocus("tower");
                  setFloorDisplayMode("unified");
                  setViewMode("floorplan");
                }}
                onHoverRoom={setHoveredRoomInfo}
                onSelectRoom={(unit, room, enterWalk) => {
                  setSelectedUnitId(unit.id);
                  setSelectedRoomId(room.id);
                  if (enterWalk) {
                    setViewMode("firstPersonRoom");
                  }
                }}
                onWalkLocationChange={(unitId, roomId) => {
                  setSelectedUnitId(unitId);
                  setSelectedRoomId(roomId);
                }}
                onModeChange={(nextM) => {
                  if (nextM === "walk") {
                    setFloorDisplayMode("unified");
                    setViewMode("firstPersonRoom");
                  } else if (nextM === "floorplan") {
                    setFloorDisplayMode("unified");
                    setViewMode("floorplan");
                  } else {
                    setViewMode("exterior");
                  }
                }}
                onSunRatioChange={setSunRatio}
              />
              )}
            </WebGL3DErrorBoundary>

            {/* Exterior Compact Bar (Model / Build / Tour / Arrival Gate) */}
            {unifiedMode === "exterior" && (
              <div className="pointer-events-auto absolute bottom-2.5 left-2.5 right-2.5 lg:right-auto lg:bottom-4 lg:left-8 z-30 flex flex-wrap items-center gap-1.5 max-w-2xl">
                <div className="flex items-center gap-1 p-1 rounded-full bg-[#111214]/95 border-[1px] border-white/25 shadow-xl">
                  <button
                    type="button"
                    onClick={() => setOrbitColorMode("model")}
                    className={`py-[0.36em] px-[0.8em] rounded-full text-[0.625rem] font-mono transition-colors cursor-pointer ${
                      orbitColorMode === "model"
                        ? "bg-[#FFFFFF] text-[#111214] font-bold"
                        : "text-white/85 hover:text-white"
                    }`}
                  >
                    Model
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrbitColorMode("status")}
                    className={`py-[0.36em] px-[0.8em] rounded-full text-[0.625rem] font-mono transition-colors cursor-pointer ${
                      orbitColorMode === "status"
                        ? "bg-[#2F6B4F] text-[#FFFFFF] font-bold"
                        : "text-white/85 hover:text-white"
                    }`}
                  >
                    BHK Wings
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setOrbitBuildTick((t) => t + 1)}
                  className="py-[0.42em] px-[0.85em] rounded-full bg-[#111214]/95 border-[1px] border-white/25 hover:border-[#D4BE98] text-[0.625rem] font-mono text-white flex items-center gap-1 cursor-pointer shadow-lg transition-colors"
                >
                  <Hammer className="w-3 h-3 text-[#D4BE98]" />
                  <span>Build</span>
                </button>

                <button
                  type="button"
                  onClick={() => setOrbitTourActive((t) => !t)}
                  aria-pressed={orbitTourActive}
                  className={`py-[0.42em] px-[0.85em] rounded-full border-[1px] text-[0.625rem] font-mono flex items-center gap-1 cursor-pointer shadow-lg transition-colors ${
                    orbitTourActive
                      ? "bg-[#D9C7A3] border-[#D9C7A3] text-[#111214] font-bold"
                      : "bg-[#111214]/95 border-white/25 text-white hover:border-[#D4BE98]"
                  }`}
                >
                  <Play className="w-3 h-3" />
                  <span>{orbitTourActive ? "Stop Tour" : "Tour"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setOrbitCameraFocus((f) => (f === "arrival" ? "tower" : "arrival"))}
                  aria-pressed={orbitCameraFocus === "arrival"}
                  className={`py-[0.42em] px-[0.85em] rounded-full border-[1px] text-[0.625rem] font-mono flex items-center gap-1 cursor-pointer shadow-lg transition-colors ${
                    orbitCameraFocus === "arrival"
                      ? "bg-[#D9C7A3] border-[#D9C7A3] text-[#111214] font-bold"
                      : "bg-[#111214]/95 border-white/25 text-white hover:border-[#D4BE98]"
                  }`}
                >
                  <span>Fountain Arrival</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* OPTIONAL REEL VIDEO OVERLAY */}
        {viewMode === "exterior" && reelVideoAvailable && reelVideoActive && (
          <div className="relative w-[100%] h-[100%] bg-[#0A0908] flex items-center justify-center overflow-hidden">
            <video
              src="/assets/reel/shree-tower-orbit.mp4"
              autoPlay
              loop
              muted
              playsInline
              className="w-[100%] h-[100%] object-contain"
            />
            <button
              type="button"
              onClick={() => setReelVideoActive(false)}
              className="absolute bottom-4 left-4 z-20 py-[0.42em] px-[0.95em] rounded-full bg-[#0E231D]/90 border-[1px] border-white/25 text-xs font-mono text-white hover:border-[#D4B483] cursor-pointer"
            >
              Back to 3D Tower
            </button>
          </div>
        )}

        {/* STAGE 2: UNIFIED 3D FLOORPLAN TOGGLE & OPTIONAL BROCHURE 2D/3D PLATE */}
        {show3DEngine && (
          <div className={`${showUnifiedCanvas ? "pointer-events-none lg:absolute lg:inset-0" : "relative w-[100%] h-[100%] flex flex-col lg:block"}`}>
            {viewMode === "floorplan" && (
              <div className="pointer-events-auto hidden lg:inline-flex lg:absolute lg:top-[196px] lg:left-8 z-30 items-center gap-1 p-1 rounded-full bg-[#111214]/95 border-[1px] border-white/25 shadow-xl">
                <button
                  type="button"
                  onClick={() => setFloorDisplayMode("unified")}
                  className={`py-[0.35em] px-[0.85em] rounded-full text-[0.6875rem] font-mono transition-colors cursor-pointer ${
                    floorDisplayMode === "unified"
                      ? "bg-[#D9C7A3] text-[#111214] font-bold"
                      : "text-white/85 hover:text-white"
                  }`}
                >
                  Unified 3D Plan
                </button>
                <button
                  type="button"
                  onClick={() => setFloorDisplayMode("photoreal")}
                  className={`py-[0.35em] px-[0.85em] rounded-full text-[0.6875rem] font-mono transition-colors cursor-pointer ${
                    floorDisplayMode === "photoreal"
                      ? "bg-[#FFFFFF] text-[#111214] font-bold"
                      : "text-white/85 hover:text-white"
                  }`}
                >
                  Brochure Plate
                </button>
              </div>
            )}

            {viewMode === "floorplan" && floorDisplayMode === "photoreal" && (
              <div className="relative flex-1 min-h-0 w-[100%] lg:h-[100%] lg:pt-[182px] lg:px-8 lg:pb-12">
                <PhotorealFloorPlanViewer
                  selectedBlock={selectedBlock}
                  selectedFloor={selectedFloor}
                  selectedUnitId={selectedUnitId}
                  selectedRoomId={selectedRoomId}
                  onSelectUnit={(unitId) => {
                    setSelectedUnitId(unitId);
                    const found = blockUnits.find((u) => u.id === unitId);
                    if (found?.rooms[0]) setSelectedRoomId(found.rooms[0].id);
                  }}
                  onHoverRoom={setHoveredRoomInfo}
                  onSelectRoom={(unit, room) => {
                    setSelectedUnitId(unit.id);
                    setSelectedRoomId(room.id);
                    setFloorDisplayMode("unified");
                    setViewMode("firstPersonRoom");
                  }}
                />
              </div>
            )}

            {/* Stage 2 Live Hover Room Tooltip (Exact Room Name + Dimensions) */}
            {hoveredRoomInfo && viewMode === "floorplan" && (
              <div className="pointer-events-none hidden md:flex fixed top-[186px] left-1/2 -translate-x-1/2 z-40 items-center gap-3 px-4 py-2 rounded-full bg-[#111214]/95 border-[1px] border-[#D4BE98]/60 shadow-2xl">
                <Move3d className="w-3.5 h-3.5 text-[#D4B483] shrink-0" />
                <span className="text-xs font-mono text-[#D4B483]">
                  {hoveredRoomInfo.unit.id}
                </span>
                <span className="text-xs font-semibold text-white">
                  {hoveredRoomInfo.room.name}
                </span>
                <span className="text-xs font-mono text-white/80">
                  {hoveredRoomInfo.room.dimensionsM}
                </span>
                <span className="text-[11px] text-[#D4B483]">· Click to Walk Inside</span>
              </div>
            )}
          </div>
        )}

        {/* AUTHENTIC 2D CAD METRIC BLUEPRINT VIEW (BLOCK A vs BLOCK B STRICTLY SEPARATED) */}
        {viewMode === "cad" && (
          <div className="relative w-[100%] h-[100%] bg-[#f4efe4] flex flex-col items-center justify-center px-6 sm:px-14 pt-24 pb-36 lg:pb-44 gap-4">
            <img
              src={BLOCK_CONFIG[selectedBlock].plan2DSrc}
              alt={`${selectedBlock} Authentic Metric CAD Floor Plan`}
              loading="lazy"
              decoding="async"
              className="max-w-[92%] max-h-[50vh] object-contain shadow-2xl rounded-lg border-[1px] border-black/15"
            />
            <div className="flex flex-wrap items-center justify-center gap-3 z-20">
              <button
                onClick={() => {
                  setFloorDisplayMode("unified");
                  transitionToView("floorplan");
                }}
              className="btn-bronze text-xs cursor-pointer"
            >
              Open {selectedBlock} Custom 3D Model
            </button>
            {selectedBlock === "Block B" && (
              <button
                onClick={() =>
                  setRefPhotoModal({
                    src: "/assets/extracted/block-b-third-floor-plan.webp",
                    title: "Official Shree Tower Block B 3D Brochure Sheet",
                  })
                }
                className="py-[0.55em] px-[1.15em] rounded-full bg-[#0E231D] text-[#FFFFFF] text-xs font-mono cursor-pointer shadow"
              >
                View Official Block B 3D Brochure Sheet
              </button>
            )}
          </div>
        </div>
      )}

      {/* REAL LEVEL-1 PODIUM COURTYARD, BADMINTON COURT & TEMPLE */}
      {viewMode === "podium" && (
        <div className="relative w-[100%] h-[100%] bg-[#0E231D] flex items-center justify-center pt-20 pb-28 sm:pb-32 px-4">
          <div className="relative w-[100%] max-w-5xl h-[100%] rounded-2xl overflow-hidden border-[1px] border-white/15 shadow-2xl">
            <img
              src="/assets/projects/terrace-garden.webp"
              alt="Shree Tower Real Level-1 Podium Courtyard & Badminton Court"
              loading="lazy"
              decoding="async"
              className="w-[100%] h-[100%] object-contain bg-[#090807]"
            />
            <div className="absolute bottom-4 sm:bottom-6 left-4 right-4 sm:left-6 sm:right-6 flex flex-wrap items-center justify-between gap-3 bg-[#0E231D]/95 p-4 rounded-xl border-[1px] border-white/15">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#D4B483] block">
                  Real Project Photo · Between Block A & Block B
                </span>
                <h3 className="text-sm sm:text-base font-semibold text-white">
                  Level-1 Podium Courtyard: Badminton Court, Fountain, Gazebo & Temple
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() =>
                    setRefPhotoModal({
                      src: "/assets/projects/shree-tower-1.webp",
                      title: "Shree Tower Society Temple (Ganesh Mandir)",
                    })
                  }
                  className="btn-outline-obsidian text-xs cursor-pointer"
                >
                  Temple Photo
                </button>
                <button
                  onClick={() =>
                    setRefPhotoModal({
                      src: "/assets/projects/shree-tower-7.webp",
                      title: "Shree Tower Modern Gymnasium",
                    })
                  }
                  className="btn-outline-obsidian text-xs cursor-pointer"
                >
                  Gym Photo
                </button>
                <button
                  onClick={() => enterFirstPersonRoom(activeUnit.id, activeRoom.id, "courtyard")}
                  className="btn-outline-obsidian text-xs cursor-pointer flex items-center gap-1.5"
                >
                  <Compass className="w-3.5 h-3.5 text-[#D4B483]" />
                  <span>360° Courtyard Tour</span>
                </button>
                <button
                  onClick={() => transitionToView("floorplan", () => setSelectedFloor(1), selectedBlock)}
                  className="btn-bronze text-xs cursor-pointer"
                >
                  Inspect Floor 1 3D Plans
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REAL FLOOR 6+ ROOFTOP TURF & WALKWAYS */}
      {viewMode === "rooftop" && (
        <div className="relative w-[100%] h-[100%] bg-[#111214] flex items-center justify-center pt-20 pb-28 sm:pb-32 px-4">
          <div className="relative w-[100%] max-w-5xl h-[100%] rounded-2xl overflow-hidden border-[1px] border-white/15 shadow-2xl">
            <img
              src="/assets/projects/aeirial-view.webp"
              alt="Shree Tower Real Rooftop Turf Lawns & Concrete Walkways"
              loading="lazy"
              decoding="async"
              className="w-[100%] h-[100%] object-contain bg-[#090807]"
            />
            <div className="absolute bottom-4 sm:bottom-6 left-4 right-4 sm:left-6 sm:right-6 flex flex-wrap items-center justify-between gap-3 bg-[#111214]/95 p-4 rounded-xl border-[1px] border-white/15">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#D4B483] block">
                  Real Project Photo · Above Floor 6
                </span>
                <h3 className="text-sm sm:text-base font-semibold text-white">
                  Rooftop Terrace Garden: Green Turf Lawns & Stone Walkways on Both Wings
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => enterFirstPersonRoom(activeUnit.id, activeRoom.id, "rooftop")}
                  className="btn-outline-obsidian text-xs cursor-pointer flex items-center gap-1.5"
                >
                  <Compass className="w-3.5 h-3.5 text-[#D4B483]" />
                  <span>360° Rooftop Tour</span>
                </button>
                <button
                  onClick={() => transitionToView("floorplan", () => setSelectedFloor(6), selectedBlock)}
                  className="btn-bronze text-xs cursor-pointer"
                >
                  Inspect Floor 6 3D Plans
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

        {/* UNIFIED COMPACT MOBILE + PC 6..1 FLOOR PILL (DOCKED INSIDE 3D STAGE, INCLUDING LIVE WALK BALCONY HEIGHT!) */}
        {(viewMode === "exterior" || viewMode === "floorplan" || viewMode === "firstPersonRoom") && (
          <div
            className={`pointer-events-auto ${
              viewMode === "firstPersonRoom" ? "hidden sm:flex" : "flex"
            } absolute right-2 sm:right-6 top-1/2 -translate-y-1/2 z-30 flex-col items-center gap-1 py-1.5 px-1.5 rounded-full bg-[#111214]/90 border-[1px] border-white/20 shadow-[0_14px_38px_rgba(0,0,0,0.65)] select-none`}
            aria-label="Choose Shree Tower floor 1 to 6"
          >
            <span className="text-[0.625rem] font-mono text-[#ECD987] font-bold">
              F{hoveredExteriorLevel ?? selectedFloor}
            </span>

            <div
              ref={railTrackRef}
              role="slider"
              aria-label={`Select ${selectedBlock} floor 1 to 6`}
              aria-valuemin={1}
              aria-valuemax={6}
              aria-valuenow={typeof hoveredExteriorLevel === "number" ? hoveredExteriorLevel : selectedFloor}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "ArrowUp" && selectedFloor < 6) {
                  setSelectedFloor((selectedFloor + 1) as 1 | 2 | 3 | 4 | 5 | 6);
                } else if (e.key === "ArrowDown" && selectedFloor > 1) {
                  setSelectedFloor((selectedFloor - 1) as 1 | 2 | 3 | 4 | 5 | 6);
                }
              }}
              onPointerDown={(e) => {
                draggingRailRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                const flr = floorFromRailPointer(e.clientY);
                setHoveredExteriorLevel(null);
                setSelectedFloor(flr);
              }}
              onPointerMove={(e) => {
                if (!draggingRailRef.current) return;
                const flr = floorFromRailPointer(e.clientY);
                if (flr !== selectedFloor) {
                  setHoveredExteriorLevel(null);
                  setSelectedFloor(flr);
                }
              }}
              onPointerUp={() => {
                draggingRailRef.current = false;
              }}
              onPointerCancel={() => {
                draggingRailRef.current = false;
              }}
              className="relative flex flex-col items-center justify-between gap-1 py-0.5 touch-none cursor-ns-resize"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-2.5 bottom-2.5 left-1/2 -translate-x-1/2 w-[2px] rounded-full bg-white/15"
              />
              {RESIDENTIAL_LEVELS.map((flr) => {
                const isFlrActive =
                  (typeof hoveredExteriorLevel === "number" ? hoveredExteriorLevel : selectedFloor) === flr;
                return (
                  <button
                    key={flr}
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      handleFloorNumberSelect(flr);
                    }}
                    onMouseEnter={() => viewMode === "exterior" && setHoveredExteriorLevel(flr)}
                    onMouseLeave={() => viewMode === "exterior" && setHoveredExteriorLevel(null)}
                    className={`relative z-10 w-6 h-6 sm:w-8 sm:h-8 rounded-full text-[0.625rem] font-mono font-bold transition-all cursor-pointer flex items-center justify-center ${
                      isFlrActive
                        ? "bg-[#ECD987] text-[#111214] shadow-[0_0_12px_rgba(236,217,135,0.65)] scale-105"
                        : "bg-[#1A1C22] text-white/75 border-[1px] border-white/15 hover:border-[#ECD987]/70 hover:text-white"
                    }`}
                  >
                    {flr}
                  </button>
                );
              })}
            </div>

            {viewMode === "exterior" ? (
              <button
                type="button"
                id="enter"
                onClick={() => handleSelectExteriorTarget(selectedBlock, activeExteriorBand)}
                title={`Open ${selectedBlock} Floor ${selectedFloor} 3D Cutaway`}
                className="py-[0.26em] px-[0.5em] rounded-full bg-[#ECD987] hover:bg-white text-[#111214] text-[0.625rem] font-bold cursor-pointer whitespace-nowrap transition-colors"
              >
                Open
              </button>
            ) : viewMode === "floorplan" ? (
              <button
                type="button"
                onClick={() => setViewMode("firstPersonRoom")}
                title="Step inside 3D Walkthrough"
                className="py-[0.26em] px-[0.5em] rounded-full bg-[#ECD987] hover:bg-white text-[#111214] text-[0.625rem] font-bold cursor-pointer whitespace-nowrap transition-colors"
              >
                Walk
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSelectedRoomId("balcony")}
                title="Look out from this floor's balcony"
                className="py-[0.26em] px-[0.5em] rounded-full bg-[#ECD987] hover:bg-white text-[#111214] text-[0.625rem] font-bold cursor-pointer whitespace-nowrap transition-colors"
              >
                View
              </button>
            )}
          </div>
        )}

        {/* RIGHT-EDGE ZOOM RAIL IN FLOORPLAN ONLY */}
        {show3DEngine && viewMode === "floorplan" && floorDisplayMode === "unified" && (
          <div className="pointer-events-auto hidden sm:flex absolute right-3 sm:right-6 bottom-24 z-30 flex-col items-center gap-1 bg-[#111214]/95 p-1.5 rounded-full border-[1px] border-white/20">
            <button
              onClick={() => setZoomLevel((z) => Math.max(0.65, z - 0.14))}
              className="p-2 text-white/75 hover:text-white rounded-full cursor-pointer"
              aria-label="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setZoomLevel((z) => Math.min(1.5, z + 0.14))}
              className="p-2 text-white/75 hover:text-white rounded-full cursor-pointer"
              aria-label="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setZoomLevel(1);
                setResetTick((t) => t + 1);
              }}
              className="p-2 text-white/75 hover:text-[#ecd987] rounded-full cursor-pointer"
              aria-label="Reset 3D View"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setAutoOrbit((v) => !v)}
              className={`p-2 rounded-full cursor-pointer transition-colors ${
                autoOrbit ? "bg-[#D4B483] text-[#1F190E]" : "text-white/75 hover:text-[#ecd987]"
              }`}
              title="Toggle 3D Turntable Auto-Orbit"
              aria-label="Toggle 3D Turntable Orbit"
              aria-pressed={autoOrbit}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${autoOrbit ? "animate-spin" : ""}`} />
            </button>
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* TOP BAR HUD (ORDER 1 ON MOBILE ABOVE STAGE PHOTO)            */}
      {/* ============================================================ */}
      <div className="order-1 lg:order-none relative z-30 pt-[74px] pb-2 lg:pb-0 lg:pt-24 px-3 sm:px-8 w-[100%] max-w-[1440px] mx-auto flex flex-col lg:flex-row items-center justify-between gap-2 lg:gap-3 pointer-events-none">
        {/* Top-Left: ThinkingOds "Back" or Camera Switch + Strict Block A vs Block B */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 self-start lg:self-auto">
          {viewMode === "firstPersonRoom" ? (
            <button
              onClick={() => setViewMode("floorplan")}
              className="py-[0.5em] px-[1.15em] rounded-full bg-[#ecd987] text-[#2a2414] font-semibold text-xs flex items-center gap-1.5 cursor-pointer shadow-lg"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to {selectedBlock} Floor {selectedFloor} Plan</span>
            </button>
          ) : viewMode !== "exterior" ? (
            <button
              onClick={() => transitionToView("exterior")}
              className="py-[0.5em] px-[1.15em] rounded-full bg-[#111214]/95 border-[1px] border-white/25 hover:border-[#D4BE98] text-xs font-jost tracking-wide text-[#FFFFFF] flex items-center gap-2 cursor-pointer shadow-lg transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#D4BE98]" />
              <span>Back to tower</span>
            </button>
          ) : (
            <div className="flex flex-wrap xl:flex-nowrap items-center gap-1 p-1 rounded-full bg-[#111214]/95 border-[1px] border-white/25 whitespace-nowrap shadow-xl">
              <button
                type="button"
                onClick={() => {
                  setReelVideoActive(false);
                  setOrbitCameraFocus("tower");
                }}
                className={`py-[0.36em] px-[0.8em] rounded-full text-[11px] font-mono transition-colors cursor-pointer inline-flex items-center gap-1 ${
                  !reelVideoActive
                    ? "bg-[#FFFFFF] text-[#111214] font-bold"
                    : "text-[#E5D2AA] hover:text-white"
                }`}
              >
                <Box className="w-3 h-3" />
                <span>3D Tower</span>
              </button>
              {reelVideoAvailable && (
                <button
                  type="button"
                  onClick={() => setReelVideoActive((v) => !v)}
                  className={`py-[0.36em] px-[0.8em] rounded-full text-[11px] font-mono transition-colors cursor-pointer inline-flex items-center gap-1 ${
                    reelVideoActive
                      ? "bg-[#FFFFFF] text-[#111214] font-bold"
                      : "text-[#E5D2AA] hover:text-white"
                  }`}
                >
                  <Play className="w-3 h-3" />
                  <span>Reel Video</span>
                </button>
              )}
            </div>
          )}

          {/* Wing Divider (Block A 56 Units vs Block B 36 Units) */}
          <div className="flex items-center gap-1 p-1 rounded-full bg-[#111214]/95 border-[1px] border-white/25 shadow-xl">
            {(["Block A", "Block B"] as BlockId[]).map((blk) => (
              <button
                key={blk}
                onClick={() => handleSelectBlock(blk)}
                className={`min-h-[28px] py-[0.38em] px-[0.95em] rounded-full text-[11px] font-mono transition-colors cursor-pointer ${
                  selectedBlock === blk
                    ? blk === "Block A"
                      ? "bg-[#D9C7A3] text-[#111214] font-bold"
                      : "bg-[#94B8D8] text-[#0F1822] font-bold"
                    : "text-white/85 hover:text-white"
                }`}
              >
                {blk} ({BLOCK_CONFIG[blk].totalUnitsInBlock})
              </button>
            ))}
          </div>
        </div>

        {/* Top-Center: 3-Stage Switcher (Guaranteed Single-Row on Desktop) */}
        <div className="pointer-events-auto flex flex-wrap xl:flex-nowrap items-center justify-center gap-1 p-1 rounded-full bg-[#111214]/95 border-[1px] border-white/25 shadow-2xl whitespace-nowrap">
          <button
            onClick={() => {
              transitionToView("exterior");
            }}
            className={`min-h-[28px] py-[0.42em] px-[0.8em] rounded-full text-[10px] xl:text-[11px] font-mono uppercase tracking-[0.05em] cursor-pointer transition-colors ${
              viewMode === "exterior"
                ? "bg-[#FFFFFF] text-[#111214] font-bold"
                : "text-[#F6F3EC] hover:text-white"
            }`}
          >
            Tower (6 Floors)
          </button>

          <button
            onClick={() => transitionToView("floorplan")}
            className={`min-h-[28px] py-[0.42em] px-[0.8em] rounded-full text-[10px] xl:text-[11px] font-mono uppercase tracking-[0.05em] cursor-pointer transition-colors flex items-center gap-1 ${
              viewMode === "floorplan"
                ? "bg-[#D4B483] text-[#1F190E] font-bold"
                : "text-white/75 hover:text-white"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{selectedBlock} 3D Plan</span>
          </button>

          <button
            onClick={() => enterFirstPersonRoom(activeUnit.id, activeRoom.id, "room")}
            className={`min-h-[28px] py-[0.42em] px-[0.8em] rounded-full text-[10px] xl:text-[11px] font-mono uppercase tracking-[0.05em] cursor-pointer transition-colors flex items-center gap-1 ${
              sphereOpen && sphereSpace === "room"
                ? "bg-[#D4B483] text-[#1F190E] font-bold"
                : "text-[#DFC58E] hover:bg-white/10"
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>360° Room</span>
          </button>

          <button
            onClick={() => {
              setFloorDisplayMode("unified");
              setViewMode("firstPersonRoom");
            }}
            className={`min-h-[28px] py-[0.42em] px-[0.8em] rounded-full text-[10px] xl:text-[11px] font-mono uppercase tracking-[0.05em] cursor-pointer transition-colors flex items-center gap-1 ${
              viewMode === "firstPersonRoom"
                ? "bg-[#D4B483] text-[#1F190E] font-bold"
                : "text-[#DFC58E] hover:bg-white/10"
            }`}
            title="Fly inside unified 3D building & walk across real Shree Tower floor plan"
          >
            <Footprints className="w-3.5 h-3.5" />
            <span>Walk 3D</span>
          </button>

          <button
            onClick={() => transitionToView("cad")}
            className={`min-h-[28px] py-[0.42em] px-[0.8em] rounded-full text-[10px] xl:text-[11px] font-mono uppercase tracking-[0.05em] cursor-pointer transition-colors flex items-center gap-1 ${
              viewMode === "cad"
                ? "bg-white text-[#0c1521] font-bold"
                : "text-white/75 hover:text-white"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>2D CAD</span>
          </button>

          <button
            onClick={() => transitionToView("podium")}
            className={`py-[0.42em] px-[0.75em] rounded-full text-[10px] xl:text-[11px] font-mono uppercase tracking-[0.05em] cursor-pointer transition-colors hidden md:inline-block ${
              viewMode === "podium"
                ? "bg-[#D4B483] text-[#1F190E] font-bold"
                : "text-[#F6F3EC]/85 hover:bg-white/10 hover:text-white"
            }`}
          >
            Courtyard
          </button>

          <button
            onClick={() => transitionToView("rooftop")}
            className={`py-[0.42em] px-[0.75em] rounded-full text-[10px] xl:text-[11px] font-mono uppercase tracking-[0.05em] cursor-pointer transition-colors hidden md:inline-block ${
              viewMode === "rooftop"
                ? "bg-[#D4B483] text-[#1F190E] font-bold"
                : "text-[#F6F3EC]/85 hover:bg-white/10 hover:text-white"
            }`}
          >
            Rooftop
          </button>
        </div>

        {/* Top-Right: FT²/M² + Register Interest CTA */}
        <div className="pointer-events-auto flex items-center gap-2 self-end lg:self-auto shrink-0 whitespace-nowrap">
          <button
            onClick={() => setUnitMeasure((m) => (m === "ft2" ? "m2" : "ft2"))}
            className="py-[0.45em] px-[0.95em] rounded-full border-[1px] border-white/25 bg-[#111214]/95 text-[0.6875rem] font-mono text-white hover:border-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className={unitMeasure === "ft2" ? "font-bold text-[#ecd987]" : "opacity-50"}>FT²</span>
            <span className="mx-1 opacity-30">/</span>
            <span className={unitMeasure === "m2" ? "font-bold text-[#ecd987]" : "opacity-50"}>M²</span>
          </button>

          <button
            onClick={() =>
              onOpenModal?.(
                `${selectedBlock} / Floor ${selectedFloor} / ${activeUnit.id} - ${activeUnit.bhk} (${formatArea(
                  activeUnit.sbuaSqFt
                )})`
              )
            }
            className="py-[0.48em] px-[1.15em] rounded-full bg-white hover:bg-[#ecd987] text-[#0c1521] text-[0.75rem] font-semibold flex items-center gap-2 cursor-pointer shadow-lg transition-colors whitespace-nowrap shrink-0"
          >
            <span>Register interest</span>
          </button>
        </div>
      </div>

      {/* SLIM EXPANDABLE FLOOR & UNIT SPEC CARD (EXTERIOR ONLY — KEEPS 90%+ VIEWPORT PURE 3D) */}
      {viewMode === "exterior" && (
        <aside
          id="panel"
          className="order-3 lg:order-none relative lg:absolute mx-3 mt-1.5 lg:m-0 lg:bottom-20 lg:left-8 z-30 w-[94%] sm:w-auto lg:max-w-[360px] rounded-[16px] bg-[#11100E]/90 border-[1px] border-white/20 p-3 shadow-[0_18px_48px_rgba(0,0,0,0.65)] space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setUnitStripExpanded((v) => !v)}
              className="flex items-center gap-2 text-left cursor-pointer min-w-0"
            >
              <span
                className={`text-[0.6875rem] font-mono font-bold whitespace-nowrap ${
                  selectedBlock === "Block A" ? "text-[#D4B483]" : "text-[#94B8D8]"
                }`}
              >
                {selectedBlock} · F{activeExteriorBand.shortNum}
              </span>
              <span className="text-[0.6875rem] text-white/80 truncate">
                {floorConfigSummary.bhk2Count}× 2 BHK · {floorConfigSummary.bhk3Count}× 3 BHK
              </span>
              {unitStripExpanded ? (
                <ChevronDown className="w-3.5 h-3.5 text-white/70 shrink-0" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5 text-white/70 shrink-0" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelectExteriorTarget(selectedBlock, activeExteriorBand)}
              className={`py-[0.34em] px-[0.85em] rounded-full text-[0.6875rem] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                selectedBlock === "Block A"
                  ? "bg-[#D4B483] hover:bg-[#E8D2A6] text-[#1F190E]"
                  : "bg-[#94B8D8] hover:bg-[#B2CDE6] text-[#0F1822]"
              }`}
            >
              <span>Inspect F{activeExteriorBand.shortNum}</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {unitStripExpanded && (
            <div className="pt-2 border-t-[1px] border-white/15 space-y-1.5">
              <p className="text-[0.6875rem] font-medium text-white">{activeExteriorBand.typeLabel}</p>
              <div className="flex flex-wrap gap-1">
                {blockUnits.map((u) => {
                  const activeU = activeUnit.id === u.id;
                  const is3Bhk = u.bhk === "3 BHK";
                  return (
                    <button
                      type="button"
                      key={u.id}
                      onClick={() => {
                        setSelectedUnitId(u.id);
                        setSelectedRoomId(u.rooms[0]?.id || "living");
                      }}
                      className={`py-[0.26em] px-[0.55em] rounded-[6px] text-[0.625rem] font-mono border-[1px] transition-colors cursor-pointer ${
                        activeU
                          ? "bg-white text-[#0E231D] border-white font-bold"
                          : is3Bhk
                          ? "bg-[#8D7147]/35 text-[#F6E6C6] border-[#D4BE98]/50 hover:border-white/50"
                          : "bg-[#2F6B4F]/35 text-[#CDE7D8] border-[#2F6B4F]/60 hover:border-white/50"
                      }`}
                    >
                      {u.shortCode} ({u.bhk})
                    </button>
                  );
                })}
              </div>
              <p className="text-[0.6875rem] font-mono text-white/80 flex items-center justify-between">
                <span>
                  {activeUnit.id} · {activeUnit.bhk}
                </span>
                <span className="text-[#D4B483] font-semibold">{formatArea(activeUnit.sbuaSqFt)}</span>
              </p>
            </div>
          )}
        </aside>
      )}

      {/* ============================================================ */}
      {/* BOTTOM STAGE: RESIDENCE + ALL-ROOMS HUD & 7AM-6PM SCRUBBER   */}
      {/* ============================================================ */}
      <div className="order-4 lg:order-none relative lg:absolute mt-3 lg:mt-0 lg:bottom-4 left-0 right-0 z-30 px-3 sm:px-8 w-[100%] max-w-[1440px] mx-auto flex flex-col lg:flex-row items-center lg:items-end justify-between gap-3 lg:gap-4 pointer-events-none">
        {show3DEngine ? (
          <aside className="pointer-events-auto w-[100%] lg:max-w-[400px] rounded-2xl bg-[#11100E]/95 border-[1px] border-white/20 shadow-2xl p-3.5 sm:p-4 space-y-2.5">
            {/* Compact Mobile Floor Height Switcher inside Floorplan / Walk HUD */}
            <div className="flex sm:hidden items-center justify-between gap-1.5 pb-2 border-b-[1px] border-white/10">
              <div className="flex items-center gap-1">
                {RESIDENTIAL_LEVELS.map((flr) => (
                  <button
                    key={flr}
                    type="button"
                    onClick={() => handleFloorNumberSelect(flr)}
                    className={`w-6 h-6 rounded-full text-[0.625rem] font-mono font-bold cursor-pointer ${
                      selectedFloor === flr
                        ? "bg-[#ECD987] text-[#111214]"
                        : "bg-white/10 text-white/75"
                    }`}
                  >
                    {flr}
                  </button>
                ))}
              </div>
              <button
                onClick={() =>
                  setFloorDisplayMode((m) =>
                    m === "unified" ? "photoreal" : "unified"
                  )
                }
                className="text-[0.6875rem] font-mono text-[#D4B483] underline cursor-pointer shrink-0"
              >
                {floorDisplayMode === "unified" ? "Brochure Plate" : "Unified 3D"}
              </button>
            </div>
            {/* Unit Pill Tabs inside Active Block (A-H or I-N) */}
            <div className="flex flex-wrap gap-1 pb-2 border-b-[1px] border-white/10">
              {blockUnits.map((u) => (
                <button
                  key={u.id}
                  onClick={() => {
                    setSelectedUnitId(u.id);
                    setSelectedRoomId(u.rooms[0]?.id || "living");
                  }}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono cursor-pointer transition-colors ${
                    activeUnit.id === u.id
                      ? "bg-[#D4B483] text-[#1F190E] font-bold"
                      : "bg-white/10 text-white/75 hover:text-white"
                  }`}
                >
                  {u.shortCode} {u.bhk.replace(" ", "")}
                </button>
              ))}
            </div>

            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#D4B483] block">
                  {activeUnit.block} / FLOOR 0{selectedFloor} / {formatArea(activeUnit.sbuaSqFt)}
                </span>
                <h2 className="font-serif text-xl font-medium text-white leading-tight">
                  {activeUnit.id} ({activeUnit.bhk}), {activeRoom.name}
                </h2>
              </div>

              {activeRoom.referencePhotoSrc && (
                <button
                  onClick={() =>
                    setRefPhotoModal({
                      src: activeRoom.referencePhotoSrc!,
                      title: `${activeUnit.id}, ${activeRoom.name} Project Render`,
                    })
                  }
                  className="shrink-0 py-[0.35em] px-[0.75em] rounded-md bg-white/10 hover:bg-white/20 border-[1px] border-white/20 text-[10px] font-mono text-[#D4B483] flex items-center gap-1 cursor-pointer"
                  title="Inspect original project photo"
                >
                  <Eye className="w-3 h-3" />
                  <span>Brochure</span>
                </button>
              )}
            </div>

            {/* EVERY ROOM IN THIS UNIT (INCLUDING HALL, DINING, PUJA, KITCHEN, ALL BEDROOMS, BATHROOMS, BALCONY) */}
            <div className="space-y-1">
              <span className="text-[9px] font-mono uppercase tracking-wider text-white/60 block">
                Select Any Room in {activeUnit.id} (Hover Highlights, Click Walks Inside 3D)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {activeUnit.rooms.map((rm) => {
                  const isActiveRm = activeRoom.id === rm.id;
                  return (
                    <button
                      key={rm.id}
                      onMouseEnter={() => setHoveredRoomInfo({ unit: activeUnit, room: rm })}
                      onMouseLeave={() => setHoveredRoomInfo(null)}
                      onClick={() => {
                        setSelectedRoomId(rm.id);
                        setFloorDisplayMode("unified");
                        setViewMode("firstPersonRoom");
                        if (typeof window !== "undefined" && window.innerWidth < 1024 && window.scrollY > 40) {
                          stageRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }
                      }}
                      className={`py-[0.35em] px-[0.7em] rounded-md text-[10px] font-mono transition-colors cursor-pointer border-[1px] ${
                        isActiveRm
                          ? "bg-[#D4B483] text-[#1F190E] border-white font-bold shadow"
                          : "bg-white/[0.06] text-white/85 border-white/15 hover:border-[#D4B483]"
                      }`}
                      title={`${rm.name} (${rm.dimensionsM}) - Click to walk inside`}
                    >
                      {rm.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1 pr-14 lg:pr-0">
              <button
                onClick={() => {
                  setFloorDisplayMode("unified");
                  setViewMode((m) => (m === "firstPersonRoom" ? "floorplan" : "firstPersonRoom"));
                }}
                className="flex-1 min-w-0 btn-bronze text-[11px] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Footprints className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {viewMode === "firstPersonRoom" ? (
                    <>
                      <span className="sm:hidden">3D Plan</span>
                      <span className="hidden sm:inline">3D Floorplan</span>
                    </>
                  ) : (
                    <>
                      <span className="sm:hidden">Walk 3D</span>
                      <span className="hidden sm:inline">Walk Inside 3D</span>
                    </>
                  )}
                </span>
              </button>
              <button
                onClick={() => enterFirstPersonRoom(activeUnit.id, activeRoom.id, "room")}
                className="btn-outline-obsidian text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>360°</span>
              </button>
              <button
                onClick={() =>
                  onOpenModal?.(
                    `${activeUnit.block} / Floor ${selectedFloor} / ${activeUnit.id} - ${activeUnit.bhk} (${formatArea(
                      activeUnit.sbuaSqFt
                    )})`
                  )
                }
                className="btn-outline-obsidian text-[11px] cursor-pointer"
              >
                Enquire
              </button>
            </div>
          </aside>
        ) : viewMode === "exterior" ? (
          <div className="hidden lg:block" />
        ) : (
          <div className="pointer-events-none hidden lg:block max-w-md space-y-1 px-4 py-2.5 rounded-xl bg-[#111214]/95 border-[1px] border-white/20 shadow-xl">
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#E5D2AA] block">
              Rashi Real Estate, Odalbakra, Guwahati
            </span>
            <h2 className="font-serif font-normal text-2xl xl:text-3xl text-[#FFFFFF] leading-tight">
              Shree Tower (2 Towers, 92 Units)
            </h2>
            <p className="text-xs text-[rgba(245,241,234,0.92)]">
              Block A (56 Flats) &amp; Block B (36 Flats), 6 Floors + Stilt Parking, {reraRegistration}
            </p>
          </div>
        )}

        {/* UNIFIED 7:00 AM -> 12:00 PM -> 6:00 PM SOLAR LIGHTING SCRUBBER (ALL ROOMS + EXTERIOR) */}
        <div className="pointer-events-auto relative flex items-center gap-2.5 px-3.5 sm:px-4 pt-6 pb-2.5 rounded-full bg-[#11100E]/95 border-[1px] border-white/20 shadow-xl w-[100%] max-w-xs sm:max-w-md lg:mr-20">
          <button
            type="button"
            onClick={() => setSunRatio(0)}
            className={`min-h-[28px] text-[0.625rem] font-mono px-2.5 py-1 rounded-full border-[1px] cursor-pointer shrink-0 transition-colors ${
              sunRatio < 0.25
                ? "bg-[#ECD987] text-[#111214] border-[#ECD987] font-bold"
                : "border-white/20 text-amber-300 hover:border-amber-300"
            }`}
            title="7:00 AM Morning Sunbeams"
            aria-label="7:00 AM Morning Light"
          >
            7 AM
          </button>

          <div className="relative flex-1 flex flex-col gap-1">
            <span
              style={{ left: `${Math.max(14, Math.min(86, sunRatio * 100))}%` }}
              className="pointer-events-none absolute -top-5 -translate-x-1/2 px-2 py-[1px] rounded-full bg-[#FFFFFF] text-[#111214] font-mono font-bold text-[10px] leading-tight shadow-md whitespace-nowrap"
            >
              {solarStudy.clockLabel} · {solarStudy.altitudeDeg}° {solarStudy.compassLabel}
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={sunRatio}
              onChange={(e) => setSunRatio(parseFloat(e.target.value))}
              aria-label="Slide time of day from 7:00 AM morning to 6:00 PM evening dusk"
              className="w-[100%] tower-floor-slider"
            />
            <span className="text-[9px] font-mono text-white/85 text-center flex items-center justify-center gap-1 truncate">
              <Sparkles className="w-2.5 h-2.5 text-[#ecd987] shrink-0" />
              <span>{solarStudy.shadeSummary} · {solarStudy.kelvin}K</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setSunRatio(0.45)}
            className={`min-h-[28px] text-[0.625rem] font-mono px-2.5 py-1 rounded-full border-[1px] cursor-pointer shrink-0 transition-colors ${
              sunRatio >= 0.35 && sunRatio <= 0.58
                ? "bg-[#ECD987] text-[#111214] border-[#ECD987] font-bold"
                : "border-white/20 text-white/80 hover:border-white"
            }`}
            title="12:00 PM Noon Daylight"
            aria-label="12:00 PM Noon Light"
          >
            12 PM
          </button>

          <button
            type="button"
            onClick={() => setSunRatio(1)}
            className={`min-h-[28px] text-[0.625rem] font-mono px-2.5 py-1 rounded-full border-[1px] cursor-pointer shrink-0 transition-colors ${
              sunRatio >= 0.85
                ? "bg-[#ECD987] text-[#111214] border-[#ECD987] font-bold"
                : "border-white/20 text-amber-200 hover:border-amber-200"
            }`}
            title="6:00 PM Dusk & Warm Lamps"
            aria-label="6:00 PM Dusk Light"
          >
            6 PM
          </button>
        </div>
      </div>

      {/* REAL PHOTO 360° SPHERE MODAL STAGE */}
      <PhotoSphere360Modal
        isOpen={sphereOpen}
        activeUnit={activeUnit}
        activeRoom={activeRoom}
        activeFloor={selectedFloor}
        spaceMode={sphereSpace}
        initialEveningTone={sunRatio >= 0.5}
        onClose={() => setSphereOpen(false)}
        onSelectRoom={(rmId) => {
          setSphereSpace("room");
          setSelectedRoomId(rmId);
        }}
        onSwitchSpace={(sp) => setSphereSpace(sp)}
        onEnquire={(label) => {
          setSphereOpen(false);
          onOpenModal?.(label);
        }}
      />

      {/* ORIGINAL BROCHURE PHOTO PEEK PORTAL */}
      {refPhotoModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={refPhotoModal.title}
            className="fixed inset-0 z-[150] bg-black/90 flex items-center justify-center p-4"
            onClick={() => setRefPhotoModal(null)}
          >
            <div
              className="relative w-[100%] max-w-4xl bg-[#090d14] border-[1px] border-white/20 rounded-2xl p-4 sm:p-6 space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-[#ecd987]">{refPhotoModal.title}</span>
                <button
                  onClick={() => setRefPhotoModal(null)}
                  className="p-2 rounded-full bg-white/10 hover:bg-white text-white hover:text-[#0c1521] cursor-pointer"
                  aria-label="Close reference photo"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="relative w-[100%] h-[65vh] bg-black rounded-xl overflow-hidden">
                <img
                  src={refPhotoModal.src}
                  alt={refPhotoModal.title}
                  loading="lazy"
                  decoding="async"
                  className="w-[100%] h-[100%] object-contain"
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
