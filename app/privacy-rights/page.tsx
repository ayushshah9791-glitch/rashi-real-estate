"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import { useSiteData } from "@/components/SiteDataProvider";
import { siteData } from "@/lib/data";
import {
  CheckCircle2,
  FileCheck2,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
} from "lucide-react";

type RequestType =
  | "access"
  | "correction"
  | "erasure"
  | "withdraw-consent"
  | "grievance";

export default function PrivacyRightsPage() {
  const ctx = useSiteData();
  const brand = ctx?.cms.brand;
  const companyName = brand?.company_name || siteData.brand.company_name;
  const officerName =
    brand?.grievance_officer_name ||
    "Subash Shah (MD, Data Protection Officer (DPO) & Grievance Officer)";
  const officerEmail = brand?.grievance_officer_email || siteData.brand.contact.email;
  const slaText =
    brand?.grievance_response_sla || "Within 48 business hours under DPDP Act 2023";

  const [requestType, setRequestType] = useState<RequestType>("access");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const idemKeyRef = useRef<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [refId, setRefId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting) return;
    setErrorMsg(null);
    if (!idemKeyRef.current) {
      idemKeyRef.current =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `dsr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const res = await fetch("/api/privacy-rights", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idemKeyRef.current,
        },
        body: JSON.stringify({
          requestType,
          name,
          email,
          phone,
          details,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error || "Unable to submit DPDP request.");
        return;
      }
      idemKeyRef.current = null;
      setRefId(json.referenceId);
      setName("");
      setEmail("");
      setPhone("");
      setDetails("");
    } catch {
      setErrorMsg("Network error submitting your request. Please email directly.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#111214] pt-28 pb-20 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-10">
        <SubPageMotionHeader
          eyebrow="DPDP Act, 2023 &amp; DPDP Rules, 2025"
          title="Data Principal Rights & Grievance Desk"
          subtitle={
            ctx?.cms.legalExtra?.privacyRightsIntro ||
            `Exercise your statutory rights to Access, Correction, Erasure, Consent Withdrawal, or Grievance Redressal with ${companyName}.`
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 rounded-[24px] bg-[#FFFFFF] border-[1px] border-[#111214]/12 p-6 sm:p-8 shadow-[0_12px_36px_rgba(0,0,0,0.05)]">
            {refId ? (
              <div className="py-10 text-center space-y-4">
                <div className="w-12 h-12 rounded-full bg-emerald-50 border-[1px] border-emerald-300 flex items-center justify-center mx-auto text-emerald-700">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h2 className="font-serif text-[1.75rem] text-[#111214]">
                  Request Logged &amp; Queued
                </h2>
                <p className="text-[0.875rem] text-[#424245]">
                  Reference ID:{" "}
                  <strong className="font-mono text-[#6E542B]">{refId}</strong>
                </p>
                <p className="text-[0.875rem] text-[#5A5D64] max-w-md mx-auto">
                  {slaText}. Our Grievance Officer has been notified.
                </p>
                <button
                  type="button"
                  onClick={() => setRefId(null)}
                  className="py-[0.65em] px-[1.5em] rounded-full bg-[#111214] text-[#FAF8F5] text-[0.75rem] font-mono uppercase tracking-wider cursor-pointer"
                >
                  Submit Another Request
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label htmlFor="dpdp-request-type" className="block text-[0.75rem] font-mono uppercase tracking-wider text-[#6E542B] mb-2">
                    Select Statutory Right (DPDP Sections 11–13)
                  </label>
                  <select
                    id="dpdp-request-type"
                    value={requestType}
                    onChange={(e) => setRequestType(e.target.value as RequestType)}
                    className="w-[100%] rounded-[12px] border-[1px] border-[#111214]/15 bg-[#FAF8F5] px-4 py-3 text-[0.875rem] text-[#111214] focus:outline-none focus:border-[#8D7147]"
                  >
                    <option value="access">
                      Summary of Personal Data Processed (Section 11)
                    </option>
                    <option value="correction">
                      Correction / Updating of Personal Data (Section 12)
                    </option>
                    <option value="erasure">
                      Erasure of Stored Inquiry Data (Section 12)
                    </option>
                    <option value="withdraw-consent">
                      Withdraw Marketing / WhatsApp Consent (Section 6)
                    </option>
                    <option value="grievance">
                      Escalated Grievance Redressal (Section 13)
                    </option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="dpdp-full-name" className="block text-[0.75rem] font-mono uppercase tracking-wider text-[#6E542B] mb-1.5">
                      Full Name *
                    </label>
                    <input
                      id="dpdp-full-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your registered full name"
                      className="w-[100%] rounded-[12px] border-[1px] border-[#111214]/15 bg-[#FFFFFF] px-4 py-2.5 text-[0.875rem] text-[#111214] focus:outline-none focus:border-[#8D7147]"
                    />
                  </div>
                  <div>
                    <label htmlFor="dpdp-email" className="block text-[0.75rem] font-mono uppercase tracking-wider text-[#6E542B] mb-1.5">
                      Email Address *
                    </label>
                    <input
                      id="dpdp-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="yourname@domain.com"
                      className="w-[100%] rounded-[12px] border-[1px] border-[#111214]/15 bg-[#FFFFFF] px-4 py-2.5 text-[0.875rem] text-[#111214] focus:outline-none focus:border-[#8D7147]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="dpdp-phone" className="block text-[0.75rem] font-mono uppercase tracking-wider text-[#6E542B] mb-1.5">
                    Phone Number Used During Inquiry
                  </label>
                  <input
                    id="dpdp-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Enter your 10-digit mobile number"
                    className="w-[100%] rounded-[12px] border-[1px] border-[#111214]/15 bg-[#FFFFFF] px-4 py-2.5 text-[0.875rem] text-[#111214] focus:outline-none focus:border-[#8D7147]"
                  />
                </div>

                <div>
                  <label htmlFor="dpdp-details" className="block text-[0.75rem] font-mono uppercase tracking-wider text-[#6E542B] mb-1.5">
                    Request Details / Inquiry Reference ID
                  </label>
                  <textarea
                    id="dpdp-details"
                    rows={4}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="Mention your reference ID (if known) or clarify the correction/erasure requested."
                    className="w-[100%] rounded-[12px] border-[1px] border-[#111214]/15 bg-[#FFFFFF] px-4 py-2.5 text-[0.875rem] text-[#111214] focus:outline-none focus:border-[#8D7147]"
                  />
                </div>

                {errorMsg && (
                  <p className="rounded-[10px] bg-red-50 border-[1px] border-red-200 px-3.5 py-2.5 text-[0.8125rem] text-red-700">
                    {errorMsg}
                  </p>
                )}

                <p className="rounded-[12px] bg-[#FAF8F5] border-[1px] border-[#111214]/10 p-3.5 text-[0.75rem] text-[#424245] leading-relaxed">
                  <strong>Collection Purpose &amp; Retention:</strong> Your Name, Email, Mobile Number, and Reference Details are collected solely to verify and fulfill your DPDP Data Principal request. Records are retained for up to <strong>12 months</strong> (plus statutory 1-year Rule 8 audit log). See our{" "}
                  <Link href="/privacy-policy" className="text-[#6E542B] font-semibold underline">
                    Privacy Policy
                  </Link>
                  .
                </p>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-[100%] py-[0.8em] px-[1.5em] rounded-full bg-[#111214] hover:bg-[#6E542B] text-[#FAF8F5] text-[0.8125rem] font-mono uppercase tracking-widest transition-colors cursor-pointer disabled:opacity-60"
                >
                  {submitting ? "Submitting Request..." : "Submit DPDP Rights Request"}
                </button>
              </form>
            )}
          </div>

          <aside className="lg:col-span-5 space-y-5">
            <div className="rounded-[24px] bg-[#111214] text-[#F6F3EC] p-6 sm:p-7 space-y-4">
              <div className="inline-flex items-center gap-2 text-[0.6875rem] font-mono uppercase tracking-[0.2em] text-[#D4BE98]">
                <UserCheck className="w-4 h-4" />
                <span>Data Protection Officer (DPO) &amp; Grievance Officer</span>
              </div>
              <h2 className="font-serif text-[1.5rem]">{officerName}</h2>
              <p className="text-[0.875rem] text-[#F6F3EC]/75 leading-relaxed">
                Designated Data Fiduciary contact under India&apos;s DPDP Act, 2023 &amp; DPDP Rules, 2025 (Rules 3, 7, 8 &amp; 14; 90-day statutory cap, 48-hour target SLA). Unresolved complaints may be escalated to the Data Protection Board of India (DPBI).
              </p>
              <div className="space-y-2.5 pt-2 border-t-[1px] border-white/10 text-[0.8125rem]">
                <div className="flex items-center gap-2.5 text-[#D4BE98]">
                  <Mail className="w-4 h-4 shrink-0" />
                  <a href={`mailto:${officerEmail}`} className="underline">
                    {officerEmail}
                  </a>
                </div>
                <div className="flex items-center gap-2.5 text-[#F6F3EC]/80">
                  <Lock className="w-4 h-4 shrink-0 text-[#D4BE98]" />
                  <span>{slaText}</span>
                </div>
                <div className="flex items-center gap-2.5 text-[#F6F3EC]/80">
                  <ShieldCheck className="w-4 h-4 shrink-0 text-[#D4BE98]" />
                  <span>{brand?.rera_registration || siteData.brand.rera_registration}</span>
                </div>
              </div>
            </div>

            <div className="rounded-[20px] bg-[#FFFFFF] border-[1px] border-[#111214]/12 p-5 space-y-3 text-[0.8125rem] text-[#424245]">
              <div className="flex items-center gap-2 font-semibold text-[#111214]">
                <FileCheck2 className="w-4 h-4 text-[#8D7147]" />
                <span>Related Compliance Pages</span>
              </div>
              <ul className="space-y-2">
                <li>
                  <Link href="/privacy-policy" className="text-[#6E542B] underline">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link href="/cookies" className="text-[#6E542B] underline">
                    Cookie &amp; Consent Notice
                  </Link>
                </li>
                <li>
                  <strong>File DPBI Complaint:</strong> If unresolved after 30 days, contact the Data Protection Board of India at{" "}
                  <a href="mailto:dpbi@dpdpa.gov.in" className="text-[#6E542B] underline">
                    dpbi@dpdpa.gov.in
                  </a>{" "}
                  or visit{" "}
                  <a href="https://www.dpdbi.gov.in" className="text-[#6E542B] underline" target="_blank" rel="noopener noreferrer">
                    https://www.dpdbi.gov.in
                  </a>
                </li>
                <li>
                  <Link href="/rera-disclaimer" className="text-[#6E542B] underline">
                    Assam RERA Disclosure
                  </Link>
                </li>
                <li>
                  <Link href="/terms-and-conditions" className="text-[#6E542B] underline">
                    Terms &amp; Conditions
                  </Link>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
