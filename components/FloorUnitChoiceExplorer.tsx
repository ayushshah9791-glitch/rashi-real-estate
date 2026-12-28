"use client";

import React, { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { SHREE_TOWER_UNITS, BLOCK_CONFIG, BlockId } from "@/lib/shreeTower3DData";
import { useSiteData } from "@/components/SiteDataProvider";
import { COMPARE_OPEN_EVENT, useUnitShortlist } from "@/lib/shortlist-store";
import EditorialReveal from "@/components/ui/EditorialReveal";
import MagneticButton from "@/components/ui/MagneticButton";
import {
  Maximize2,
  Download,
  Calendar,
  Eye,
  X,
  ArrowRight,
  Sofa,
  BedDouble,
  Utensils,
  Bath,
  Trees,
  DoorOpen,
  CheckCircle2,
  Clock,
  Lock,
  BookmarkCheck,
  Scale,
} from "lucide-react";

function getRoomIcon(roomName: string) {
  const n = roomName.toLowerCase();
  if (n.includes("living") || n.includes("hall") || n.includes("dining")) {
    return <Sofa className="w-3.5 h-3.5 text-[#8D7147] shrink-0" />;
  }
  if (n.includes("bed") || n.includes("master")) {
    return <BedDouble className="w-3.5 h-3.5 text-[#8D7147] shrink-0" />;
  }
  if (n.includes("kitchen")) {
    return <Utensils className="w-3.5 h-3.5 text-[#8D7147] shrink-0" />;
  }
  if (n.includes("bath") || n.includes("toilet") || n.includes("wc")) {
    return <Bath className="w-3.5 h-3.5 text-[#8D7147] shrink-0" />;
  }
  if (n.includes("balcony") || n.includes("sit")) {
    return <Trees className="w-3.5 h-3.5 text-[#8D7147] shrink-0" />;
  }
  return <DoorOpen className="w-3.5 h-3.5 text-[#8D7147] shrink-0" />;
}

interface FloorUnitChoiceExplorerProps {
  onEnquireUnit?: (unitIdentifier: string) => void;
  showFullCatalog?: boolean;
}

export default function FloorUnitChoiceExplorer({
  onEnquireUnit,
  showFullCatalog = true,
}: FloorUnitChoiceExplorerProps) {
  const [selectedBlock, setSelectedBlock] = useState<BlockId>("Block A");
  const [planViewMode, setPlanViewMode] = useState<"3d" | "2d">("3d");
  const [unitFilter, setUnitFilter] = useState<"all" | "2bhk" | "3bhk">("all");
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  useEffect(() => {
    if (!lightboxImage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxImage(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxImage]);

  const ctx = useSiteData();
  const { shortlistedIds, toggleUnit } = useUnitShortlist();
  const blockConfig = BLOCK_CONFIG[selectedBlock];
  const activePlanImg =
    planViewMode === "3d" ? blockConfig.plan3DSrc : blockConfig.plan2DSrc;

  const filteredUnits = useMemo(() => {
    const cmsUnitsMap = new Map(
      (ctx?.cms.units || []).map((u) => [u.id, u] as const)
    );
    const byBlock = SHREE_TOWER_UNITS.filter((u) => u.block === selectedBlock).map((u) => {
      const ov = cmsUnitsMap.get(u.id);
      return {
        ...u,
        tag: ov?.tag || u.tag,
        description: ov?.description || u.description,
        availability: ov?.availability || ("Available" as const),
      };
    });
    const byBhk = byBlock.filter((u) => {
      if (unitFilter === "all") return true;
      if (unitFilter === "2bhk") return u.bhk === "2 BHK";
      return u.bhk === "3 BHK";
    });
    return showFullCatalog ? byBhk : byBhk.slice(0, 4);
  }, [selectedBlock, unitFilter, showFullCatalog, ctx?.cms.units]);

  return (
    <div className="space-y-12 text-[#111214]">
      {/* 1. Architectural Drawing & Wing Switcher */}
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b-[1px] border-[#111214]/12 pb-6">
          <div className="space-y-2">
            <EditorialReveal variant="clip">
              <span className="text-[0.75rem] font-mono uppercase tracking-[0.2em] text-[#8D7147] block">
                Floor Plans · {selectedBlock}
              </span>
            </EditorialReveal>
            <EditorialReveal variant="clip" delay={0.08}>
              <h2 className="font-sans font-light text-[2rem] sm:text-[3rem] tracking-[-0.025em] text-[#111214] leading-[1.08]">
                Dual-Wing{" "}
                <span className="font-serif italic text-[#8D7147]">Spatial Layouts</span>
              </h2>
            </EditorialReveal>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Block Wing Switcher */}
            <div className="flex bg-[#FFFFFF] p-1 rounded-full border-[1px] border-[#111214]/12">
              {(["Block A", "Block B"] as BlockId[]).map((blk) => (
                <button
                  key={blk}
                  type="button"
                  onClick={() => setSelectedBlock(blk)}
                  className={`py-[0.5em] px-[1.2em] rounded-full text-[0.75rem] font-mono font-semibold transition-colors cursor-pointer ${
                    selectedBlock === blk
                      ? "bg-[#111214] text-[#F6F3EC] shadow-[0_2px_8px_rgba(17,18,20,0.18)]"
                      : "text-[#5A5D64] hover:text-[#111214]"
                  }`}
                >
                  {blk}
                </button>
              ))}
            </div>

            {/* 3D Isometric vs 2D Measured Plan Switcher */}
            <div className="flex bg-[#FFFFFF] p-1 rounded-full border-[1px] border-[#111214]/12">
              {(
                [
                  { id: "3d", label: "3D Isometric" },
                  { id: "2d", label: "2D Measurements" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPlanViewMode(m.id)}
                  className={`py-[0.5em] px-[1.2em] rounded-full text-[0.75rem] font-mono font-semibold transition-colors cursor-pointer ${
                    planViewMode === m.id
                      ? "bg-[#D4BE98] text-[#111214] shadow-[0_2px_8px_rgba(181,148,97,0.28)]"
                      : "text-[#5A5D64] hover:text-[#111214]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* High-Contrast Architectural Framing */}
        <div className="relative rounded-[20px] sm:rounded-[24px] overflow-hidden bg-[#111214] border-[1px] border-[#111214]/15 shadow-[0_18px_48px_rgba(17,18,20,0.14)] group">
          <div className="relative w-[100%] h-[240px] sm:h-[440px] lg:h-[520px] bg-[#111214]">
            <Image
              src={activePlanImg}
              alt={`${selectedBlock} ${planViewMode.toUpperCase()} Floor Plan`}
              fill
              decoding="async"
              sizes="(max-width: 768px) 95vw, 80vw"
              className="object-contain p-5 sm:p-8 group-hover:scale-[1.01] transition-transform duration-500 cursor-zoom-in"
              onClick={() => setLightboxImage(activePlanImg)}
            />
          </div>

          <div className="sm:absolute sm:top-4 sm:left-4 px-4 py-2 sm:rounded-[14px] bg-[#111214]/90 border-t-[1px] sm:border-[1px] border-[#D4BE98]/35">
            <span className="text-[0.6875rem] font-mono text-[#D4BE98] block">
              {selectedBlock} /{" "}
              {planViewMode === "3d" ? "3D Isometric Layout" : "Real-Metre Dimensions"}
            </span>
            <span className="text-[0.8125rem] font-medium text-[#F6F3EC] block mt-0.5">
              {blockConfig.subtitle}
            </span>
          </div>

          <div className="absolute top-4 right-4 flex flex-wrap items-center gap-2">
            <a
              href={`/api/brochure?block=${encodeURIComponent(selectedBlock)}`}
              className="py-[0.55em] px-[1.15em] rounded-full bg-[#D4BE98] hover:bg-[#FFFFFF] text-[#111214] text-[0.75rem] font-mono font-semibold inline-flex items-center gap-1.5 transition-colors shadow-md"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Dossier</span>
            </a>

            <a
              href={activePlanImg}
              download={`Shree-Tower-${selectedBlock.replace(" ", "-")}-${planViewMode}.webp`}
              className="py-[0.55em] px-[1.15em] rounded-full bg-[#111214]/90 hover:bg-[#111214] border-[1px] border-[#D4BE98]/40 text-[#F6F3EC] text-[0.75rem] font-mono inline-flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#D4BE98]" />
              <span className="hidden sm:inline">Download Plan</span>
            </a>

            <button
              onClick={() => setLightboxImage(activePlanImg)}
              className="p-2.5 rounded-full bg-[#111214]/90 hover:bg-[#D4BE98] text-[#F6F3EC] hover:text-[#111214] border-[1px] border-[#F6F3EC]/25 transition-colors cursor-pointer"
              aria-label="Inspect Floor Plan Fullscreen"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 2. Measured Unit Specification Cards */}
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b-[1px] border-[#111214]/12 pb-5">
          <div>
            <span className="text-[0.75rem] font-mono uppercase tracking-[0.18em] text-[#8D7147] block mb-1">
              Apartment Specifications ({selectedBlock})
            </span>
            <h3 className="font-serif text-[1.75rem] sm:text-[2.25rem] font-normal text-[#111214]">
              Select a Residence Unit
            </h3>
          </div>

          <div className="flex bg-[#FFFFFF] p-1 rounded-full border-[1px] border-[#111214]/12 shrink-0">
            {(
              [
                { id: "all", label: "All Units" },
                { id: "2bhk", label: "2 BHK" },
                { id: "3bhk", label: "3 BHK" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setUnitFilter(tab.id)}
                className={`relative py-[0.45em] px-[1.15em] rounded-full text-[0.75rem] font-mono font-semibold transition-colors cursor-pointer ${
                  unitFilter === tab.id
                    ? "bg-[#111214] text-[#F6F3EC] shadow-[0_2px_8px_rgba(17,18,20,0.16)]"
                    : "text-[#5A5D64] hover:text-[#111214]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-2 gap-4 sm:gap-6">
            {filteredUnits.map((unit) => {
              const unitIdentifier = `${unit.block} / ${unit.id} - ${unit.bhk} (${unit.sbuaSqFt.toLocaleString()} Sq. Ft.)`;
              return (
                <div
                  key={unit.id}
                  className="bg-[#FFFFFF] border-[1px] border-[#111214]/10 rounded-[20px] sm:rounded-[24px] p-4 sm:p-7 flex flex-col justify-between hover:border-[#B59461] transition-all duration-300 hover:-translate-y-1 shadow-[0_12px_32px_rgba(17,18,20,0.06)] group"
                >
                  <div className="space-y-5">
                    <div className="flex items-start justify-between border-b-[1px] border-[#111214]/10 pb-4">
                      <div>
                        <span className="text-[0.6875rem] font-mono text-[#8D7147] block">
                          {unit.block} ({unit.tag})
                        </span>
                        <h4 className="font-serif text-[1.5rem] sm:text-[1.75rem] font-normal text-[#111214] mt-0.5 leading-tight">
                          {unit.id}
                        </h4>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 py-[0.28em] px-[0.75em] rounded-full text-[0.6875rem] font-mono font-medium border-[1px] ${
                            unit.availability === "Reserved"
                              ? "bg-[#111214]/5 text-[#5A5D64] border-[#111214]/15"
                              : unit.availability === "Limited"
                                ? "bg-[#F6F3EC] text-[#6E542B] border-[#B59461]/45"
                                : "bg-[#FBFBFD] text-[#111214] border-[#111214]/20"
                          }`}
                        >
                          {unit.availability === "Reserved" ? (
                            <Lock className="w-3 h-3 text-[#5A5D64]" />
                          ) : unit.availability === "Limited" ? (
                            <Clock className="w-3 h-3 text-[#8D7147]" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3 text-[#8D7147]" />
                          )}
                          <span>{unit.availability}</span>
                        </span>
                        <span className="py-[0.35em] px-[0.95em] rounded-full bg-[#111214] text-[#D4BE98] text-[0.75rem] font-mono font-semibold">
                          {unit.bhk}
                        </span>
                      </div>
                    </div>

                    {/* Key Metrics */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-[14px] bg-[#F5F5F7] border-[1px] border-[#1D1D1F]/8">
                        <span className="text-[0.6875rem] font-mono uppercase text-[#6E6E73] block">
                          Super Built-Up Area
                        </span>
                        <span className="font-serif text-[1.25rem] font-normal text-[#1D1D1F] block mt-0.5 tabular-nums">
                          {unit.sbuaSqFt.toLocaleString()} Sq. Ft.
                        </span>
                      </div>

                      <div className="p-3.5 rounded-[14px] bg-[#F5F5F7] border-[1px] border-[#1D1D1F]/8">
                        <span className="text-[0.6875rem] font-mono uppercase text-[#6E6E73] block">
                          Vastu Orientation
                        </span>
                        <span className="text-[0.8125rem] font-semibold text-[#1D1D1F] block mt-1.5">
                          {unit.facing}
                        </span>
                      </div>
                    </div>

                    <p className="text-[0.8125rem] text-[#4A5A54] leading-relaxed">
                      {unit.description}
                    </p>

                    {/* Exact Metric Rooms Chips */}
                    <div className="space-y-2">
                      <span className="text-[0.6875rem] font-mono uppercase tracking-[0.12em] text-[#A67C52] block">
                        Room Measurements
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {unit.rooms.map((rm) => (
                          <span
                            key={rm.name}
                            className="px-2.5 py-1 rounded-[8px] bg-[#F7F5F0] border-[1px] border-[#101E19]/10 text-[0.75rem] font-mono text-[#101E19] flex items-center gap-1.5"
                          >
                            {getRoomIcon(rm.name)}
                            <span>{rm.name}:</span>
                            <span className="text-[#A67C52] font-semibold">{rm.dimensionsM}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="pt-5 mt-5 border-t-[1px] border-[#101E19]/10 flex flex-col sm:flex-row items-center gap-3">
                    <MagneticButton
                      onClick={() => onEnquireUnit?.(unitIdentifier)}
                      variant="obsidian"
                      className="w-[100%] sm:w-1/2 text-[0.75rem] uppercase tracking-[0.06em]"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[#D4B483]" />
                      <span>Enquire Unit</span>
                    </MagneticButton>

                    <button
                      onClick={() => setLightboxImage(unit.plan3DSrc)}
                      className="w-[100%] sm:w-1/2 btn-outline-editorial text-[0.75rem] uppercase tracking-[0.06em] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#A67C52]" />
                      <span>Inspect Layout</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleUnit(unit.id)}
                      aria-pressed={shortlistedIds.includes(unit.id)}
                      className={`w-[100%] sm:w-auto py-[0.65em] px-[1em] rounded-full border-[1px] text-[0.75rem] uppercase tracking-[0.06em] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                        shortlistedIds.includes(unit.id)
                          ? "bg-[#111214] text-[#D4BE98] border-[#111214]"
                          : "border-[#101E19]/20 text-[#101E19] hover:border-[#8D7147]"
                      }`}
                    >
                      <BookmarkCheck className="w-3.5 h-3.5" />
                      <span>{shortlistedIds.includes(unit.id) ? "Saved" : "Compare"}</span>
                    </button>
                  </div>
                </div>
              );
            })}
        </div>

        {!showFullCatalog ? (
          <div className="pt-4 flex flex-wrap justify-center gap-3">
            <Link
              href="/shree-tower"
              className="btn-outline-editorial text-[0.75rem] uppercase tracking-[0.08em] inline-flex items-center gap-2"
            >
              <span>Inspect All Units &amp; Interactive Floor Configurator</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#A67C52]" />
            </Link>
            <Link
              href="/emi-calculator"
              className="btn-emerald-rect text-[0.75rem] uppercase tracking-[0.08em] inline-flex items-center gap-2"
            >
              <span>Estimate Home Loan EMI</span>
            </Link>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent(COMPARE_OPEN_EVENT))}
              className="btn-outline-editorial text-[0.75rem] uppercase tracking-[0.08em] inline-flex items-center gap-2 cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5 text-[#A67C52]" />
              <span>Compare Units</span>
            </button>
          </div>
        ) : (
          <p className="text-[0.75rem] text-[#5A5D64] bg-[#FFFFFF] border-[1px] border-[#111214]/10 rounded-[14px] px-4 py-3 leading-relaxed">
            <strong>RERA Area Disclosure:</strong> Measurements above show Super Built-Up Area (SBUA) paired with interior metric room dimensions. Statutory <strong>RERA Carpet Area</strong> sheets are available upon request at our Arindam Building office (RERAA KM 183 of 2023-2024).{" "}
            <Link href="/emi-calculator" className="text-[#8D7147] underline underline-offset-2 font-medium">
              Calculate Indicative EMI →
            </Link>
          </p>
        )}
      </div>

      {/* Lightbox Modal (portaled at z-[150] above Navbar stacking context) */}
      {lightboxImage &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Shree Tower Floorplan Enlarged View"
            className="fixed inset-0 z-[150] bg-[#0B0B0D]/95 lg:backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
            onClick={() => setLightboxImage(null)}
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="fixed top-5 right-5 z-[160] text-[#FFFFFF] bg-[#161618] hover:bg-[#8D7147] hover:text-[#0B0B0D] p-2.5 rounded-full border-[1px] border-white/25 transition-colors cursor-pointer"
              aria-label="Close Preview"
            >
              <X className="w-6 h-6" />
            </button>
            <div
              className="relative max-w-6xl max-h-[88vh] w-[100%] h-[82vh] bg-[#0B0B0D] rounded-[22px] p-4 border-[1px] border-[#D4BE98]/30"
              onClick={(e) => e.stopPropagation()}
            >
              <Image
                src={lightboxImage}
                alt="Shree Tower Floorplan Enlarged View"
                fill
                className="object-contain"
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
