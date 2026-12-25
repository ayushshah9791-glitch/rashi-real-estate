"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { type CmsState } from "@/lib/cms-shared";
import { getCanonicalSiteOrigin } from "@/lib/site-origin";
import {
  ArrowUpDown,
  Bot,
  Check,
  CheckCircle2,
  Columns,
  Copy,
  Download,
  FileText,
  KeyRound,
  MessageCircle,
  Phone,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Table2,
  Webhook,
} from "lucide-react";

export interface CrmInquiryItem {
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
  priority?: "hot" | "warm" | "standard";
  notes?: string;
}

export interface CrmDsrItem {
  id: string;
  createdAt: string;
  requestType: string;
  status: "received" | "in-review" | "fulfilled" | "closed";
  name: string;
  email: string;
  phone: string;
  details: string;
}

interface AutomationConfigResponse {
  n8nWebhookUrl: string;
  webhookHeaderName: string;
  webhookSecretConfigured: boolean;
  whatsappPhoneNumberId: string;
  instagramHandle: string;
  autoDispatchOnLead: boolean;
  autoQualifyWithAi: boolean;
}

interface AutomationLogItem {
  id: string;
  timestamp: string;
  event: string;
  channel: string;
  status: string;
  httpStatus?: number;
  summary: string;
  referenceId?: string;
}

interface StudioCrmAutomationsPanelProps {
  draft: CmsState;
  setDraft: React.Dispatch<React.SetStateAction<CmsState | null>>;
  leads: CrmInquiryItem[];
  dsrItems: CrmDsrItem[];
  onLeadStatus: (id: string, nextStatus: CrmInquiryItem["status"]) => Promise<void>;
  onDsrStatus: (id: string, nextStatus: CrmDsrItem["status"]) => Promise<void>;
  showToast: (kind: "ok" | "err", text: string) => void;
}

const KANBAN_COLUMNS: Array<{ status: CrmInquiryItem["status"]; title: string }> = [
  { status: "new", title: "New Inbound" },
  { status: "contacted", title: "Qualified & Contacted" },
  { status: "scheduled", title: "Site Visit Scheduled" },
  { status: "resolved", title: "Completed / Allotted" },
];

const PRIORITY_RANK: Record<string, number> = { hot: 3, warm: 2, standard: 1 };

const AUTOMATION_GUIDE_MARKDOWN = `# Rashi Real Estate — WhatsApp & n8n CRM Automation Guide

Project: Shree Tower (Odalbakra, Guwahati · Assam RERA: RERAA KM 183 OF 2023-2024)
Architecture: Official Meta WhatsApp Cloud API -> n8n -> Website Single-Source CRM

## 4-Step Setup Checklist
1. Endpoints:
   - Inbound Lead Writeback (POST): <YOUR_SITE_URL>/api/webhooks/n8n
   - Live Inventory Feed (GET): <YOUR_SITE_URL>/api/units?page=1&limit=14
2. Security Header:
   - Generate & save a >=12-char webhook secret in Superadmin Studio Step 2.
   - Header expected by your site: x-rashi-webhook-secret
3. n8n + Meta Cloud API Import:
   - Open n8n -> New Workflow -> Import from File -> select PROD-WA-LeadIntake-QualifyAndLog-v1.0.json.
   - Set n8n env vars: RASHI_SITE_URL, RASHI_N8N_WEBHOOK_SECRET, GEMINI_API_KEY, META_WA_PHONE_ID, META_WA_ACCESS_TOKEN.
4. Human Confirmation Rule:
   - AI drafts answers strictly using RERA specs & /api/units and invites buyers to confirm final allotment & price slabs on +91 9387977977.
   - Avoid unofficial QR linking to prevent permanent number bans.
`;

export default function StudioCrmAutomationsPanel({
  draft,
  setDraft,
  leads,
  dsrItems,
  onLeadStatus,
  onDsrStatus,
  showToast,
}: StudioCrmAutomationsPanelProps) {
  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");
  const [deptFilter, setDeptFilter] = useState<"all" | "sales" | "technical">("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | "hot" | "warm" | "standard">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | CrmInquiryItem["status"]>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "priority">("newest");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [siteOrigin, setSiteOrigin] = useState(() => getCanonicalSiteOrigin());

  const [autoCfg, setAutoCfg] = useState<AutomationConfigResponse>({
    n8nWebhookUrl: "",
    webhookHeaderName: "x-rashi-webhook-secret",
    webhookSecretConfigured: false,
    whatsappPhoneNumberId: "",
    instagramHandle: "@rashirealestate",
    autoDispatchOnLead: true,
    autoQualifyWithAi: true,
  });
  const [newSecretInput, setNewSecretInput] = useState("");
  const [logs, setLogs] = useState<AutomationLogItem[]>([]);
  const [savingAuto, setSavingAuto] = useState(false);
  const [sampleMsg, setSampleMsg] = useState(
    "Hi, interested in Block B 3 BHK, can we schedule a site visit tomorrow afternoon?"
  );
  const [aiSimResult, setAiSimResult] = useState<{
    priority: string;
    detectedBhk: string;
    intentSummary: string;
    suggestedAction: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") setSiteOrigin(window.location.origin);
    let active = true;
    fetch("/api/superadmin/automations", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.ok) return;
        if (json.config) setAutoCfg(json.config);
        if (Array.isArray(json.logs)) setLogs(json.logs);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const filteredLeads = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = leads.filter((l) => {
      if (deptFilter !== "all" && l.department !== deptFilter) return false;
      if (priorityFilter !== "all" && (l.priority || "standard") !== priorityFilter) return false;
      if (statusFilter !== "all" && l.status !== statusFilter) return false;
      if (!q) return true;
      return (
        l.id.toLowerCase().includes(q) ||
        l.name.toLowerCase().includes(q) ||
        l.phone.toLowerCase().includes(q) ||
        (l.unitPreference || "").toLowerCase().includes(q) ||
        (l.source || "").toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "priority") {
        return (PRIORITY_RANK[b.priority || "standard"] || 1) - (PRIORITY_RANK[a.priority || "standard"] || 1);
      }
      const ta = new Date(a.createdAt).getTime();
      const tb = new Date(b.createdAt).getTime();
      return sortBy === "oldest" ? ta - tb : tb - ta;
    });
  }, [leads, deptFilter, priorityFilter, statusFilter, searchTerm, sortBy]);

  const copyValue = (key: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleGenerateSecret = () => {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const token =
      "rashi_wh_" +
      Array.from(bytes)
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("")
        .slice(0, 24);
    setNewSecretInput(token);
    copyValue("secret", token);
    showToast("ok", "Generated & copied secure webhook secret — click Save Webhook Settings.");
  };

  const handleExportFilteredCsv = () => {
    const header = ["Ref", "CreatedAt", "Buyer", "Phone", "Email", "Source", "Priority", "Status", "Unit", "PreferredDate", "Slot"];
    const rows = filteredLeads.map((l) =>
      [
        l.id,
        l.createdAt,
        l.name,
        l.phone,
        l.email || "",
        l.source,
        l.priority || "standard",
        l.status,
        l.unitPreference || "",
        l.preferredDate || "",
        l.timeSlot || "",
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const blob = new Blob([[header.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rashi-filtered-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadWorkflowJson = () => {
    const payload = {
      name: "PROD-WA-LeadIntake-QualifyAndLog-v1.0",
      endpointIn: `${siteOrigin}/api/webhooks/n8n`,
      inventorySource: `${siteOrigin}/api/units?page=1&limit=14`,
      headerSecret: "x-rashi-webhook-secret",
      governanceMode: "PARTIAL AUTOMATION — Official Meta Cloud API + Human Slot Confirmation",
      promptTemplate: draft.automationTemplates.aiQualificationPrompt,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "PROD-WA-LeadIntake-QualifyAndLog-v1.0.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadGuideDoc = () => {
    const docText = AUTOMATION_GUIDE_MARKDOWN.replace(/<YOUR_SITE_URL>/g, siteOrigin);
    const blob = new Blob([docText], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "RASHI_AUTOMATION_SETUP_GUIDE.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveAutomationServer = async () => {
    setSavingAuto(true);
    try {
      const res = await fetch("/api/superadmin/automations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...autoCfg,
          newWebhookSecret: newSecretInput.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) throw new Error(json?.error || "Save failed");
      setAutoCfg(json.config);
      setNewSecretInput("");
      showToast("ok", "Automation webhook & CRM bridge settings saved securely.");
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Unable to save automation settings.");
    } finally {
      setSavingAuto(false);
    }
  };

  const handleTestWebhookPing = async () => {
    try {
      const res = await fetch("/api/superadmin/automations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test-webhook" }),
      });
      const json = await res.json();
      if (json?.logs) setLogs(json.logs);
      showToast(
        json?.result?.delivered ? "ok" : "err",
        json?.result?.delivered
          ? `n8n webhook responded HTTP ${json.result.httpStatus}`
          : "Connection logged cleanly (add your live n8n URL in Step 3 for remote delivery)."
      );
    } catch {
      showToast("err", "Unable to dispatch test ping.");
    }
  };

  const handleTestAiQualify = async () => {
    try {
      const res = await fetch("/api/superadmin/automations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "qualify-preview",
          sampleMessage: sampleMsg,
        }),
      });
      const json = await res.json();
      if (json?.ok && json.qualification) setAiSimResult(json.qualification);
    } catch {
      showToast("err", "AI qualification simulation failed.");
    }
  };

  const buildWhatsAppReplyUrl = (lead: CrmInquiryItem) => {
    const cleanPhone = lead.phone.replace(/\D/g, "");
    const target = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const msg = draft.automationTemplates.whatsappReplyTemplate
      .replace(/\{\{name\}\}/g, lead.name)
      .replace(/\{\{unit\}\}/g, lead.unitPreference || "Shree Tower")
      .replace(/\{\{date\}\}/g, lead.preferredDate || "your preferred date")
      .replace(/\{\{slot\}\}/g, lead.timeSlot || "preferred slot");
    return `https://wa.me/${target}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="space-y-5">
      {/* 1. PRO CRM DATA TABLE & KANBAN WORKSPACE */}
      <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 sm:p-7 space-y-4 shadow-[0_12px_32px_rgba(17,18,20,0.05)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-[1px] border-[#1D1D1F]/10 pb-4">
          <div>
            <h2 className="font-serif text-[1.5rem] text-[#1D1D1F]">
              Buyer CRM Data Table &amp; Pipeline ({filteredLeads.length})
            </h2>
            <p className="text-[0.8125rem] text-[#5A5D64]">
              Search, sort, filter, update pipeline status inline, or message buyers directly on WhatsApp.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportFilteredCsv}
              className="py-[0.42em] px-[0.95em] rounded-full border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] hover:border-[#8D7147] text-[0.75rem] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#8D7147]" />
              <span>Export CSV</span>
            </button>

            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F5F5F7] border-[1px] border-[#1D1D1F]/10">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`py-[0.35em] px-[0.8em] rounded-full text-[0.6875rem] font-medium inline-flex items-center gap-1 cursor-pointer ${
                  viewMode === "table" ? "bg-[#FFFFFF] shadow-sm text-[#1D1D1F]" : "text-[#5A5D64]"
                }`}
              >
                <Table2 className="w-3 h-3" />
                <span>Data Table</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("kanban")}
                className={`py-[0.35em] px-[0.8em] rounded-full text-[0.6875rem] font-medium inline-flex items-center gap-1 cursor-pointer ${
                  viewMode === "kanban" ? "bg-[#FFFFFF] shadow-sm text-[#1D1D1F]" : "text-[#5A5D64]"
                }`}
              >
                <Columns className="w-3 h-3" />
                <span>Kanban</span>
              </button>
            </div>
          </div>
        </div>

        {/* Search + Filter Controls Row */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-5 relative">
            <Search className="w-3.5 h-3.5 text-[#6E542B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search buyer, mobile, ref ID, unit..."
              className="w-[100%] pl-9 pr-3 py-2 rounded-[10px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] text-[0.8125rem]"
            />
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as typeof priorityFilter)}
            className="sm:col-span-2 rounded-[10px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-2.5 py-2 text-[0.75rem]"
          >
            <option value="all">All Priorities</option>
            <option value="hot">Hot Only</option>
            <option value="warm">Warm Only</option>
            <option value="standard">Standard</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="sm:col-span-3 rounded-[10px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-2.5 py-2 text-[0.75rem]"
          >
            <option value="all">All Pipeline Stages</option>
            <option value="new">New Inbound</option>
            <option value="contacted">Qualified &amp; Contacted</option>
            <option value="scheduled">Site Visit Scheduled</option>
            <option value="resolved">Completed / Allotted</option>
          </select>

          <button
            type="button"
            onClick={() =>
              setSortBy((s) => (s === "newest" ? "priority" : s === "priority" ? "oldest" : "newest"))
            }
            className="sm:col-span-2 rounded-[10px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] hover:border-[#8D7147] px-2.5 py-2 text-[0.75rem] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-[#8D7147]" />
            <span className="capitalize">{sortBy}</span>
          </button>
        </div>

        {/* Desk Quick Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          {(["all", "sales", "technical"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDeptFilter(d)}
              className={`py-[0.3em] px-[0.8em] rounded-full text-[0.6875rem] font-medium border-[1px] cursor-pointer ${
                deptFilter === d
                  ? "bg-[#6E542B] text-[#FFFFFF] border-[#6E542B]"
                  : "bg-[#FBFBFD] text-[#424245] border-[#1D1D1F]/12"
              }`}
            >
              {d === "all" ? "All Desks" : d === "sales" ? "Sales Desk" : "Technical Desk"}
            </button>
          ))}
        </div>

        {filteredLeads.length === 0 ? (
          <p className="py-6 text-[0.875rem] text-[#5A5D64]">
            No buyer inquiries match the active search or filter criteria.
          </p>
        ) : viewMode === "table" ? (
          <div className="w-[100%] overflow-x-auto rounded-[16px] border-[1px] border-[#1D1D1F]/10">
            <table className="w-[100%] text-left border-collapse text-[0.75rem]">
              <thead>
                <tr className="bg-[#F5F5F7] text-[#484B52] font-mono uppercase text-[0.625rem] tracking-wider border-b-[1px] border-[#1D1D1F]/10">
                  <th className="py-2.5 px-3">Ref &amp; Date</th>
                  <th className="py-2.5 px-3">Buyer</th>
                  <th className="py-2.5 px-3">Interest / Slot</th>
                  <th className="py-2.5 px-3">Intent</th>
                  <th className="py-2.5 px-3">Pipeline Stage</th>
                  <th className="py-2.5 px-3 text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1D1D1F]/8">
                {filteredLeads.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FBFBFD] transition-colors">
                    <td className="py-2.5 px-3 align-top">
                      <span className="font-mono font-semibold text-[#6E542B] block">{item.id}</span>
                      <span className="text-[0.6875rem] text-[#5A5D64]">
                        {new Date(item.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · {item.source}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 align-top">
                      <span className="font-semibold text-[#1D1D1F] block">{item.name}</span>
                      <span className="font-mono text-[0.6875rem] text-[#484B52]">{item.phone}</span>
                    </td>
                    <td className="py-2.5 px-3 align-top max-w-[200px]">
                      <span className="text-[#1D1D1F] block truncate" title={item.unitPreference}>
                        {item.unitPreference || "General Inquiry"}
                      </span>
                      {(item.preferredDate || item.timeSlot) && (
                        <span className="text-[0.6875rem] text-[#5A5D64] block">
                          {item.preferredDate || "Flexible"} · {item.timeSlot || "Any slot"}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 align-top">
                      <span
                        className={`inline-block font-mono uppercase text-[0.625rem] px-2 py-0.5 rounded-full ${
                          item.priority === "hot"
                            ? "bg-[#1D1D1F] text-[#D4BE98] font-bold"
                            : item.priority === "warm"
                              ? "bg-[#F6F3EC] text-[#6E542B] border-[1px] border-[#B59461]/40"
                              : "bg-[#F5F5F7] text-[#5A5D64]"
                        }`}
                      >
                        {item.priority || "standard"}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 align-top">
                      <select
                        value={item.status}
                        aria-label={`Update status for ${item.name}`}
                        onChange={(e) =>
                          onLeadStatus(item.id, e.target.value as CrmInquiryItem["status"])
                        }
                        className="rounded-[8px] border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] px-2 py-1 text-[0.6875rem] font-medium"
                      >
                        <option value="new">New Inbound</option>
                        <option value="contacted">Contacted</option>
                        <option value="scheduled">Visit Scheduled</option>
                        <option value="resolved">Completed</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <a
                          href={buildWhatsAppReplyUrl(item)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-full bg-[#111214] text-[#D4BE98] hover:bg-[#6E542B] hover:text-[#FFFFFF] transition-colors"
                          title="Send WhatsApp Quick Reply"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                        <a
                          href={`tel:+91${item.phone.replace(/\D/g, "")}`}
                          className="p-1.5 rounded-full border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] text-[#1D1D1F] hover:border-[#8D7147]"
                          title="Call Buyer"
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {KANBAN_COLUMNS.map((col) => {
              const items = filteredLeads.filter((l) => l.status === col.status);
              return (
                <div
                  key={col.status}
                  className="rounded-[18px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between border-b-[1px] border-[#1D1D1F]/10 pb-2">
                    <span className="text-[0.8125rem] font-semibold text-[#1D1D1F]">{col.title}</span>
                    <span className="text-[0.6875rem] font-mono text-[#6E542B] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 px-2 py-0.5 rounded-full">
                      {items.length}
                    </span>
                  </div>
                  {items.length === 0 ? (
                    <p className="text-[0.75rem] text-[#5A5D64] py-2">No leads here.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-[14px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-3 space-y-2 shadow-sm"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[0.6875rem] font-mono text-[#6E542B]">
                              {item.id} · {item.source}
                            </span>
                            <span className="text-[0.625rem] font-mono uppercase px-2 py-0.5 rounded-full bg-[#111214] text-[#D4BE98]">
                              {item.priority || "standard"}
                            </span>
                          </div>
                          <p className="text-[0.875rem] font-semibold text-[#1D1D1F]">
                            {item.name} · {item.phone}
                          </p>
                          <p className="text-[0.75rem] text-[#5A5D64]">{item.unitPreference || "General"}</p>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <a
                              href={buildWhatsAppReplyUrl(item)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 py-[0.35em] px-[0.75em] rounded-full bg-[#111214] text-[#D4BE98] text-[0.6875rem] font-medium hover:bg-[#6E542B] hover:text-[#FFFFFF]"
                            >
                              <MessageCircle className="w-3 h-3" />
                              <span>WhatsApp Reply</span>
                            </a>
                            <select
                              value={item.status}
                              onChange={(e) =>
                                onLeadStatus(item.id, e.target.value as CrmInquiryItem["status"])
                              }
                              className="rounded-[8px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-2 py-1 text-[0.6875rem] font-medium"
                            >
                              <option value="new">New</option>
                              <option value="contacted">Contacted</option>
                              <option value="scheduled">Visit Scheduled</option>
                              <option value="resolved">Completed</option>
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. 4-STEP BEGINNER WHATSAPP & N8N SETUP WIZARD + ATTACHED GUIDE */}
      <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 sm:p-7 space-y-5 shadow-[0_12px_32px_rgba(17,18,20,0.05)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-[1px] border-[#1D1D1F]/10 pb-3.5">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[0.6875rem] font-mono uppercase tracking-[0.16em] text-[#6E542B]">
              <Webhook className="w-3.5 h-3.5" />
              <span>Easy 4-Step WhatsApp + n8n Wizard</span>
            </span>
            <h3 className="font-serif text-[1.375rem] text-[#1D1D1F] mt-0.5">
              Connect Official Meta Cloud API Without Coding
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadGuideDoc}
              className="py-[0.45em] px-[0.95em] rounded-full border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] hover:border-[#8D7147] text-[0.75rem] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[#8D7147]" />
              <span>Download Setup Guide (.md)</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadWorkflowJson}
              className="py-[0.45em] px-[0.95em] rounded-full bg-[#1D1D1F] hover:bg-[#6E542B] text-[#FFFFFF] text-[0.75rem] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#D4BE98]" />
              <span>Download n8n Workflow</span>
            </button>
          </div>
        </div>

        {/* 4 Numbered Visual Wizard Steps */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Step 1: Copy Endpoints */}
          <div className="rounded-[16px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 p-4 space-y-2.5">
            <span className="text-[0.6875rem] font-mono uppercase font-bold text-[#6E542B] block">
              Step 1 · Copy Website API Links
            </span>
            <p className="text-[0.75rem] text-[#5A5D64]">
              Paste these into n8n so Gemini reads real inventory and syncs buyers straight to your Data Table above.
            </p>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 rounded-[10px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 px-2.5 py-1.5 text-[0.6875rem] font-mono">
                <span className="truncate">{siteOrigin}/api/webhooks/n8n</span>
                <button
                  type="button"
                  onClick={() => copyValue("wh", `${siteOrigin}/api/webhooks/n8n`)}
                  className="text-[#6E542B] hover:text-[#1D1D1F] shrink-0 inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === "wh" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === "wh" ? "Copied" : "Copy"}</span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-[10px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 px-2.5 py-1.5 text-[0.6875rem] font-mono">
                <span className="truncate">{siteOrigin}/api/units</span>
                <button
                  type="button"
                  onClick={() => copyValue("units", `${siteOrigin}/api/units`)}
                  className="text-[#6E542B] hover:text-[#1D1D1F] shrink-0 inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === "units" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === "units" ? "Copied" : "Copy"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Step 2: 1-Click Secret Key */}
          <div className="rounded-[16px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 p-4 space-y-2.5">
            <span className="text-[0.6875rem] font-mono uppercase font-bold text-[#6E542B] block">
              Step 2 · Generate &amp; Save Webhook Secret ({autoCfg.webhookSecretConfigured ? "Active" : "Not Set"})
            </span>
            <p className="text-[0.75rem] text-[#5A5D64]">
              Creates a private key header (<code>x-rashi-webhook-secret</code>) so external bots cannot spoof leads.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSecretInput}
                onChange={(e) => setNewSecretInput(e.target.value)}
                placeholder="Click Generate or type >=8 char secret"
                className="flex-1 rounded-[10px] border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] px-2.5 py-1.5 text-[0.75rem] font-mono"
              />
              <button
                type="button"
                onClick={handleGenerateSecret}
                className="py-[0.4em] px-[0.85em] rounded-[10px] bg-[#1D1D1F] text-[#FFFFFF] text-[0.6875rem] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#D4BE98]" />
                <span>Generate</span>
              </button>
            </div>
          </div>

          {/* Step 3: Meta Phone ID & Outbound n8n URL */}
          <div className="rounded-[16px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 p-4 space-y-2.5">
            <span className="text-[0.6875rem] font-mono uppercase font-bold text-[#6E542B] block">
              Step 3 · Paste n8n &amp; Meta Cloud IDs
            </span>
            <input
              type="url"
              value={autoCfg.n8nWebhookUrl}
              onChange={(e) => setAutoCfg({ ...autoCfg, n8nWebhookUrl: e.target.value })}
              placeholder="Outbound n8n Webhook URL (optional)"
              className="w-[100%] rounded-[10px] border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] px-2.5 py-1.5 text-[0.75rem]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={autoCfg.whatsappPhoneNumberId}
                onChange={(e) => setAutoCfg({ ...autoCfg, whatsappPhoneNumberId: e.target.value })}
                placeholder="Meta Phone ID"
                className="rounded-[10px] border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] px-2.5 py-1.5 text-[0.75rem]"
              />
              <input
                type="text"
                value={autoCfg.instagramHandle}
                onChange={(e) => setAutoCfg({ ...autoCfg, instagramHandle: e.target.value })}
                placeholder="Instagram Handle"
                className="rounded-[10px] border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] px-2.5 py-1.5 text-[0.75rem]"
              />
            </div>
          </div>

          {/* Step 4: Save & Health Check */}
          <div className="rounded-[16px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 p-4 space-y-2.5 flex flex-col justify-between">
            <div className="space-y-1.5">
              <span className="text-[0.6875rem] font-mono uppercase font-bold text-[#6E542B] block">
                Step 4 · Save &amp; Test Connection
              </span>
              <label className="flex items-center gap-2 text-[0.75rem] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoCfg.autoDispatchOnLead}
                  onChange={(e) => setAutoCfg({ ...autoCfg, autoDispatchOnLead: e.target.checked })}
                  className="accent-[#6E542B]"
                />
                <span>Notify n8n automatically when new buyer submits form</span>
              </label>
              <label className="flex items-center gap-2 text-[0.75rem] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoCfg.autoQualifyWithAi}
                  onChange={(e) => setAutoCfg({ ...autoCfg, autoQualifyWithAi: e.target.checked })}
                  className="accent-[#6E542B]"
                />
                <span>Score buyer intent (Hot / Warm) automatically</span>
              </label>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={savingAuto}
                onClick={handleSaveAutomationServer}
                className="btn-emerald-rect text-[0.6875rem] cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#D4BE98]" />
                <span>{savingAuto ? "Saving..." : "Save Webhook Settings"}</span>
              </button>
              <button
                type="button"
                onClick={handleTestWebhookPing}
                className="py-[0.45em] px-[0.95em] rounded-full border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] hover:border-[#8D7147] text-[0.6875rem] font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <Send className="w-3 h-3 text-[#8D7147]" />
                <span>Test Health</span>
              </button>
            </div>
          </div>
        </div>

        {/* Reply Templates + AI Prompt (Saved via Publish) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t-[1px] border-[#1D1D1F]/10">
          <div>
            <label className="block text-[0.75rem] font-semibold mb-1">
              WhatsApp Quick-Reply Script
            </label>
            <textarea
              rows={2}
              value={draft.automationTemplates.whatsappReplyTemplate}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  automationTemplates: {
                    ...draft.automationTemplates,
                    whatsappReplyTemplate: e.target.value,
                  },
                })
              }
              className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3 py-2 text-[0.8125rem]"
            />
          </div>
          <div>
            <label className="block text-[0.75rem] font-semibold mb-1 flex items-center gap-1.5">
              <Bot className="w-3.5 h-3.5 text-[#8D7147]" />
              <span>AI Qualification Instructions</span>
            </label>
            <textarea
              rows={2}
              value={draft.automationTemplates.aiQualificationPrompt}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  automationTemplates: {
                    ...draft.automationTemplates,
                    aiQualificationPrompt: e.target.value,
                  },
                })
              }
              className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3 py-2 text-[0.8125rem]"
            />
          </div>
        </div>

        {/* AI Qualification Test Simulator */}
        <div className="rounded-[16px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 p-4 space-y-2.5">
          <span className="inline-flex items-center gap-1.5 text-[0.75rem] font-semibold text-[#1D1D1F]">
            <Sparkles className="w-3.5 h-3.5 text-[#8D7147]" />
            <span>Test Buyer Intent Scorer</span>
          </span>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={sampleMsg}
              onChange={(e) => setSampleMsg(e.target.value)}
              className="flex-1 rounded-[10px] border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] px-3 py-2 text-[0.8125rem]"
            />
            <button
              type="button"
              onClick={handleTestAiQualify}
              className="py-[0.5em] px-[1.1em] rounded-full bg-[#1D1D1F] text-[#FFFFFF] text-[0.75rem] font-medium cursor-pointer shrink-0"
            >
              Simulate Score
            </button>
          </div>
          {aiSimResult && (
            <div className="text-[0.75rem] font-mono bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 rounded-[10px] p-3 flex flex-wrap gap-3 text-[#1D1D1F]">
              <span>
                Priority: <strong>{aiSimResult.priority.toUpperCase()}</strong>
              </span>
              <span>
                Wing/Unit: <strong>{aiSimResult.detectedBhk}</strong>
              </span>
              <span>
                Next Action: <strong>{aiSimResult.suggestedAction}</strong>
              </span>
            </div>
          )}
        </div>

        {/* Recent Audit Run Log */}
        <div className="space-y-2 pt-2 border-t-[1px] border-[#1D1D1F]/10">
          <span className="text-[0.8125rem] font-semibold block">
            Recent Automation Runs ({logs.length})
          </span>
          {logs.length === 0 ? (
            <p className="text-[0.75rem] text-[#5A5D64]">
              No automation runs logged yet. Click Test Health or send a test inquiry.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-[180px] overflow-y-auto">
              {logs.slice(0, 10).map((lg) => (
                <div
                  key={lg.id}
                  className="rounded-[10px] border-[1px] border-[#1D1D1F]/10 bg-[#FBFBFD] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[0.75rem]"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#8D7147] shrink-0" />
                    <span className="font-mono text-[#6E542B]">{lg.event}</span>
                    <span className="text-[#1D1D1F]">{lg.summary}</span>
                  </div>
                  <span className="font-mono text-[0.6875rem] uppercase text-[#5A5D64]">
                    {lg.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. DPDP PRIVACY RIGHTS REQUESTS */}
      <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 sm:p-7 space-y-4 shadow-[0_12px_32px_rgba(17,18,20,0.05)]">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-[1.375rem] text-[#1D1D1F]">
            DPDP Privacy Rights Requests ({dsrItems.length})
          </h2>
          <Link href="/privacy-rights" className="text-[0.75rem] font-medium text-[#6E542B] underline">
            View /privacy-rights
          </Link>
        </div>
        {dsrItems.length === 0 ? (
          <p className="py-4 text-[0.875rem] text-[#5A5D64]">No active privacy requests.</p>
        ) : (
          <div className="space-y-3">
            {dsrItems.map((dsr) => (
              <div
                key={dsr.id}
                className="rounded-[16px] border-[1px] border-[#1D1D1F]/10 bg-[#FBFBFD] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <span className="text-[0.6875rem] font-mono text-[#6E542B]">
                    {dsr.id} · {dsr.requestType}
                  </span>
                  <p className="font-semibold text-[0.875rem]">
                    {dsr.name} ({dsr.email})
                  </p>
                  <p className="text-[0.75rem] text-[#5A5D64]">{dsr.details}</p>
                </div>
                <select
                  value={dsr.status}
                  onChange={(e) => onDsrStatus(dsr.id, e.target.value as CrmDsrItem["status"])}
                  className="rounded-[10px] border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] px-3 py-1.5 text-[0.75rem] font-medium"
                >
                  <option value="received">Received</option>
                  <option value="in-review">In Review</option>
                  <option value="fulfilled">Fulfilled</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
