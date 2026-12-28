"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Check,
  Cookie,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  type DpdpConsentState,
  DPDP_OPEN_CMP_EVENT,
  readDpdpConsent,
  saveDpdpConsent,
  withdrawDpdpConsent,
} from "@/lib/dpdp-consent";

export default function PrivacyConsentBanner() {
  const pathname = usePathname();
  const [hasStoredChoice, setHasStoredChoice] = useState(false);
  const [savedReceipt, setSavedReceipt] = useState<DpdpConsentState | null>(null);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [functional3d, setFunctional3d] = useState(true);
  const [buyerComms, setBuyerComms] = useState(true);

  useEffect(() => {
    const existing = readDpdpConsent();
    if (existing) {
      setSavedReceipt(existing);
      setFunctional3d(existing.functional3dAndOffline);
      setBuyerComms(existing.buyerCommunications);
      setHasStoredChoice(true);
    }

    const handleOpen = () => {
      const latest = readDpdpConsent();
      if (latest) {
        setSavedReceipt(latest);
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
    const receipt = saveDpdpConsent({
      functional3dAndOffline: true,
      buyerCommunications: true,
      withdrawn: false,
    });
    setSavedReceipt(receipt);
    setFunctional3d(true);
    setBuyerComms(true);
    setHasStoredChoice(true);
    setPreferencesOpen(false);
  };

  const handleRejectNonEssential = () => {
    const receipt = saveDpdpConsent({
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
    const receipt = saveDpdpConsent({
      functional3dAndOffline: functional3d,
      buyerCommunications: buyerComms,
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

  // After user explicitly accepts/rejects/saves, remain minimized until re-opened via Footer or pill
  if (hasStoredChoice && !preferencesOpen) {
    return null;
  }

  // On /shree-tower keep the 3D canvas uncluttered unless the user explicitly opens Cookie Consent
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
      className="cookie-consent cookie-banner consent-banner dpdp-consent-manager fixed bottom-4 left-4 right-4 sm:right-auto sm:bottom-6 sm:left-6 sm:max-w-[26.5rem] z-[120] rounded-[20px] bg-[#0B0B0D]/95 backdrop-blur-md text-[#F6F3EC] border-[1px] border-[#D4BE98]/40 p-4 sm:p-5 shadow-[0_20px_56px_rgba(0,0,0,0.55)] space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-[#D4BE98]">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span className="text-[0.6875rem] font-mono uppercase tracking-[0.14em] font-semibold">
            Cookie Consent &amp; DPDP Manager
          </span>
        </div>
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

      {/* DPDP Act 2023 S.6 & DPDP Rules 2025 Rule 3 Standalone Itemized Notice */}
      <p className="text-[0.75rem] text-[#F6F3EC]/90 leading-relaxed">
        We use cookies &amp; essential session storage (zero third-party ad trackers) per India&apos;s <strong>DPDP Act 2023 (S.6)</strong> &amp; <strong>DPDP Rules 2025 (Rule 3)</strong>. Explicit consent is required before saving preferences or processing Name, Phone &amp; Email on inquiry forms.{" "}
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

      {preferencesOpen && (
        <div className="rounded-[14px] bg-[#16181B] border-[1px] border-[#FFFFFF]/12 p-3 space-y-2.5 text-[0.75rem]">
          <div className="flex items-start justify-between gap-2 pb-2 border-b-[1px] border-[#FFFFFF]/10">
            <div>
              <p className="font-semibold text-[#FFFFFF]">Strictly Necessary Security</p>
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
              <p className="font-semibold text-[#FFFFFF]">Offline PWA &amp; Unit Shortlist</p>
              <p className="text-[0.6875rem] text-[#D1D5DB]">
                Stores saved 2/3 BHK unit shortlist &amp; offline route cache locally.
              </p>
            </div>
            <input
              type="checkbox"
              checked={functional3d}
              onChange={(e) => setFunctional3d(e.target.checked)}
              className="mt-1 accent-[#D4BE98]"
            />
          </label>

          <label className="flex items-start justify-between gap-2 cursor-pointer pt-1 border-t-[1px] border-[#FFFFFF]/10">
            <div>
              <p className="font-semibold text-[#FFFFFF]">Site Visit &amp; Callback Desk (18+)</p>
              <p className="text-[0.6875rem] text-[#D1D5DB]">
                Authorizes sales/technical replies &amp; 12-month auto-erasure (Rule 8).
              </p>
            </div>
            <input
              type="checkbox"
              checked={buyerComms}
              onChange={(e) => setBuyerComms(e.target.checked)}
              className="mt-1 accent-[#D4BE98]"
            />
          </label>

          <p className="text-[0.6875rem] text-[#9CA3AF] pt-1 border-t-[1px] border-[#FFFFFF]/10 flex items-center gap-1.5">
            <Scale className="w-3 h-3 text-[#D4BE98] shrink-0" />
            <span>
              Unresolved grievances may be escalated to the Data Protection Board of India (DPBI).
            </span>
          </p>

          {savedReceipt && (
            <p className="text-[0.625rem] font-mono text-[#D4BE98]">
              Receipt: {savedReceipt.receiptId} ·{" "}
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
          <span>Accept Cookies</span>
        </button>

        <button
          type="button"
          onClick={handleRejectNonEssential}
          className="rounded-full bg-[#1B1D21] hover:bg-[#272A30] text-[#F6F3EC] border-[1px] border-[#FFFFFF]/25 py-[0.42em] px-[1em] text-[0.6875rem] font-mono font-semibold cursor-pointer transition-colors"
        >
          Reject Cookies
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
              Withdraw Consent
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setPreferencesOpen(true)}
            className="rounded-full border-[1px] border-[#FFFFFF]/20 text-[#D4BE98] hover:border-[#D4BE98] py-[0.42em] px-[0.9em] text-[0.6875rem] font-mono inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Manage Cookies</span>
          </button>
        )}
      </div>
    </section>
  );
}
