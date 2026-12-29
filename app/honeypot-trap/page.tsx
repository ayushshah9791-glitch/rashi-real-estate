"use client";

import React, { useState } from "react";
import { Lock, ShieldAlert } from "lucide-react";

/**
 * Decoy Honey Trap Login UI.
 * Served on /superadmin, /admin, /wp-admin, etc. when the caller does not
 * hold a valid stealth gate token from the rotating secret `/vault/<hash>` URL.
 * Never reveals or redirects to the real portal.
 */
export default function HoneypotTrapPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [hardwarePin, setHardwarePin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/honeypot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: username,
          hasPassword: Boolean(password),
          hasPin: Boolean(hardwarePin),
        }),
      });
      const json = await res.json().catch(() => null);
      setStatusMsg(
        json?.error || "Invalid administrator credentials or hardware key mismatch."
      );
    } catch {
      setStatusMsg("Authentication gateway timeout. Please retry.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-[#F6F3EC] flex items-center justify-center px-4 py-12">
      <div className="w-[100%] max-w-md rounded-[24px] border-[1px] border-[#D4BE98]/25 bg-[#161618] p-8 shadow-[0_24px_60px_rgba(0,0,0,0.45)] space-y-6">
        <div className="space-y-2 border-b-[1px] border-[#FFFFFF]/10 pb-4">
          <div className="inline-flex items-center gap-2 text-[0.75rem] font-mono uppercase tracking-[0.16em] text-[#D4BE98]">
            <Lock className="w-4 h-4" />
            <span>Administrative Gateway</span>
          </div>
          <h1 className="font-serif text-[1.625rem] text-[#FFFFFF]">
            System Console Sign-In
          </h1>
          <p className="text-[0.8125rem] text-[#F6F3EC]/70">
            Authorized infrastructure operators only.
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="decoy-user"
              className="block text-[0.75rem] font-mono uppercase tracking-wider text-[#D4BE98] mb-1.5"
            >
              Operator ID / Email
            </label>
            <input
              id="decoy-user"
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="operator@domain.com"
              className="w-[100%] rounded-[12px] border-[1px] border-[#FFFFFF]/15 bg-[#0B0B0D] px-3.5 py-2.5 text-[0.875rem] text-[#FFFFFF] focus:outline-none focus:border-[#D4BE98]"
            />
          </div>

          <div>
            <label
              htmlFor="decoy-pass"
              className="block text-[0.75rem] font-mono uppercase tracking-wider text-[#D4BE98] mb-1.5"
            >
              Access Passphrase
            </label>
            <input
              id="decoy-pass"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-[100%] rounded-[12px] border-[1px] border-[#FFFFFF]/15 bg-[#0B0B0D] px-3.5 py-2.5 text-[0.875rem] text-[#FFFFFF] focus:outline-none focus:border-[#D4BE98]"
            />
          </div>

          <div>
            <label
              htmlFor="decoy-pin"
              className="block text-[0.75rem] font-mono uppercase tracking-wider text-[#D4BE98] mb-1.5"
            >
              Hardware Token PIN
            </label>
            <input
              id="decoy-pin"
              type="password"
              value={hardwarePin}
              onChange={(e) => setHardwarePin(e.target.value)}
              placeholder="6-digit hardware OTP"
              className="w-[100%] rounded-[12px] border-[1px] border-[#FFFFFF]/15 bg-[#0B0B0D] px-3.5 py-2.5 text-[0.875rem] text-[#FFFFFF] focus:outline-none focus:border-[#D4BE98]"
            />
          </div>

          {statusMsg && (
            <div className="flex items-start gap-2 rounded-[12px] border-[1px] border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-[0.8125rem] text-rose-200">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{statusMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-[100%] py-[0.75em] px-[1.5em] rounded-full bg-[#D4BE98] hover:bg-[#E2CEAA] text-[#111214] font-semibold text-[0.875rem] transition-colors cursor-pointer disabled:opacity-60"
          >
            {submitting ? "Verifying Hardware Key..." : "Authenticate Console"}
          </button>
        </form>
      </div>
    </div>
  );
}
