"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import ScheduleVisitModal from "@/components/ScheduleVisitModal";
import { SHREE_TOWER_UNITS } from "@/lib/shreeTower3DData";
import { siteData } from "@/lib/data";
import { useSiteData } from "@/components/SiteDataProvider";
import { Calculator, ShieldCheck, ArrowRight, Building2, Calendar } from "lucide-react";

export default function EmiCalculatorPage() {
  const ctx = useSiteData();
  const emiCfg = ctx?.cms.emiConfig;
  const [selectedUnitId, setSelectedUnitId] = useState<string>(SHREE_TOWER_UNITS[0].id);
  const [ratePerSqFt, setRatePerSqFt] = useState<number>(emiCfg?.defaultRatePerSqFt ?? 4800);
  const [downPaymentPct, setDownPaymentPct] = useState<number>(emiCfg?.defaultDownPaymentPct ?? 20);
  const [interestRate, setInterestRate] = useState<number>(emiCfg?.defaultInterestRate ?? 8.65);
  const [tenureYears, setTenureYears] = useState<number>(emiCfg?.defaultTenureYears ?? 20);
  const [modalOpen, setModalOpen] = useState(false);

  React.useEffect(() => {
    if (!emiCfg) return;
    setRatePerSqFt(emiCfg.defaultRatePerSqFt);
    setDownPaymentPct(emiCfg.defaultDownPaymentPct);
    setInterestRate(emiCfg.defaultInterestRate);
    setTenureYears(emiCfg.defaultTenureYears);
  }, [
    emiCfg?.defaultRatePerSqFt,
    emiCfg?.defaultDownPaymentPct,
    emiCfg?.defaultInterestRate,
    emiCfg?.defaultTenureYears,
  ]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const unitParam = sp.get("unit");
    if (unitParam && SHREE_TOWER_UNITS.some((u) => u.id === unitParam)) {
      setSelectedUnitId(unitParam);
    }
    const rateParam = Number(sp.get("rate"));
    if (Number.isFinite(rateParam) && rateParam >= 5 && rateParam <= 18) {
      setInterestRate(rateParam);
    }
    const tenureParam = Number(sp.get("tenure"));
    if (Number.isFinite(tenureParam) && tenureParam >= 5 && tenureParam <= 30) {
      setTenureYears(tenureParam);
    }
  }, []);

  const minRate = emiCfg?.minRatePerSqFt ?? 3800;
  const maxRate = emiCfg?.maxRatePerSqFt ?? 7500;
  const stampDutyPct = emiCfg?.stampDutyPct ?? 6;
  const registrationFeePct = emiCfg?.registrationFeePct ?? 1;
  const bankPresets = emiCfg?.bankPresets || [];

  const selectedUnit = useMemo(
    () => SHREE_TOWER_UNITS.find((u) => u.id === selectedUnitId) || SHREE_TOWER_UNITS[0],
    [selectedUnitId]
  );

  const metrics = useMemo(() => {
    const estTotal = selectedUnit.sbuaSqFt * ratePerSqFt;
    const downPayment = Math.round((estTotal * downPaymentPct) / 100);
    const stampDuty = Math.round((estTotal * stampDutyPct) / 100);
    const registrationFee = Math.round((estTotal * registrationFeePct) / 100);
    const loanPrincipal = Math.max(0, estTotal - downPayment);
    const monthlyRate = interestRate / 12 / 100;
    const months = Math.max(1, tenureYears) * 12;
    const factor = Math.pow(1 + monthlyRate, months);
    const monthlyEmi =
      monthlyRate > 0 ? Math.round((loanPrincipal * monthlyRate * factor) / (factor - 1)) : Math.round(loanPrincipal / months);
    const totalPayable = monthlyEmi * months;
    const totalInterest = Math.max(0, totalPayable - loanPrincipal);
    return { estTotal, downPayment, stampDuty, registrationFee, loanPrincipal, monthlyEmi, totalInterest };
  }, [selectedUnit, ratePerSqFt, downPaymentPct, interestRate, tenureYears, stampDutyPct, registrationFeePct]);

  const formatInr = (n: number) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen pb-24">
      <SubPageMotionHeader
        eyebrow={emiCfg?.pageEyebrow || "Financial Planning Tool"}
        title={emiCfg?.pageTitle || "Home Loan EMI Estimator"}
        subtitle={
          emiCfg?.pageSubtitle ||
          "Estimate monthly bank EMIs across real Shree Tower Block A & Block B apartment configurations before booking a site tour."
        }
        backHref="/"
      />

      <div className="w-[100%] max-w-6xl mx-auto px-4 sm:px-8 pt-12 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Controls Column */}
          <div className="lg:col-span-7 bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 rounded-[24px] p-6 sm:p-9 space-y-6 shadow-[0_14px_36px_rgba(17,18,20,0.06)]">
            <div className="space-y-2">
              <label htmlFor="emi-unit-select" className="text-[0.75rem] font-mono uppercase tracking-[0.14em] text-[#6E542B] font-semibold block">
                1. Choose Shree Tower Unit Configuration
              </label>
              <select
                id="emi-unit-select"
                value={selectedUnitId}
                onChange={(e) => setSelectedUnitId(e.target.value)}
                className="w-[100%] px-4 py-3 rounded-[12px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/15 text-[0.875rem] text-[#1D1D1F] outline-none focus:border-[#8D7147]"
              >
                {SHREE_TOWER_UNITS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.block} · {u.id} ({u.bhk} · {u.sbuaSqFt.toLocaleString()} Sq. Ft. SBUA · {u.facing})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-[0.8125rem] font-medium">
                <span>Indicative Base Rate / Sq. Ft. (Confirm exact slab with Sales Desk)</span>
                <span className="font-mono font-bold text-[#6E542B]">{formatInr(ratePerSqFt)} / sq ft</span>
              </div>
              <input
                type="range"
                aria-label="Indicative Base Rate per Square Foot"
                min={minRate}
                max={maxRate}
                step={50}
                value={ratePerSqFt}
                onChange={(e) => setRatePerSqFt(Number(e.target.value))}
                className="w-[100%] emi-light-slider"
              />
            </div>

            {bankPresets.length > 0 && (
              <div className="space-y-2">
                <span className="text-[0.75rem] font-mono uppercase tracking-[0.12em] text-[#6E542B] block">
                  Quick Bank Interest Presets
                </span>
                <div className="flex flex-wrap gap-2">
                  {bankPresets.map((bk) => (
                    <button
                      key={bk.bankName}
                      type="button"
                      onClick={() => setInterestRate(bk.ratePct)}
                      className={`py-[0.42em] px-[0.95em] rounded-full border-[1px] text-[0.75rem] font-medium cursor-pointer transition-colors ${
                        Math.abs(interestRate - bk.ratePct) < 0.01
                          ? "bg-[#111214] text-[#D4BE98] border-[#111214]"
                          : "bg-[#FBFBFD] text-[#1D1D1F] border-[#1D1D1F]/15 hover:border-[#8D7147]"
                      }`}
                    >
                      {bk.bankName} · {bk.ratePct}%
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex justify-between text-[0.8125rem] font-medium">
                <span>Down Payment Contribution</span>
                <span className="font-mono font-bold text-[#1D1D1F]">{downPaymentPct}% ({formatInr(metrics.downPayment)})</span>
              </div>
              <input
                type="range"
                aria-label="Down Payment Contribution Percentage"
                min={10}
                max={60}
                step={5}
                value={downPaymentPct}
                onChange={(e) => setDownPaymentPct(Number(e.target.value))}
                className="w-[100%] emi-light-slider"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-2">
                <div className="flex justify-between text-[0.8125rem] font-medium">
                  <span>Bank Interest Rate (p.a.)</span>
                  <span className="font-mono font-bold text-[#1D1D1F]">{interestRate.toFixed(2)}%</span>
                </div>
                <input
                  type="range"
                  aria-label="Bank Interest Rate per Annum"
                  min={7.25}
                  max={11.5}
                  step={0.05}
                  value={interestRate}
                  onChange={(e) => setInterestRate(Number(e.target.value))}
                  className="w-[100%] emi-light-slider"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-[0.8125rem] font-medium">
                  <span>Loan Tenure</span>
                  <span className="font-mono font-bold text-[#1D1D1F]">{tenureYears} Years</span>
                </div>
                <input
                  type="range"
                  aria-label="Loan Tenure in Years"
                  min={5}
                  max={30}
                  step={1}
                  value={tenureYears}
                  onChange={(e) => setTenureYears(Number(e.target.value))}
                  className="w-[100%] emi-light-slider"
                />
              </div>
            </div>

            <p className="text-[0.75rem] text-[#5A5D64] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 p-3.5 rounded-[12px] leading-relaxed">
              <strong>Disclaimer:</strong>{" "}
              {emiCfg?.disclaimerText ||
                "Rates and monthly installments shown here are educational estimates only and do not represent a formal offer of allotment or bank sanction. Stamp duty, Assam registration charges, GST (as applicable), and exact unit pricing are issued in writing by Rashi Real Estate Sales Desk."}
            </p>
          </div>

          {/* Summary Card */}
          <aside className="lg:col-span-5 bg-[#0B0B0D] text-[#F6F3EC] border-[1px] border-[#D4BE98]/35 rounded-[24px] p-7 sm:p-9 space-y-6 shadow-[0_24px_60px_rgba(17,18,20,0.2)]">
            <div className="inline-flex items-center gap-2 text-[0.6875rem] font-mono uppercase tracking-[0.2em] text-[#D4BE98]">
              <Calculator className="w-4 h-4" />
              <span>Estimated Monthly EMI</span>
            </div>

            <div>
              <p className="font-serif text-[2.75rem] sm:text-[3.5rem] leading-none text-[#FFFFFF] tabular-nums">
                {formatInr(metrics.monthlyEmi)}
              </p>
              <span className="text-[0.75rem] font-mono text-[#D4BE98] block mt-2">
                per month for {tenureYears} years @ {interestRate.toFixed(2)}% p.a.
              </span>
            </div>

            <div className="space-y-3 pt-4 border-t-[1px] border-white/12 text-[0.875rem]">
              <div className="flex justify-between">
                <span className="text-[#F6F3EC]/70">Indicative Property Budget</span>
                <span className="font-mono font-semibold">{formatInr(metrics.estTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#F6F3EC]/70">Bank Loan Principal</span>
                <span className="font-mono font-semibold text-[#D4BE98]">{formatInr(metrics.loanPrincipal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#F6F3EC]/70">Total Interest Payable</span>
                <span className="font-mono font-semibold">{formatInr(metrics.totalInterest)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#F6F3EC]/70">Est. Assam Stamp Duty ({stampDutyPct}%)</span>
                <span className="font-mono font-semibold">{formatInr(metrics.stampDuty)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#F6F3EC]/70">Est. Registration ({registrationFeePct}%)</span>
                <span className="font-mono font-semibold">{formatInr(metrics.registrationFee)}</span>
              </div>
            </div>

            <div className="space-y-3 pt-3 border-t-[1px] border-white/12">
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="w-[100%] rounded-full bg-[#D4BE98] hover:bg-[#FFFFFF] text-[#111214] font-semibold text-[0.75rem] uppercase tracking-[0.1em] py-[0.7em] px-[1.3em] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Calendar className="w-4 h-4" />
                <span>Request Exact Quotation &amp; Loan Help</span>
              </button>
              <Link
                href={`/shree-tower?block=${encodeURIComponent(selectedUnit.block)}&unit=${encodeURIComponent(selectedUnit.id)}`}
                className="w-[100%] rounded-full border-[1px] border-white/25 hover:border-[#D4BE98] text-[#F6F3EC] text-[0.75rem] font-mono uppercase tracking-[0.1em] py-[0.65em] px-[1.3em] inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Building2 className="w-4 h-4 text-[#D4BE98]" />
                <span>Inspect {selectedUnit.id} in 3D</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <p className="inline-flex items-center gap-1.5 text-[0.6875rem] font-mono text-[#F6F3EC]/65">
              <ShieldCheck className="w-3.5 h-3.5 text-[#D4BE98]" />
              <span>
                RERA Approved ({ctx?.cms.brand.rera_registration || siteData?.brand?.rera_registration || "RERAA KM 183 of 2023-2024"})
              </span>
            </p>
          </aside>
        </div>
      </div>

      <ScheduleVisitModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialUnit={`${selectedUnit.block} · ${selectedUnit.id} - ${selectedUnit.bhk} (${selectedUnit.sbuaSqFt} Sq. Ft.) · Est EMI ${formatInr(metrics.monthlyEmi)}/mo`}
      />
    </div>
  );
}
