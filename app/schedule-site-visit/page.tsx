"use client";

import React, { useState } from "react";
import { siteData } from "@/lib/data";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import MagneticButton from "@/components/ui/MagneticButton";
import { Calendar, Phone, CheckCircle2, MessageCircle, MapPin } from "lucide-react";

export default function ScheduleSiteVisitPage() {
  const { brand, projects } = siteData;

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    unitPreference: "2 BHK (1,045 Sq. Ft.)",
    date: "",
  });

  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [referenceId, setReferenceId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const whatsappBookingUrl = `${brand.social_links.whatsapp}?text=${encodeURIComponent(
    `Hello Rashi Real Estate! I want to schedule a site tour of Shree Tower, Odalbakra.\nName: ${formData.name || "Buyer"}\nPhone: ${formData.phone || "Shared via WhatsApp"}\nUnit: ${formData.unitPreference}\nDate: ${formData.date || "Flexible"}${referenceId ? `\nRef: ${referenceId}` : ""}`
  )}`;

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (formData.name.trim().length < 2) {
      setSubmitError("Please provide a valid full name.");
      return;
    }
    if (formData.phone.replace(/\D/g, "").length < 10) {
      setSubmitError("Please enter a valid 10-digit mobile number.");
      return;
    }

    const idempotencyKey =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `rsh-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    // Optimistic UI confirmation with idempotent server sync
    setSubmitting(true);
    setSubmitted(true);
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
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSubmitted(false);
        setSubmitError(json?.error || "Please check your name and phone number.");
        setSubmitting(false);
        return;
      }
      if (json?.referenceId) setReferenceId(json.referenceId);
    } catch {
      // Retain optimistic confirmation on transient offline error
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F6F3EC] text-[#111214] min-h-screen pb-20">
      <SubPageMotionHeader
        eyebrow="Guided Property Walkthrough"
        title="Schedule Your Visit to Shree Tower"
        subtitle="Inspect apartment daylight, finish quality, and Block A & Block B unit dimensions in person at Odalbakra."
        backHref="/"
      />
      <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-14 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-[#FFFFFF] border-[1px] border-[#111214]/10 p-6 rounded-[22px] space-y-2 shadow-[0_10px_28px_rgba(17,18,20,0.05)]">
              <div className="w-10 h-10 rounded-full bg-[#F6F3EC] border-[1px] border-[#111214]/10 flex items-center justify-center text-[#8D7147] mb-2">
                <MapPin className="w-4 h-4" />
              </div>
              <span className="text-[0.6875rem] font-mono text-[#8D7147] block">
                Site Location (Plus Code: {projects.shree_tower.location.plus_code || "4QR3+55R"})
              </span>
              <h2 className="text-[1rem] font-semibold text-[#111214]">
                Shree Tower, Odalbakra
              </h2>
              <p className="text-[0.875rem] text-[#5A5D64] leading-relaxed">
                {projects.shree_tower.location.full_address}
              </p>
              <a
                href="https://www.google.com/maps/dir/?api=1&destination=26.1394,91.7528"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[0.75rem] font-mono text-[#8D7147] hover:text-[#111214] pt-1 transition-colors"
              >
                <span>Open Directions on Google Maps</span>
              </a>
            </div>

            <a
              href={`tel:+91${brand.contact.phone_primary}`}
              className="bg-[#FFFFFF] border-[1px] border-[#111214]/10 p-6 rounded-[22px] flex items-center justify-between hover:border-[#B59461] transition-all duration-300 hover:-translate-y-1 shadow-[0_10px_28px_rgba(17,18,20,0.05)]"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-full bg-[#F6F3EC] border-[1px] border-[#111214]/10 flex items-center justify-center text-[#8D7147]">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[0.6875rem] font-mono uppercase text-[#5A5D64] block">
                    Call Directly
                  </span>
                  <span className="text-[1rem] font-mono font-bold text-[#111214]">
                    +91 {brand.contact.phone_primary}
                  </span>
                </div>
              </div>
              <span className="text-[0.75rem] font-mono text-[#8D7147]">Available</span>
            </a>
          </div>

          <div className="lg:col-span-7 bg-[#FFFFFF] border-[1px] border-[#111214]/10 p-7 sm:p-10 rounded-[28px] shadow-[0_18px_46px_rgba(17,18,20,0.06)]">
            {!submitted ? (
              <form
                onSubmit={handleBookingSubmit}
                className="space-y-5 text-[0.875rem]"
              >
                <div className="border-b-[1px] border-[#111214]/10 pb-4">
                  <h2 className="font-serif text-[1.75rem] font-normal text-[#111214]">
                    Reservation Details
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-[100%] px-3.5 py-2.5 bg-white border-[1px] border-[#101E19]/15 rounded-xl text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                      placeholder="Enter full name"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-[100%] px-3.5 py-2.5 bg-white border-[1px] border-[#101E19]/15 rounded-xl text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                      placeholder="+91 7099032601"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                      Preferred Unit
                    </label>
                    <select
                      value={formData.unitPreference}
                      onChange={(e) =>
                        setFormData({ ...formData, unitPreference: e.target.value })
                      }
                      className="w-[100%] px-3.5 py-2.5 bg-white border-[1px] border-[#101E19]/15 rounded-xl text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                    >
                      <option value="2 BHK (1,045 Sq. Ft.)">2 BHK (1,031 – 1,045 Sq. Ft.)</option>
                      <option value="3 BHK (1,414 Sq. Ft.)">3 BHK (1,005 – 1,414 Sq. Ft.)</option>
                      <option value="4 BHK (2,076 Sq. Ft.)">4 BHK (2,076 Sq. Ft.)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                      Visit Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.date}
                      onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                      className="w-[100%] px-3.5 py-2.5 bg-white border-[1px] border-[#101E19]/15 rounded-xl text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                    />
                  </div>
                </div>

                {submitError && (
                  <p className="text-[0.8125rem] text-red-700 font-medium bg-red-50 border-[1px] border-red-200 rounded-xl px-3.5 py-2">
                    {submitError}
                  </p>
                )}

                <div className="pt-2 space-y-3">
                  <MagneticButton
                    type="submit"
                    variant="obsidian"
                    className="w-[100%] text-[0.75rem] uppercase tracking-[0.08em]"
                  >
                    <Calendar className="w-4 h-4 text-[#D4B483]" />
                    <span>{submitting ? "Booking Tour..." : "Confirm Site Tour"}</span>
                  </MagneticButton>
                  <a
                    href={whatsappBookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-[100%] btn-outline-editorial text-[0.75rem] uppercase tracking-[0.08em] flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4 text-[#A67C52]" />
                    <span>Confirm via WhatsApp</span>
                  </a>
                </div>
              </form>
            ) : (
              <div className="text-center py-10 space-y-4">
                <CheckCircle2 className="w-11 h-11 text-[#A67C52] mx-auto" />
                <h2 className="font-serif text-[1.75rem] font-semibold text-[#101E19]">
                  Tour Confirmed
                </h2>
                {referenceId && (
                  <p className="inline-block font-mono text-[0.75rem] uppercase tracking-wider px-3 py-1 rounded-full bg-[#F6F3EC] border-[1px] border-[#B59461]/40 text-[#6E542B]">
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
