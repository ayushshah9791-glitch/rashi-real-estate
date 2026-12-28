import crypto from "crypto";
import path from "path";
import {
  getDataDir,
  hasRedisConfigured,
  readJsonFileStrict,
  readRedisKey,
  runWithFileLock,
  writeJsonFileAtomic,
  writeRedisKey,
} from "@/lib/server/redis";
import type { LeadPriorityScore } from "@/lib/server/automations";

export type InquiryDepartment = "sales" | "technical";
export type InquiryStatus = "new" | "contacted" | "scheduled" | "resolved";

export interface InquiryRecord {
  id: string;
  createdAt: string;
  updatedAt?: string;
  source:
    | "modal"
    | "contact"
    | "schedule-page"
    | "emi-calculator"
    | "admin"
    | "ai-concierge"
    | "whatsapp"
    | "instagram"
    | "n8n";
  department: InquiryDepartment;
  status: InquiryStatus;
  consentAccepted: boolean;
  marketingConsent?: boolean;
  consentSource?: string;
  name: string;
  phone: string;
  email?: string;
  unitPreference?: string;
  preferredDate?: string;
  timeSlot?: string;
  requirement?: string;
  message?: string;
  priority?: LeadPriorityScore;
  notes?: string;
  delivery?: {
    emailSent: boolean;
    webhookSent: boolean;
    targetEmail: string;
  };
}

const REDIS_INQUIRIES_KEY = "rashi:inquiries:v1";
const INQUIRIES_FILE = path.join(getDataDir(), "inquiries.json");

export function normalizePhoneForDedupe(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length > 10 && digits.startsWith("91")) {
    return digits.slice(-10);
  }
  if (digits.length > 10 && digits.startsWith("0")) {
    return digits.slice(-10);
  }
  return digits;
}

export function mergePriorityMonotonic(
  current: LeadPriorityScore | undefined,
  incoming: LeadPriorityScore
): LeadPriorityScore {
  const rank: Record<LeadPriorityScore, number> = { standard: 1, warm: 2, hot: 3 };
  const c = current || "standard";
  return rank[incoming] >= rank[c] ? incoming : c;
}

export function generateInquiryReferenceId(existing: ReadonlyArray<{ id: string }>): string {
  const existingSet = new Set(existing.map((i) => i.id));
  const ymd = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  for (let i = 0; i < 20; i++) {
    const num = crypto.randomInt(1000, 10000);
    const candidate = `RSH-${ymd}-${num}`;
    if (!existingSet.has(candidate)) return candidate;
  }
  return `RSH-${ymd}-${crypto.randomInt(1000, 10000)}`;
}

export async function readInquiries(): Promise<InquiryRecord[]> {
  const { readRedisKeyStrict } = await import("@/lib/server/redis");
  const redisRes = await readRedisKeyStrict<InquiryRecord[]>(REDIS_INQUIRIES_KEY);
  if (hasRedisConfigured() && !redisRes.ok) {
    throw new Error("Inquiries Redis store temporarily unavailable.");
  }
  if (redisRes.found && Array.isArray(redisRes.data)) return redisRes.data;
  const fileRes = await readJsonFileStrict<InquiryRecord[]>(INQUIRIES_FILE, []);
  if (fileRes.error) {
    throw new Error("Inquiries data store failed strict integrity read.");
  }
  return Array.isArray(fileRes.data) ? fileRes.data : [];
}

export async function persistInquiries(
  items: InquiryRecord[]
): Promise<"redis" | "file" | "memory"> {
  const trimmed = items.slice(-500);
  const redisOk = await writeRedisKey(REDIS_INQUIRIES_KEY, trimmed);
  const fileOk = await writeJsonFileAtomic(INQUIRIES_FILE, trimmed);
  if (hasRedisConfigured() && !redisOk) {
    throw new Error("Unable to persist inquiries to Redis.");
  }
  if (!hasRedisConfigured() && !fileOk) {
    throw new Error("Unable to persist inquiries to local storage.");
  }
  if (redisOk) return "redis";
  if (fileOk) return "file";
  return "memory";
}

export async function mutateInquiries<T>(
  fn: (
    current: InquiryRecord[]
  ) => Promise<{ next: InquiryRecord[]; result: T }> | { next: InquiryRecord[]; result: T }
): Promise<{ result: T; storageBackend: "redis" | "file" | "memory" }> {
  return runWithFileLock("inquiries-store", async () => {
    const current = await readInquiries();
    const { next, result } = await fn(current);
    const storageBackend = await persistInquiries(next);
    return { result, storageBackend };
  });
}
