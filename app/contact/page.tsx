"use client";

import React, { useState } from "react";
import { siteData } from "@/lib/data";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import MagneticButton from "@/components/ui/MagneticButton";
import { Phone, Mail, MapPin, MessageCircle, Send, CheckCircle2, ExternalLink } from "lucide-react";

export default function ContactPage() {
  const { brand } = siteData;

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    mobile: "",
    email: "",
    unitPreference: "Unit A/B - 2 BHK (1,045 Sq. Ft.)",
    requirement: "Schedule Site Visit",
    message: "",
  });

  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [referenceId, setReferenceId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const directWhatsAppUrl = `${brand.social_links.whatsapp}?text=${encodeURIComponent(
    `Hello Rashi Real Estate! I want to inquire about Shree Tower, Odalbakra.\nName: ${formData.firstName} ${formData.lastName}\nPhone: ${formData.mobile}\nPreference: ${formData.unitPreference}${referenceId ? `\nRef: ${referenceId}` : ""}`
  )}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const fullName = `${formData.firstName} ${formData.lastName}`.trim();
    const digits = formData.mobile.replace(/\D/g, "");
    if (fullName.length < 2) {
      setSubmitError("Please enter a valid full name.");
      return;
    }
    if (digits.length < 10) {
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
          source: "contact",
          name: fullName,
          phone: formData.mobile,
          email: formData.email,
          unitPreference: formData.unitPreference,
          notes: `${formData.requirement}: ${formData.message}`.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSubmitted(false);
        setSubmitError(json?.error || "Please check your details and try again.");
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
        eyebrow="Direct Concierge Desk, Guwahati"
        title="Contact Sales & Visit Desk"
        subtitle="Reach our Arindam Building office on Lokhra Road for verified floor availability, payment slabs, or a guided tour of Shree Tower at Chandra Path, Odalbakra."
        backHref="/"
      />
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 pt-14 space-y-14">
        {/* Contact Info + Inquiry Form Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-4">
            <a
              href={`tel:+91${brand.contact.phone_primary}`}
              className="bg-[#FFFFFF] border-[1px] border-[#111214]/10 p-6 rounded-[22px] block hover:border-[#B59461] transition-all duration-300 hover:-translate-y-1 shadow-[0_10px_28px_rgba(17,18,20,0.05)]"
            >
              <div className="w-10 h-10 rounded-full bg-[#F6F3EC] border-[1px] border-[#111214]/10 flex items-center justify-center text-[#6E542B] mb-3">
                <Phone className="w-4 h-4" />
              </div>
              <span className="text-[0.6875rem] font-mono uppercase tracking-wider text-[#6E542B] font-semibold block">
                Primary &amp; Secondary Lines
              </span>
              <span className="font-serif text-[1.5rem] font-normal text-[#111214] block mt-1">
                +91 {brand.contact.phone_primary}
              </span>
              <span className="text-[0.75rem] font-mono text-[#5A5D64] block mt-0.5">
                Alt: +91 {brand.contact.phone_secondary}
              </span>
            </a>

            <a
              href={`mailto:${brand.contact.email}`}
              className="bg-[#FFFFFF] border-[1px] border-[#111214]/10 p-6 rounded-[22px] block hover:border-[#B59461] transition-all duration-300 hover:-translate-y-1 shadow-[0_10px_28px_rgba(17,18,20,0.05)]"
            >
              <div className="w-10 h-10 rounded-full bg-[#F6F3EC] border-[1px] border-[#111214]/10 flex items-center justify-center text-[#6E542B] mb-3">
                <Mail className="w-4 h-4" />
              </div>
              <span className="text-[0.6875rem] font-mono uppercase tracking-wider text-[#6E542B] font-semibold block">
                Email Correspondence
              </span>
              <span className="text-[1rem] font-semibold text-[#111214] block mt-1">
                {brand.contact.email}
              </span>
            </a>

            <div className="bg-[#FFFFFF] border-[1px] border-[#111214]/10 p-6 rounded-[22px] space-y-2 shadow-[0_10px_28px_rgba(17,18,20,0.05)]">
              <div className="w-10 h-10 rounded-full bg-[#F6F3EC] border-[1px] border-[#111214]/10 flex items-center justify-center text-[#6E542B] mb-2">
                <MapPin className="w-4 h-4" />
              </div>
              <h2 className="text-[1rem] font-semibold text-[#111214]">Corporate Head Office</h2>
              <address className="not-italic text-[0.875rem] text-[#5A5D64] leading-relaxed">
                {brand.contact.address.full_address}
              </address>
            </div>

            <a
              href={directWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-5 rounded-[22px] bg-[#111214] text-[#F6F3EC] border-[1px] border-[#D4BE98]/35 hover:border-[#D4BE98] transition-all duration-300 hover:-translate-y-1 flex items-center justify-between shadow-[0_16px_40px_rgba(17,18,20,0.18)]"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#181A1E] border-[1px] border-[#D4BE98]/40 text-[#D4BE98] flex items-center justify-center">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-[0.9375rem] font-semibold text-[#FFFFFF]">
                    WhatsApp Direct Line
                  </h3>
                  <p className="text-[0.75rem] font-mono text-[#F6F3EC]/65">
                    +91 {brand.contact.phone_primary}
                  </p>
                </div>
              </div>
              <span className="text-[0.75rem] font-mono text-[#D4BE98]">Online</span>
            </a>
          </div>

          <div className="lg:col-span-7 bg-[#FFFFFF] border-[1px] border-[#111214]/10 p-7 sm:p-10 rounded-[28px] shadow-[0_18px_46px_rgba(17,18,20,0.06)]">
            {!submitted ? (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="border-b-[1px] border-[#111214]/10 pb-4">
                  <span className="text-[0.6875rem] font-mono uppercase tracking-[0.16em] text-[#8D7147] block">
                    Official Desk Form
                  </span>
                  <h2 className="font-serif text-[1.75rem] font-normal text-[#111214] mt-1">
                    Book Site Visit or Request Brochure
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                      First Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="First name"
                      value={formData.firstName}
                      onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                      className="w-[100%] px-3.5 py-2.5 bg-white border-[1px] border-[#101E19]/15 rounded-xl text-[0.875rem] text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                      Last Name
                    </label>
                    <input
                      type="text"
                      placeholder="Last name"
                      value={formData.lastName}
                      onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                      className="w-[100%] px-3.5 py-2.5 bg-white border-[1px] border-[#101E19]/15 rounded-xl text-[0.875rem] text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                      Mobile Number *
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="+91 7099032601"
                      value={formData.mobile}
                      onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                      className="w-[100%] px-3.5 py-2.5 bg-white border-[1px] border-[#101E19]/15 rounded-xl text-[0.875rem] text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      placeholder="name@example.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-[100%] px-3.5 py-2.5 bg-white border-[1px] border-[#101E19]/15 rounded-xl text-[0.875rem] text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                      Unit Configuration
                    </label>
                    <select
                      value={formData.unitPreference}
                      onChange={(e) => setFormData({ ...formData, unitPreference: e.target.value })}
                      className="w-[100%] px-3.5 py-2.5 bg-white border-[1px] border-[#101E19]/15 rounded-xl text-[0.875rem] text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                    >
                      <option value="Unit A/B - 2 BHK (1,045 Sq. Ft.)">Unit A/B - 2 BHK (1,045 Sq. Ft.)</option>
                      <option value="Unit C/H - 2 BHK (1,031 Sq. Ft.)">Unit C/H - 2 BHK (1,031 Sq. Ft.)</option>
                      <option value="Unit D/G - 2 BHK (1,039 Sq. Ft.)">Unit D/G - 2 BHK (1,039 Sq. Ft.)</option>
                      <option value="Unit E/F - 3 BHK (1,005 Sq. Ft.)">Unit E/F - 3 BHK (1,005 Sq. Ft.)</option>
                      <option value="Block B - 3 BHK (1,247 - 1,414 Sq. Ft.)">Block B - 3 BHK (1,247 - 1,414 Sq. Ft.)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                      Inquiry Purpose
                    </label>
                    <select
                      value={formData.requirement}
                      onChange={(e) => setFormData({ ...formData, requirement: e.target.value })}
                      className="w-[100%] px-3.5 py-2.5 bg-white border-[1px] border-[#101E19]/15 rounded-xl text-[0.875rem] text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                    >
                      <option value="Schedule Site Visit">Schedule Site Visit</option>
                      <option value="Price Quotation">Request Price Quotation</option>
                      <option value="Bank Loan Support">Bank Loan Assistance</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                    Notes
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Preferred day or pickup request from Dispur / Lokhra Road..."
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    className="w-[100%] px-3.5 py-2.5 bg-white border-[1px] border-[#101E19]/15 rounded-xl text-[0.875rem] text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                  />
                </div>

                {submitError && (
                  <p className="text-[0.8125rem] text-red-700 font-medium bg-red-50 border-[1px] border-red-200 rounded-xl px-3.5 py-2">
                    {submitError}
                  </p>
                )}

                <div className="space-y-3 pt-1">
                  <MagneticButton
                    type="submit"
                    variant="obsidian"
                    className="w-[100%] text-[0.75rem] uppercase tracking-[0.08em]"
                  >
                    <Send className="w-4 h-4 text-[#D4B483]" />
                    <span>{submitting ? "Submitting Request..." : "Submit Request"}</span>
                  </MagneticButton>
                  <a
                    href={directWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-[100%] btn-outline-editorial text-[0.75rem] uppercase tracking-[0.08em] flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4 text-[#A67C52]" />
                    <span>Direct WhatsApp Redirect</span>
                  </a>
                </div>
              </form>
            ) : (
              <div className="text-center py-12 space-y-4">
                <div className="w-12 h-12 rounded-full bg-[#A67C52]/20 border-[1px] border-[#A67C52] flex items-center justify-center mx-auto text-[#A67C52]">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="font-serif text-[2rem] font-semibold text-[#101E19]">
                  Inquiry Received
                </h3>
                {referenceId && (
                  <p className="inline-block font-mono text-[0.75rem] uppercase tracking-wider px-3 py-1 rounded-full bg-[#F6F3EC] border-[1px] border-[#B59461]/40 text-[#6E542B]">
                    Ref: {referenceId}
                  </p>
                )}
                <p className="text-[0.875rem] text-[#4A5A54] max-w-sm mx-auto leading-relaxed">
                  Thank you, <strong className="text-[#101E19]">{formData.firstName}</strong>. Our Guwahati desk will reach out at{" "}
                  <strong className="text-[#101E19]">{formData.mobile}</strong>.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <a
                    href={directWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-emerald-rect text-[0.75rem] inline-flex items-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4 text-[#D4B483]" />
                    <span>Send via WhatsApp</span>
                  </a>
                  <button
                    onClick={() => {
                      setSubmitted(false);
                      setReferenceId(null);
                    }}
                    className="btn-outline-editorial text-[0.75rem] font-mono uppercase cursor-pointer"
                  >
                    Send Another Inquiry
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Embedded Dual Guwahati Maps: Project Site & Corporate Office */}
        <section className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2 gap-8">
          {/* Card 1: Shree Tower Site */}
          <div className="editorial-card p-6 sm:p-8 rounded-3xl space-y-5 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b-[1px] border-[#101E19]/10 pb-4">
                <div>
                  <span className="text-[0.75rem] font-mono text-[#A67C52] block">
                    Project Site · Plus Code 4QR3+55R
                  </span>
                  <h2 className="font-serif text-[1.625rem] font-semibold text-[#101E19] mt-1">
                    Shree Tower, Odalbakra
                  </h2>
                  <address className="not-italic text-[0.875rem] text-[#4A5A54] mt-1 leading-relaxed">
                    {siteData.projects.shree_tower.location.full_address}
                  </address>
                </div>
                <a
                  href="https://www.google.com/maps/search/?api=1&query=26.1394,91.7528"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-outline-editorial text-[0.75rem] font-mono inline-flex items-center gap-1.5 shrink-0"
                >
                  <span>Open Maps</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#A67C52]" />
                </a>
              </div>

              <div className="relative w-[100%] h-[300px] sm:h-[320px] rounded-2xl overflow-hidden border-[1px] border-[#101E19]/12 bg-[#ECE8DF]">
                <iframe
                  title="Shree Tower Location Map, Chandra Path Odalbakra"
                  src="https://maps.google.com/maps?q=26.1394,91.7528+(Shree+Tower+Rashi+Real+Estate+Odalbakra+Guwahati)&t=&z=16&ie=UTF8&iwloc=&output=embed"
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="w-[100%] h-[100%]"
                />
              </div>
            </div>
          </div>

          {/* Card 2: Corporate Head Office */}
          <div className="editorial-card p-6 sm:p-8 rounded-3xl space-y-5 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b-[1px] border-[#101E19]/10 pb-4">
                <div>
                  <span className="text-[0.75rem] font-mono text-[#A67C52] block">
                    Registered Sales Office
                  </span>
                  <h2 className="font-serif text-[1.625rem] font-semibold text-[#101E19] mt-1">
                    Arindam Building, Lokhra Road
                  </h2>
                  <address className="not-italic text-[0.875rem] text-[#4A5A54] mt-1 leading-relaxed">
                    {brand.contact.address.full_address}
                  </address>
                </div>
                <a
                  href="https://www.google.com/maps/search/?api=1&query=Arindam+Building+Lokhra+Road+Addagodam+Guwahati+781034"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-outline-editorial text-[0.75rem] font-mono inline-flex items-center gap-1.5 shrink-0"
                >
                  <span>Open Maps</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#A67C52]" />
                </a>
              </div>

              <div className="relative w-[100%] h-[300px] sm:h-[320px] rounded-2xl overflow-hidden border-[1px] border-[#101E19]/12 bg-[#ECE8DF]">
                <iframe
                  title="Rashi Real Estate Corporate Head Office Map"
                  src="https://maps.google.com/maps?q=26.1416,91.7433+(Rashi+Real+Estate+Sales+Office+Lokhra+Road)&t=&z=15&ie=UTF8&iwloc=&output=embed"
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="w-[100%] h-[100%]"
                />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
