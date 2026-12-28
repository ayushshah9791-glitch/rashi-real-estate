"use client";

import React, { useEffect, useRef, useState } from "react";
import { siteData } from "@/lib/data";
import { useSiteData } from "@/components/SiteDataProvider";
import { buildSafeTelHref, sanitizeExternalHref } from "@/lib/url-safety";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import MagneticButton from "@/components/ui/MagneticButton";
import { Calendar, Phone, CheckCircle2, MessageCircle, MapPin } from "lucide-react";

export default function ScheduleSiteVisitPage() {
  const ctx = useSiteData();
  const { brand, projects } = siteData;
  const phonePrimary = ctx?.cms.brand.phone_primary || brand.contact.phone_primary;
  const whatsappBase = sanitizeExternalHref(
    ctx?.cms.brand.whatsapp || brand.social_links.whatsapp,
    "whatsapp",
    "https://wa.me/917099032601"
  );
  const timeSlots = ctx?.cms.bookingConfig?.timeSlots?.length
    ? ctx.cms.bookingConfig.timeSlots
    : ["Morning (10 AM - 12 PM)", "Afternoon (3:30 PM - 5:30 PM)", "Twilight (6 PM - 8 PM)"];
  const showTimeSlots = ctx?.cms.bookingConfig?.showTimeSlots ?? true;
  const showWhatsappDirect = ctx?.cms.bookingConfig?.showWhatsappDirect ?? true;

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    unitPreference: "2 BHK (1,045 Sq. Ft.)",
    date: "",
    timeSlot: timeSlots[0] || "Morning (10 AM - 12 PM)",
    consentAccepted: false,
    marketingConsent: false,
  });

  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const idemKeyRef = useRef<string | null>(null);
  const [referenceId, setReferenceId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (timeSlots.length > 0 && !timeSlots.includes(formData.timeSlot)) {
      setFormData((prev) => ({ ...prev, timeSlot: timeSlots[0] }));
    }
  }, [timeSlots, formData.timeSlot]);

  const waSep = whatsappBase.includes("?") ? "&" : "?";
  const whatsappBookingUrl = `${whatsappBase}${waSep}text=${encodeURIComponent(
    `Hello ${ctx?.cms.brand.company_name || "Rashi Real Estate"}! I want to schedule a site tour.\nName: ${formData.name || "Buyer"}\nPhone: ${formData.phone || "Shared via WhatsApp"}\nUnit: ${formData.unitPreference}\nDate: ${formData.date || "Flexible"}\nSlot: ${formData.timeSlot}${referenceId ? `\nRef: ${referenceId}` : ""}`
  )}`;

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting) return;
    setSubmitError(null);
    if (formData.name.trim().length < 2) {
      setSubmitError("Please provide a valid full name.");
      return;
    }
    if (formData.phone.replace(/\D/g, "").length < 10) {
      setSubmitError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!formData.consentAccepted) {
      setSubmitError("Please acknowledge consent under India DPDP Act 2023 before submitting.");
      return;
    }

    if (!idemKeyRef.current) {
      idemKeyRef.current =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `rsh-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    }
    const idempotencyKey = idemKeyRef.current;

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          source: "schedule-page",
          name: formData.name,
          phone: formData.phone,
          unitPreference: formData.unitPreference,
          preferredDate: formData.date,
          timeSlot: formData.timeSlot,
          consentAccepted: formData.consentAccepted,
          marketingConsent: formData.marketingConsent,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setSubmitted(false);
        setSubmitError(json?.error || "Please check your name and phone number.");
        return;
      }
      if (json?.referenceId) setReferenceId(json.referenceId);
      idemKeyRef.current = null;
      setSubmitted(true);
    } catch {
      setSubmitted(false);
      setSubmitError(`Network error scheduling tour. Please retry or call +91 ${phonePrimary}.`);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen pb-20">
      <SubPageMotionHeader
        eyebrow="Guided Property Walkthrough"
        title="Schedule Your Visit to Shree Tower"
        subtitle="Inspect apartment daylight, finish quality, and Block A & Block B unit dimensions in person at Odalbakra."
        backHref="/"
      />
      <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-14 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 rounded-[22px] space-y-2 shadow-[0_10px_28px_rgba(17,18,20,0.05)]">
              <div className="w-10 h-10 rounded-full bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 flex items-center justify-center text-[#8D7147] mb-2">
                <MapPin className="w-4 h-4" />
              </div>
              <span className="text-[0.6875rem] font-mono text-[#8D7147] block">
                Site Location (Plus Code: {projects.shree_tower.location.plus_code || "4QR3+55R"})
              </span>
              <h2 className="text-[1rem] font-semibold text-[#1D1D1F]">
                Shree Tower, Odalbakra
              </h2>
              <p className="text-[0.875rem] text-[#5A5D64] leading-relaxed">
                {projects.shree_tower.location.full_address}
              </p>
              <a
                href="https://www.google.com/maps/dir/?api=1&destination=26.1394,91.7528"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[0.75rem] font-mono text-[#8D7147] hover:text-[#1D1D1F] pt-1 transition-colors"
              >
                <span>Open Directions on Google Maps</span>
              </a>
            </div>

            <a
              href={buildSafeTelHref(phonePrimary)}
              className="bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-6 rounded-[22px] flex items-center justify-between hover:border-[#B59461] transition-all duration-300 hover:-translate-y-1 shadow-[0_10px_28px_rgba(17,18,20,0.05)]"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-full bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10 flex items-center justify-center text-[#8D7147]">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[0.6875rem] font-mono uppercase text-[#5A5D64] block">
                    Call Directly
                  </span>
                  <span className="text-[1rem] font-mono font-bold text-[#1D1D1F]">
                    +91 {phonePrimary}
                  </span>
                </div>
              </div>
              <span className="text-[0.75rem] font-mono text-[#8D7147]">Available</span>
            </a>
          </div>

          <div className="lg:col-span-7 bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 p-7 sm:p-10 rounded-[28px] shadow-[0_18px_46px_rgba(17,18,20,0.06)]">
            {!submitted ? (
              <form
                onSubmit={handleBookingSubmit}
                className="space-y-5 text-[0.875rem]"
              >
                <div className="border-b-[1px] border-[#1D1D1F]/10 pb-4">
                  <h2 className="font-serif text-[1.75rem] font-normal text-[#1D1D1F]">
                    Reservation Details
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="visit-full-name" className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                      Full Name *
                    </label>
                    <input
                      id="visit-full-name"
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-[100%] px-3.5 py-2.5 bg-white border-[1px] border-[#101E19]/15 rounded-[12px] text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                      placeholder="Enter full name"
                    />
                  </div>
                  <div>
                    <label htmlFor="visit-phone" className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                      Phone Number *
                    </label>
                    <input
                      id="visit-phone"
                      type="tel"
                      required
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-[100%] px-3.5 py-2.5 bg-white border-[1px] border-[#101E19]/15 rounded-[12px] text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                      placeholder="+91 7099032601"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="visit-unit" className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                      Preferred Unit
                    </label>
                    <select
                      id="visit-unit"
                      value={formData.unitPreference}
                      onChange={(e) =>
                        setFormData({ ...formData, unitPreference: e.target.value })
                      }
                      className="w-[100%] px-3.5 py-2.5 bg-white border-[1px] border-[#101E19]/15 rounded-[12px] text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                    >
                      <option value="2 BHK (1,045 Sq. Ft.)">2 BHK (1,031 – 1,045 Sq. Ft.)</option>
                      <option value="3 BHK (1,414 Sq. Ft.)">3 BHK (1,005 – 1,414 Sq. Ft.)</option>
                      <option value="4 BHK (2,076 Sq. Ft.)">4 BHK (2,076 Sq. Ft.)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="visit-date" className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                      Visit Date *
                    </label>
                    <input
                      id="visit-date"
                      type="date"
                      required
                      value={formData.date}
                      onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                      className="w-[100%] px-3.5 py-2.5 bg-white border-[1px] border-[#101E19]/15 rounded-[12px] text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                    />
                  </div>
                </div>

                {showTimeSlots && (
                  <div>
                    <label htmlFor="visit-slot" className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                      Preferred Time Slot
                    </label>
                    <select
                      id="visit-slot"
                      value={formData.timeSlot}
                      onChange={(e) => setFormData({ ...formData, timeSlot: e.target.value })}
                      className="w-[100%] px-3.5 py-2.5 bg-white border-[1px] border-[#101E19]/15 rounded-[12px] text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                    >
                      {timeSlots.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {submitError && (
                  <p className="text-[0.8125rem] text-red-700 font-medium bg-red-50 border-[1px] border-red-200 rounded-[12px] px-3.5 py-2">
                    {submitError}
                  </p>
                )}

                <div className="space-y-2.5 rounded-[14px] bg-[#FAF8F5] border-[1px] border-[#111214]/10 p-3.5 text-[0.75rem] text-[#424245] leading-relaxed">
                  <p>
                    <strong>Purpose &amp; Retention:</strong> Your Name, Mobile, and Preferred Slot are collected solely to arrange your guided Shree Tower visit. Inactive booking records are erased within <strong>12 months</strong> under our{" "}
                    <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-[#6E542B] font-semibold underline underline-offset-2">
                      Privacy Policy
                    </a>{" "}
                    (withdraw or erase anytime via{" "}
                    <a href="/privacy-rights" className="text-[#6E542B] font-semibold underline underline-offset-2">
                      Privacy Rights
                    </a>
                    ).
                  </p>
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.consentAccepted}
                      onChange={(e) => setFormData({ ...formData, consentAccepted: e.target.checked })}
                      className="mt-1 rounded border-[#101E19]/25 accent-[#8D7147]"
                    />
                    <span>
                      <strong>Required (Visit Consent):</strong> I confirm I am <strong>18+ years old</strong> and give explicit consent under DPDP Act 2023 &amp; Rules 2025 (Rule 3) to schedule my Odalbakra tour.
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.marketingConsent}
                      onChange={(e) => setFormData({ ...formData, marketingConsent: e.target.checked })}
                      className="mt-1 rounded border-[#101E19]/25 accent-[#8D7147]"
                    />
                    <span>
                      <strong>Optional (Project Updates):</strong> Send me optional Shree Tower availability changes and pre-possession alerts on WhatsApp/call.
                    </span>
                  </label>
                </div>

                <div className="pt-2 space-y-3">
                  <MagneticButton
                    type="submit"
                    disabled={submitting}
                    variant="obsidian"
                    className="w-[100%] text-[0.75rem] uppercase tracking-[0.08em]"
                  >
                    <Calendar className="w-4 h-4 text-[#D4B483]" />
                    <span>{submitting ? "Booking Tour..." : "Confirm Site Tour"}</span>
                  </MagneticButton>
                  {showWhatsappDirect && (
                    <a
                      href={whatsappBookingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-[100%] btn-outline-editorial text-[0.75rem] uppercase tracking-[0.08em] flex items-center justify-center gap-2"
                    >
                      <MessageCircle className="w-4 h-4 text-[#A67C52]" />
                      <span>Confirm via WhatsApp (+91 {phonePrimary})</span>
                    </a>
                  )}
                </div>
              </form>
            ) : (
              <div className="text-center py-10 space-y-4">
                <CheckCircle2 className="w-11 h-11 text-[#A67C52] mx-auto" />
                <h2 className="font-serif text-[1.75rem] font-semibold text-[#101E19]">
                  Tour Confirmed
                </h2>
                {referenceId && (
                  <p className="inline-block font-mono text-[0.75rem] uppercase tracking-wider px-3 py-1 rounded-full bg-[#FBFBFD] border-[1px] border-[#B59461]/40 text-[#6E542B]">
                    Ref: {referenceId}
                  </p>
                )}
                <p className="text-[0.875rem] text-[#4A5A54]">
                  Thank you, {formData.name}. Our coordinator will call {formData.phone} shortly.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <a
                    href={whatsappBookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-emerald-rect text-[0.75rem] inline-flex items-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4 text-[#D4B483]" />
                    <span>Confirm via WhatsApp</span>
                  </a>
                  <button
                    onClick={() => {
                      idemKeyRef.current = null;
                      setSubmitted(false);
                      setReferenceId(null);
                    }}
                    className="btn-outline-editorial text-[0.75rem] font-mono uppercase cursor-pointer"
                  >
                    Modify Request
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
