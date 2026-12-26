"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useSiteData } from "@/components/SiteDataProvider";
import ImageUploadField from "@/components/admin/ImageUploadField";
import {
  StudioPagesAndConfigPanel,
  type ExtendedLegalSubTab,
} from "@/components/admin/StudioPagesAndConfigPanel";
import StudioCrmAutomationsPanel from "@/components/admin/StudioCrmAutomationsPanel";
import StudioAnalyticsOverview from "@/components/admin/StudioAnalyticsOverview";
import StudioSecurityPanel from "@/components/admin/StudioSecurityPanel";
import {
  getDefaultCmsState,
  type CmsProjectItem,
  type CmsState,
  type FloorNumberKey,
  type UnitAvailabilityStatus,
} from "@/lib/cms-shared";
import { getAdminPortalHref } from "@/lib/superadmin-url";
import {
  BarChart3,
  Building2,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  Home,
  Inbox,
  KeyRound,
  LogOut,
  Monitor,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Trash2,
} from "lucide-react";

type StudioTab =
  | "overview"
  | "inbox"
  | "brand_home"
  | "projects"
  | "pages";
type LegalSubTab = ExtendedLegalSubTab | "contact_slots" | "security";

interface AdminInquiryItem {
  id: string;
  createdAt: string;
  source: string;
  department: "sales" | "technical";
  status: "new" | "contacted" | "scheduled" | "resolved";
  name: string;
  phone: string;
  email?: string;
  unitPreference?: string;
  preferredDate?: string;
  timeSlot?: string;
  requirement?: string;
  message?: string;
}

interface DsrItem {
  id: string;
  createdAt: string;
  requestType: string;
  status: "received" | "in-review" | "fulfilled" | "closed";
  name: string;
  email: string;
  phone: string;
  details: string;
}

const PREVIEW_ROUTES = [
  { label: "Home", path: "/" },
  { label: "Shree Tower", path: "/shree-tower" },
  { label: "Projects", path: "/projects" },
  { label: "Amenities", path: "/amenities" },
  { label: "EMI Calc", path: "/emi-calculator" },
  { label: "Gallery", path: "/gallery" },
  { label: "Team", path: "/team" },
  { label: "About", path: "/about" },
  { label: "FAQs", path: "/faqs" },
  { label: "Blog", path: "/blog" },
  { label: "Book Visit", path: "/schedule-site-visit" },
  { label: "Contact", path: "/contact" },
  { label: "RERA", path: "/rera-disclaimer" },
  { label: "Privacy", path: "/privacy-policy" },
  { label: "Rights", path: "/privacy-rights" },
  { label: "Cookies", path: "/cookies" },
  { label: "Terms", path: "/terms-and-conditions" },
];

const NEXT_STATUS: Record<UnitAvailabilityStatus, UnitAvailabilityStatus> = {
  Available: "Limited",
  Limited: "Reserved",
  Reserved: "Available",
};

function statusBadgeStyle(status: UnitAvailabilityStatus) {
  if (status === "Available") {
    return "bg-emerald-50 text-emerald-800 border-emerald-200 hover:border-emerald-400";
  }
  if (status === "Limited") {
    return "bg-amber-50 text-amber-800 border-amber-200 hover:border-amber-400";
  }
  return "bg-[#F5F5F7] text-[#5A5D64] border-[#1D1D1F]/15 hover:border-[#1D1D1F]/30";
}

export default function SuperadminWebsiteStudioPage() {
  const router = useRouter();
  const siteCtx = useSiteData();

  const [authChecked, setAuthChecked] = useState(false);
  const [authedEmail, setAuthedEmail] = useState("");

  const [publishedCms, setPublishedCms] = useState<CmsState | null>(siteCtx?.cms || null);
  const [draft, setDraft] = useState<CmsState | null>(siteCtx?.cms || null);
  const [hasServerRollback, setHasServerRollback] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const siteCtxRef = useRef(siteCtx);
  siteCtxRef.current = siteCtx;
  const draftRef = useRef<CmsState | null>(draft);
  draftRef.current = draft;
  const didInitRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  const [tab, setTab] = useState<StudioTab>("overview");
  const [legalTab, setLegalTab] = useState<LegalSubTab>("about");
  const [mobilePane, setMobilePane] = useState<"editor" | "preview">("editor");

  const [previewPath, setPreviewPath] = useState("/");
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const [newTimeSlot, setNewTimeSlot] = useState("");
  const [leads, setLeads] = useState<AdminInquiryItem[]>([]);
  const [dsrItems, setDsrItems] = useState<DsrItem[]>([]);

  const showToast = useCallback((kind: "ok" | "err", text: string) => {
    setToast({ kind, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const hasUnsavedChanges = useMemo(() => {
    if (!draft || !publishedCms) return false;
    return JSON.stringify(draft) !== JSON.stringify(publishedCms);
  }, [draft, publishedCms]);

  const pushDraftToPreviewIframe = useCallback((cmsToSend: CmsState | null) => {
    if (!cmsToSend || !iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      { type: "RASHI_CMS_DRAFT_PREVIEW", cms: cmsToSend },
      window.location.origin
    );
  }, []);

  // Automatically debounce live preview sync (90ms) so fast typing never floods iframe postMessage
  useEffect(() => {
    const t = window.setTimeout(() => pushDraftToPreviewIframe(draft), 90);
    return () => window.clearTimeout(t);
  }, [draft, pushDraftToPreviewIframe]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if ((event.data as { type?: string } | null)?.type === "RASHI_PREVIEW_READY") {
        pushDraftToPreviewIframe(draftRef.current);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [pushDraftToPreviewIframe]);

  // Auto-switch preview page helper when changing main editor tab for intuitive WYSIWYG flow
  const handleSelectTab = (nextTab: StudioTab) => {
    setTab(nextTab);
    if (nextTab === "overview" || nextTab === "brand_home") setPreviewPath("/");
    else if (nextTab === "projects") setPreviewPath("/projects");
    else if (nextTab === "pages") {
      if (legalTab === "about") setPreviewPath("/about");
      else if (legalTab === "privacy") setPreviewPath("/privacy-policy");
      else if (legalTab === "terms") setPreviewPath("/terms-and-conditions");
      else if (legalTab === "rera") setPreviewPath("/rera-disclaimer");
      else if (legalTab === "emi") setPreviewPath("/emi-calculator");
      else if (legalTab === "amenities_team") setPreviewPath("/team");
      else if (legalTab === "cookies_visibility") setPreviewPath("/cookies");
      else if (legalTab === "contact_slots") setPreviewPath("/contact");
      else setPreviewPath("/faqs");
    }
  };

  const loadStudioData = useCallback(async () => {
    try {
      const meRes = await fetch("/api/superadmin/auth/me", { cache: "no-store" });
      if (!meRes.ok) {
        router.replace(getAdminPortalHref("/superadmin", window.location.host));
        return;
      }
      const me = await meRes.json();
      setAuthedEmail(me.email || "Admin");
      setAuthChecked(true);

      const [cmsRes, inqRes, dsrRes] = await Promise.all([
        fetch("/api/superadmin/cms", { cache: "no-store" }),
        fetch("/api/inquiries?limit=50", { cache: "no-store" }),
        fetch("/api/privacy-rights", { cache: "no-store" }),
      ]);

      if (cmsRes.ok) {
        const cj = await cmsRes.json();
        if (cj?.cms) {
          setPublishedCms(cj.cms);
          setDraft(cj.cms);
          setHasServerRollback(Boolean(cj.hasRollback));
          siteCtxRef.current?.setCms(cj.cms);
        }
      }
      if (inqRes.ok) {
        const ij = await inqRes.json();
        setLeads(Array.isArray(ij.items) ? ij.items : []);
      }
      if (dsrRes.ok) {
        const dj = await dsrRes.json();
        setDsrItems(Array.isArray(dj.items) ? dj.items : []);
      }
    } catch {
      showToast("err", "Unable to load website studio data.");
    }
  }, [router, showToast]);

  // Strictly run ONCE on mount so typing, publishing, or context updates NEVER reset user edits!
  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    loadStudioData();
  }, [loadStudioData]);

  const handlePublish = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const res = await fetch("/api/superadmin/cms", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cms: draft }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || "Unable to publish changes.");
      }
      setPublishedCms(json.cms);
      setDraft(json.cms);
      setHasServerRollback(Boolean(json.hasRollback));
      siteCtxRef.current?.setCms(json.cms);
      router.refresh();
      showToast("ok", "Website updated live!");
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Could not save changes.");
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardDraft = () => {
    if (!publishedCms) return;
    setDraft(publishedCms);
    showToast("ok", "Unsaved draft discarded.");
  };

  const handleRollbackPrevious = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/superadmin/cms", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rollback" }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok || !json.rolledBack) {
        showToast("err", "No previous published version saved yet.");
        return;
      }
      setPublishedCms(json.cms);
      setDraft(json.cms);
      siteCtxRef.current?.setCms(json.cms);
      router.refresh();
      showToast("ok", "Rolled back to the previous published version!");
    } catch {
      showToast("err", "Unable to rollback right now.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetCurrentPageSection = () => {
    if (!draft) return;
    const defaults = getDefaultCmsState();
    let nextDraft = { ...draft };
    let label = "this page";

    if (tab === "brand_home") {
      label = "Brand, Home & Floor Availability";
      nextDraft = {
        ...nextDraft,
        brand: {
          ...nextDraft.brand,
          company_name: defaults.brand.company_name,
          rera_registration: defaults.brand.rera_registration,
          logo_url: defaults.brand.logo_url,
          favicon_url: defaults.brand.favicon_url,
          share_banner_url: defaults.brand.share_banner_url,
        },
        seo: { ...defaults.seo },
        hero: { ...defaults.hero },
        floorAvailability: defaults.floorAvailability,
        units: defaults.units,
        imageAlts: { ...defaults.imageAlts },
      };
    } else if (tab === "projects") {
      label = "Projects & Photos";
      nextDraft = { ...nextDraft, projectsList: defaults.projectsList };
    } else if (tab === "pages") {
      if (legalTab === "contact_slots") {
        label = "Time Slots & Contact Desk";
        nextDraft = {
          ...nextDraft,
          brand: {
            ...nextDraft.brand,
            phone_primary: defaults.brand.phone_primary,
            phone_secondary: defaults.brand.phone_secondary,
            email: defaults.brand.email,
            whatsapp: defaults.brand.whatsapp,
            office_address: defaults.brand.office_address,
            grievance_officer_name: defaults.brand.grievance_officer_name,
            grievance_officer_email: defaults.brand.grievance_officer_email,
          },
          bookingConfig: { ...defaults.bookingConfig },
        };
      } else if (legalTab === "about") {
        label = "About Page";
        nextDraft = {
          ...nextDraft,
          pages: {
            ...nextDraft.pages,
            aboutSubtitle: defaults.pages.aboutSubtitle,
            aboutMission: defaults.pages.aboutMission,
            aboutVision: defaults.pages.aboutVision,
          },
        };
      } else if (legalTab === "privacy") {
        label = "Privacy Policy";
        nextDraft = {
          ...nextDraft,
          pages: {
            ...nextDraft.pages,
            privacyIntro: defaults.pages.privacyIntro,
            privacySections: defaults.pages.privacySections,
          },
        };
      } else if (legalTab === "terms") {
        label = "Terms & Conditions";
        nextDraft = {
          ...nextDraft,
          pages: {
            ...nextDraft.pages,
            termsIntro: defaults.pages.termsIntro,
            termsSections: defaults.pages.termsSections,
          },
        };
      } else if (legalTab === "rera") {
        label = "RERA Disclaimer";
        nextDraft = {
          ...nextDraft,
          pages: {
            ...nextDraft.pages,
            reraIntro: defaults.pages.reraIntro,
            reraSections: defaults.pages.reraSections,
          },
          reraConfig: defaults.reraConfig,
        };
      } else if (legalTab === "emi") {
        label = "EMI Calculator";
        nextDraft = { ...nextDraft, emiConfig: defaults.emiConfig };
      } else if (legalTab === "amenities_team") {
        label = "Amenities & Team";
        nextDraft = {
          ...nextDraft,
          shree_tower: defaults.shree_tower,
          teamConfig: defaults.teamConfig,
        };
      } else if (legalTab === "cookies_visibility") {
        label = "Visibility & Cookies";
        nextDraft = {
          ...nextDraft,
          legalExtra: defaults.legalExtra,
          featureVisibility: defaults.featureVisibility,
        };
      } else if (legalTab === "faqs") {
        label = "Buyer FAQs";
        nextDraft = { ...nextDraft, faqs: defaults.faqs };
      }
    }

    setDraft(nextDraft);
    showToast("ok", `Reset ${label} in preview — click Publish to save live.`);
  };

  const handleResetDefaults = async () => {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Reset the entire published website back to factory defaults?")
    ) {
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/superadmin/cms", { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json?.cms) {
        throw new Error(json?.error || "Unable to restore defaults.");
      }
      setPublishedCms(json.cms);
      setDraft(json.cms);
      setHasServerRollback(true);
      siteCtxRef.current?.setCms(json.cms);
      router.refresh();
      showToast("ok", "Restored original Rashi Real Estate website content.");
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Unable to restore defaults.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddProject = () => {
    if (!draft) return;
    const nextProject: CmsProjectItem = {
      id: `project-${Date.now()}`,
      name: "New Rashi Residence",
      location: "Guwahati, Assam",
      reraNo: "Assam RERA Pending / Applied",
      statusBadge: "Upcoming Launch",
      configurations: "2 & 3 BHK Apartments",
      architecture: "Modern Vastu-Compliant Tower",
      overview:
        "Thoughtfully planned residential development with sunlit balconies, covered parking, and direct connectivity.",
      ctaLabel: "Enquire About Project",
      isFlagship: false,
      gallery: [
        {
          url: "/assets/projects/shree-tower.webp",
          alt: "New residential project exterior illustration",
        },
      ],
    };
    setDraft({
      ...draft,
      projectsList: [...draft.projectsList, nextProject],
    });
    setPreviewPath("/projects");
    showToast("ok", "Added new project card — customize details & upload photos!");
  };

  const handleLeadStatus = async (id: string, nextStatus: AdminInquiryItem["status"]) => {
    const prev = leads;
    setLeads((cur) => cur.map((x) => (x.id === id ? { ...x, status: nextStatus } : x)));
    const res = await fetch("/api/inquiries", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: nextStatus }),
    });
    if (!res.ok) {
      setLeads(prev);
      showToast("err", "Unable to update lead status.");
    }
  };

  const handleDsrStatus = async (id: string, nextStatus: DsrItem["status"]) => {
    const prev = dsrItems;
    setDsrItems((cur) => cur.map((x) => (x.id === id ? { ...x, status: nextStatus } : x)));
    const res = await fetch("/api/privacy-rights", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: nextStatus }),
    });
    if (!res.ok) {
      setDsrItems(prev);
      showToast("err", "Unable to update privacy request.");
    }
  };

  const handleLogout = async () => {
    await fetch("/api/superadmin/auth/logout", { method: "POST" });
    router.replace(getAdminPortalHref("/superadmin", window.location.host));
  };

  if (!authChecked || !draft) {
    return (
      <div className="min-h-screen bg-[#FBFBFD] text-[#1D1D1F] flex items-center justify-center font-mono text-[0.8125rem] text-[#6E542B]">
        Opening Website Studio...
      </div>
    );
  }

  const showSplitPreview = tab !== "overview" && tab !== "inbox";

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] pb-12 overflow-x-clip">
      {/* ================================================================= */}
      {/* TOP GLASS HEADER (Identical Apple Titanium & Warm Alabaster Style) */}
      {/* ================================================================= */}
      <header className="sticky top-0 z-50 bg-[#FBFBFD]/95 lg:backdrop-blur-2xl border-b-[1px] border-[#1D1D1F]/10 px-4 sm:px-6 lg:px-8 py-3 shadow-[0_6px_28px_rgba(0,0,0,0.04)]">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-[10px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/15 p-1 flex items-center justify-center shrink-0">
              <img
                src={draft.brand.logo_url}
                alt={draft.brand.company_name}
                className="w-[100%] h-[100%] object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="font-serif text-[1.125rem] text-[#1D1D1F] leading-none truncate">
                {draft.brand.company_name} Studio
              </p>
              <span className="text-[0.6875rem] font-mono text-[#6E542B] block truncate">
                Live Visual Editor · {authedEmail}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {tab !== "inbox" && tab !== "overview" && (
              <button
                type="button"
                onClick={handleResetCurrentPageSection}
                title="Reset only this current page section back to original default"
                className="py-[0.5em] px-[1em] rounded-full border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] hover:border-[#8D7147] text-[0.75rem] font-medium text-[#1D1D1F] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#8D7147]" />
                <span>Reset Page</span>
              </button>
            )}

            {hasServerRollback && (
              <button
                type="button"
                onClick={handleRollbackPrevious}
                disabled={saving}
                title="Rollback published website to the previous version"
                className="py-[0.5em] px-[1em] rounded-full border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] hover:border-amber-500 text-[0.75rem] font-medium text-[#1D1D1F] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                <span>Rollback Previous</span>
              </button>
            )}

            {hasUnsavedChanges ? (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border-[1px] border-amber-300 px-3 py-1.5 text-[0.6875rem] font-mono text-amber-800">
                  <Sparkles className="w-3 h-3" />
                  <span>Previewing Unsaved</span>
                </span>
                <button
                  type="button"
                  onClick={handleDiscardDraft}
                  className="py-[0.5em] px-[1em] rounded-full border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] hover:border-red-300 text-[0.75rem] font-medium text-[#1D1D1F] cursor-pointer"
                >
                  Discard
                </button>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border-[1px] border-emerald-200 px-3 py-1.5 text-[0.6875rem] font-mono text-emerald-800">
                <CheckCircle2 className="w-3 h-3" />
                <span>All Changes Live</span>
              </span>
            )}

            <button
              type="button"
              onClick={handlePublish}
              disabled={saving}
              className="btn-emerald-rect text-[0.75rem] cursor-pointer disabled:opacity-60 active:scale-[0.98]"
            >
              <Save className="w-3.5 h-3.5 text-[#D4BE98]" />
              <span>{saving ? "Publishing..." : "Publish to Website"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTab("pages");
                setLegalTab("security");
              }}
              className="py-[0.5em] px-[1em] rounded-full border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] hover:border-[#6E542B] text-[0.75rem] font-medium text-[#1D1D1F] inline-flex items-center gap-1.5 cursor-pointer"
              title="Password rotation & recovery codes"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#6E542B]" />
              <span className="hidden md:inline">Security</span>
            </button>

            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-hairline-dark text-[0.75rem] hidden sm:inline-flex"
            >
              <span>View Site</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="py-[0.5em] px-[1em] rounded-full border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] hover:bg-[#111214] hover:text-[#FFFFFF] text-[0.75rem] font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 space-y-5">
        {toast && (
          <div
            role="status"
            className={`rounded-[16px] px-4 py-3 text-[0.8125rem] font-medium flex items-center gap-2 border-[1px] shadow-sm ${
              toast.kind === "ok"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            {toast.kind === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0 text-red-700" />
            )}
            <span>{toast.text}</span>
          </div>
        )}

        {/* Section Tabs — 5 Clear Plain-English Workspaces */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="flex flex-wrap gap-2">
            {[
              { id: "overview", label: "1. Overview & Reports", icon: BarChart3 },
              { id: "inbox", label: `2. Leads & WhatsApp (${leads.length})`, icon: Inbox },
              { id: "brand_home", label: "3. Brand, Home & Floors", icon: Home },
              { id: "projects", label: "4. Projects & Photos", icon: Building2 },
              { id: "pages", label: "5. Pages, Team, EMI & Contact", icon: FileText },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id as StudioTab)}
                  className={`py-[0.55em] px-[1.15em] rounded-full text-[0.75rem] font-medium inline-flex items-center gap-2 border-[1px] transition-all cursor-pointer ${
                    active
                      ? "bg-[#1D1D1F] text-[#FFFFFF] border-[#1D1D1F] shadow-[0_6px_18px_rgba(17,18,20,0.16)]"
                      : "bg-[#FFFFFF] text-[#424245] border-[#1D1D1F]/12 hover:border-[#8D7147]"
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? "text-[#D4BE98]" : "text-[#8D7147]"}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Mobile Screen Mode Switch */}
          {showSplitPreview && (
            <div className="flex xl:hidden items-center gap-1 p-1 rounded-full bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/15">
              <button
                type="button"
                onClick={() => setMobilePane("editor")}
                className={`py-[0.4em] px-[0.9em] rounded-full text-[0.75rem] font-medium cursor-pointer ${
                  mobilePane === "editor" ? "bg-[#1D1D1F] text-[#FFFFFF]" : "text-[#5A5D64]"
                }`}
              >
                Editor
              </button>
              <button
                type="button"
                onClick={() => setMobilePane("preview")}
                className={`py-[0.4em] px-[0.9em] rounded-full text-[0.75rem] font-medium inline-flex items-center gap-1 cursor-pointer ${
                  mobilePane === "preview" ? "bg-[#1D1D1F] text-[#FFFFFF]" : "text-[#5A5D64]"
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Live Preview</span>
              </button>
            </div>
          )}
        </div>

        {/* ================================================================= */}
        {/* MAIN STUDIO (FULL WIDTH FOR REPORTS/CRM, 50/50 FOR VISUAL EDITOR) */}
        {/* ================================================================= */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT / FULL: CLEAN LUXURY WORKSPACE */}
          <div
            className={`${
              showSplitPreview ? "xl:col-span-6" : "xl:col-span-12"
            } min-w-0 space-y-5 ${
              showSplitPreview && mobilePane === "preview" ? "hidden xl:block" : "block"
            }`}
          >
            <AnimatePresence mode="wait">
              {/* TAB 0: EXECUTIVE ANALYTICS & REPORTS */}
              {tab === "overview" && (
                <motion.div
                  key="overview"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                >
                  <StudioAnalyticsOverview
                    draft={draft}
                    leads={leads}
                    dsrItems={dsrItems}
                    onJumpTab={(target) => handleSelectTab(target)}
                  />
                </motion.div>
              )}

              {/* TAB 3: BRAND, HOME HERO & FLOOR AVAILABILITY */}
              {tab === "brand_home" && (
                <motion.div
                  key="brand_home"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-5"
                >
                  <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 sm:p-7 space-y-5 shadow-[0_12px_32px_rgba(17,18,20,0.05)]">
                    <div className="flex items-center justify-between border-b-[1px] border-[#1D1D1F]/10 pb-3.5">
                      <div>
                        <h2 className="font-serif text-[1.5rem] text-[#1D1D1F]">
                          Brand Identity, Logo &amp; Favicon
                        </h2>
                        <p className="text-[0.8125rem] text-[#5A5D64]">
                          Changes appear instantly in the website preview on the right.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleResetDefaults}
                        className="inline-flex items-center gap-1 text-[0.75rem] text-[#5A5D64] hover:text-red-700 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset All</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[0.75rem] font-medium text-[#1D1D1F] mb-1">
                          Company Name
                        </label>
                        <input
                          type="text"
                          value={draft.brand.company_name}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              brand: { ...draft.brand, company_name: e.target.value },
                            })
                          }
                          className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2.5 text-[0.875rem]"
                        />
                      </div>
                      <div>
                        <label className="block text-[0.75rem] font-medium text-[#1D1D1F] mb-1">
                          Assam RERA Number
                        </label>
                        <input
                          type="text"
                          value={draft.brand.rera_registration}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              brand: { ...draft.brand, rera_registration: e.target.value },
                            })
                          }
                          className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2.5 text-[0.875rem]"
                        />
                      </div>
                    </div>

                    <ImageUploadField
                      label="Website Logo"
                      helper="Displayed in the top navigation bar and studio header."
                      value={draft.brand.logo_url}
                      maxDimension={400}
                      previewClassName="w-16 h-14"
                      onChange={(url) =>
                        setDraft({ ...draft, brand: { ...draft.brand, logo_url: url } })
                      }
                    />

                    <ImageUploadField
                      label="Browser Tab Favicon"
                      helper="Small icon shown on browser tabs and bookmarks."
                      value={draft.brand.favicon_url}
                      maxDimension={256}
                      previewClassName="w-14 h-14"
                      onChange={(url) =>
                        setDraft({ ...draft, brand: { ...draft.brand, favicon_url: url } })
                      }
                    />
                  </div>

                  {/* Link Share Banner + Live WhatsApp Link Preview Card */}
                  <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 sm:p-7 space-y-5 shadow-[0_12px_32px_rgba(17,18,20,0.05)]">
                    <div>
                      <h2 className="font-serif text-[1.5rem] text-[#1D1D1F]">
                        WhatsApp &amp; Social Link Banner Preview
                      </h2>
                      <p className="text-[0.8125rem] text-[#5A5D64]">
                        What homebuyers see when you share your website link on WhatsApp or Facebook.
                      </p>
                    </div>

                    <ImageUploadField
                      label="Link Share Preview Image (1200×630 recommended)"
                      value={draft.brand.share_banner_url}
                      maxDimension={1280}
                      previewClassName="w-28 h-16"
                      onChange={(url) =>
                        setDraft({
                          ...draft,
                          brand: { ...draft.brand, share_banner_url: url },
                        })
                      }
                    />

                    <div className="grid grid-cols-1 gap-3.5">
                      <div>
                        <label className="block text-[0.75rem] font-medium text-[#1D1D1F] mb-1">
                          Share Headline
                        </label>
                        <input
                          type="text"
                          value={draft.seo.meta_title}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              seo: { ...draft.seo, meta_title: e.target.value },
                            })
                          }
                          className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2.5 text-[0.875rem]"
                        />
                      </div>
                      <div>
                        <label className="block text-[0.75rem] font-medium text-[#1D1D1F] mb-1">
                          Share Summary Description
                        </label>
                        <textarea
                          rows={2}
                          value={draft.seo.meta_description}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              seo: { ...draft.seo, meta_description: e.target.value },
                            })
                          }
                          className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2.5 text-[0.875rem]"
                        />
                      </div>
                    </div>

                    {/* Visual WhatsApp Card Mockup */}
                    <div className="rounded-[18px] bg-[#ECE5DD] p-4 border-[1px] border-[#1D1D1F]/10">
                      <span className="text-[0.6875rem] font-mono uppercase tracking-wider text-[#5A5D64] block mb-2">
                        WhatsApp Share Card Preview
                      </span>
                      <div className="max-w-sm rounded-[14px] overflow-hidden bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 shadow-sm">
                        <div className="h-36 w-[100%] bg-[#0B0B0D] overflow-hidden">
                          <img
                            src={draft.brand.share_banner_url}
                            alt="WhatsApp link banner preview"
                            className="w-[100%] h-[100%] object-cover"
                          />
                        </div>
                        <div className="p-3 space-y-1">
                          <p className="font-semibold text-[0.8125rem] text-[#1D1D1F] line-clamp-1">
                            {draft.seo.meta_title}
                          </p>
                          <p className="text-[0.75rem] text-[#5A5D64] line-clamp-2">
                            {draft.seo.meta_description}
                          </p>
                          <span className="text-[0.6875rem] font-mono text-[#6E542B] block">
                            rashirealestate.com
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 sm:p-7 space-y-4 shadow-[0_12px_32px_rgba(17,18,20,0.05)]">
                    <h2 className="font-serif text-[1.5rem] text-[#1D1D1F]">
                      Homepage Hero Words
                    </h2>
                    <div className="space-y-3.5">
                      <div>
                        <label className="block text-[0.75rem] font-medium text-[#1D1D1F] mb-1">
                          Top RERA Location Line
                        </label>
                        <input
                          type="text"
                          value={draft.hero.eyebrow}
                          onChange={(e) =>
                            setDraft({ ...draft, hero: { ...draft.hero, eyebrow: e.target.value } })
                          }
                          className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2.5 text-[0.875rem]"
                        />
                      </div>
                      <div>
                        <label className="block text-[0.75rem] font-medium text-[#1D1D1F] mb-1">
                          Hero Main Title
                        </label>
                        <input
                          type="text"
                          value={draft.hero.headline}
                          onChange={(e) =>
                            setDraft({ ...draft, hero: { ...draft.hero, headline: e.target.value } })
                          }
                          className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2.5 text-[0.875rem]"
                        />
                      </div>
                      <div>
                        <label className="block text-[0.75rem] font-medium text-[#1D1D1F] mb-1">
                          Hero Instruction Line
                        </label>
                        <textarea
                          rows={2}
                          value={draft.hero.subheadline}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              hero: { ...draft.hero, subheadline: e.target.value },
                            })
                          }
                          className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2.5 text-[0.875rem]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Floor-by-Floor Availability Grid */}
                  <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 sm:p-7 space-y-5 shadow-[0_12px_32px_rgba(17,18,20,0.05)]">
                    <div>
                      <h2 className="font-serif text-[1.5rem] text-[#1D1D1F]">
                        Floor Availability by Wing (Floors 1–6)
                      </h2>
                      <p className="text-[0.8125rem] text-[#5A5D64]">
                        Click any floor pill to switch between <strong>Available</strong>,{" "}
                        <strong>Limited</strong>, and <strong>Reserved</strong>. Watch the live hero dock update immediately.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      {(["Block A", "Block B"] as const).map((blk) => (
                        <div
                          key={blk}
                          className="rounded-[18px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-serif text-[1.125rem] text-[#1D1D1F]">{blk}</span>
                            <span className="text-[0.6875rem] font-mono text-[#6E542B]">
                              {blk === "Block A" ? "56 Units" : "36 Units"}
                            </span>
                          </div>
                          <div className="space-y-2">
                            {(["6", "5", "4", "3", "2", "1"] as FloorNumberKey[]).map((flr) => {
                              const st = draft.floorAvailability[blk][flr];
                              return (
                                <button
                                  key={flr}
                                  type="button"
                                  onClick={() =>
                                    setDraft({
                                      ...draft,
                                      floorAvailability: {
                                        ...draft.floorAvailability,
                                        [blk]: {
                                          ...draft.floorAvailability[blk],
                                          [flr]: NEXT_STATUS[st],
                                        },
                                      },
                                    })
                                  }
                                  className={`w-[100%] py-[0.55em] px-[1em] rounded-[12px] border-[1px] flex items-center justify-between text-[0.8125rem] font-medium transition-all cursor-pointer ${statusBadgeStyle(
                                    st
                                  )}`}
                                >
                                  <span className="font-mono">Floor 0{flr}</span>
                                  <span>{st}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Unit A-N Availability Matrix */}
                  <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 sm:p-7 space-y-4 shadow-[0_12px_32px_rgba(17,18,20,0.05)]">
                    <div>
                      <h2 className="font-serif text-[1.375rem] text-[#1D1D1F]">
                        Unit A–N Availability Status
                      </h2>
                      <p className="text-[0.8125rem] text-[#5A5D64]">
                        Click any apartment unit card to toggle between{" "}
                        <strong>Available</strong>, <strong>Limited</strong>, and{" "}
                        <strong>Reserved</strong> on the homepage Floor &amp; Unit explorer.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {draft.units.map((unit, idx) => (
                        <button
                          key={unit.id}
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              units: draft.units.map((item, uIdx) =>
                                uIdx === idx
                                  ? { ...item, availability: NEXT_STATUS[item.availability] }
                                  : item
                              ),
                            })
                          }
                          className={`rounded-[14px] border-[1px] py-[0.65em] px-[0.95em] text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${statusBadgeStyle(
                            unit.availability
                          )}`}
                        >
                          <div>
                            <span className="font-mono text-[0.75rem] font-semibold block">
                              {unit.id} · {unit.bhk}
                            </span>
                            <span className="text-[0.6875rem] opacity-80 block">
                              {unit.sbuaSqFt.toLocaleString("en-IN")} sq ft · {unit.facing}
                            </span>
                          </div>
                          <span className="font-mono text-[0.75rem] font-semibold shrink-0">
                            {unit.availability}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Image Alt Text Manager */}
                  <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 sm:p-7 space-y-4 shadow-[0_12px_32px_rgba(17,18,20,0.05)]">
                    <h2 className="font-serif text-[1.375rem] text-[#1D1D1F]">
                      Image Descriptions (Accessibility &amp; Google Search)
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {Object.entries(draft.imageAlts).map(([k, val]) => (
                        <div key={k}>
                          <label className="block text-[0.6875rem] font-mono uppercase text-[#6E542B] mb-1">
                            {k.replace(/_/g, " ")}
                          </label>
                          <input
                            type="text"
                            value={val}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                imageAlts: { ...draft.imageAlts, [k]: e.target.value },
                              })
                            }
                            className="w-[100%] rounded-[10px] border-[1px] border-[#1D1D1F]/12 bg-[#FBFBFD] px-3 py-2 text-[0.8125rem]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* TAB 3: PROJECTS & MULTI-PHOTO GALLERIES */}
              {tab === "projects" && (
                <motion.div
                  key="projects"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-5"
                >
                  <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 flex flex-wrap items-center justify-between gap-4 shadow-[0_12px_32px_rgba(17,18,20,0.05)]">
                    <div>
                      <h2 className="font-serif text-[1.5rem] text-[#1D1D1F]">
                        Real Estate Projects &amp; Galleries
                      </h2>
                      <p className="text-[0.8125rem] text-[#5A5D64]">
                        Edit Shree Tower or add new upcoming developments with multiple photos.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddProject}
                      className="btn-emerald-rect text-[0.75rem] cursor-pointer"
                    >
                      <Plus className="w-4 h-4 text-[#D4BE98]" />
                      <span>Add New Project</span>
                    </button>
                  </div>

                  {draft.projectsList.map((proj, pIdx) => (
                    <div
                      key={proj.id}
                      className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 sm:p-7 space-y-5 shadow-[0_12px_32px_rgba(17,18,20,0.05)]"
                    >
                      <div className="flex items-center justify-between border-b-[1px] border-[#1D1D1F]/10 pb-3.5">
                        <div className="flex items-center gap-2.5">
                          <span className="font-serif text-[1.375rem] text-[#1D1D1F]">
                            {proj.name}
                          </span>
                          {proj.isFlagship && (
                            <span className="rounded-full bg-[#F5F5F7] border-[1px] border-[#1D1D1F]/12 px-2.5 py-0.5 text-[0.6875rem] font-mono text-[#6E542B]">
                              Flagship 3D
                            </span>
                          )}
                        </div>
                        {!proj.isFlagship && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraft({
                                ...draft,
                                projectsList: draft.projectsList.filter((_, i) => i !== pIdx),
                              })
                            }
                            className="inline-flex items-center gap-1 text-[0.75rem] text-red-700 hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove Project</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[0.75rem] font-medium mb-1">
                            Project Title
                          </label>
                          <input
                            type="text"
                            value={proj.name}
                            onChange={(e) => {
                              const next = [...draft.projectsList];
                              next[pIdx] = { ...proj, name: e.target.value };
                              setDraft({ ...draft, projectsList: next });
                            }}
                            className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2 text-[0.875rem]"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.75rem] font-medium mb-1">
                            Location
                          </label>
                          <input
                            type="text"
                            value={proj.location}
                            onChange={(e) => {
                              const next = [...draft.projectsList];
                              next[pIdx] = { ...proj, location: e.target.value };
                              setDraft({ ...draft, projectsList: next });
                            }}
                            className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2 text-[0.875rem]"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.75rem] font-medium mb-1">
                            RERA Number
                          </label>
                          <input
                            type="text"
                            value={proj.reraNo}
                            onChange={(e) => {
                              const next = [...draft.projectsList];
                              next[pIdx] = { ...proj, reraNo: e.target.value };
                              setDraft({ ...draft, projectsList: next });
                            }}
                            className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2 text-[0.875rem]"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.75rem] font-medium mb-1">
                            Status Badge (e.g. Ongoing, New Launch, Ready)
                          </label>
                          <input
                            type="text"
                            value={proj.statusBadge}
                            onChange={(e) => {
                              const next = [...draft.projectsList];
                              next[pIdx] = { ...proj, statusBadge: e.target.value };
                              setDraft({ ...draft, projectsList: next });
                            }}
                            className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2 text-[0.875rem]"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.75rem] font-medium mb-1">
                            Apartment Types
                          </label>
                          <input
                            type="text"
                            value={proj.configurations}
                            onChange={(e) => {
                              const next = [...draft.projectsList];
                              next[pIdx] = { ...proj, configurations: e.target.value };
                              setDraft({ ...draft, projectsList: next });
                            }}
                            className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2 text-[0.875rem]"
                          />
                        </div>
                        <div>
                          <label className="block text-[0.75rem] font-medium mb-1">
                            Structure Highlights
                          </label>
                          <input
                            type="text"
                            value={proj.architecture}
                            onChange={(e) => {
                              const next = [...draft.projectsList];
                              next[pIdx] = { ...proj, architecture: e.target.value };
                              setDraft({ ...draft, projectsList: next });
                            }}
                            className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2 text-[0.875rem]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[0.75rem] font-medium mb-1">
                          Project Description
                        </label>
                        <textarea
                          rows={3}
                          value={proj.overview}
                          onChange={(e) => {
                            const next = [...draft.projectsList];
                            next[pIdx] = { ...proj, overview: e.target.value };
                            setDraft({ ...draft, projectsList: next });
                          }}
                          className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2 text-[0.875rem]"
                        />
                      </div>

                      {/* Multi-Photo Upload Gallery per Project */}
                      <div className="space-y-3 pt-2 border-t-[1px] border-[#1D1D1F]/10">
                        <div className="flex items-center justify-between">
                          <span className="text-[0.8125rem] font-semibold text-[#1D1D1F]">
                            Project Pictures ({proj.gallery.length})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...draft.projectsList];
                              next[pIdx] = {
                                ...proj,
                                gallery: [
                                  ...proj.gallery,
                                  {
                                    url: "/assets/projects/aeirial-view.webp",
                                    alt: `${proj.name} photo ${proj.gallery.length + 1}`,
                                  },
                                ],
                              };
                              setDraft({ ...draft, projectsList: next });
                            }}
                            className="inline-flex items-center gap-1 py-[0.4em] px-[0.9em] rounded-full border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] hover:border-[#8D7147] text-[0.75rem] font-medium cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5 text-[#8D7147]" />
                            <span>Add Photo Slot</span>
                          </button>
                        </div>

                        <div className="space-y-3">
                          {proj.gallery.map((pic, gIdx) => (
                            <div key={`${proj.id}-pic-${gIdx}`} className="space-y-2">
                              <ImageUploadField
                                label={`Picture ${gIdx + 1}`}
                                value={pic.url}
                                onChange={(newUrl) => {
                                  const next = [...draft.projectsList];
                                  const gal = [...proj.gallery];
                                  gal[gIdx] = { ...pic, url: newUrl };
                                  next[pIdx] = { ...proj, gallery: gal };
                                  setDraft({ ...draft, projectsList: next });
                                }}
                              />
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={pic.alt}
                                  onChange={(e) => {
                                    const next = [...draft.projectsList];
                                    const gal = [...proj.gallery];
                                    gal[gIdx] = { ...pic, alt: e.target.value };
                                    next[pIdx] = { ...proj, gallery: gal };
                                    setDraft({ ...draft, projectsList: next });
                                  }}
                                  placeholder="Photo caption / alt description"
                                  className="flex-1 rounded-[10px] border-[1px] border-[#1D1D1F]/12 bg-[#FBFBFD] px-3 py-1.5 text-[0.75rem]"
                                />
                                {proj.gallery.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = [...draft.projectsList];
                                      next[pIdx] = {
                                        ...proj,
                                        gallery: proj.gallery.filter((_, i) => i !== gIdx),
                                      };
                                      setDraft({ ...draft, projectsList: next });
                                    }}
                                    aria-label="Remove project photo"
                                    className="p-2 rounded-[10px] border-[1px] border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </motion.div>
              )}

              {/* TAB 4: ABOUT, PRIVACY POLICY, TERMS, RERA & FAQS */}
              {tab === "pages" && (
                <motion.div
                  key="pages"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 sm:p-7 space-y-5 shadow-[0_12px_32px_rgba(17,18,20,0.05)]"
                >
                  <div className="flex flex-wrap gap-2 border-b-[1px] border-[#1D1D1F]/10 pb-4">
                    {[
                      { id: "contact_slots", label: "Contact & Time Slots", route: "/contact" },
                      { id: "amenities_team", label: "Team Photos & Amenities", route: "/team" },
                      { id: "emi", label: "EMI Calculator", route: "/emi-calculator" },
                      { id: "rera", label: "RERA Compliance", route: "/rera-disclaimer" },
                      { id: "about", label: "About Page", route: "/about" },
                      { id: "faqs", label: "Buyer FAQs", route: "/faqs" },
                      { id: "privacy", label: "Privacy Policy", route: "/privacy-policy" },
                      { id: "terms", label: "Terms & Conditions", route: "/terms-and-conditions" },
                      { id: "cookies_visibility", label: "Visibility & Cookies", route: "/cookies" },
                      { id: "security", label: "Password & Recovery", route: "/" },
                    ].map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          setLegalTab(sub.id as LegalSubTab);
                          setPreviewPath(sub.route);
                        }}
                        className={`py-[0.45em] px-[1em] rounded-full text-[0.75rem] font-medium border-[1px] cursor-pointer ${
                          legalTab === sub.id
                            ? "bg-[#6E542B] text-[#FFFFFF] border-[#6E542B]"
                            : "bg-[#FBFBFD] text-[#424245] border-[#1D1D1F]/12"
                        }`}
                      >
                        {sub.label}
                      </button>
                    ))}
                  </div>

                  {legalTab === "about" && (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-[0.75rem] font-medium mb-1">
                          About Header Subtitle
                        </label>
                        <textarea
                          rows={2}
                          value={draft.pages.aboutSubtitle}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              pages: { ...draft.pages, aboutSubtitle: e.target.value },
                            })
                          }
                          className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2.5 text-[0.875rem]"
                        />
                      </div>
                      <div>
                        <label className="block text-[0.75rem] font-medium mb-1">
                          Our Mission
                        </label>
                        <textarea
                          rows={3}
                          value={draft.pages.aboutMission}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              pages: { ...draft.pages, aboutMission: e.target.value },
                            })
                          }
                          className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2.5 text-[0.875rem]"
                        />
                      </div>
                      <div>
                        <label className="block text-[0.75rem] font-medium mb-1">
                          Our Vision
                        </label>
                        <textarea
                          rows={3}
                          value={draft.pages.aboutVision}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              pages: { ...draft.pages, aboutVision: e.target.value },
                            })
                          }
                          className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2.5 text-[0.875rem]"
                        />
                      </div>
                    </div>
                  )}

                  {(legalTab === "privacy" || legalTab === "terms" || legalTab === "rera") && (() => {
                    const introKey =
                      legalTab === "privacy"
                        ? "privacyIntro"
                        : legalTab === "terms"
                        ? "termsIntro"
                        : "reraIntro";
                    const secKey =
                      legalTab === "privacy"
                        ? "privacySections"
                        : legalTab === "terms"
                        ? "termsSections"
                        : "reraSections";
                    const introVal = draft.pages[introKey];
                    const sections = draft.pages[secKey];

                    return (
                      <div className="space-y-4">
                        <div>
                          <label className="block text-[0.75rem] font-medium mb-1">
                            Highlight Notice Summary
                          </label>
                          <textarea
                            rows={3}
                            value={introVal}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                pages: { ...draft.pages, [introKey]: e.target.value },
                              })
                            }
                            className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2.5 text-[0.875rem]"
                          />
                        </div>

                        {sections.map((sec, sIdx) => (
                          <div
                            key={sIdx}
                            className="rounded-[16px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 p-4 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <input
                                type="text"
                                aria-label={`Section ${sIdx + 1} heading`}
                                value={sec.heading}
                                onChange={(e) => {
                                  const next = [...sections];
                                  next[sIdx] = { ...sec, heading: e.target.value };
                                  setDraft({
                                    ...draft,
                                    pages: { ...draft.pages, [secKey]: next },
                                  });
                                }}
                                className="flex-1 rounded-[10px] border-[1px] border-[#1D1D1F]/12 bg-[#FFFFFF] px-3 py-1.5 text-[0.875rem] font-semibold"
                              />
                              <button
                                type="button"
                                aria-label={`Remove section ${sIdx + 1}`}
                                onClick={() =>
                                  setDraft({
                                    ...draft,
                                    pages: {
                                      ...draft.pages,
                                      [secKey]: sections.filter((_, i) => i !== sIdx),
                                    },
                                  })
                                }
                                className="p-1.5 text-red-700 hover:bg-red-50 rounded-[8px] cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                            <textarea
                              rows={3}
                              value={sec.body}
                              onChange={(e) => {
                                const next = [...sections];
                                next[sIdx] = { ...sec, body: e.target.value };
                                setDraft({
                                  ...draft,
                                  pages: { ...draft.pages, [secKey]: next },
                                });
                              }}
                              className="w-[100%] rounded-[10px] border-[1px] border-[#1D1D1F]/12 bg-[#FFFFFF] px-3 py-2 text-[0.8125rem]"
                            />
                          </div>
                        ))}

                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              pages: {
                                ...draft.pages,
                                [secKey]: [
                                  ...sections,
                                  {
                                    heading: `${sections.length + 1}. Additional Clause`,
                                    body: "Enter clear policy details here.",
                                  },
                                ],
                              },
                            })
                          }
                          className="inline-flex items-center gap-1.5 py-[0.5em] px-[1.1em] rounded-full border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] hover:border-[#8D7147] text-[0.75rem] font-medium cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 text-[#8D7147]" />
                          <span>Add Clause Section</span>
                        </button>

                        {legalTab === "rera" && (
                          <div className="space-y-3 pt-4 border-t-[1px] border-[#1D1D1F]/10">
                            <span className="text-[0.8125rem] font-semibold block">
                              Assam RERA Statutory Details (/rera-disclaimer)
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[0.75rem] font-medium mb-1">
                                  Authority Portal URL
                                </label>
                                <input
                                  type="text"
                                  value={draft.reraConfig.authorityUrl}
                                  onChange={(e) =>
                                    setDraft({
                                      ...draft,
                                      reraConfig: {
                                        ...draft.reraConfig,
                                        authorityUrl: e.target.value,
                                      },
                                    })
                                  }
                                  className="w-[100%] rounded-[10px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3 py-2 text-[0.8125rem]"
                                />
                              </div>
                              <div>
                                <label className="block text-[0.75rem] font-medium mb-1">
                                  Structural Warranty (Years)
                                </label>
                                <input
                                  type="number"
                                  value={draft.reraConfig.structuralWarrantyYears}
                                  onChange={(e) =>
                                    setDraft({
                                      ...draft,
                                      reraConfig: {
                                        ...draft.reraConfig,
                                        structuralWarrantyYears: Number(e.target.value) || 5,
                                      },
                                    })
                                  }
                                  className="w-[100%] rounded-[10px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3 py-2 text-[0.8125rem]"
                                />
                              </div>
                            </div>
                            <textarea
                              rows={2}
                              value={draft.reraConfig.escrowBankNote}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  reraConfig: {
                                    ...draft.reraConfig,
                                    escrowBankNote: e.target.value,
                                  },
                                })
                              }
                              placeholder="Separate project escrow compliance disclosure"
                              className="w-[100%] rounded-[10px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3 py-2 text-[0.8125rem]"
                            />
                            <textarea
                              rows={2}
                              value={draft.reraConfig.carpetAreaNote}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  reraConfig: {
                                    ...draft.reraConfig,
                                    carpetAreaNote: e.target.value,
                                  },
                                })
                              }
                              placeholder="Carpet Area vs SBUA explanation"
                              className="w-[100%] rounded-[10px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3 py-2 text-[0.8125rem]"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {legalTab === "faqs" && (
                    <div className="space-y-4">
                      {draft.faqs.map((f, fIdx) => (
                        <div
                          key={fIdx}
                          className="rounded-[16px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 p-4 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              aria-label={`FAQ ${fIdx + 1} question`}
                              value={f.question}
                              onChange={(e) => {
                                const next = [...draft.faqs];
                                next[fIdx] = { ...f, question: e.target.value };
                                setDraft({ ...draft, faqs: next });
                              }}
                              className="flex-1 rounded-[10px] border-[1px] border-[#1D1D1F]/12 bg-[#FFFFFF] px-3 py-1.5 text-[0.875rem] font-semibold"
                            />
                            <button
                              type="button"
                              aria-label={`Remove FAQ ${fIdx + 1}`}
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  faqs: draft.faqs.filter((_, i) => i !== fIdx),
                                })
                              }
                              className="p-1.5 text-red-700 hover:bg-red-50 rounded-[8px] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <textarea
                            rows={2}
                            value={f.answer}
                            onChange={(e) => {
                              const next = [...draft.faqs];
                              next[fIdx] = { ...f, answer: e.target.value };
                              setDraft({ ...draft, faqs: next });
                            }}
                            className="w-[100%] rounded-[10px] border-[1px] border-[#1D1D1F]/12 bg-[#FFFFFF] px-3 py-2 text-[0.8125rem]"
                          />
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            faqs: [
                              ...draft.faqs,
                              {
                                question: "New Buyer Question?",
                                answer: "Provide a helpful verified answer.",
                              },
                            ],
                          })
                        }
                        className="inline-flex items-center gap-1.5 py-[0.5em] px-[1.1em] rounded-full border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] hover:border-[#8D7147] text-[0.75rem] font-medium cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#8D7147]" />
                        <span>Add FAQ</span>
                      </button>
                    </div>
                  )}

                  {legalTab !== "contact_slots" && legalTab !== "security" && (
                    <StudioPagesAndConfigPanel
                      subTab={legalTab as ExtendedLegalSubTab}
                      draft={draft}
                      setDraft={setDraft}
                    />
                  )}

                  {legalTab === "security" && <StudioSecurityPanel showToast={showToast} />}

                  {legalTab === "contact_slots" && (
                    <div className="space-y-5">
                      <div className="space-y-4">
                        <h2 className="font-serif text-[1.5rem] text-[#1D1D1F]">
                          Phone, Email &amp; Guwahati Addresses
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {[
                        { k: "phone_primary", label: "Primary Helpline Number" },
                        { k: "phone_secondary", label: "Secondary Helpline Number" },
                        { k: "email", label: "Official Contact Email" },
                        { k: "whatsapp", label: "WhatsApp Direct Link" },
                        { k: "grievance_officer_name", label: "Compliance / Grievance Officer" },
                        { k: "grievance_officer_email", label: "Grievance Email" },
                      ].map((f) => (
                        <div key={f.k}>
                          <label className="block text-[0.75rem] font-medium mb-1">
                            {f.label}
                          </label>
                          <input
                            type="text"
                            value={draft.brand[f.k as keyof CmsState["brand"]]}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                brand: { ...draft.brand, [f.k]: e.target.value },
                              })
                            }
                            className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2 text-[0.875rem]"
                          />
                        </div>
                      ))}
                    </div>
                    <div>
                      <label className="block text-[0.75rem] font-medium mb-1">
                        Corporate Office Address
                      </label>
                      <input
                        type="text"
                        value={draft.brand.office_address}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            brand: { ...draft.brand, office_address: e.target.value },
                          })
                        }
                        className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2 text-[0.875rem]"
                      />
                    </div>
                    <div>
                      <label className="block text-[0.75rem] font-medium mb-1">
                        Contact Page Header Description
                      </label>
                      <textarea
                        rows={2}
                        value={draft.bookingConfig.contactIntro}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            bookingConfig: {
                              ...draft.bookingConfig,
                              contactIntro: e.target.value,
                            },
                          })
                        }
                        className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2 text-[0.875rem]"
                      />
                    </div>
                  </div>

                  {/* Site Visit Time Booking Options */}
                  <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 sm:p-7 space-y-4 shadow-[0_12px_32px_rgba(17,18,20,0.05)]">
                    <h2 className="font-serif text-[1.5rem] text-[#1D1D1F]">
                      Site Visit Time Booking Options &amp; Flow
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        { k: "showTimeSlots", label: "Show Time Slots" },
                        { k: "showDepartmentSelector", label: "Show Purpose Dropdown" },
                        { k: "showWhatsappDirect", label: "Show WhatsApp Redirect" },
                      ].map((tog) => {
                        const checked = draft.bookingConfig[
                          tog.k as "showTimeSlots" | "showDepartmentSelector" | "showWhatsappDirect"
                        ];
                        return (
                          <label
                            key={tog.k}
                            className="flex items-center gap-2.5 rounded-[14px] border-[1px] border-[#1D1D1F]/12 bg-[#FBFBFD] px-3.5 py-2.5 text-[0.8125rem] font-medium cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  bookingConfig: {
                                    ...draft.bookingConfig,
                                    [tog.k]: e.target.checked,
                                  },
                                })
                              }
                              className="accent-[#6E542B]"
                            />
                            <span>{tog.label}</span>
                          </label>
                        );
                      })}
                    </div>

                    <div className="space-y-2.5">
                      <span className="block text-[0.75rem] font-semibold text-[#1D1D1F]">
                        Available Site Visit Time Slots
                      </span>
                      {draft.bookingConfig.timeSlots.map((slot, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={slot}
                            onChange={(e) => {
                              const next = [...draft.bookingConfig.timeSlots];
                              next[idx] = e.target.value;
                              setDraft({
                                ...draft,
                                bookingConfig: { ...draft.bookingConfig, timeSlots: next },
                              });
                            }}
                            className="flex-1 rounded-[10px] border-[1px] border-[#1D1D1F]/12 bg-[#FBFBFD] px-3 py-2 text-[0.8125rem]"
                          />
                          {draft.bookingConfig.timeSlots.length > 1 && (
                            <button
                              type="button"
                              aria-label={`Remove time slot ${idx + 1}`}
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  bookingConfig: {
                                    ...draft.bookingConfig,
                                    timeSlots: draft.bookingConfig.timeSlots.filter(
                                      (_, i) => i !== idx
                                    ),
                                  },
                                })
                              }
                              className="p-2 rounded-[10px] border-[1px] border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}

                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={newTimeSlot}
                          onChange={(e) => setNewTimeSlot(e.target.value)}
                          placeholder="e.g. Evening (5 PM - 7 PM)"
                          className="flex-1 rounded-[10px] border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] px-3 py-2 text-[0.8125rem]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const trimmed = newTimeSlot.trim();
                            if (!trimmed) return;
                            setDraft({
                              ...draft,
                              bookingConfig: {
                                ...draft.bookingConfig,
                                timeSlots: [...draft.bookingConfig.timeSlots, trimmed],
                              },
                            });
                            setNewTimeSlot("");
                          }}
                          className="inline-flex items-center gap-1 py-[0.55em] px-[1.1em] rounded-full bg-[#1D1D1F] text-[#FFFFFF] text-[0.75rem] font-medium cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Slot</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
                  )}
                </motion.div>
              )}

              {/* TAB 2: LEADS DATA TABLE, KANBAN & WHATSAPP SETUP */}
              {tab === "inbox" && (
                <motion.div
                  key="inbox"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                >
                  <StudioCrmAutomationsPanel
                    draft={draft}
                    setDraft={setDraft}
                    leads={leads}
                    dsrItems={dsrItems}
                    onLeadStatus={handleLeadStatus}
                    onDsrStatus={handleDsrStatus}
                    showToast={showToast}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* RIGHT: REAL-TIME INTERACTIVE LIVE PREVIEW WINDOW */}
          {showSplitPreview && (
          <div
            className={`xl:col-span-6 min-w-0 xl:sticky xl:top-20 space-y-3 ${
              mobilePane === "editor" ? "hidden xl:block" : "block"
            }`}
          >
            <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/12 p-4 space-y-3 shadow-[0_20px_50px_rgba(17,18,20,0.08)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b-[1px] border-[#1D1D1F]/10 pb-3">
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4 text-[#6E542B]" />
                  <span className="font-serif text-[1.125rem] text-[#1D1D1F]">
                    Live Preview {hasUnsavedChanges ? "(Unsaved Draft)" : ""}
                  </span>
                </div>

                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F5F5F7] border-[1px] border-[#1D1D1F]/10">
                  <button
                    type="button"
                    onClick={() => setPreviewDevice("desktop")}
                    className={`inline-flex items-center gap-1 py-[0.35em] px-[0.85em] rounded-full text-[0.6875rem] font-medium cursor-pointer ${
                      previewDevice === "desktop"
                        ? "bg-[#FFFFFF] text-[#1D1D1F] shadow-sm"
                        : "text-[#5A5D64]"
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Desktop</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice("mobile")}
                    className={`inline-flex items-center gap-1 py-[0.35em] px-[0.85em] rounded-full text-[0.6875rem] font-medium cursor-pointer ${
                      previewDevice === "mobile"
                        ? "bg-[#FFFFFF] text-[#1D1D1F] shadow-sm"
                        : "text-[#5A5D64]"
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Mobile</span>
                  </button>
                </div>
              </div>

              {/* Page Jump Pills */}
              <div className="flex flex-wrap gap-1.5">
                {PREVIEW_ROUTES.map((rt) => (
                  <button
                    key={rt.path}
                    type="button"
                    onClick={() => setPreviewPath(rt.path)}
                    className={`py-[0.35em] px-[0.85em] rounded-full text-[0.6875rem] font-medium border-[1px] cursor-pointer ${
                      previewPath === rt.path
                        ? "bg-[#1D1D1F] text-[#FFFFFF] border-[#1D1D1F]"
                        : "bg-[#FBFBFD] text-[#424245] border-[#1D1D1F]/10 hover:border-[#8D7147]"
                    }`}
                  >
                    {rt.label}
                  </button>
                ))}
              </div>

              <div className="rounded-[18px] bg-[#F5F5F7] border-[1px] border-[#1D1D1F]/10 overflow-hidden flex justify-center p-2">
                <iframe
                  ref={iframeRef}
                  title="Live Rashi Real Estate Website Preview"
                  src={`${previewPath}${previewPath.includes("?") ? "&" : "?"}studioPreview=1`}
                  onLoad={() => pushDraftToPreviewIframe(draft)}
                  className={`bg-[#FFFFFF] rounded-[12px] border-[1px] border-[#1D1D1F]/10 transition-all duration-300 ${
                    previewDevice === "mobile"
                      ? "w-[390px] max-w-[100%] h-[680px]"
                      : "w-[100%] h-[680px]"
                  }`}
                />
              </div>
            </div>
          </div>
          )}
        </div>
      </div>
    </div>
  );
}
