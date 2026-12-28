"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  BookmarkCheck,
  Building2,
  Calculator,
  Calendar,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Mic,
  MicOff,
  Phone,
  PhoneCall,
  Scale,
  Send,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from "lucide-react";
import { siteData } from "@/lib/data";
import { useSiteData } from "@/components/SiteDataProvider";
import {
  answerFromOfflineKb,
  sanitizePublicToolHref,
  type PublicAiToolCall,
} from "@/lib/ai-offline-kb";
import { enqueueOfflineSubmission } from "@/lib/offline-outbox";
import {
  COMPARE_OPEN_EVENT,
  toggleShortlistUnitId,
} from "@/lib/shortlist-store";
import {
  buildSafeTelHref,
  sanitizeCmsAssetUrl,
  sanitizeExternalHref,
  sanitizeInternalPath,
} from "@/lib/url-safety";

const MiniTowerCrest3D = dynamic(() => import("@/components/MiniTowerCrest3D"), {
  ssr: false,
  loading: () => (
    <div className="w-[52px] h-[52px] rounded-[14px] bg-[#0B0C0E] border-[1px] border-[#D4BE98]/40 flex items-center justify-center shrink-0">
      <Building2 className="w-5 h-5 text-[#D4BE98]" />
    </div>
  ),
});

interface FloatingWidgetsProps {
  onOpenScheduleModal?: () => void;
}

interface PropertyCardItem {
  id: string;
  wing: "Block A" | "Block B";
  shortCode: string;
  bhk: string;
  sbuaSqFt: number;
  facing: string;
  balconiesCount: number;
  tag: string;
  statusLabel: string;
  href: string;
}

interface EmiCardItem {
  loanAmountInr: number;
  ratePct: number;
  tenureYears: number;
  monthlyEmiInr: number;
  stampDutyPct: number;
  registrationPct: number;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  engine?: string;
  guardrailBlocked?: boolean;
  vectorScore?: number;
  clientTools?: PublicAiToolCall[];
  propertyCards?: PropertyCardItem[];
  emiCard?: EmiCardItem;
  recommendedRoute?: { label: string; href: string };
  offerBookingCard?: boolean;
  offerCallbackButton?: boolean;
}

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const DEFAULT_PROMPTS = [
  "Compare 2 BHK & 3 BHK sizes",
  "Calculate monthly EMI estimate",
  "Check Assam RERA & Seismic safety",
  "What floors are available now?",
  "Book a site visit in Odalbakra",
];

export default function FloatingWidgets({ onOpenScheduleModal }: FloatingWidgetsProps) {
  const pathname = usePathname();
  const router = useRouter();
  const ctx = useSiteData();
  const prefersReduced = useReducedMotion();

  const brandName = ctx?.cms.brand.company_name || siteData.brand.company_name;
  const rawLogo = ctx?.cms.brand.logo_url || "/assets/branding/logo.png";
  const brandLogo = sanitizeCmsAssetUrl(rawLogo) ? rawLogo : "/assets/branding/logo.png";
  const whatsappUrl = sanitizeExternalHref(
    ctx?.cms.brand.whatsapp || siteData.brand.social_links.whatsapp,
    "whatsapp",
    "https://wa.me/917099032601"
  );
  const phonePrimary = ctx?.cms.brand.phone_primary || siteData.brand.contact.phone_primary;
  const telHref = buildSafeTelHref(phonePrimary);
  const showFab = ctx?.cms.featureVisibility?.showWhatsAppFab ?? true;
  const reraNo = ctx?.cms.brand.rera_registration || siteData.brand.rera_registration;
  const timeSlots = ctx?.cms.bookingConfig?.timeSlots || [
    "10:30 AM - 12:00 PM",
    "12:30 PM - 02:30 PM",
    "03:30 PM - 05:30 PM",
  ];

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [quickPrompts, setQuickPrompts] = useState<string[]>(DEFAULT_PROMPTS);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(false);
  const recognitionRef = useRef<SpeechRecLike | null>(null);
  const abortCtrlRef = useRef<AbortController | null>(null);
  const idemKeyRef = useRef<string | null>(null);
  const submittingLeadRef = useRef(false);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome-msg",
      role: "assistant",
      content: `Welcome to ${brandName}. I am your Shree AI Advisor—Ask about Shree Tower 2 & 3 BHK layouts (1,005–1,414 sq ft), Assam RERA (${reraNo}), live floor availability, EMI calculations, or request an instant callback.`,
      engine: "grounded-local",
    },
  ]);

  const [actionMode, setActionMode] = useState<"none" | "visit" | "callback">("none");
  const [leadName, setLeadName] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [leadUnit, setLeadUnit] = useState("Shree Tower 3 BHK");
  const [leadSlot, setLeadSlot] = useState(timeSlots[0] || "10:30 AM - 12:00 PM");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [submittingLead, setSubmittingLead] = useState(false);
  const [leadError, setLeadError] = useState("");
  const [bookingResult, setBookingResult] = useState<{
    referenceId: string;
    whatsappFollowUpUrl: string;
    callHref: string;
    message: string;
  } | null>(null);

  const threadEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onOpenConcierge = (ev: Event) => {
      setOpen(true);
      const custom = ev as CustomEvent<{ prompt?: string }>;
      if (custom?.detail?.prompt) {
        setInput(custom.detail.prompt);
      }
    };
    window.addEventListener("rashi:open-concierge", onOpenConcierge);
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    setVoiceSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => {
      window.removeEventListener("rashi:open-concierge", onOpenConcierge);
      abortCtrlRef.current?.abort();
      try {
        recognitionRef.current?.stop();
        window.speechSynthesis?.cancel();
      } catch {
        // ignore cleanup errors
      }
    };
  }, []);

  useEffect(() => {
    if (open) {
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") setOpen(false);
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }
    try {
      recognitionRef.current?.stop();
      setListening(false);
      window.speechSynthesis?.cancel();
    } catch {
      // ignore cleanup errors
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    threadEndRef.current?.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth" });
  }, [open, messages, actionMode, bookingResult, prefersReduced]);

  const onShreeTower = Boolean(pathname?.startsWith("/shree-tower"));
  if (!showFab || (onShreeTower && !open)) {
    return null;
  }

  const speakText = (text: string) => {
    if (!speakReplies || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text.replace(/•/g, " ").slice(0, 360));
      utter.lang = "en-IN";
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech synthesis blockers
    }
  };

  const toggleVoiceMic = () => {
    if (!voiceSupported || typeof window === "undefined") return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;

    const rec = new Ctor();
    rec.lang = "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      const spoken = ev?.results?.[0]?.[0]?.transcript?.trim();
      if (spoken) {
        setInput(spoken);
        sendQuestion(spoken);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const executePublicAiTool = (tool: PublicAiToolCall) => {
    if (tool.name === "open_compare_drawer") {
      setOpen(false);
      window.dispatchEvent(new CustomEvent(COMPARE_OPEN_EVENT));
      return;
    }
    if (tool.name === "open_visit_modal") {
      setBookingResult(null);
      setLeadError("");
      setActionMode("visit");
      return;
    }
    if (tool.name === "shortlist_unit" && tool.unitId) {
      toggleShortlistUnitId(tool.unitId);
      window.dispatchEvent(new CustomEvent(COMPARE_OPEN_EVENT));
      return;
    }
    const target = sanitizePublicToolHref(tool.href, "/shree-tower");
    setOpen(false);
    router.push(target);
  };

  const sendQuestion = async (textOverride?: string) => {
    const query = (textOverride ?? input).trim();
    if (!query || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: query,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textOverride) setInput("");

    // Instant offline Blinkit-style response when network is offline
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      const offlineAns = answerFromOfflineKb(query, ctx?.cms);
      setMessages((prev) => [
        ...prev,
        {
          id: `off-${Date.now()}`,
          role: "assistant",
          content: offlineAns.reply,
          engine: offlineAns.engine,
          clientTools: offlineAns.clientTools,
          recommendedRoute: offlineAns.recommendedRoute,
          offerBookingCard: !offlineAns.guardrailBlocked && /(visit|book|schedule|call)/i.test(query),
          offerCallbackButton: !offlineAns.guardrailBlocked,
        },
      ]);
      setQuickPrompts(offlineAns.suggestedPrompts.slice(0, 4));
      return;
    }

    setSending(true);
    abortCtrlRef.current?.abort();
    const ctrl = new AbortController();
    abortCtrlRef.current = ctrl;

    try {
      const res = await fetch("/api/ai/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ctrl.signal,
        body: JSON.stringify({
          action: "chat",
          message: query,
          history: nextHistory
            .filter((m) => !m.guardrailBlocked && !m.content.startsWith("I am Shree AI Advisor for Rashi Real Estate"))
            .slice(-6)
            .map((m) => ({
              role: m.role,
              content: m.content,
            })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || "Advisor temporarily unavailable.");
      }

      const replyContent = String(json.reply || "");
      const blocked = Boolean(json.guardrailBlocked);
      if (blocked) {
        setMessages((prev) => [
          ...prev.map((m) => (m.id === userMsg.id ? { ...m, guardrailBlocked: true } : m)),
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            content: replyContent,
            engine: json.engine,
            guardrailBlocked: true,
            vectorScore: typeof json.vectorScore === "number" ? json.vectorScore : undefined,
            clientTools: Array.isArray(json.clientTools) ? json.clientTools : undefined,
            propertyCards: Array.isArray(json.propertyCards) ? json.propertyCards : undefined,
            emiCard: json.emiCard || undefined,
            recommendedRoute: json.recommendedRoute,
            offerBookingCard: Boolean(json.offerBookingCard),
            offerCallbackButton: json.offerCallbackButton !== false,
          },
        ]);
      } else {
        const replyMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: replyContent,
          engine: json.engine,
          vectorScore: typeof json.vectorScore === "number" ? json.vectorScore : undefined,
          clientTools: Array.isArray(json.clientTools) ? json.clientTools : undefined,
          propertyCards: Array.isArray(json.propertyCards) ? json.propertyCards : undefined,
          emiCard: json.emiCard || undefined,
          recommendedRoute: json.recommendedRoute,
          offerBookingCard: Boolean(json.offerBookingCard),
          offerCallbackButton: json.offerCallbackButton !== false,
        };
        setMessages((prev) => [...prev, replyMsg]);
      }
      speakText(replyContent);

      if (Array.isArray(json.suggestedPrompts) && json.suggestedPrompts.length > 0) {
        setQuickPrompts(json.suggestedPrompts.slice(0, 4));
      }
      if (!json.guardrailBlocked && /(visit|book|schedule|tour|appointment|call me|callback)/i.test(query) && !bookingResult) {
        setActionMode(/(call me|callback)/i.test(query) ? "callback" : "visit");
      }
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      const offlineFallback = answerFromOfflineKb(query, ctx?.cms);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-fb-${Date.now()}`,
          role: "assistant",
          content: `${offlineFallback.reply}\n\n[Served via Built-in Offline Verified KB]`,
          engine: offlineFallback.engine,
          clientTools: offlineFallback.clientTools,
          recommendedRoute: offlineFallback.recommendedRoute,
          offerCallbackButton: !offlineFallback.guardrailBlocked,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleActionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingLeadRef.current || submittingLead) return;
    setLeadError("");
    if (leadName.trim().length < 2) {
      setLeadError("Please enter your full name.");
      return;
    }
    if (leadPhone.replace(/\D/g, "").length < 10) {
      setLeadError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!consentAccepted) {
      setLeadError("Please confirm DPDP consent so our Guwahati team can contact you.");
      return;
    }

    const isCallback = actionMode === "callback";
    submittingLeadRef.current = true;
    setSubmittingLead(true);
    try {
      if (!idemKeyRef.current) {
        const rand =
          typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID().slice(0, 12)
            : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        idemKeyRef.current = `concierge-${rand}`;
      }
      const idemKey = idemKeyRef.current;
      const lastUserPrompt = [...messages].reverse().find((m) => m.role === "user")?.content || "";
      const leadBody = {
        action: isCallback ? "request-callback" : "qualify-lead",
        name: leadName.trim(),
        phone: leadPhone.trim(),
        unitPreference: leadUnit,
        timeSlot: isCallback ? "Priority Call" : leadSlot,
        preferredDate: isCallback ? "Immediate Callback" : "Upcoming Week",
        message: lastUserPrompt
          ? `Asked Shree AI: "${lastUserPrompt.slice(0, 220)}"`
          : isCallback
            ? "Requested instant sales desk call via Shree AI"
            : "Requested site visit via Shree AI",
        consentAccepted: true,
        marketingConsent,
      };

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        enqueueOfflineSubmission({
          localId: idemKey,
          endpoint: "/api/ai/concierge",
          idempotencyKey: idemKey,
          payload: leadBody,
          createdAt: new Date().toISOString(),
          label: `${leadUnit} (${leadSlot})`,
        });
        setBookingResult({
          referenceId: "OFFLINE-QUEUED",
          whatsappFollowUpUrl: whatsappUrl,
          callHref: telHref,
          message:
            "Saved safely in your offline queue. It will auto-sync to Rashi Real Estate the moment internet returns.",
        });
        setActionMode("none");
        idemKeyRef.current = null;
        setLeadName("");
        setLeadPhone("");
        setConsentAccepted(false);
        setMarketingConsent(false);
        return;
      }

      const res = await fetch("/api/ai/concierge", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idemKey,
        },
        body: JSON.stringify(leadBody),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || "Unable to register request.");
      }

      setBookingResult({
        referenceId: String(json.referenceId),
        whatsappFollowUpUrl: sanitizeExternalHref(
          json.whatsappFollowUpUrl,
          "whatsapp",
          whatsappUrl
        ),
        callHref:
          typeof json.callHref === "string" && /^tel:\+?\d{7,16}$/.test(json.callHref)
            ? json.callHref
            : telHref,
        message: String(json.message || "Request registered."),
      });
      setActionMode("none");
      idemKeyRef.current = null;
      setLeadName("");
      setLeadPhone("");
      setConsentAccepted(false);
      setMarketingConsent(false);
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      // Network drop fallback: queue offline safely
      if (idemKeyRef.current) {
        const lastUserPrompt = [...messages].reverse().find((m) => m.role === "user")?.content || "";
        enqueueOfflineSubmission({
          localId: idemKeyRef.current,
          endpoint: "/api/ai/concierge",
          idempotencyKey: idemKeyRef.current,
          payload: {
            action: isCallback ? "request-callback" : "qualify-lead",
            name: leadName.trim(),
            phone: leadPhone.trim(),
            unitPreference: leadUnit,
            timeSlot: isCallback ? "Priority Call" : leadSlot,
            preferredDate: isCallback ? "Immediate Callback" : "Upcoming Week",
            message: lastUserPrompt || "Queued Shree AI inquiry",
            consentAccepted: true,
            marketingConsent,
          },
          createdAt: new Date().toISOString(),
          label: leadUnit,
        });
        setBookingResult({
          referenceId: "OFFLINE-QUEUED",
          whatsappFollowUpUrl: whatsappUrl,
          callHref: telHref,
          message:
            "Connection interrupted—saved safely in offline queue to sync automatically when online.",
        });
        setActionMode("none");
        idemKeyRef.current = null;
      } else {
        setLeadError(err instanceof Error ? err.message : "Could not submit your request.");
      }
    } finally {
      submittingLeadRef.current = false;
      setSubmittingLead(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[150] flex flex-col items-end gap-3">
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label="Shree Tower AI Property Advisor"
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.97 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="w-[92vw] sm:w-[26rem] max-w-[92vw] rounded-[24px] bg-[#111214]/95 backdrop-blur-xl border-[1px] border-[#D4BE98]/35 shadow-[0_24px_64px_rgba(0,0,0,0.65)] text-[#FFFFFF] overflow-hidden flex flex-col"
            style={{ maxHeight: "min(82dvh, 43rem)" }}
          >
            {/* Branded 3D Header */}
            <header className="px-4 py-3.5 border-b-[1px] border-[#FFFFFF]/10 bg-[#16181B] flex items-center justify-between gap-2.5 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <MiniTowerCrest3D reducedMotion={Boolean(prefersReduced)} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <img
                      src={brandLogo}
                      alt={brandName}
                      className="w-4 h-4 rounded-[4px] object-contain bg-[#FFFFFF] p-0.5 shrink-0"
                    />
                    <p className="font-serif text-[1.0625rem] leading-tight text-[#FFFFFF] truncate">
                      Shree AI Advisor
                    </p>
                  </div>
                  <p className="text-[0.625rem] sm:text-[0.6875rem] font-mono uppercase tracking-[0.02em] sm:tracking-[0.06em] text-[#D4BE98] flex items-center gap-1 truncate mt-0.5">
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span>RERA Verified · Guwahati</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const next = !speakReplies;
                    setSpeakReplies(next);
                    if (!next) {
                      try {
                        window.speechSynthesis?.cancel();
                      } catch {}
                    }
                  }}
                  aria-label={speakReplies ? "Mute voice replies" : "Read replies aloud"}
                  title={speakReplies ? "Voice read-aloud ON" : "Read replies aloud"}
                  className={`w-8 h-8 rounded-full border-[1px] flex items-center justify-center transition-colors cursor-pointer ${
                    speakReplies
                      ? "border-[#D4BE98] bg-[#D4BE98]/20 text-[#D4BE98]"
                      : "border-[#FFFFFF]/15 text-[#FFFFFF]/70 hover:text-[#FFFFFF]"
                  }`}
                >
                  {speakReplies ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close AI Property Advisor"
                  className="w-8 h-8 rounded-full border-[1px] border-[#FFFFFF]/15 hover:border-[#D4BE98]/50 flex items-center justify-center text-[#FFFFFF]/80 hover:text-[#FFFFFF] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Interactive Agent Action Strip */}
            <div className="px-3.5 py-2.5 border-b-[1px] border-[#FFFFFF]/10 bg-[#141518] flex flex-wrap items-center justify-between gap-1.5 text-[0.75rem] shrink-0">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setBookingResult(null);
                    setLeadError("");
                    idemKeyRef.current = null;
                    setActionMode((m) => (m === "visit" ? "none" : "visit"));
                  }}
                  className={`inline-flex items-center gap-1 font-medium py-[0.3em] px-[0.7em] rounded-full border-[1px] transition-colors cursor-pointer ${
                    actionMode === "visit"
                      ? "border-[#D4BE98] bg-[#D4BE98] text-[#111214]"
                      : "border-[#D4BE98]/30 bg-[#D4BE98]/10 text-[#D4BE98] hover:text-[#FFFFFF]"
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{actionMode === "visit" ? "Close Form" : "Schedule a Visit"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBookingResult(null);
                    setLeadError("");
                    idemKeyRef.current = null;
                    setActionMode((m) => (m === "callback" ? "none" : "callback"));
                  }}
                  className={`inline-flex items-center gap-1 font-medium py-[0.3em] px-[0.7em] rounded-full border-[1px] transition-colors cursor-pointer ${
                    actionMode === "callback"
                      ? "border-[#D4BE98] bg-[#D4BE98] text-[#111214]"
                      : "border-[#FFFFFF]/15 bg-[#1B1D21] text-[#FFFFFF]/90 hover:border-[#D4BE98]"
                  }`}
                >
                  <PhoneCall
                    className={`w-3.5 h-3.5 ${actionMode === "callback" ? "text-[#111214]" : "text-[#D4BE98]"}`}
                  />
                  <span>Call Back</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <a
                  href={telHref}
                  aria-label="Call Rashi Real Estate"
                  className="inline-flex items-center gap-1 text-[#FFFFFF]/85 hover:text-[#D4BE98] py-[0.3em] px-[0.6em] rounded-full border-[1px] border-[#FFFFFF]/15 transition-colors"
                >
                  <Phone className="w-3.5 h-3.5 text-[#D4BE98]" />
                  <span>Call</span>
                </a>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#FFFFFF]/85 hover:text-[#D4BE98] py-[0.3em] px-[0.6em] rounded-full border-[1px] border-[#FFFFFF]/15 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>

            {/* DPDP Privacy Notice Bar (Zero PII Q&A) */}
            <div className="px-3.5 py-1.5 bg-[#101214] border-b-[1px] border-[#FFFFFF]/10 flex items-center justify-between gap-2 text-[0.6875rem] text-[#9CA3AF] shrink-0">
              <span className="inline-flex items-center gap-1 truncate">
                <ShieldCheck className="w-3 h-3 text-[#D4BE98] shrink-0" />
                <span className="truncate">DPDP Compliant · Zero PII Q&amp;A · Offline Ready</span>
              </span>
              <Link
                href="/privacy-rights"
                onClick={() => setOpen(false)}
                className="text-[#D4BE98] hover:underline shrink-0"
              >
                Privacy Rights
              </Link>
            </div>

            {/* Thread */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[92%] rounded-[18px] px-3.5 py-2.5 text-[0.8125rem] leading-relaxed whitespace-pre-line border-[1px] ${
                      msg.role === "user"
                        ? "bg-[#D4BE98] text-[#111214] border-[#D4BE98] font-medium"
                        : "bg-[#1A1C20] text-[#F5F5F7] border-[#FFFFFF]/10"
                    }`}
                  >
                    {msg.content}

                    {/* Structured EMI Tool Card */}
                    {msg.role === "assistant" && msg.emiCard && (
                      <div className="mt-2.5 rounded-[12px] bg-[#111214] border-[1px] border-[#D4BE98]/30 p-2.5 space-y-1">
                        <div className="flex items-center justify-between text-[0.6875rem] font-mono uppercase text-[#D4BE98]">
                          <span className="inline-flex items-center gap-1">
                            <Calculator className="w-3 h-3" />
                            <span>EMI Tool Output</span>
                          </span>
                          <span>
                            {msg.emiCard.ratePct}% · {msg.emiCard.tenureYears}Y
                          </span>
                        </div>
                        <p className="font-mono text-[0.9375rem] font-semibold text-[#FFFFFF]">
                          ₹{msg.emiCard.monthlyEmiInr.toLocaleString("en-IN")}/mo
                        </p>
                      </div>
                    )}

                    {/* Visual RAG Apartment Cards */}
                    {msg.role === "assistant" && msg.propertyCards && msg.propertyCards.length > 0 && (
                      <div className="mt-2.5 grid grid-cols-1 gap-2">
                        {msg.propertyCards.map((card) => (
                          <div
                            key={card.id}
                            className="rounded-[12px] bg-[#111214] border-[1px] border-[#FFFFFF]/15 p-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-[0.75rem] font-semibold text-[#FFFFFF] truncate">
                                {card.wing} · {card.bhk} ({card.sbuaSqFt.toLocaleString("en-IN")} sq ft)
                              </p>
                              <p className="text-[0.6875rem] font-mono text-[#D4BE98] truncate">
                                {card.facing} · {card.balconiesCount} Balc · {card.statusLabel}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleShortlistUnitId(card.id)}
                                title="Save to side-by-side compare"
                                className="py-[0.35em] px-[0.65em] rounded-full border-[1px] border-[#D4BE98]/40 text-[#D4BE98] text-[0.6875rem] inline-flex items-center gap-1 hover:bg-[#D4BE98]/15 cursor-pointer"
                              >
                                <BookmarkCheck className="w-3 h-3" />
                                <span>Save</span>
                              </button>
                              <Link
                                href={sanitizePublicToolHref(card.href, "/shree-tower")}
                                onClick={() => setOpen(false)}
                                className="py-[0.35em] px-[0.75em] rounded-full bg-[#D4BE98] text-[#111214] text-[0.6875rem] font-semibold inline-flex items-center gap-1 hover:bg-[#E2CEAA]"
                              >
                                <span>3D</span>
                                <ArrowUpRight className="w-3 h-3" />
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Public Website Tool Actions (Strictly Public Routes Only) */}
                    {msg.role === "assistant" && msg.clientTools && msg.clientTools.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {msg.clientTools.map((tool, tIdx) => (
                          <button
                            key={`${msg.id}-tool-${tIdx}`}
                            type="button"
                            onClick={() => executePublicAiTool(tool)}
                            className="py-[0.32em] px-[0.75em] rounded-full bg-[#111214] border-[1px] border-[#D4BE98]/40 text-[#D4BE98] hover:bg-[#D4BE98] hover:text-[#111214] text-[0.6875rem] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            {tool.name === "open_compare_drawer" ? (
                              <Scale className="w-3 h-3" />
                            ) : tool.name === "prefill_emi" ? (
                              <Calculator className="w-3 h-3" />
                            ) : (
                              <ArrowUpRight className="w-3 h-3" />
                            )}
                            <span>{tool.label}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {msg.role === "assistant" && msg.engine === "offline-kb" && (
                      <div className="mt-1.5 inline-flex items-center gap-1 text-[0.625rem] font-mono text-[#D4BE98]">
                        <WifiOff className="w-2.5 h-2.5" />
                        <span>Offline Verified Answer</span>
                      </div>
                    )}

                    {/* Agentic Links */}
                    {msg.role === "assistant" &&
                      (msg.recommendedRoute || msg.offerBookingCard || msg.offerCallbackButton) && (
                        <div className="mt-2 pt-2 border-t-[1px] border-[#FFFFFF]/10 flex flex-wrap items-center gap-3">
                          {msg.recommendedRoute && (
                            <Link
                              href={sanitizeInternalPath(msg.recommendedRoute.href, "/shree-tower")}
                              onClick={() => setOpen(false)}
                              className="inline-flex items-center gap-1 text-[0.75rem] font-medium text-[#D4BE98] hover:underline"
                            >
                              <span>{msg.recommendedRoute.label}</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </Link>
                          )}
                          {msg.offerBookingCard && !bookingResult && (
                            <button
                              type="button"
                              onClick={() => setActionMode("visit")}
                              className="inline-flex items-center gap-1 text-[0.75rem] font-medium text-[#FFFFFF] hover:text-[#D4BE98] cursor-pointer"
                            >
                              <Calendar className="w-3 h-3 text-[#D4BE98]" />
                              <span>Book Slot Here</span>
                            </button>
                          )}
                          {msg.offerCallbackButton && !bookingResult && (
                            <button
                              type="button"
                              onClick={() => setActionMode("callback")}
                              className="inline-flex items-center gap-1 text-[0.75rem] font-medium text-[#FFFFFF] hover:text-[#D4BE98] cursor-pointer"
                            >
                              <PhoneCall className="w-3 h-3 text-[#D4BE98]" />
                              <span>Request Call</span>
                            </button>
                          )}
                        </div>
                      )}
                  </div>
                </div>
              ))}

              {sending && (
                <div className="flex items-start">
                  <div className="rounded-[16px] px-3.5 py-2 bg-[#1A1C20] border-[1px] border-[#FFFFFF]/10 text-[0.75rem] text-[#D4BE98] inline-flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Checking Shree Tower inventory &amp; RERA specs...</span>
                  </div>
                </div>
              )}

              {/* Quick Prompt Chips */}
              {actionMode === "none" && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={sending}
                      onClick={() => sendQuestion(prompt)}
                      className="text-left text-[0.75rem] py-[0.38em] px-[0.8em] rounded-full border-[1px] border-[#D4BE98]/25 bg-[#181A1D] hover:border-[#D4BE98] text-[#E5E7EB] hover:text-[#D4BE98] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}

              {/* Guided DPDP Visit OR Instant Callback Form */}
              {actionMode !== "none" && (
                <form
                  onSubmit={handleActionSubmit}
                  className="rounded-[18px] bg-[#181A1D] border-[1px] border-[#D4BE98]/35 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[0.75rem] font-mono uppercase tracking-[0.08em] text-[#D4BE98]">
                      {actionMode === "callback"
                        ? "Request Priority Sales Call"
                        : "Register Priority Site Visit"}
                    </span>
                    {onOpenScheduleModal && actionMode === "visit" && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onOpenScheduleModal();
                        }}
                        className="text-[0.6875rem] text-[#FFFFFF]/70 hover:text-[#D4BE98] underline cursor-pointer"
                      >
                        Full Form
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    aria-label="Your Full Name"
                    value={leadName}
                    onChange={(e) => setLeadName(e.target.value)}
                    placeholder="Your Full Name"
                    className="w-[100%] rounded-[12px] border-[1px] border-[#FFFFFF]/15 bg-[#111214] px-3 py-2 text-[0.8125rem] text-[#FFFFFF] placeholder:text-[#9CA3AF]"
                  />
                  <input
                    type="tel"
                    required
                    aria-label="10-Digit Mobile or WhatsApp"
                    value={leadPhone}
                    onChange={(e) => setLeadPhone(e.target.value)}
                    placeholder="10-Digit Mobile / WhatsApp"
                    className="w-[100%] rounded-[12px] border-[1px] border-[#FFFFFF]/15 bg-[#111214] px-3 py-2 text-[0.8125rem] text-[#FFFFFF] placeholder:text-[#9CA3AF]"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      aria-label="Preferred Configuration"
                      value={leadUnit}
                      onChange={(e) => setLeadUnit(e.target.value)}
                      className="min-w-0 w-[100%] rounded-[12px] border-[1px] border-[#FFFFFF]/15 bg-[#111214] px-2.5 py-2 text-[0.75rem] text-[#FFFFFF]"
                    >
                      <option value="Shree Tower 2 BHK">2 BHK (1,031–1,071 sq ft)</option>
                      <option value="Shree Tower 3 BHK">3 BHK (1,005–1,414 sq ft)</option>
                      <option value="Block A & B Both">Compare Both Blocks</option>
                    </select>
                    {actionMode === "visit" ? (
                      <select
                        aria-label="Preferred Time Slot"
                        value={leadSlot}
                        onChange={(e) => setLeadSlot(e.target.value)}
                        className="min-w-0 w-[100%] rounded-[12px] border-[1px] border-[#FFFFFF]/15 bg-[#111214] px-2.5 py-2 text-[0.75rem] text-[#FFFFFF]"
                      >
                        {timeSlots.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="rounded-[12px] border-[1px] border-[#D4BE98]/25 bg-[#111214] px-2.5 py-2 text-[0.75rem] text-[#D4BE98] flex items-center justify-center font-mono">
                        HOT Priority Call
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5 rounded-[12px] bg-[#111214]/80 border-[1px] border-[#FFFFFF]/10 p-2.5 text-[0.6875rem] text-[#D1D5DB] leading-snug">
                    <p className="text-[#9CA3AF]">
                      <strong>Purpose &amp; Retention:</strong> Used solely for your requested Shree Tower tour/callback; stored max <strong>12 months</strong> under our{" "}
                      <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-[#D4BE98] underline">
                        Privacy Policy
                      </a>
                      .
                    </p>
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={consentAccepted}
                        onChange={(e) => setConsentAccepted(e.target.checked)}
                        className="mt-0.5 accent-[#D4BE98]"
                      />
                      <span>
                        <strong>Required:</strong> Confirm <strong>18+ years old</strong> &amp; DPDP Act 2023 (Rule 3) service consent (manage at{" "}
                        <a href="/privacy-rights" className="text-[#D4BE98] underline">
                          Privacy Rights
                        </a>
                        ).
                      </span>
                    </label>
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={marketingConsent}
                        onChange={(e) => setMarketingConsent(e.target.checked)}
                        className="mt-0.5 accent-[#D4BE98]"
                      />
                      <span>
                        <strong>Optional:</strong> Receive Shree Tower inventory &amp; price-slab alerts.
                      </span>
                    </label>
                  </div>

                  {leadError && <p className="text-[0.75rem] text-[#FCA5A5]">{leadError}</p>}

                  <button
                    type="submit"
                    disabled={submittingLead}
                    className="w-[100%] py-[0.6em] px-[1.25em] rounded-full bg-[#D4BE98] hover:bg-[#E2CEAA] text-[#111214] font-semibold text-[0.8125rem] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {submittingLead
                        ? "Submitting..."
                        : actionMode === "callback"
                          ? "Trigger Priority Callback"
                          : "Confirm Visit & Generate Ref ID"}
                    </span>
                  </button>
                </form>
              )}

              {/* Registered Receipt Card */}
              {bookingResult && (
                <div className="rounded-[18px] bg-[#16221C] border-[1px] border-[#D4BE98]/40 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-[#D4BE98] text-[0.8125rem] font-semibold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Registered · {bookingResult.referenceId}</span>
                  </div>
                  <p className="text-[0.75rem] text-[#E5E7EB]">{bookingResult.message}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={bookingResult.whatsappFollowUpUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-[0.55em] px-[0.9em] rounded-full bg-[#25D366] text-[#111214] font-semibold text-[0.75rem] inline-flex items-center justify-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                    <a
                      href={bookingResult.callHref}
                      className="py-[0.55em] px-[0.9em] rounded-full bg-[#D4BE98] text-[#111214] font-semibold text-[0.75rem] inline-flex items-center justify-center gap-1"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Call Desk</span>
                    </a>
                  </div>
                </div>
              )}

              <div ref={threadEndRef} />
            </div>

            {/* Composer + Voice Mic */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion();
              }}
              className="p-3 border-t-[1px] border-[#FFFFFF]/10 bg-[#141518] flex items-center gap-2 shrink-0"
            >
              {voiceSupported && (
                <button
                  type="button"
                  onClick={toggleVoiceMic}
                  aria-label={listening ? "Stop voice input" : "Ask by voice"}
                  title={listening ? "Listening..." : "Tap to speak your question"}
                  className={`w-9 h-9 rounded-full border-[1px] flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                    listening
                      ? "bg-[#D4BE98] text-[#111214] border-[#D4BE98]"
                      : "bg-[#1B1D21] text-[#D4BE98] border-[#FFFFFF]/15 hover:border-[#D4BE98]"
                  }`}
                >
                  {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              )}
              <input
                type="text"
                aria-label="Ask Shree AI Advisor a question"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={listening ? "Listening..." : "Ask about EMI, 2/3 BHK sizes, RERA..."}
                className="min-w-0 flex-1 rounded-full border-[1px] border-[#FFFFFF]/15 bg-[#1B1D21] px-4 py-2 text-[0.8125rem] text-[#FFFFFF] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#D4BE98]"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send question to Shree AI Advisor"
                className="w-9 h-9 rounded-full bg-[#D4BE98] hover:bg-[#E2CEAA] text-[#111214] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Dual Branded Floating Launcher Bar (WhatsApp stacked cleanly above Ask Shree AI) */}
      {!onShreeTower && (
        <div className="flex flex-col items-end gap-2.5">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat on WhatsApp with Rashi Real Estate"
            className="flex items-center justify-center w-11 h-11 rounded-full bg-[#25D366] text-[#111214] shadow-[0_6px_22px_rgba(37,211,102,0.35)] border-[1px] border-[#111214]/20 hover:scale-105 transition-transform"
          >
            <MessageCircle className="w-5 h-5" />
          </a>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label="Open Shree Tower AI Property Advisor"
            className="py-[0.55em] px-[1.15em] rounded-full bg-[#111214] text-[#FFFFFF] border-[1px] border-[#D4BE98]/50 shadow-[0_10px_28px_rgba(0,0,0,0.45)] hover:border-[#D4BE98] inline-flex items-center gap-2 text-[0.8125rem] font-medium transition-all cursor-pointer"
          >
            <img
              src={brandLogo}
              alt={brandName}
              className="w-4 h-4 rounded-[4px] object-contain bg-[#FFFFFF] p-0.5 shrink-0"
            />
            <span>Ask Shree AI</span>
            <Sparkles className="w-3.5 h-3.5 text-[#D4BE98]" />
          </button>
        </div>
      )}
    </div>
  );
}
