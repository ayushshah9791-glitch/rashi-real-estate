"use client";

import React, { useState, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { SHREE_TOWER_UNITS, BLOCK_CONFIG, BlockId } from "@/lib/shreeTower3DData";
import EditorialReveal from "@/components/ui/EditorialReveal";
import MagneticButton from "@/components/ui/MagneticButton";
import { Maximize2, Download, Calendar, Eye, X, ArrowRight } from "lucide-react";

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

  const blockConfig = BLOCK_CONFIG[selectedBlock];
  const activePlanImg =
    planViewMode === "3d" ? blockConfig.plan3DSrc : blockConfig.plan2DSrc;

  const filteredUnits = useMemo(() => {
    const byBlock = SHREE_TOWER_UNITS.filter((u) => u.block === selectedBlock);
    const byBhk = byBlock.filter((u) => {
      if (unitFilter === "all") return true;
      if (unitFilter === "2bhk") return u.bhk === "2 BHK";
      return u.bhk === "3 BHK";
    });
    return showFullCatalog ? byBhk : byBhk.slice(0, 4);
  }, [selectedBlock, unitFilter, showFullCatalog]);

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
                  onClick={() => setSelectedBlock(blk)}
                  className={`relative py-[0.5em] px-[1.2em] rounded-full text-[0.75rem] font-mono font-semibold transition-colors cursor-pointer ${
                    selectedBlock === blk
                      ? "text-[#F6F3EC]"
                      : "text-[#5A5D64] hover:text-[#111214]"
                  }`}
                >
                  {selectedBlock === blk && (
                    <motion.span
                      layoutId="explorer-block-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-[#111214] shadow-[0_2px_8px_rgba(17,18,20,0.18)]"
                    />
                  )}
                  <span className="relative z-10">{blk}</span>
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
                  onClick={() => setPlanViewMode(m.id)}
                  className={`relative py-[0.5em] px-[1.2em] rounded-full text-[0.75rem] font-mono font-semibold transition-colors cursor-pointer ${
                    planViewMode === m.id
                      ? "text-[#111214]"
                      : "text-[#5A5D64] hover:text-[#111214]"
                  }`}
                >
                  {planViewMode === m.id && (
                    <motion.span
                      layoutId="explorer-mode-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-[#D4BE98] shadow-[0_2px_8px_rgba(181,148,97,0.28)]"
                    />
                  )}
                  <span className="relative z-10">{m.label}</span>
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
                    ? "text-[#F6F3EC]"
                    : "text-[#5A5D64] hover:text-[#111214]"
                }`}
              >
                {unitFilter === tab.id && (
                  <motion.span
                    layoutId="explorer-bhk-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-[#111214] shadow-[0_2px_8px_rgba(17,18,20,0.16)]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-2 gap-4 sm:gap-6">
          <AnimatePresence mode="popLayout">
            {filteredUnits.map((unit) => {
              const unitIdentifier = `${unit.block} / ${unit.id} - ${unit.bhk} (${unit.sbuaSqFt.toLocaleString()} Sq. Ft.)`;
              return (
                <motion.div
                  key={unit.id}
                  layout
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.25 }}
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
                      <span className="py-[0.35em] px-[0.95em] rounded-full bg-[#111214] text-[#D4BE98] text-[0.75rem] font-mono font-semibold">
                        {unit.bhk}
                      </span>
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
                            className="px-2.5 py-1 rounded-md bg-[#F7F5F0] border-[1px] border-[#101E19]/10 text-[0.75rem] font-mono text-[#101E19] flex items-center gap-1.5"
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: rm.color }}
                            />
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
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        {!showFullCatalog && (
          <div className="pt-4 flex justify-center">
            <Link
              href="/shree-tower"
              className="btn-outline-editorial text-[0.75rem] uppercase tracking-[0.08em] inline-flex items-center gap-2"
            >
              <span>Inspect All Units &amp; Interactive Floor Configurator</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#A67C52]" />
            </Link>
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-[#0B0B0D]/95 lg:backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
          onClick={() => setLightboxImage(null)}
        >
          <button
            onClick={() => setLightboxImage(null)}
            className="absolute top-5 right-5 text-[#F5F5F7]/80 hover:text-white p-2.5 rounded-full bg-white/10 hover:bg-[#8D7147] hover:text-[#0B0B0D] transition-colors cursor-pointer"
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
        </div>
      )}
    </div>
  );
}
