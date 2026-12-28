"use client";

export interface DpdpConsentState {
  version: "dpdp-2023-rules-2025-r3";
  receiptId: string;
  decidedAt: string;
  strictlyNecessary: true;
  functional3dAndOffline: boolean;
  buyerCommunications: boolean;
  withdrawn: boolean;
}

export const DPDP_CMP_STORAGE_KEY = "rashi_dpdp_consent_v2";
export const DPDP_LEGACY_STORAGE_KEY = "rashi_dpdp_notice_ack_v1";
export const DPDP_OPEN_CMP_EVENT = "rashi:open-cmp";
export const DPDP_CMP_UPDATED_EVENT = "rashi:cmp-updated";

function generateReceiptId(): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8).toUpperCase()
      : Math.random().toString(36).slice(2, 10).toUpperCase();
  const ymd = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `RSH-CMP-${ymd}-${rand}`;
}

export function readDpdpConsent(): DpdpConsentState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DPDP_CMP_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DpdpConsentState>;
      if (parsed && typeof parsed === "object" && parsed.receiptId) {
        return {
          version: "dpdp-2023-rules-2025-r3",
          receiptId: String(parsed.receiptId),
          decidedAt: String(parsed.decidedAt || new Date().toISOString()),
          strictlyNecessary: true,
          functional3dAndOffline: Boolean(parsed.functional3dAndOffline),
          buyerCommunications: Boolean(parsed.buyerCommunications),
          withdrawn: Boolean(parsed.withdrawn),
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function saveDpdpConsent(prefs: {
  functional3dAndOffline: boolean;
  buyerCommunications: boolean;
  withdrawn?: boolean;
}): DpdpConsentState {
  const next: DpdpConsentState = {
    version: "dpdp-2023-rules-2025-r3",
    receiptId: generateReceiptId(),
    decidedAt: new Date().toISOString(),
    strictlyNecessary: true,
    functional3dAndOffline: prefs.functional3dAndOffline,
    buyerCommunications: prefs.buyerCommunications,
    withdrawn: Boolean(prefs.withdrawn),
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(DPDP_CMP_STORAGE_KEY, JSON.stringify(next));
      window.localStorage.setItem(DPDP_LEGACY_STORAGE_KEY, next.withdrawn ? "withdrawn" : "1");
      window.dispatchEvent(new CustomEvent(DPDP_CMP_UPDATED_EVENT, { detail: next }));
    } catch {
      // ignore quota/private mode errors
    }
  }
  return next;
}

export function withdrawDpdpConsent(): DpdpConsentState {
  return saveDpdpConsent({
    functional3dAndOffline: false,
    buyerCommunications: false,
    withdrawn: true,
  });
}

export function openDpdpConsentManager() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(DPDP_OPEN_CMP_EVENT));
  }
}
