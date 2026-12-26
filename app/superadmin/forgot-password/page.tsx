"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getAdminPortalHref } from "@/lib/superadmin-url";
import SecurityCaptchaField, {
  useSecurityCaptcha,
} from "@/components/admin/SecurityCaptchaField";
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";

type RecoveryMethod = "otp" | "backup-code";

export default function SuperadminForgotPasswordPage() {
  const [method, setMethod] = useState<RecoveryMethod>("otp");
  const [email, setEmail] = useState("admin@rashirealestate.com");
  const [host, setHost] = useState("");

  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [backupCode, setBackupCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const submittingRef = useRef(false);

  const {
    captchaToken,
    captchaSvgUrl,
    captchaAnswer,
    setCaptchaAnswer,
    captchaError,
    loadCaptcha,
  } = useSecurityCaptcha();

  useEffect(() => {
    setHost(window.location.host);
  }, []);

  const loginHref = getAdminPortalHref("/superadmin", host);

  const switchMethod = (next: RecoveryMethod) => {
    setMethod(next);
    setChallengeId(null);
    setInfoMsg(null);
    setErrorMsg(null);
    setOtp("");
    setBackupCode("");
    setCaptchaAnswer("");
    loadCaptcha();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || loading) return;
    setErrorMsg(null);

    if (method === "otp" && !challengeId) {
      setInfoMsg(null);
      submittingRef.current = true;
      setLoading(true);
      try {
        const res = await fetch("/api/superadmin/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, captchaToken, captchaAnswer }),
        });
        const json = await res.json();
        if (!res.ok || !json?.ok) {
          setErrorMsg(json?.error || "Unable to start recovery.");
          await loadCaptcha();
          return;
        }
        setChallengeId(json.challengeId || null);
        setInfoMsg(json.message);
        await loadCaptcha();
      } catch {
        setErrorMsg("Network error starting recovery.");
      } finally {
        submittingRef.current = false;
        setLoading(false);
      }
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      const res = await fetch("/api/superadmin/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: method,
          email,
          challengeId,
          otp,
          backupCode,
          newPassword,
          captchaToken,
          captchaAnswer,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setErrorMsg(json?.error || "Password reset failed.");
        await loadCaptcha();
        return;
      }
      setDoneMsg(
        json.message || "Admin password reset successfully. Sign in with your new password."
      );
    } catch {
      setErrorMsg("Network error resetting password.");
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const isOtpRequestStep = method === "otp" && !challengeId;
  const displayError = errorMsg || captchaError;

  return (
    <div className="min-h-screen bg-[#FBFBFD] text-[#1D1D1F] flex items-center justify-center px-4 py-12">
      <div className="w-[100%] max-w-md rounded-[28px] border-[1px] border-[#1D1D1F]/12 bg-[#FFFFFF] p-7 sm:p-10 shadow-[0_24px_60px_rgba(17,18,20,0.08)] space-y-6">
        <div className="space-y-2 border-b-[1px] border-[#1D1D1F]/10 pb-4">
          <div className="inline-flex items-center gap-2 text-[0.6875rem] font-mono uppercase tracking-[0.2em] text-[#6E542B]">
            <KeyRound className="w-4 h-4" />
            <span>Superadmin Password Recovery</span>
          </div>
          <h1 className="font-serif text-[1.875rem] text-[#1D1D1F] leading-tight">
            Reset Admin Password
          </h1>
          <p className="text-[0.8125rem] text-[#5A5D64] leading-relaxed">
            Recover access via 6-digit Email OTP or a single-use Backup Recovery Code from Admin Studio.
          </p>
        </div>

        {doneMsg ? (
          <div className="rounded-[18px] border-[1px] border-emerald-200 bg-emerald-50 p-5 space-y-3 text-[0.875rem] text-emerald-900">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              <span>Password Updated</span>
            </div>
            <p>{doneMsg}</p>
            <Link
              href={loginHref}
              className="w-[100%] btn-emerald-rect text-[0.75rem] justify-center mt-2"
            >
              <span>Proceed to Admin Sign In</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-[#F5F5F7] border-[1px] border-[#1D1D1F]/10">
              <button
                type="button"
                onClick={() => switchMethod("otp")}
                className={`py-[0.45em] px-[0.8em] rounded-full text-[0.75rem] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  method === "otp"
                    ? "bg-[#FFFFFF] text-[#1D1D1F] shadow-sm"
                    : "text-[#5A5D64]"
                }`}
              >
                <Mail className="w-3.5 h-3.5 text-[#6E542B]" />
                <span>Email OTP</span>
              </button>
              <button
                type="button"
                onClick={() => switchMethod("backup-code")}
                className={`py-[0.45em] px-[0.8em] rounded-full text-[0.75rem] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  method === "backup-code"
                    ? "bg-[#FFFFFF] text-[#1D1D1F] shadow-sm"
                    : "text-[#5A5D64]"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#6E542B]" />
                <span>Backup Code</span>
              </button>
            </div>

            {infoMsg && (
              <div className="rounded-[14px] border-[1px] border-[#D4BE98]/50 bg-[#F6F3EC] p-3.5 text-[0.8125rem] text-[#1D1D1F] leading-relaxed">
                {infoMsg}
              </div>
            )}

            {displayError && (
              <div className="rounded-[14px] border-[1px] border-red-200 bg-red-50 p-3 text-[0.8125rem] text-red-700">
                {displayError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="forgot-admin-email" className="block text-[0.75rem] font-medium text-[#1D1D1F] mb-1">
                  Admin Email Address
                </label>
                <input
                  id="forgot-admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2 text-[0.875rem] text-[#1D1D1F]"
                />
              </div>

              {!isOtpRequestStep && method === "otp" && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label htmlFor="forgot-otp-code" className="block text-[0.75rem] font-medium text-[#1D1D1F]">
                      6-Digit Email OTP
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMethod("otp")}
                      className="text-[0.6875rem] font-medium text-[#6E542B] hover:underline cursor-pointer"
                    >
                      Use another email / Resend code
                    </button>
                  </div>
                  <input
                    id="forgot-otp-code"
                    type="text"
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="6-digit code from email"
                    className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2 font-mono tracking-[0.2em] text-[0.9375rem]"
                  />
                </div>
              )}

              {method === "backup-code" && (
                <div>
                  <label htmlFor="forgot-backup-code" className="block text-[0.75rem] font-medium text-[#1D1D1F] mb-1">
                    One-Time Backup Recovery Code (or Env Key)
                  </label>
                  <input
                    id="forgot-backup-code"
                    type="text"
                    required
                    value={backupCode}
                    onChange={(e) => setBackupCode(e.target.value)}
                    placeholder="RSH-XXXX-XXXX"
                    className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2 font-mono text-[0.875rem]"
                  />
                </div>
              )}

              {!isOtpRequestStep && (
                <>
                  <div>
                    <label htmlFor="forgot-new-password" className="block text-[0.75rem] font-medium text-[#1D1D1F] mb-1">
                      New Strong Password (10+ chars, Aa1)
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#6E6E73] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="forgot-new-password"
                        type="password"
                        required
                        minLength={10}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 10 characters"
                        className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] pl-9 pr-3.5 py-2 text-[0.875rem]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="forgot-confirm-password" className="block text-[0.75rem] font-medium text-[#1D1D1F] mb-1">
                      Confirm New Password
                    </label>
                    <input
                      id="forgot-confirm-password"
                      type="password"
                      required
                      minLength={10}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2 text-[0.875rem]"
                    />
                  </div>
                </>
              )}

              <SecurityCaptchaField
                svgDataUrl={captchaSvgUrl}
                answer={captchaAnswer}
                onAnswerChange={setCaptchaAnswer}
                onRefresh={loadCaptcha}
              />

              <button
                type="submit"
                disabled={loading || !captchaToken}
                className="w-[100%] btn-emerald-rect text-[0.75rem] justify-center cursor-pointer disabled:opacity-60"
              >
                {loading
                  ? "Processing..."
                  : isOtpRequestStep
                    ? "Send 6-Digit Recovery Code"
                    : "Verify & Reset Password"}
              </button>
            </form>
          </div>
        )}

        <Link
          href={loginHref}
          className="inline-flex items-center gap-1.5 text-[0.75rem] font-medium text-[#6E542B] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Admin Sign In</span>
        </Link>
      </div>
    </div>
  );
}
