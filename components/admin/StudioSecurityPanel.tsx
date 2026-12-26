"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

interface SecuritySummary {
  email: string;
  recoveryEmail: string;
  hasCustomPasswordHash: boolean;
  remainingBackupCodes: number;
  sessionVersion: number;
  emailDeliveryConfigured: boolean;
  envRecoveryKeyConfigured: boolean;
  hashingAlgorithm: string;
  updatedAt: string;
}

interface StudioSecurityPanelProps {
  showToast: (kind: "ok" | "err", text: string) => void;
}

export default function StudioSecurityPanel({ showToast }: StudioSecurityPanelProps) {
  const [summary, setSummary] = useState<SecuritySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPass, setSavingPass] = useState(false);

  const [generatingCodes, setGeneratingCodes] = useState(false);
  const savingEmailRef = useRef(false);
  const savingPassRef = useRef(false);
  const generatingCodesRef = useRef(false);
  const [freshCodes, setFreshCodes] = useState<string[] | null>(null);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  const fetchSecuritySummary = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const r = await fetch("/api/superadmin/auth/security", { cache: "no-store" });
      const json = await r.json().catch(() => null);
      if (!r.ok || !json?.ok) {
        setLoadError(
          r.status === 401
            ? "Sign in with full Superadmin credentials (email + password) to manage password recovery."
            : json?.error || "Unable to load security status right now."
        );
        return;
      }
      setSummary(json.security);
      setRecoveryEmail(json.security?.recoveryEmail || "");
    } catch {
      setLoadError("Network error contacting security endpoint.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSecuritySummary();
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const policyLength = newPassword.length >= 10;
  const policyUpperLower = /[a-z]/.test(newPassword) && /[A-Z]/.test(newPassword);
  const policyDigit = /\d/.test(newPassword);
  const policyTrim = newPassword === newPassword.trim();
  const policyMet = policyLength && policyUpperLower && policyDigit && policyTrim;

  const handleSaveRecoveryEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingEmailRef.current || savingEmail) return;
    savingEmailRef.current = true;
    setSavingEmail(true);
    try {
      const res = await fetch("/api/superadmin/auth/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update-recovery-email", recoveryEmail }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) throw new Error(json?.error || "Update failed");
      setSummary(json.security);
      showToast("ok", "Recovery email saved.");
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Unable to update email.");
    } finally {
      savingEmailRef.current = false;
      setSavingEmail(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingPassRef.current || savingPass) return;
    if (!policyMet) {
      showToast("err", "Password must be 10+ chars with upper, lower, number, and no outer spaces.");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("err", "New passwords do not match.");
      return;
    }
    savingPassRef.current = true;
    setSavingPass(true);
    try {
      const res = await fetch("/api/superadmin/auth/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "change-password",
          currentPassword,
          newPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) throw new Error(json?.error || "Password update failed");
      setSummary(json.security);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast("ok", json.message || "Password rotated & older sessions revoked.");
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Unable to rotate password.");
    } finally {
      savingPassRef.current = false;
      setSavingPass(false);
    }
  };

  const handleGenerateBackupCodes = async () => {
    if (generatingCodesRef.current || generatingCodes) return;
    generatingCodesRef.current = true;
    setGeneratingCodes(true);
    try {
      const res = await fetch("/api/superadmin/auth/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate-backup-codes" }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) throw new Error(json?.error || "Generation failed");
      setSummary(json.security);
      setFreshCodes(json.backupCodes || []);
      showToast("ok", "Generated 6 single-use recovery codes. Store them safely offline.");
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "Unable to generate codes.");
    } finally {
      generatingCodesRef.current = false;
      setGeneratingCodes(false);
    }
  };

  const handleCopyAllCodes = () => {
    if (!freshCodes) return;
    navigator.clipboard?.writeText(freshCodes.join("\n")).catch(() => {});
    setCopiedCodes(true);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedCodes(false), 1800);
  };

  const handleDownloadCodes = () => {
    if (!freshCodes) return;
    const text = [
      "Rashi Real Estate Superadmin Backup Recovery Codes",
      "Use any unused code on /superadmin/forgot-password to reset admin access.",
      "",
      ...freshCodes,
    ].join("\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rashi-superadmin-recovery-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 text-[0.875rem] font-mono text-[#6E542B]">
        Loading cryptographic posture...
      </div>
    );
  }

  if (loadError || !summary) {
    return (
      <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-red-200 p-6 space-y-3">
        <div className="flex items-center gap-2 text-red-800 font-semibold text-[0.9375rem]">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>Superadmin Security Access Required</span>
        </div>
        <p className="text-[0.8125rem] text-[#5A5D64]">
          {loadError || "Security posture data could not be verified."}
        </p>
        <button
          type="button"
          onClick={fetchSecuritySummary}
          className="py-[0.45em] px-[1em] rounded-full bg-[#1D1D1F] text-[#FFFFFF] text-[0.75rem] font-medium inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry Verification</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 space-y-4 shadow-[0_12px_32px_rgba(17,18,20,0.05)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-[1px] border-[#1D1D1F]/10 pb-3">
          <div>
            <span className="text-[0.6875rem] font-mono uppercase tracking-[0.18em] text-[#6E542B] block">
              Cryptographic Auth &amp; Recovery
            </span>
            <h2 className="font-serif text-[1.5rem] text-[#1D1D1F]">
              Password Security &amp; Account Recovery
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border-[1px] border-emerald-200 px-3 py-1 text-[0.6875rem] font-mono text-emerald-800">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Session v{summary.sessionVersion}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[0.75rem]">
          <div className="rounded-[14px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 p-3.5">
            <span className="text-[#5A5D64] block">Password Hashing</span>
            <span className="font-mono font-semibold text-[#1D1D1F] mt-0.5 block">
              {summary.hashingAlgorithm}
            </span>
          </div>
          <div className="rounded-[14px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 p-3.5">
            <span className="text-[#5A5D64] block">Backup Recovery Codes</span>
            <span className="font-mono font-semibold text-[#1D1D1F] mt-0.5 block">
              {summary.remainingBackupCodes} unused codes active
            </span>
          </div>
          <div className="rounded-[14px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 p-3.5">
            <span className="text-[#5A5D64] block">Email OTP Dispatch</span>
            <span className="font-mono font-semibold text-[#1D1D1F] mt-0.5 block">
              {summary.emailDeliveryConfigured ? "Resend Active" : "Backup Code / Env Mode"}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form
          onSubmit={handleSaveRecoveryEmail}
          className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 space-y-4 shadow-sm"
        >
          <div className="flex items-center gap-2 text-[#1D1D1F]">
            <Mail className="w-4 h-4 text-[#6E542B]" />
            <h3 className="font-serif text-[1.25rem]">Recovery Email</h3>
          </div>
          <p className="text-[0.8125rem] text-[#5A5D64]">
            OTP recovery emails from `/superadmin/forgot-password` are sent exclusively to this verified address.
          </p>
          <div>
            <label htmlFor="sec-recovery-email" className="block text-[0.75rem] font-medium mb-1">Admin Recovery Inbox</label>
            <input
              id="sec-recovery-email"
              type="email"
              required
              value={recoveryEmail}
              onChange={(e) => setRecoveryEmail(e.target.value)}
              className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2 text-[0.875rem]"
            />
          </div>
          <button
            type="submit"
            disabled={savingEmail}
            className="btn-emerald-rect text-[0.75rem] cursor-pointer disabled:opacity-60"
          >
            {savingEmail ? "Saving..." : "Save Recovery Email"}
          </button>
        </form>

        <form
          onSubmit={handleChangePassword}
          className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 space-y-3.5 shadow-sm"
        >
          <div className="flex items-center gap-2 text-[#1D1D1F]">
            <Lock className="w-4 h-4 text-[#6E542B]" />
            <h3 className="font-serif text-[1.25rem]">Change Admin Password</h3>
          </div>
          <div>
            <label htmlFor="sec-current-password" className="block text-[0.75rem] font-medium mb-1">Current Password</label>
            <input
              id="sec-current-password"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2 text-[0.875rem]"
            />
          </div>
          <div>
            <label htmlFor="sec-new-password" className="block text-[0.75rem] font-medium mb-1">New Password</label>
            <input
              id="sec-new-password"
              type="password"
              required
              minLength={10}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2 text-[0.875rem]"
            />
          </div>
          <div>
            <label htmlFor="sec-confirm-password" className="block text-[0.75rem] font-medium mb-1">Confirm New Password</label>
            <input
              id="sec-confirm-password"
              type="password"
              required
              minLength={10}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2 text-[0.875rem]"
            />
          </div>

          <div className="flex flex-wrap gap-2 text-[0.6875rem] font-mono">
            <span className={policyLength ? "text-emerald-700" : "text-[#5A5D64]"}>
              10+ chars
            </span>
            <span className={policyUpperLower ? "text-emerald-700" : "text-[#5A5D64]"}>
              Upper+Lower
            </span>
            <span className={policyDigit ? "text-emerald-700" : "text-[#5A5D64]"}>
              Number
            </span>
            <span className={policyTrim ? "text-emerald-700" : "text-red-700"}>
              No outer spaces
            </span>
          </div>

          <button
            type="submit"
            disabled={savingPass || !policyMet}
            className="btn-emerald-rect text-[0.75rem] cursor-pointer disabled:opacity-60"
          >
            {savingPass ? "Rotating Password..." : "Update Password & Revoke Old Sessions"}
          </button>
        </form>
      </div>

      <div className="rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[#1D1D1F]">
              <KeyRound className="w-4 h-4 text-[#6E542B]" />
              <h3 className="font-serif text-[1.25rem]">One-Time Backup Recovery Codes</h3>
            </div>
            <p className="text-[0.8125rem] text-[#5A5D64] mt-1">
              Works offline even if email delivery is unavailable. Each code works once and is stored strictly as a salted scrypt hash.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGenerateBackupCodes}
            disabled={generatingCodes}
            className="py-[0.55em] px-[1.15em] rounded-full bg-[#1D1D1F] hover:bg-[#6E542B] text-[#FFFFFF] text-[0.75rem] font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#D4BE98] ${generatingCodes ? "animate-spin" : ""}`} />
            <span>
              {generatingCodes
                ? "Generating..."
                : summary.remainingBackupCodes
                  ? "Rotate 6 New Recovery Codes"
                  : "Generate 6 Recovery Codes"}
            </span>
          </button>
        </div>

        {freshCodes && (
          <div className="rounded-[18px] bg-[#F6F3EC] border-[1px] border-[#D4BE98]/60 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[0.8125rem] font-semibold text-[#1D1D1F]">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                <span>Copy these recovery codes now — they are only shown once</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyAllCodes}
                  className="py-[0.35em] px-[0.8em] rounded-full border-[1px] border-[#1D1D1F]/15 bg-[#FFFFFF] text-[0.6875rem] font-mono inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedCodes ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedCodes ? "Copied" : "Copy All"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCodes}
                  className="py-[0.35em] px-[0.8em] rounded-full bg-[#1D1D1F] text-[#FFFFFF] text-[0.6875rem] font-mono inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3 text-[#D4BE98]" />
                  <span>Download .txt</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {freshCodes.map((code) => (
                <div
                  key={code}
                  className="rounded-[10px] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/12 px-3 py-2 text-center font-mono text-[0.8125rem] font-semibold text-[#1D1D1F]"
                >
                  {code}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
