"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

export function useSecurityCaptcha() {
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaSvgUrl, setCaptchaSvgUrl] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [captchaError, setCaptchaError] = useState<string | null>(null);

  const loadCaptcha = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/captcha", { cache: "no-store" });
      const json = await res.json();
      if (json?.ok) {
        setCaptchaToken(json.captchaToken);
        setCaptchaSvgUrl(json.svgDataUrl);
        setCaptchaAnswer("");
        setCaptchaError(null);
      } else {
        setCaptchaError(json?.error || "Unable to load security verification image.");
      }
    } catch {
      setCaptchaError("Network error loading security verification image.");
    }
  }, []);

  useEffect(() => {
    loadCaptcha();
  }, [loadCaptcha]);

  return {
    captchaToken,
    captchaSvgUrl,
    captchaAnswer,
    setCaptchaAnswer,
    captchaError,
    loadCaptcha,
  };
}

interface SecurityCaptchaFieldProps {
  svgDataUrl: string;
  answer: string;
  onAnswerChange: (val: string) => void;
  onRefresh: () => void;
}

export default function SecurityCaptchaField({
  svgDataUrl,
  answer,
  onAnswerChange,
  onRefresh,
}: SecurityCaptchaFieldProps) {
  return (
    <div className="space-y-2 pt-1">
      <div className="flex items-center justify-between">
        <label className="text-[0.75rem] font-medium text-[#1D1D1F]">
          Security Check
        </label>
        <button
          type="button"
          onClick={onRefresh}
          className="min-h-[28px] px-2 py-1 inline-flex items-center gap-1 text-[0.75rem] font-medium text-[#6E542B] hover:text-[#1D1D1F] cursor-pointer"
        >
          <RefreshCw className="w-3 h-3" />
          <span>New Code</span>
        </button>
      </div>
      <div className="flex items-center gap-3">
        {svgDataUrl ? (
          <img
            src={svgDataUrl}
            alt="Security verification code"
            className="h-[52px] w-[176px] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#0B0B0D] object-contain shrink-0"
          />
        ) : (
          <div className="h-[52px] w-[176px] rounded-[12px] bg-[#F5F5F7] border-[1px] border-[#1D1D1F]/10 shrink-0 animate-pulse" />
        )}
        <input
          type="text"
          required
          value={answer}
          onChange={(e) => onAnswerChange(e.target.value.toUpperCase())}
          placeholder="Code"
          aria-label="Enter security captcha code"
          maxLength={6}
          className="w-[100%] h-[52px] rounded-[12px] border-[1px] border-[#1D1D1F]/15 bg-[#FBFBFD] px-2 text-center font-mono text-[0.9375rem] tracking-[0.16em] text-[#1D1D1F] uppercase focus:outline-none focus:border-[#8D7147]"
        />
      </div>
    </div>
  );
}
