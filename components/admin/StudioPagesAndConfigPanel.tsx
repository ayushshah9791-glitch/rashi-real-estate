"use client";

import React from "react";
import { type CmsState } from "@/lib/cms-shared";
import ImageUploadField from "@/components/admin/ImageUploadField";
import {
  Calculator,
  Eye,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";

export type ExtendedLegalSubTab =
  | "about"
  | "privacy"
  | "terms"
  | "rera"
  | "faqs"
  | "emi"
  | "amenities_team"
  | "cookies_visibility";

interface StudioPagesAndConfigPanelProps {
  subTab: ExtendedLegalSubTab;
  draft: CmsState;
  setDraft: React.Dispatch<React.SetStateAction<CmsState | null>>;
}

export function StudioPagesAndConfigPanel({
  subTab,
  draft,
  setDraft,
}: StudioPagesAndConfigPanelProps) {
  if (subTab === "emi") {
    return (
      <div className="space-y-5">
        <div className="space-y-1 border-b-[1px] border-[#1D1D1F]/10 pb-3">
          <span className="inline-flex items-center gap-1.5 text-[0.6875rem] font-mono uppercase tracking-[0.16em] text-[#6E542B]">
            <Calculator className="w-3.5 h-3.5" />
            <span>/emi-calculator Page &amp; Bank Presets</span>
          </span>
          <p className="text-[0.8125rem] text-[#5A5D64]">
            Update indicative base rate sliders, Assam stamp duty guidance, and bank presets.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-[0.75rem] font-medium mb-1">Page Eyebrow</label>
            <input
              type="text"
              value={draft.emiConfig.pageEyebrow}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  emiConfig: { ...draft.emiConfig, pageEyebrow: e.target.value },
                })
              }
              className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3 py-2 text-[0.875rem]"
            />
          </div>
          <div>
            <label className="block text-[0.75rem] font-medium mb-1">Page Headline</label>
            <input
              type="text"
              value={draft.emiConfig.pageTitle}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  emiConfig: { ...draft.emiConfig, pageTitle: e.target.value },
                })
              }
              className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3 py-2 text-[0.875rem]"
            />
          </div>
        </div>

        <div>
          <label className="block text-[0.75rem] font-medium mb-1">Page Subtitle</label>
          <textarea
            rows={2}
            value={draft.emiConfig.pageSubtitle}
            onChange={(e) =>
              setDraft({
                ...draft,
                emiConfig: { ...draft.emiConfig, pageSubtitle: e.target.value },
              })
            }
            className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3 py-2 text-[0.875rem]"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          {[
            { k: "defaultRatePerSqFt", label: "Default INR / Sq. Ft.", step: 50 },
            { k: "minRatePerSqFt", label: "Slider Min INR", step: 100 },
            { k: "maxRatePerSqFt", label: "Slider Max INR", step: 100 },
            { k: "defaultDownPaymentPct", label: "Default Down %", step: 5 },
            { k: "defaultInterestRate", label: "Interest Rate %", step: 0.05 },
            { k: "defaultTenureYears", label: "Default Years", step: 1 },
            { k: "stampDutyPct", label: "Assam Stamp Duty %", step: 0.5 },
            { k: "registrationFeePct", label: "Registration Fee %", step: 0.5 },
          ].map((numField) => (
            <div key={numField.k}>
              <label className="block text-[0.75rem] font-medium mb-1">
                {numField.label}
              </label>
              <input
                type="number"
                min={0}
                step={numField.step}
                aria-label={numField.label}
                value={draft.emiConfig[numField.k as keyof CmsState["emiConfig"]] as number}
                onChange={(e) => {
                  const raw = Number(e.target.value);
                  const val = Number.isFinite(raw) ? Math.max(0, raw) : 0;
                  setDraft({
                    ...draft,
                    emiConfig: {
                      ...draft.emiConfig,
                      [numField.k]: val,
                    },
                  });
                }}
                className="w-[100%] rounded-[10px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3 py-2 text-[0.8125rem]"
              />
            </div>
          ))}
        </div>

        <div className="space-y-2.5 pt-2 border-t-[1px] border-[#1D1D1F]/10">
          <div className="flex items-center justify-between">
            <span className="text-[0.8125rem] font-semibold">Bank Rate Presets</span>
            <button
              type="button"
              onClick={() =>
                setDraft({
                  ...draft,
                  emiConfig: {
                    ...draft.emiConfig,
                    bankPresets: [
                      ...draft.emiConfig.bankPresets,
                      {
                        bankName: "New Partner Bank",
                        ratePct: 8.6,
                        processingNote: "Standard home loan slab",
                      },
                    ],
                  },
                })
              }
              className="inline-flex items-center gap-1 py-[0.4em] px-[0.9em] rounded-full border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] text-[0.75rem] font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#8D7147]" />
              <span>Add Bank Preset</span>
            </button>
          </div>
          {draft.emiConfig.bankPresets.map((bk, bIdx) => (
            <div
              key={`bank-${bIdx}`}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 p-3 rounded-[12px]"
            >
              <input
                type="text"
                aria-label={`Bank preset ${bIdx + 1} name`}
                value={bk.bankName}
                onChange={(e) => {
                  const next = [...draft.emiConfig.bankPresets];
                  next[bIdx] = { ...bk, bankName: e.target.value };
                  setDraft({ ...draft, emiConfig: { ...draft.emiConfig, bankPresets: next } });
                }}
                className="sm:col-span-4 rounded-[8px] border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] px-2.5 py-1.5 text-[0.8125rem]"
              />
              <input
                type="number"
                min={0}
                max={30}
                step={0.05}
                aria-label={`${bk.bankName} interest rate`}
                value={bk.ratePct}
                onChange={(e) => {
                  const raw = Number(e.target.value);
                  const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(30, raw)) : 0;
                  const next = [...draft.emiConfig.bankPresets];
                  next[bIdx] = { ...bk, ratePct: clamped };
                  setDraft({ ...draft, emiConfig: { ...draft.emiConfig, bankPresets: next } });
                }}
                className="sm:col-span-2 rounded-[8px] border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] px-2.5 py-1.5 text-[0.8125rem]"
              />
              <input
                type="text"
                value={bk.processingNote}
                onChange={(e) => {
                  const next = [...draft.emiConfig.bankPresets];
                  next[bIdx] = { ...bk, processingNote: e.target.value };
                  setDraft({ ...draft, emiConfig: { ...draft.emiConfig, bankPresets: next } });
                }}
                className="sm:col-span-5 rounded-[8px] border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] px-2.5 py-1.5 text-[0.8125rem]"
              />
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    emiConfig: {
                      ...draft.emiConfig,
                      bankPresets: draft.emiConfig.bankPresets.filter((_, i) => i !== bIdx),
                    },
                  })
                }
                aria-label="Remove bank preset"
                className="sm:col-span-1 p-1.5 text-red-700 hover:bg-red-50 rounded-[8px] cursor-pointer flex justify-center"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <div>
          <label className="block text-[0.75rem] font-medium mb-1">
            EMI Educational Disclaimer
          </label>
          <textarea
            rows={3}
            value={draft.emiConfig.disclaimerText}
            onChange={(e) =>
              setDraft({
                ...draft,
                emiConfig: { ...draft.emiConfig, disclaimerText: e.target.value },
              })
            }
            className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3 py-2 text-[0.8125rem]"
          />
        </div>
      </div>
    );
  }

  if (subTab === "amenities_team") {
    return (
      <div className="space-y-5">
        <div className="space-y-1 border-b-[1px] border-[#1D1D1F]/10 pb-3">
          <span className="inline-flex items-center gap-1.5 text-[0.6875rem] font-mono uppercase tracking-[0.16em] text-[#6E542B]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Amenities, Team &amp; Buyer Testimonials</span>
          </span>
        </div>

        <div>
          <label className="block text-[0.75rem] font-semibold mb-1.5">
            Shree Tower Overview Copy
          </label>
          <textarea
            rows={2}
            value={draft.shree_tower.overview}
            onChange={(e) =>
              setDraft({
                ...draft,
                shree_tower: { ...draft.shree_tower, overview: e.target.value },
              })
            }
            className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3 py-2 text-[0.8125rem]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="admin-indoor-amenities" className="block text-[0.75rem] font-semibold mb-1">
              Indoor Amenities (one per line)
            </label>
            <textarea
              id="admin-indoor-amenities"
              rows={5}
              value={draft.shree_tower.amenities_indoor.join("\n")}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  shree_tower: {
                    ...draft.shree_tower,
                    amenities_indoor: e.target.value.replace(/\r/g, "").split("\n"),
                  },
                })
              }
              onBlur={() =>
                setDraft({
                  ...draft,
                  shree_tower: {
                    ...draft.shree_tower,
                    amenities_indoor: draft.shree_tower.amenities_indoor
                      .map((x) => x.trim())
                      .filter(Boolean),
                  },
                })
              }
              className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3 py-2 text-[0.8125rem]"
            />
          </div>
          <div>
            <label htmlFor="admin-society-amenities" className="block text-[0.75rem] font-semibold mb-1">
              Society &amp; Campus Amenities (one per line)
            </label>
            <textarea
              id="admin-society-amenities"
              rows={5}
              value={draft.shree_tower.amenities_society.join("\n")}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  shree_tower: {
                    ...draft.shree_tower,
                    amenities_society: e.target.value.replace(/\r/g, "").split("\n"),
                  },
                })
              }
              onBlur={() =>
                setDraft({
                  ...draft,
                  shree_tower: {
                    ...draft.shree_tower,
                    amenities_society: draft.shree_tower.amenities_society
                      .map((x) => x.trim())
                      .filter(Boolean),
                  },
                })
              }
              className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3 py-2 text-[0.8125rem]"
            />
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t-[1px] border-[#1D1D1F]/10">
          <div className="flex items-center justify-between">
            <div>
              <span className="block text-[0.8125rem] font-semibold">
                Executive Board Directory (/about &amp; /team)
              </span>
              <span className="block text-[0.75rem] text-[#5A5D64]">
                Edit executive details or upload a new non-AI portrait photo anytime.
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                setDraft({
                  ...draft,
                  teamConfig: {
                    ...draft.teamConfig,
                    leadershipMembers: [
                      ...draft.teamConfig.leadershipMembers,
                      {
                        name: "Executive Member",
                        role: "Director",
                        photoUrl: "/assets/team/hajari-shah-hd.webp",
                        focus: "Residential Operations & Buyer Coordination",
                      },
                    ],
                  },
                })
              }
              className="py-[0.42em] px-[0.95em] rounded-full border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] hover:border-[#8D7147] text-[0.75rem] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#8D7147]" />
              <span>Add Executive</span>
            </button>
          </div>
          {draft.teamConfig.leadershipMembers.map((mem, idx) => (
            <div
              key={`leader-${idx}`}
              className="bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 p-4 rounded-[14px] space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[0.6875rem] font-mono uppercase tracking-[0.14em] text-[#6E542B]">
                  Member {idx + 1}
                </span>
                {draft.teamConfig.leadershipMembers.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove ${mem.name || `executive ${idx + 1}`}`}
                    onClick={() =>
                      setDraft({
                        ...draft,
                        teamConfig: {
                          ...draft.teamConfig,
                          leadershipMembers: draft.teamConfig.leadershipMembers.filter((_, i) => i !== idx),
                        },
                      })
                    }
                    className="p-1.5 rounded-[8px] text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={mem.name}
                  placeholder="Full Name"
                  onChange={(e) => {
                    const next = [...draft.teamConfig.leadershipMembers];
                    next[idx] = { ...mem, name: e.target.value };
                    setDraft({
                      ...draft,
                      teamConfig: { ...draft.teamConfig, leadershipMembers: next },
                    });
                  }}
                  className="rounded-[8px] border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] px-2.5 py-1.5 text-[0.8125rem] font-medium"
                />
                <input
                  type="text"
                  value={mem.role}
                  placeholder="Designation (e.g. CEO, MD & CFO, COO)"
                  onChange={(e) => {
                    const next = [...draft.teamConfig.leadershipMembers];
                    next[idx] = { ...mem, role: e.target.value };
                    setDraft({
                      ...draft,
                      teamConfig: { ...draft.teamConfig, leadershipMembers: next },
                    });
                  }}
                  className="rounded-[8px] border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] px-2.5 py-1.5 text-[0.8125rem]"
                />
              </div>
              <input
                type="text"
                value={mem.focus || ""}
                placeholder="Leadership Focus / Credentials"
                onChange={(e) => {
                  const next = [...draft.teamConfig.leadershipMembers];
                  next[idx] = { ...mem, focus: e.target.value };
                  setDraft({
                    ...draft,
                    teamConfig: { ...draft.teamConfig, leadershipMembers: next },
                  });
                }}
                className="w-[100%] rounded-[8px] border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] px-2.5 py-1.5 text-[0.8125rem]"
              />
              <ImageUploadField
                label={`${mem.name || "Executive"} Portrait Photo`}
                helper="Upload a real clear portrait (JPEG/PNG/WebP) or paste URL below"
                value={mem.photoUrl}
                onChange={(nextUrl) => {
                  const next = [...draft.teamConfig.leadershipMembers];
                  next[idx] = { ...mem, photoUrl: nextUrl };
                  setDraft({
                    ...draft,
                    teamConfig: { ...draft.teamConfig, leadershipMembers: next },
                  });
                }}
                maxDimension={800}
                previewClassName="w-14 h-14 rounded-full"
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (subTab === "cookies_visibility") {
    const vis = draft.featureVisibility;
    return (
      <div className="space-y-5">
        <div className="space-y-1 border-b-[1px] border-[#1D1D1F]/10 pb-3">
          <span className="inline-flex items-center gap-1.5 text-[0.6875rem] font-mono uppercase tracking-[0.16em] text-[#6E542B]">
            <Eye className="w-3.5 h-3.5" />
            <span>Global Page Visibility &amp; Cookie Notice</span>
          </span>
          <p className="text-[0.8125rem] text-[#5A5D64]">
            Show or hide major tools and pages across top navigation, drawer directory, and homepage docks.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { k: "showEmiCalculator", label: "Show EMI Calculator Link & Tool" },
            { k: "showReraLedger", label: "Show RERA Disclosure Links" },
            { k: "showGallery360", label: "Show Visual Gallery & 360 Tour" },
            { k: "showBlogJournal", label: "Show Real Estate Journal" },
            { k: "showScheduleVisitCta", label: "Show Schedule Visit Buttons" },
            { k: "showWhatsAppFab", label: "Show Floating WhatsApp Button" },
          ].map((item) => {
            const key = item.k as keyof CmsState["featureVisibility"];
            return (
              <label
                key={item.k}
                className="flex items-center gap-2.5 rounded-[14px] border-[1px] border-[#1D1D1F]/12 bg-[#FBFBFD] px-3.5 py-2.5 text-[0.8125rem] font-medium cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={vis[key]}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      featureVisibility: { ...vis, [key]: e.target.checked },
                    })
                  }
                  className="accent-[#6E542B]"
                />
                <span>{item.label}</span>
              </label>
            );
          })}
        </div>

        <div className="space-y-3 pt-2 border-t-[1px] border-[#1D1D1F]/10">
          <span className="inline-flex items-center gap-1.5 text-[0.75rem] font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 text-[#8D7147]" />
            <span>/cookies &amp; /privacy-rights Statutory Text</span>
          </span>
          <input
            type="text"
            value={draft.legalExtra.cookiesSubtitle}
            onChange={(e) =>
              setDraft({
                ...draft,
                legalExtra: { ...draft.legalExtra, cookiesSubtitle: e.target.value },
              })
            }
            placeholder="Cookie page subtitle"
            className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3 py-2 text-[0.8125rem]"
          />
          <textarea
            rows={2}
            value={draft.legalExtra.cookiesStrictNote}
            onChange={(e) =>
              setDraft({
                ...draft,
                legalExtra: { ...draft.legalExtra, cookiesStrictNote: e.target.value },
              })
            }
            placeholder="Strictly necessary session storage explanation"
            className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3 py-2 text-[0.8125rem]"
          />
          <textarea
            rows={2}
            value={draft.legalExtra.privacyRightsIntro}
            onChange={(e) =>
              setDraft({
                ...draft,
                legalExtra: { ...draft.legalExtra, privacyRightsIntro: e.target.value },
              })
            }
            placeholder="DPDP Rights form introduction"
            className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3 py-2 text-[0.8125rem]"
          />
        </div>
      </div>
    );
  }

  return null;
}
