"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { SHREE_TOWER_UNITS } from "@/lib/shreeTower3DData";
import { useSiteData } from "@/components/SiteDataProvider";
import {
  COMPARE_OPEN_EVENT,
  useUnitShortlist,
} from "@/lib/shortlist-store";
import {
  ArrowRight,
  BookmarkCheck,
  Building2,
  Calculator,
  Scale,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";

function computeMonthlyEmi(principal: number, annualRatePct: number, years: number) {
  const r = annualRatePct / 12 / 100;
  const n = Math.max(1, years) * 12;
  if (r <= 0) return Math.round(principal / n);
  const f = Math.pow(1 + r, n);
  return Math.round((principal * r * f) / (f - 1));
}

export default function ShortlistCompareDrawer({
  onOpenScheduleModal,
}: {
  onOpenScheduleModal?: () => void;
}) {
  const ctx = useSiteData();
  const { shortlistedIds, toggleUnit, clearAll } = useUnitShortlist();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const onOpenCompare = () => setOpen(true);
    window.addEventListener(COMPARE_OPEN_EVENT, onOpenCompare);
    return () => window.removeEventListener(COMPARE_OPEN_EVENT, onOpenCompare);
  }, []);

  const blockAUnits = SHREE_TOWER_UNITS.filter((u) => u.block === "Block A");
  const blockBUnits = SHREE_TOWER_UNITS.filter((u) => u.block === "Block B");
  const pickerUnits = [...blockAUnits.slice(0, 3), ...blockBUnits.slice(0, 3)];

  const units =
    shortlistedIds.length > 0
      ? SHREE_TOWER_UNITS.filter((u) => shortlistedIds.includes(u.id))
      : [blockAUnits[0], blockBUnits[0], blockBUnits[1] || blockAUnits[1]].filter(Boolean);

  const ratePerSqFt = ctx?.cms.emiConfig?.defaultRatePerSqFt ?? 4800;
  const interestRate = ctx?.cms.emiConfig?.defaultInterestRate ?? 8.65;
  const tenureYears = ctx?.cms.emiConfig?.defaultTenureYears ?? 20;
  const downPct = ctx?.cms.emiConfig?.defaultDownPaymentPct ?? 20;

  return (
    <>
      {shortlistedIds.length > 0 && !open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Saved Apartments Side-by-Side Comparison"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[140] rounded-full bg-[#111214] text-[#F6F3EC] border-[1px] border-[#D4BE98]/60 shadow-[0_12px_32px_rgba(0,0,0,0.4)] py-[0.55em] px-[1.15em] inline-flex items-center gap-2 text-[0.75rem] font-medium hover:border-[#D4BE98] transition-all cursor-pointer"
        >
          <Scale className="w-3.5 h-3.5 text-[#D4BE98]" />
          <span>Compare Shortlist ({shortlistedIds.length})</span>
        </button>
      )}

      {mounted &&
        open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Shree Tower Side-by-Side Unit Comparison"
            className="fixed inset-0 z-[150] bg-[#0B0B0D]/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          >
            <div className="w-[100%] max-w-5xl rounded-[24px] bg-[#FAF8F5] text-[#111214] border-[1px] border-[#D4BE98]/50 shadow-[0_28px_80px_rgba(0,0,0,0.5)] overflow-hidden my-auto">
              <div className="px-5 py-4 bg-[#111214] text-[#F6F3EC] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Scale className="w-4 h-4 text-[#D4BE98] shrink-0" />
                  <div>
                    <h2 className="font-serif text-[1.25rem] leading-tight">
                      Side-by-Side Residence Comparison
                    </h2>
                    <p className="text-[0.6875rem] font-mono text-[#D4BE98]">
                      Block A &amp; Block B Verified RERA SBUA · Offline Shortlist Synced
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close unit comparison"
                  className="w-8 h-8 rounded-full border-[1px] border-[#FFFFFF]/20 flex items-center justify-center text-[#FFFFFF] hover:border-[#D4BE98] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 sm:p-6 space-y-5 max-h-[78dvh] overflow-y-auto">
                {/* Quick Toggle Strip to Add/Remove Units */}
                <div className="flex flex-wrap items-center gap-2 pb-3 border-b-[1px] border-[#111214]/10">
                  <span className="text-[0.6875rem] font-mono uppercase tracking-[0.12em] text-[#6E542B] mr-1">
                    Pick Units (Max 4):
                  </span>
                  {pickerUnits.map((u) => {
                    const active = shortlistedIds.includes(u.id);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => toggleUnit(u.id)}
                        className={`py-[0.35em] px-[0.8em] rounded-full text-[0.75rem] border-[1px] transition-colors cursor-pointer inline-flex items-center gap-1 ${
                          active
                            ? "bg-[#111214] text-[#D4BE98] border-[#111214]"
                            : "bg-[#FFFFFF] text-[#111214] border-[#111214]/15 hover:border-[#6E542B]"
                        }`}
                      >
                        <BookmarkCheck className="w-3 h-3" />
                        <span>
                          {u.block} · {u.bhk} ({u.sbuaSqFt})
                        </span>
                      </button>
                    );
                  })}
                  {shortlistedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={clearAll}
                      className="py-[0.35em] px-[0.75em] rounded-full text-[0.75rem] text-[#8B2E2E] border-[1px] border-[#8B2E2E]/25 hover:bg-[#8B2E2E]/10 inline-flex items-center gap-1 cursor-pointer ml-auto"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Clear</span>
                    </button>
                  )}
                </div>

                {/* Comparison Matrix Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {units.map((u) => {
                    const estTotal = u.sbuaSqFt * ratePerSqFt;
                    const loanPrincipal = Math.round(estTotal * (1 - downPct / 100));
                    const estEmi = computeMonthlyEmi(loanPrincipal, interestRate, tenureYears);
                    const openFloors = Object.values(
                      ctx?.cms.floorAvailability?.[u.block] || {}
                    ).filter((s) => s !== "Reserved").length;

                    return (
                      <div
                        key={u.id}
                        className="rounded-[18px] bg-[#FFFFFF] border-[1px] border-[#111214]/15 p-4 flex flex-col justify-between gap-4 shadow-[0_8px_24px_rgba(17,18,20,0.05)]"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="text-[0.6875rem] font-mono uppercase tracking-[0.12em] text-[#6E542B]">
                                {u.block} · {u.shortCode}
                              </span>
                              <h3 className="font-serif text-[1.25rem] font-medium text-[#111214]">
                                {u.bhk} Residence
                              </h3>
                            </div>
                            <span className="text-[0.6875rem] font-mono bg-[#111214] text-[#D4BE98] px-2.5 py-0.5 rounded-full">
                              {u.sbuaSqFt.toLocaleString("en-IN")} sq ft
                            </span>
                          </div>

                          <dl className="grid grid-cols-2 gap-2 text-[0.75rem] border-t-[1px] border-[#111214]/10 pt-2.5">
                            <div>
                              <dt className="text-[#5A5D64] text-[0.6875rem]">Facing</dt>
                              <dd className="font-medium text-[#111214]">{u.facing}</dd>
                            </div>
                            <div>
                              <dt className="text-[#5A5D64] text-[0.6875rem]">Balconies</dt>
                              <dd className="font-medium text-[#111214]">{u.balconiesCount} Private</dd>
                            </div>
                            <div>
                              <dt className="text-[#5A5D64] text-[0.6875rem]">Open Storeys</dt>
                              <dd className="font-medium text-[#111214]">{openFloors || 6} / 6 Floors</dd>
                            </div>
                            <div>
                              <dt className="text-[#5A5D64] text-[0.6875rem]">Indicative EMI</dt>
                              <dd className="font-mono font-semibold text-[#6E542B]">
                                ₹{estEmi.toLocaleString("en-IN")}/mo
                              </dd>
                            </div>
                          </dl>

                          <p className="text-[0.75rem] text-[#5A5D64] leading-relaxed">
                            {u.description}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-2 border-t-[1px] border-[#111214]/10">
                          <Link
                            href={`/shree-tower?block=${u.block === "Block A" ? "A" : "B"}`}
                            onClick={() => setOpen(false)}
                            className="flex-1 py-[0.5em] px-[0.9em] rounded-full bg-[#111214] text-[#F6F3EC] text-[0.75rem] font-medium inline-flex items-center justify-center gap-1 hover:bg-[#6E542B]"
                          >
                            <Building2 className="w-3.5 h-3.5" />
                            <span>3D View</span>
                          </Link>
                          <Link
                            href={`/emi-calculator?unit=${encodeURIComponent(u.id)}`}
                            onClick={() => setOpen(false)}
                            className="py-[0.5em] px-[0.9em] rounded-full border-[1px] border-[#111214]/20 text-[#111214] text-[0.75rem] font-medium inline-flex items-center justify-center gap-1 hover:border-[#111214]"
                          >
                            <Calculator className="w-3.5 h-3.5" />
                            <span>EMI</span>
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Conversion CTA Footer */}
                <div className="rounded-[16px] bg-[#111214] text-[#F6F3EC] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-[0.8125rem]">
                    <ShieldCheck className="w-4 h-4 text-[#D4BE98] shrink-0" />
                    <span>
                      Assam RERA Approved ({ctx?.cms.brand.rera_registration || "RERAA KM 183 OF 2023-2024"}) · Request an official cost sheet for shortlisted flats.
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href="/api/brochure"
                      className="py-[0.5em] px-[1em] rounded-full border-[1px] border-[#D4BE98]/50 text-[#D4BE98] text-[0.75rem] font-medium"
                    >
                      Dossier
                    </a>
                    {onOpenScheduleModal && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onOpenScheduleModal();
                        }}
                        className="py-[0.5em] px-[1.1em] rounded-full bg-[#D4BE98] text-[#111214] text-[0.75rem] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Book Site Tour</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
