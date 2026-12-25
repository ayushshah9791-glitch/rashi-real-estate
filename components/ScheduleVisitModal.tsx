"use client";

import React, { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { siteData } from "@/lib/data";
import { X, Calendar, Phone, CheckCircle2, MessageCircle } from "lucide-react";

interface ScheduleVisitModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialUnit?: string;
}

export default function ScheduleVisitModal({
  isOpen,
  onClose,
  initialUnit,
}: ScheduleVisitModalProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [unitType, setUnitType] = useState(
    initialUnit || "Block A · Unit A - 2 BHK (1,045 Sq. Ft.)"
  );
  const [date, setDate] = useState("");
  const [timeSlot, setTimeSlot] = useState("Twilight (6 PM - 8 PM)");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [referenceId, setReferenceId] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ name?: string; phone?: string; email?: string; server?: string }>({});
  const [shakeCount, setShakeCount] = useState(0);
  const [syncPending, setSyncPending] = useState(false);

  useEffect(() => {
    if (initialUnit) {
      setUnitType(initialUnit);
    }
  }, [initialUnit]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const { brand } = siteData;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { name?: string; phone?: string; email?: string } = {};
    if (name.trim().length < 2) {
      nextErrors.name = "Please enter your name.";
    }
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) {
      nextErrors.phone = "Enter a valid 10-digit mobile number.";
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setShakeCount((c) => c + 1);
      return;
    }

    // Optimistic UI: reveal confirmation immediately while syncing reliably with Idempotency-Key
    const idempotencyKey =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `rsh-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    setErrors({});
    setSubmitting(true);
    setSyncPending(true);
    setReferenceId(null);
    setSubmitted(true);
    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          source: "modal",
          name,
          phone,
          email,
          unitPreference: unitType,
          preferredDate: date,
          timeSlot,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        // Roll back optimistic state if server validation / rate limit fails
        setSubmitted(false);
        setErrors({ server: json?.error || "Unable to confirm request. Please check your details." });
        return;
      }
      if (json?.referenceId) setReferenceId(json.referenceId);
    } catch {
      // Keep optimistic fallback confirmation if offline
    } finally {
      setSubmitting(false);
      setSyncPending(false);
    }
  };

  const handleWhatsApp = () => {
    const text = `Hello Rashi Real Estate! I would like to book a site visit for Shree Tower, Odalbakra.%0A%0A*Name:* ${name || "Interested Buyer"}%0A*Phone:* ${phone || "Not shared"}%0A*Preferred Unit:* ${unitType}%0A*Date:* ${date || "Flexible"}%0A*Time Slot:* ${timeSlot}`;
    window.open(`${brand.social_links.whatsapp}?text=${text}`, "_blank");
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E231D]/85"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Schedule a Private Tour"
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="relative w-[100%] max-w-lg rounded-2xl bg-[#FFFFFF] border-[1px] border-[#101E19]/15 shadow-[0_24px_60px_rgba(15,14,12,0.35)] overflow-hidden text-[#101E19]"
            onClick={(e) => e.stopPropagation()}
          >
        <div className="bg-[#0E231D] px-6 py-5 flex items-center justify-between border-b-[1px] border-[#D4B483]/25">
          <div>
            <span className="text-[0.6875rem] font-mono uppercase tracking-[0.16em] text-[#D4B483] block">
              Odalbakra, Guwahati
            </span>
            <h2 className="font-serif text-[1.5rem] font-semibold text-[#F7F5F0] leading-tight">
              Schedule a Private Tour
            </h2>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-full border-[1px] border-[#F7F5F0]/20 text-[#F7F5F0]/80 hover:text-white hover:border-[#D4B483] transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          {!submitted ? (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <motion.div
                  key={`name-${shakeCount}-${errors.name ? "err" : "ok"}`}
                  animate={errors.name ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
                  transition={{ duration: 0.32 }}
                >
                  <label className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                    }}
                    placeholder="Your name"
                    className={`w-[100%] px-3.5 py-2.5 rounded-xl bg-white border-[1px] text-[0.875rem] text-[#101E19] focus:border-[#A67C52] focus:outline-none ${
                      errors.name ? "border-rose-500" : "border-[#101E19]/15"
                    }`}
                  />
                  {errors.name && (
                    <span className="mt-1 block text-[0.6875rem] text-rose-600 font-medium">
                      {errors.name}
                    </span>
                  )}
                </motion.div>
                <motion.div
                  key={`phone-${shakeCount}-${errors.phone ? "err" : "ok"}`}
                  animate={errors.phone ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
                  transition={{ duration: 0.32 }}
                >
                  <label className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                    }}
                    placeholder="+91 7099032601"
                    className={`w-[100%] px-3.5 py-2.5 rounded-xl bg-white border-[1px] text-[0.875rem] text-[#101E19] focus:border-[#A67C52] focus:outline-none ${
                      errors.phone ? "border-rose-500" : "border-[#101E19]/15"
                    }`}
                  />
                  {errors.phone && (
                    <span className="mt-1 block text-[0.6875rem] text-rose-600 font-medium">
                      {errors.phone}
                    </span>
                  )}
                </motion.div>
              </div>

              <motion.div
                key={`email-${shakeCount}-${errors.email ? "err" : "ok"}`}
                animate={errors.email ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
                transition={{ duration: 0.32 }}
              >
                <label className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  placeholder="name@example.com"
                  className={`w-[100%] px-3.5 py-2.5 rounded-xl bg-white border-[1px] text-[0.875rem] text-[#101E19] focus:border-[#A67C52] focus:outline-none ${
                    errors.email ? "border-rose-500" : "border-[#101E19]/15"
                  }`}
                />
                {errors.email && (
                  <span className="mt-1 block text-[0.6875rem] text-rose-600 font-medium">
                    {errors.email}
                  </span>
                )}
              </motion.div>

              <div>
                <label className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                  Preferred Residence
                </label>
                <select
                  value={unitType}
                  onChange={(e) => setUnitType(e.target.value)}
                  className="w-[100%] px-3.5 py-2.5 rounded-xl bg-white border-[1px] border-[#101E19]/15 text-[0.875rem] text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                >
                  <option value="Block A · Unit A - 2 BHK (1,045 Sq. Ft.)">
                    Block A · Unit A - 2 BHK (1,045 Sq. Ft.)
                  </option>
                  <option value="Block A · Unit C/H - 2 BHK (1,031 Sq. Ft.)">
                    Block A · Unit C/H - 2 BHK (1,031 Sq. Ft.)
                  </option>
                  <option value="Block A · Unit D/G - 2 BHK (1,039 Sq. Ft.)">
                    Block A · Unit D/G - 2 BHK (1,039 Sq. Ft.)
                  </option>
                  <option value="Block A · Unit E/F - 3 BHK (1,005 Sq. Ft.)">
                    Block A · Unit E/F - 3 BHK (1,005 Sq. Ft.)
                  </option>
                  <option value="Block B · Unit B2/B3 - 3 BHK (1,414 Sq. Ft.)">
                    Block B · Unit B2/B3 - 3 BHK (1,414 Sq. Ft.)
                  </option>
                  <option value="4 BHK Penthouse Residence (2,076 Sq. Ft.)">
                    4 BHK Penthouse Residence (2,076 Sq. Ft.)
                  </option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                    Preferred Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-[100%] px-3.5 py-2.5 rounded-xl bg-white border-[1px] border-[#101E19]/15 text-[0.875rem] text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[0.75rem] font-medium text-[#101E19] mb-1">
                    Time Slot
                  </label>
                  <select
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    className="w-[100%] px-3.5 py-2.5 rounded-xl bg-white border-[1px] border-[#101E19]/15 text-[0.875rem] text-[#101E19] focus:border-[#A67C52] focus:outline-none"
                  >
                    <option value="Morning (10 AM - 12 PM)">Morning (10 AM - 12 PM)</option>
                    <option value="Afternoon (3:30 PM - 5:30 PM)">Afternoon (3:30 PM - 5:30 PM)</option>
                    <option value="Twilight (6 PM - 8 PM)">Twilight (6 PM - 8 PM)</option>
                  </select>
                </div>
              </div>

              {errors.server && (
                <p className="rounded-xl bg-rose-50 border-[1px] border-rose-200 px-3.5 py-2 text-[0.75rem] text-rose-700 font-medium">
                  {errors.server}
                </p>
              )}

              <div className="pt-2 space-y-2.5">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-[100%] btn-obsidian text-[0.75rem] uppercase tracking-[0.08em] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Calendar className="w-4 h-4 text-[#D4B483]" />
                  <span>{submitting ? "Saving Request..." : "Confirm Site Visit"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleWhatsApp}
                  className="w-[100%] py-[0.68em] px-[1.5em] rounded-full border-[1px] border-[#101E19]/20 bg-[#ECE8DF] hover:bg-[#DFD6C3] text-[#101E19] font-semibold text-[0.75rem] uppercase tracking-[0.08em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 text-[#A67C52]" />
                  <span>Send via WhatsApp</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="py-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#A67C52]/15 border-[1px] border-[#A67C52] text-[#A67C52] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-[1.625rem] font-semibold text-[#101E19]">
                Visit Request Logged
              </h3>
              {syncPending && !referenceId ? (
                <span className="inline-block px-3 py-1 rounded-full bg-[#111214]/10 text-[#6E542B] text-[0.75rem] font-mono animate-pulse">
                  Syncing desk reference...
                </span>
              ) : referenceId ? (
                <span className="inline-block px-3 py-1 rounded-full bg-[#111214] text-[#D4BE98] text-[0.75rem] font-mono">
                  Ref: {referenceId}
                </span>
              ) : null}
              <p className="text-[0.875rem] text-[#4A5A54] max-w-sm mx-auto leading-relaxed">
                Thank you, <strong className="text-[#101E19]">{name}</strong>. Our Odalbakra sales coordinator will confirm your visit to inspect{" "}
                <strong className="text-[#101E19]">{unitType}</strong> via{" "}
                <strong className="text-[#101E19]">{phone}</strong>.
              </p>
              <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
                <a
                  href={`tel:+91${brand.contact.phone_primary}`}
                  className="btn-outline-editorial text-[0.75rem] font-mono inline-flex items-center justify-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5 text-[#A67C52]" />
                  <span>+91 {brand.contact.phone_primary}</span>
                </a>
                <button
                  onClick={() => {
                    setSubmitted(false);
                    onClose();
                  }}
                  className="btn-obsidian text-[0.75rem] uppercase tracking-[0.08em] cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
