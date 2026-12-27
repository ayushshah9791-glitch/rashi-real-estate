"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { getAdminPortalHref } from "@/lib/superadmin-url";
import { useSiteData } from "@/components/SiteDataProvider";
import SecurityCaptchaField, {
  useSecurityCaptcha,
} from "@/components/admin/SecurityCaptchaField";
import { ArrowLeft, ArrowRight, KeyRound, Lock, ShieldCheck } from "lucide-react";

export default function SuperadminLoginPage() {
  const router = useRouter();
  const ctx = useSiteData();
  const companyName = ctx?.cms.brand.company_name || "Rashi Real Estate";
  const logoUrl = ctx?.cms.brand.logo_url || "/assets/branding/logo.png";

  const [email, setEmail] = useState("info@rashirealestate.com");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const submittingRef = useRef(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [host, setHost] = useState<string>("");

  const {
    captchaToken,
    captchaSvgUrl,
    captchaAnswer,
    setCaptchaAnswer,
    captchaError,
    loadCaptcha,
  } = useSecurityCaptcha();

  useEffect(() => {
    const curHost = window.location.host;
    setHost(curHost);

    fetch("/api/superadmin/auth/me?passive=1", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated) {
          router.replace(getAdminPortalHref("/superadmin/portal", curHost));
        }
      })
      .catch(() => {})
      .finally(() => setCheckingSession(false));
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || loading) return;
    submittingRef.current = true;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/superadmin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          captchaToken,
          captchaAnswer,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error || "Unable to sign in. Please check your details.");
        await loadCaptcha();
        return;
      }
      router.replace(getAdminPortalHref("/superadmin/portal", host));
    } catch {
      setError("Network error while verifying credentials.");
      await loadCaptcha();
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const forgotHref = getAdminPortalHref("/superadmin/forgot-password", host);
  const displayError = error || captchaError;

  return (
    <div className="min-h-screen bg-[#FBFBFD] text-[#1D1D1F] flex flex-col items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="w-[100%] max-w-md rounded-[28px] border-[1px] border-[#1D1D1F]/12 bg-[#FFFFFF] p-7 sm:p-10 shadow-[0_24px_60px_rgba(17,18,20,0.08)] space-y-6"
      >
        <div className="space-y-3 border-b-[1px] border-[#1D1D1F]/10 pb-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[10px] border-[1px] border-[#1D1D1F]/12 bg-[#FBFBFD] p-1.5 flex items-center justify-center">
                <img
                  src={logoUrl}
                  alt={companyName}
                  className="w-[100%] h-[100%] object-contain"
                />
              </div>
              <div>
                <p className="font-serif text-[1.125rem] text-[#1D1D1F] leading-none">
                  {companyName}
                </p>
                <span className="text-[0.6875rem] font-mono uppercase tracking-[0.16em] text-[#6E542B] block mt-1">
                  Website Studio
                </span>
              </div>
            </div>

            <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] border-[1px] border-[#1D1D1F]/10 px-3 py-1 text-[0.6875rem] font-mono text-[#6E542B]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin</span>
            </span>
          </div>

          <div className="pt-2">
            <h1 className="font-serif text-[2rem] leading-tight text-[#1D1D1F]">
              Edit &amp; Manage Website
            </h1>
            <p className="text-[0.875rem] text-[#5A5D64] mt-1 leading-relaxed">
              Sign in to update project photos, floor availability, visit time slots, legal pages, and contact details with live preview.
            </p>
          </div>
        </div>

        {checkingSession ? (
          <div className="py-10 text-center text-[0.875rem] font-mono text-[#6E542B]">
            Checking active session...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="superadmin-login-email" className="block text-[0.75rem] font-medium text-[#1D1D1F] mb-1.5">
                Admin Email Address
              </label>
              <input
                id="superadmin-login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-3.5 py-2.5 text-[0.875rem] text-[#1D1D1F] focus:outline-none focus:border-[#8D7147]"
              />
            </div>

            <div>
              <label htmlFor="superadmin-login-password" className="block text-[0.75rem] font-medium text-[#1D1D1F] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6E6E73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="superadmin-login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-[100%] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] pl-10 pr-3.5 py-2.5 text-[0.875rem] text-[#1D1D1F] focus:outline-none focus:border-[#8D7147]"
                />
              </div>
            </div>

            <SecurityCaptchaField
              svgDataUrl={captchaSvgUrl}
              answer={captchaAnswer}
              onAnswerChange={setCaptchaAnswer}
              onRefresh={loadCaptcha}
            />

            {displayError && (
              <div className="rounded-[12px] border-[1px] border-red-200 bg-red-50 px-3.5 py-2.5 text-[0.8125rem] text-red-700">
                {displayError}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !captchaToken}
              className="w-[100%] btn-emerald-rect text-[0.75rem] justify-center cursor-pointer disabled:opacity-60"
            >
              <KeyRound className="w-4 h-4 text-[#D4BE98]" />
              <span>{loading ? "Signing In..." : "Open Website Studio"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-between pt-3 border-t-[1px] border-[#1D1D1F]/10 text-[0.75rem] text-[#5A5D64]">
              <Link href={forgotHref} className="min-h-[28px] inline-flex items-center px-1 hover:text-[#6E542B] underline underline-offset-2">
                Forgot password?
              </Link>
              <Link href="/" className="min-h-[28px] inline-flex items-center gap-1 px-1 hover:text-[#1D1D1F]">
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to website</span>
              </Link>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
}
