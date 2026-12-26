"use client";

import React, { useMemo, useState } from "react";
import { type CmsState } from "@/lib/cms-shared";
import {
  type CrmDsrItem,
  type CrmInquiryItem,
} from "@/components/admin/StudioCrmAutomationsPanel";
import {
  ArrowRight,
  BarChart3,
  Building2,
  Download,
  Flame,
  Inbox,
  PieChart,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";

interface StudioAnalyticsOverviewProps {
  draft: CmsState;
  leads: CrmInquiryItem[];
  dsrItems: CrmDsrItem[];
  onJumpTab: (tabId: "inbox" | "brand_home" | "projects" | "pages") => void;
}

function HorizontalBarRow({
  label,
  count,
  max,
  tone = "bronze",
}: {
  label: string;
  count: number;
  max: number;
  tone?: "obsidian" | "bronze" | "slate";
}) {
  const pct = max > 0 ? Math.max(4, Math.round((count / max) * 100)) : 0;
  const barColor =
    tone === "obsidian"
      ? "bg-[#1D1D1F]"
      : tone === "slate"
        ? "bg-[#5A5D64]"
        : "bg-[#8D7147]";

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[0.75rem]">
        <span className="font-medium text-[#1D1D1F]">{label}</span>
        <span className="font-mono font-semibold text-[#6E542B]">{count}</span>
      </div>
      <div className="w-[100%] h-2.5 rounded-full bg-[#F5F5F7] overflow-hidden border-[1px] border-[#1D1D1F]/8">
        <div
          className={`h-[100%] rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${count === 0 ? 0 : pct}%` }}
        />
      </div>
    </div>
  );
}

const SOURCE_COLORS = ["#1D1D1F", "#8D7147", "#B59461", "#4A5A54", "#6366F1", "#9E9A92"];

function csvSafeCell(val: unknown): string {
  const s = String(val ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function StudioAnalyticsOverview({
  draft,
  leads,
  dsrItems,
  onJumpTab,
}: StudioAnalyticsOverviewProps) {
  const [trendRange, setTrendRange] = useState<7 | 14>(7);

  const stats = useMemo(() => {
    let hotCount = 0;
    let warmCount = 0;
    let modalCount = 0;
    let contactCount = 0;
    let scheduleCount = 0;
    let emiCount = 0;
    let aiCount = 0;
    let waOtherCount = 0;
    let otherSourceCount = 0;
    const pipeMap = { new: 0, contacted: 0, scheduled: 0, resolved: 0 };
    const dayCounts = new Map<string, number>();

    for (const l of leads) {
      if (l.priority === "hot") hotCount++;
      else if (l.priority === "warm") warmCount++;

      if (l.source === "modal") modalCount++;
      else if (l.source === "contact") contactCount++;
      else if (l.source === "schedule-page") scheduleCount++;
      else if (l.source === "emi-calculator") emiCount++;
      else if (l.source === "ai-concierge") aiCount++;
      else if (l.source === "whatsapp" || l.source === "instagram" || l.source === "n8n") waOtherCount++;
      else otherSourceCount++;

      if (l.status in pipeMap) {
        pipeMap[l.status as keyof typeof pipeMap]++;
      }

      const isoDay = (l.createdAt || "").slice(0, 10);
      if (isoDay) {
        dayCounts.set(isoDay, (dayCounts.get(isoDay) || 0) + 1);
      }
    }

    let availUnits = 0;
    let limitedUnits = 0;
    let reservedUnits = 0;
    for (const u of draft.units) {
      if (u.availability === "Available") availUnits++;
      else if (u.availability === "Limited") limitedUnits++;
      else if (u.availability === "Reserved") reservedUnits++;
    }

    const bySource = [
      { label: "Hero / Modal Tour", count: modalCount },
      { label: "Contact Desk", count: contactCount },
      { label: "Schedule Page", count: scheduleCount },
      { label: "EMI Estimator", count: emiCount },
      { label: "Shree AI Concierge", count: aiCount },
      { label: "WhatsApp / IG / Other", count: waOtherCount + otherSourceCount },
    ];

    const byPipeline = [
      { label: "New Inbound", count: pipeMap.new },
      { label: "Qualified & Contacted", count: pipeMap.contacted },
      { label: "Site Visit Scheduled", count: pipeMap.scheduled },
      { label: "Completed / Allotted", count: pipeMap.resolved },
    ];

    // Group daily trend buckets over last N days (O(1) lookup per day)
    const now = Date.now();
    const dayBuckets = Array.from({ length: trendRange }, (_, idx) => {
      const daysAgo = trendRange - 1 - idx;
      const dt = new Date(now - daysAgo * 86_400_000);
      const isoDay = dt.toISOString().slice(0, 10);
      const label = dt.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
      return { isoDay, label, count: dayCounts.get(isoDay) || 0 };
    });

    const maxTrend = Math.max(1, ...dayBuckets.map((d) => d.count));
    const totalSources = leads.length;

    // Build SVG Donut Ring dash offsets
    const radius = 38;
    const circumference = 2 * Math.PI * radius;
    let runningOffset = 0;
    const donutSlices = bySource.map((src, i) => {
      const frac = totalSources > 0 ? src.count / totalSources : 0;
      const len = frac * circumference;
      const slice = {
        ...src,
        color: SOURCE_COLORS[i % SOURCE_COLORS.length],
        pct: totalSources > 0 ? Math.round(frac * 100) : 0,
        dashArray: `${len.toFixed(2)} ${(circumference - len).toFixed(2)}`,
        dashOffset: (-runningOffset).toFixed(2),
      };
      runningOffset += len;
      return slice;
    });

    const floorsBlockA = Object.values(draft.floorAvailability["Block A"]);
    const floorsBlockB = Object.values(draft.floorAvailability["Block B"]);
    const openFloors = [...floorsBlockA, ...floorsBlockB].filter((s) => s !== "Reserved").length;

    return {
      hotCount,
      warmCount,
      availUnits,
      limitedUnits,
      reservedUnits,
      openFloors,
      bySource,
      byPipeline,
      dayBuckets,
      maxTrend,
      donutSlices,
      totalSources,
      circumference,
      maxPipeline: Math.max(1, ...byPipeline.map((p) => p.count)),
    };
  }, [leads, draft.units, draft.floorAvailability, trendRange]);

  // SVG Trend polyline coordinates (viewBox 420 x 130)
  const trendGeometry = useMemo(() => {
    const W = 420;
    const H = 120;
    const padX = 16;
    const padTop = 14;
    const padBot = 20;
    const innerW = W - padX * 2;
    const innerH = H - padTop - padBot;
    const pts = stats.dayBuckets.map((b, i) => {
      const x =
        stats.dayBuckets.length === 1
          ? padX + innerW / 2
          : padX + (i / (stats.dayBuckets.length - 1)) * innerW;
      const y = padTop + innerH - (b.count / stats.maxTrend) * innerH;
      return { x, y, label: b.label, count: b.count };
    });
    const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const areaPath =
      pts.length > 0
        ? `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${padTop + innerH} L${pts[0].x.toFixed(1)},${padTop + innerH} Z`
        : "";
    return { pts, linePath, areaPath, W, H };
  }, [stats.dayBuckets, stats.maxTrend]);

  const handleExportCsv = () => {
    const header = [
      "ReferenceID",
      "CreatedAt",
      "Name",
      "Phone",
      "Email",
      "Source",
      "Department",
      "Priority",
      "Status",
      "UnitPreference",
      "PreferredDate",
      "TimeSlot",
    ];
    const rows = leads.map((l) =>
      [
        l.id,
        l.createdAt,
        l.name,
        l.phone,
        l.email || "",
        l.source,
        l.department,
        l.priority || "standard",
        l.status,
        l.unitPreference || "",
        l.preferredDate || "",
        l.timeSlot || "",
      ]
        .map(csvSafeCell)
        .join(",")
    );
    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rashi-executive-crm-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Executive Command Header */}
      <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 flex flex-wrap items-center justify-between gap-4 shadow-[0_12px_32px_rgba(17,18,20,0.05)]">
        <div>
          <span className="text-[0.6875rem] font-mono uppercase tracking-[0.18em] text-[#6E542B] block">
            Executive CRM &amp; Site Telemetry
          </span>
          <h2 className="font-serif text-[1.625rem] text-[#1D1D1F] leading-tight mt-0.5">
            Analytics, Pipeline Reports &amp; Inventory
          </h2>
          <p className="text-[0.8125rem] text-[#5A5D64] mt-1">
            Everything in plain sight: track daily inquiries, source attribution, hot leads, and flat availability.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="py-[0.55em] px-[1.15em] rounded-full bg-[#1D1D1F] hover:bg-[#6E542B] text-[#FFFFFF] text-[0.75rem] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#D4BE98]" />
          <span>Download CSV Report ({leads.length})</span>
        </button>
      </div>

      {/* Top 4 KPI Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="rounded-[20px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-4 space-y-1.5 shadow-sm">
          <div className="flex items-center justify-between text-[#6E542B]">
            <Inbox className="w-4 h-4" />
            <span className="text-[0.625rem] font-mono uppercase">Total Inquiries</span>
          </div>
          <p className="font-serif text-[2rem] leading-none text-[#1D1D1F] tabular-nums">{leads.length}</p>
          <span className="text-[0.6875rem] text-[#5A5D64] block">Deduplicated by phone</span>
        </div>

        <div className="rounded-[20px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-4 space-y-1.5 shadow-sm">
          <div className="flex items-center justify-between text-[#8D7147]">
            <Flame className="w-4 h-4" />
            <span className="text-[0.625rem] font-mono uppercase">Hot / Warm</span>
          </div>
          <p className="font-serif text-[2rem] leading-none text-[#1D1D1F] tabular-nums">
            {stats.hotCount} <span className="text-[1rem] text-[#6E542B]">/ {stats.warmCount}</span>
          </p>
          <span className="text-[0.6875rem] text-[#5A5D64] block">AI-scored buyer intent</span>
        </div>

        <div className="rounded-[20px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-4 space-y-1.5 shadow-sm">
          <div className="flex items-center justify-between text-[#6E542B]">
            <Building2 className="w-4 h-4" />
            <span className="text-[0.625rem] font-mono uppercase">Units Open</span>
          </div>
          <p className="font-serif text-[2rem] leading-none text-[#1D1D1F] tabular-nums">
            {stats.availUnits + stats.limitedUnits}
            <span className="text-[0.9375rem] text-[#5A5D64]">/{draft.units.length}</span>
          </p>
          <span className="text-[0.6875rem] text-[#5A5D64] block">{stats.openFloors}/12 wing levels open</span>
        </div>

        <div className="rounded-[20px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-4 space-y-1.5 shadow-sm">
          <div className="flex items-center justify-between text-[#6E542B]">
            <ShieldCheck className="w-4 h-4" />
            <span className="text-[0.625rem] font-mono uppercase">DPDP Requests</span>
          </div>
          <p className="font-serif text-[2rem] leading-none text-[#1D1D1F] tabular-nums">{dsrItems.length}</p>
          <span className="text-[0.6875rem] text-[#5A5D64] block">Live privacy compliance</span>
        </div>
      </div>

      {/* Modern Charts Row: Lead Velocity Area Chart + Source Donut Ring */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Velocity Area Chart */}
        <div className="lg:col-span-7 rounded-[22px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-5 sm:p-6 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b-[1px] border-[#1D1D1F]/10 pb-3">
            <div>
              <h3 className="font-serif text-[1.25rem] text-[#1D1D1F]">Inbound Lead Velocity</h3>
              <span className="text-[0.75rem] text-[#5A5D64]">
                Daily inquiry trend across forms &amp; WhatsApp
              </span>
            </div>
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F5F5F7] border-[1px] border-[#1D1D1F]/10">
              {([7, 14] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setTrendRange(days)}
                  className={`py-[0.25em] px-[0.7em] rounded-full text-[0.6875rem] font-mono cursor-pointer ${
                    trendRange === days ? "bg-[#FFFFFF] text-[#1D1D1F] font-semibold shadow-sm" : "text-[#5A5D64]"
                  }`}
                >
                  {days}D
                </button>
              ))}
            </div>
          </div>

          <div className="w-[100%]">
            <svg viewBox={`0 0 ${trendGeometry.W} ${trendGeometry.H}`} className="w-[100%] h-auto overflow-visible">
              <defs>
                <linearGradient id="studioVelocityGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8D7147" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#8D7147" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[0.25, 0.5, 0.75, 1].map((g) => (
                <line
                  key={g}
                  x1="16"
                  x2={trendGeometry.W - 16}
                  y1={14 + (1 - g) * 86}
                  y2={14 + (1 - g) * 86}
                  stroke="rgba(29,29,31,0.08)"
                  strokeDasharray="3 3"
                />
              ))}
              {trendGeometry.areaPath && (
                <path d={trendGeometry.areaPath} fill="url(#studioVelocityGrad)" />
              )}
              {trendGeometry.linePath && (
                <path
                  d={trendGeometry.linePath}
                  fill="none"
                  stroke="#8D7147"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {trendGeometry.pts.map((pt, i) => (
                <g key={i}>
                  <circle cx={pt.x} cy={pt.y} r="3.4" fill="#1D1D1F" stroke="#FFFFFF" strokeWidth="1.5" />
                  {(trendRange === 7 || i % 2 === 0 || i === trendGeometry.pts.length - 1) && (
                    <text
                      x={pt.x}
                      y={trendGeometry.H - 3}
                      textAnchor="middle"
                      fontSize="9"
                      fill="#5A5D64"
                      fontFamily="monospace"
                    >
                      {pt.label}
                    </text>
                  )}
                </g>
              ))}
            </svg>
          </div>
        </div>

        {/* SVG Source Distribution Donut Chart */}
        <div className="lg:col-span-5 rounded-[22px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-5 sm:p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b-[1px] border-[#1D1D1F]/10 pb-3">
            <h3 className="font-serif text-[1.25rem] text-[#1D1D1F]">Channel Mix</h3>
            <PieChart className="w-4 h-4 text-[#8D7147]" />
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-4">
            <div className="relative w-28 h-28 shrink-0">
              <svg viewBox="0 0 100 100" className="w-[100%] h-[100%] -rotate-90">
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  stroke="#F5F5F7"
                  strokeWidth="12"
                />
                {stats.totalSources > 0 &&
                  stats.donutSlices.map((s) => (
                    <circle
                      key={s.label}
                      cx="50"
                      cy="50"
                      r="38"
                      fill="none"
                      stroke={s.color}
                      strokeWidth="12"
                      strokeDasharray={s.dashArray}
                      strokeDashoffset={s.dashOffset}
                    />
                  ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-serif text-[1.25rem] leading-none text-[#1D1D1F]">
                  {stats.totalSources}
                </span>
                <span className="text-[0.5625rem] font-mono uppercase text-[#6E542B] mt-0.5">
                  Leads
                </span>
              </div>
            </div>

            <div className="flex-1 w-[100%] space-y-1.5">
              {stats.donutSlices.map((s) => (
                <div key={s.label} className="flex items-center justify-between gap-2 text-[0.75rem]">
                  <span className="inline-flex items-center gap-2 text-[#1D1D1F]">
                    <span
                      className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                      style={{ backgroundColor: s.color }}
                    />
                    <span className="truncate">{s.label}</span>
                  </span>
                  <span className="font-mono text-[#6E542B] font-semibold">
                    {s.count} ({s.pct}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Pipeline Funnel + Block Inventory Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-[22px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b-[1px] border-[#1D1D1F]/10 pb-3">
            <h3 className="font-serif text-[1.25rem] text-[#1D1D1F]">Sales Conversion Funnel</h3>
            <TrendingUp className="w-4 h-4 text-[#8D7147]" />
          </div>
          <div className="space-y-3">
            {stats.byPipeline.map((p) => (
              <HorizontalBarRow
                key={p.label}
                label={p.label}
                count={p.count}
                max={stats.maxPipeline}
                tone="obsidian"
              />
            ))}
          </div>
        </div>

        <div className="rounded-[22px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b-[1px] border-[#1D1D1F]/10 pb-3">
            <h3 className="font-serif text-[1.25rem] text-[#1D1D1F]">Unit Inventory Summary</h3>
            <BarChart3 className="w-4 h-4 text-[#8D7147]" />
          </div>
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-[14px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 py-3">
              <span className="font-mono font-bold text-[1.25rem] block text-[#1D1D1F]">{stats.availUnits}</span>
              <span className="text-[0.6875rem] text-[#5A5D64]">Available</span>
            </div>
            <div className="rounded-[14px] bg-[#F6F3EC] border-[1px] border-[#B59461]/35 py-3">
              <span className="font-mono font-bold text-[1.25rem] block text-[#6E542B]">{stats.limitedUnits}</span>
              <span className="text-[0.6875rem] text-[#6E542B]">Limited</span>
            </div>
            <div className="rounded-[14px] bg-[#F5F5F7] border-[1px] border-[#1D1D1F]/10 py-3">
              <span className="font-mono font-bold text-[1.25rem] block text-[#5A5D64]">{stats.reservedUnits}</span>
              <span className="text-[0.6875rem] text-[#5A5D64]">Reserved</span>
            </div>
          </div>

          <div className="pt-2 border-t-[1px] border-[#1D1D1F]/10 flex items-center justify-between text-[0.75rem]">
            <span className="text-[#5A5D64]">Recent Inquiries Preview ({leads.slice(0, 3).length})</span>
            <button
              type="button"
              onClick={() => onJumpTab("inbox")}
              className="text-[#6E542B] font-semibold inline-flex items-center gap-1 hover:underline cursor-pointer"
            >
              <span>Open Full Data Table</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {leads.slice(0, 3).map((l) => (
            <div
              key={l.id}
              className="flex items-center justify-between rounded-[12px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/8 px-3 py-2 text-[0.75rem]"
            >
              <div>
                <span className="font-semibold text-[#1D1D1F]">{l.name}</span>{" "}
                <span className="text-[#5A5D64]">· {l.unitPreference || "General"}</span>
              </div>
              <span className="font-mono text-[0.6875rem] text-[#6E542B] uppercase">{l.status}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Simple Plain-English Quick Jumps */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { title: "Leads & WhatsApp", desc: "Data table + 4-step bot setup", tab: "inbox" as const },
          { title: "Brand, Home & Floors", desc: "Logo, hero words & floor status", tab: "brand_home" as const },
          { title: "Projects & Photos", desc: "Edit cards & gallery", tab: "projects" as const },
          { title: "Pages, EMI & Legal", desc: "Team photos, slots & FAQs", tab: "pages" as const },
        ].map((card) => (
          <button
            key={card.tab}
            type="button"
            onClick={() => onJumpTab(card.tab)}
            className="rounded-[18px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 hover:border-[#8D7147] p-4 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors shadow-sm"
          >
            <div>
              <p className="text-[0.8125rem] font-semibold text-[#1D1D1F]">{card.title}</p>
              <p className="text-[0.6875rem] text-[#5A5D64] mt-0.5">{card.desc}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-[#8D7147] shrink-0" />
          </button>
        ))}
      </div>
    </div>
  );
}
