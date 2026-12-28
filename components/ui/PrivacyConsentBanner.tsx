"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Check,
  Cookie,
  Globe,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  X,
} from "lucide-react";
import {
  type DpdpConsentState,
  DPDP_OPEN_CMP_EVENT,
  INDIAN_SCHEDULED_LANGUAGES,
  readDpdpConsent,
  saveDpdpConsent,
  withdrawDpdpConsent,
} from "@/lib/dpdp-consent";

export default function PrivacyConsentBanner() {
  const pathname = usePathname();
  const [hasStoredChoice, setHasStoredChoice] = useState(false);
  const [savedReceipt, setSavedReceipt] = useState<DpdpConsentState | null>(null);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [selectedLang, setSelectedLang] = useState("en");
  const [ageGroup, setAgeGroup] = useState<"18+" | "under-18">("18+");
  const [functional3d, setFunctional3d] = useState(true);
  const [buyerComms, setBuyerComms] = useState(true);

  const activeCopy = useMemo(
    () =>
      INDIAN_SCHEDULED_LANGUAGES.find((l) => l.code === selectedLang) ||
      INDIAN_SCHEDULED_LANGUAGES[0],
    [selectedLang]
  );

  useEffect(() => {
    const existing = readDpdpConsent();
    if (existing) {
      setSavedReceipt(existing);
      setSelectedLang(existing.language || "en");
      setAgeGroup(existing.ageGroup || "18+");
      setFunctional3d(existing.functional3dAndOffline);
      setBuyerComms(existing.buyerCommunications);
      setHasStoredChoice(true);
    }

    const handleOpen = () => {
      const latest = readDpdpConsent();
      if (latest) {
        setSavedReceipt(latest);
        setSelectedLang(latest.language || "en");
        setAgeGroup(latest.ageGroup || "18+");
        setFunctional3d(latest.functional3dAndOffline);
        setBuyerComms(latest.buyerCommunications);
      }
      setHasStoredChoice(false);
      setPreferencesOpen(true);
    };
    window.addEventListener(DPDP_OPEN_CMP_EVENT, handleOpen);
    return () => window.removeEventListener(DPDP_OPEN_CMP_EVENT, handleOpen);
  }, []);

  const handleAcceptAll = () => {
    const isMinor = ageGroup === "under-18";
    const receipt = saveDpdpConsent({
      language: selectedLang,
      ageGroup,
      functional3dAndOffline: !isMinor,
      buyerCommunications: !isMinor,
      withdrawn: false,
    });
    setSavedReceipt(receipt);
    setFunctional3d(!isMinor);
    setBuyerComms(!isMinor);
    setHasStoredChoice(true);
    setPreferencesOpen(false);
  };

  const handleRejectNonEssential = () => {
    const receipt = saveDpdpConsent({
      language: selectedLang,
      ageGroup,
      functional3dAndOffline: false,
      buyerCommunications: false,
      withdrawn: false,
    });
    setSavedReceipt(receipt);
    setFunctional3d(false);
    setBuyerComms(false);
    setHasStoredChoice(true);
    setPreferencesOpen(false);
  };

  const handleSaveCustom = () => {
    const isMinor = ageGroup === "under-18";
    const receipt = saveDpdpConsent({
      language: selectedLang,
      ageGroup,
      functional3dAndOffline: isMinor ? false : functional3d,
      buyerCommunications: isMinor ? false : buyerComms,
      withdrawn: false,
    });
    setSavedReceipt(receipt);
    setHasStoredChoice(true);
    setPreferencesOpen(false);
  };

  const handleWithdraw = () => {
    const receipt = withdrawDpdpConsent();
    setSavedReceipt(receipt);
    setFunctional3d(false);
    setBuyerComms(false);
    setHasStoredChoice(true);
    setPreferencesOpen(false);
  };

  const onTower3D = pathname === "/shree-tower";

  if (hasStoredChoice && !preferencesOpen) {
    return null;
  }

  if (onTower3D && !preferencesOpen) {
    return (
      <section
        id="cookie-consent"
        data-cmp="dpdp-consent-manager"
        role="region"
        aria-label="Cookie Consent Manager"
        className="cookie-consent cookie-banner consent-banner dpdp-consent-manager fixed bottom-4 left-4 z-[120]"
      >
        <button
          type="button"
          onClick={() => setPreferencesOpen(true)}
          className="rounded-full bg-[#0B0B0D]/95 text-[#F6F3EC] border-[1px] border-[#D4BE98]/45 py-[0.45em] px-[0.95em] text-[0.6875rem] font-mono inline-flex items-center gap-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.4)] hover:border-[#D4BE98] cursor-pointer"
        >
          <Cookie className="w-3.5 h-3.5 text-[#D4BE98]" />
          <span>Cookie Consent</span>
        </button>
      </section>
    );
  }

  return (
    <section
      id="cookie-consent"
      data-cmp="dpdp-consent-manager"
      role="region"
      aria-label="Cookie Consent Manager"
      className="cookie-consent cookie-banner consent-banner dpdp-consent-manager fixed bottom-4 left-4 right-4 sm:right-auto sm:bottom-6 sm:left-6 sm:max-w-[27.5rem] z-[120] rounded-[20px] bg-[#0B0B0D]/95 backdrop-blur-md text-[#F6F3EC] border-[1px] border-[#D4BE98]/40 p-4 sm:p-5 shadow-[0_20px_56px_rgba(0,0,0,0.55)] space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[#D4BE98] min-w-0">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span className="text-[0.6875rem] font-mono uppercase tracking-[0.12em] font-semibold truncate">
            {activeCopy.bannerTitle}
          </span>
        </div>

        {/* DPDP Section 5: English + All 22 Scheduled Indian Languages Selector */}
        <div className="flex items-center gap-1.5 shrink-0">
          <Globe className="w-3.5 h-3.5 text-[#D4BE98]" aria-hidden="true" />
          <select
            aria-label="Select DPDP Consent Notice Language (English and 22 Indian Languages)"
            value={selectedLang}
            onChange={(e) => setSelectedLang(e.target.value)}
            className="rounded-full bg-[#16181B] border-[1px] border-[#D4BE98]/40 text-[#F6F3EC] text-[0.6875rem] px-2 py-0.5 max-w-[8.5rem] focus:outline-none focus:border-[#D4BE98] cursor-pointer"
          >
            {INDIAN_SCHEDULED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.nativeName} ({lang.englishName})
              </option>
            ))}
          </select>
          {hasStoredChoice && (
            <button
              type="button"
              onClick={() => setPreferencesOpen(false)}
              aria-label="Close Cookie Consent Banner"
              className="text-[#F6F3EC]/70 hover:text-[#FFFFFF] p-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* DPDP Act 2023 S.5, S.6, S.9 & DPDP Rules 2025 Rule 3 Standalone Itemized Notice */}
      <p className="text-[0.75rem] text-[#F6F3EC]/90 leading-relaxed">
        {activeCopy.noticeBody}{" "}
        <Link href="/privacy-policy" className="text-[#D4BE98] underline underline-offset-2">
          Privacy Policy
        </Link>{" "}
        ·{" "}
        <Link href="/cookies" className="text-[#D4BE98] underline underline-offset-2">
          Cookie Policy
        </Link>{" "}
        ·{" "}
        <Link href="/privacy-rights" className="text-[#D4BE98] underline underline-offset-2">
          Withdraw Consent
        </Link>
        .
      </p>

      {/* Multilingual Indian Script Indicator (DPDP Section 5) */}
      <p className="text-[0.6875rem] text-[#D4BE98]/90 leading-snug">
        অসমীয়া · हिन्दी · বাংলা — India DPDP S.5 notice in 22 scheduled Indian languages.
      </p>

      {/* DPDP Section 9 & Rule 10 Age Verification Gate / Parental Consent */}
      <div className="rounded-[12px] bg-[#16181B] border-[1px] border-[#FFFFFF]/12 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[0.6875rem]">
        <span className="inline-flex items-center gap-1.5 text-[#D4BE98] font-mono">
          <UserCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Age Gate (DPDP S.9):</span>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAgeGroup("18+")}
            aria-pressed={ageGroup === "18+"}
            className={`py-[0.25em] px-[0.7em] rounded-full border-[1px] text-[0.6875rem] cursor-pointer transition-colors ${
              ageGroup === "18+"
                ? "bg-[#D4BE98] text-[#111214] border-[#D4BE98] font-semibold"
                : "bg-[#111214] text-[#F6F3EC]/80 border-[#FFFFFF]/20"
            }`}
          >
            18+ Adult
          </button>
          <button
            type="button"
            onClick={() => {
              setAgeGroup("under-18");
              setFunctional3d(false);
              setBuyerComms(false);
            }}
            aria-pressed={ageGroup === "under-18"}
            className={`py-[0.25em] px-[0.7em] rounded-full border-[1px] text-[0.6875rem] cursor-pointer transition-colors ${
              ageGroup === "under-18"
                ? "bg-amber-300 text-[#111214] border-amber-300 font-semibold"
                : "bg-[#111214] text-[#F6F3EC]/80 border-[#FFFFFF]/20"
            }`}
          >
            Under 18 (Parental Consent)
          </button>
        </div>
      </div>

      {ageGroup === "under-18" && (
        <p className="text-[0.6875rem] text-amber-200 bg-amber-950/50 border-[1px] border-amber-400/35 rounded-[10px] px-2.5 py-1.5 leading-snug">
          Under DPDP Act Section 9 &amp; Rule 10, children under 18 require verifiable parental/guardian consent via our Data Protection Officer (DPO: info@rashirealestate.com). Optional tracking &amp; marketing cookies remain blocked.
        </p>
      )}

      {preferencesOpen && (
        <div className="rounded-[14px] bg-[#16181B] border-[1px] border-[#FFFFFF]/12 p-3 space-y-2.5 text-[0.75rem]">
          <div className="flex items-start justify-between gap-2 pb-2 border-b-[1px] border-[#FFFFFF]/10">
            <div>
              <p className="font-semibold text-[#FFFFFF]">Strictly Necessary Security Cookies</p>
              <p className="text-[0.6875rem] text-[#D1D5DB]">
                HTTPS/CSRF safeguards, DPDP Consent Receipt &amp; anti-bot verification.
              </p>
            </div>
            <span className="text-[0.625rem] font-mono uppercase px-2 py-0.5 rounded-full bg-[#D4BE98]/20 text-[#D4BE98] shrink-0">
              Always On
            </span>
          </div>

          <label className="flex items-start justify-between gap-2 cursor-pointer">
            <div>
              <p className="font-semibold text-[#FFFFFF]">Functional Offline PWA &amp; Unit Shortlist</p>
              <p className="text-[0.6875rem] text-[#D1D5DB]">
                Stores saved 2/3 BHK unit shortlist &amp; offline cache (12-month expiry).
              </p>
            </div>
            <input
              type="checkbox"
              disabled={ageGroup === "under-18"}
              checked={ageGroup === "18+" && functional3d}
              onChange={(e) => setFunctional3d(e.target.checked)}
              className="mt-1 accent-[#D4BE98]"
            />
          </label>

          <label className="flex items-start justify-between gap-2 cursor-pointer pt-1 border-t-[1px] border-[#FFFFFF]/10">
            <div>
              <p className="font-semibold text-[#FFFFFF]">Site Visit &amp; Callback Desk (18+ Only)</p>
              <p className="text-[0.6875rem] text-[#D1D5DB]">
                Authorizes sales/technical replies &amp; 12-month auto-erasure (Rule 8).
              </p>
            </div>
            <input
              type="checkbox"
              disabled={ageGroup === "under-18"}
              checked={ageGroup === "18+" && buyerComms}
              onChange={(e) => setBuyerComms(e.target.checked)}
              className="mt-1 accent-[#D4BE98]"
            />
          </label>

          <p className="text-[0.6875rem] text-[#9CA3AF] pt-1 border-t-[1px] border-[#FFFFFF]/10 flex items-center gap-1.5">
            <Scale className="w-3 h-3 text-[#D4BE98] shrink-0" />
            <span>
              DPO: Subash Shah (info@rashirealestate.com) · Escalate unresolved complaints to the Data Protection Board of India (DPBI).
            </span>
          </p>

          {savedReceipt && (
            <p className="text-[0.625rem] font-mono text-[#D4BE98]">
              Receipt: {savedReceipt.receiptId} · {savedReceipt.ageGroup} ·{" "}
              {savedReceipt.withdrawn ? "Withdrawn" : "Recorded"}
            </p>
          )}
        </div>
      )}

      {/* Equal-prominence Accept / Reject / Manage Cookies & Preferences */}
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={handleAcceptAll}
          className="rounded-full bg-[#D4BE98] hover:bg-[#E2CEAA] text-[#111214] py-[0.42em] px-[1em] text-[0.6875rem] font-mono font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
        >
          <Check className="w-3 h-3" />
          <span>{activeCopy.acceptLabel}</span>
        </button>

        <button
          type="button"
          onClick={handleRejectNonEssential}
          className="rounded-full bg-[#1B1D21] hover:bg-[#272A30] text-[#F6F3EC] border-[1px] border-[#FFFFFF]/25 py-[0.42em] px-[1em] text-[0.6875rem] font-mono font-semibold cursor-pointer transition-colors"
        >
          {activeCopy.rejectLabel}
        </button>

        {preferencesOpen ? (
          <>
            <button
              type="button"
              onClick={handleSaveCustom}
              className="rounded-full border-[1px] border-[#D4BE98]/60 text-[#D4BE98] hover:bg-[#D4BE98]/15 py-[0.42em] px-[0.95em] text-[0.6875rem] font-mono cursor-pointer transition-colors"
            >
              Save Preferences
            </button>
            <button
              type="button"
              onClick={handleWithdraw}
              className="rounded-full border-[1px] border-rose-400/50 text-rose-200 hover:bg-rose-500/15 py-[0.42em] px-[0.9em] text-[0.6875rem] font-mono cursor-pointer transition-colors"
            >
              {activeCopy.withdrawLabel}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setPreferencesOpen(true)}
            className="rounded-full border-[1px] border-[#FFFFFF]/20 text-[#D4BE98] hover:border-[#D4BE98] py-[0.42em] px-[0.9em] text-[0.6875rem] font-mono inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>{activeCopy.manageLabel}</span>
          </button>
        )}
      </div>
    </section>
  );
}
