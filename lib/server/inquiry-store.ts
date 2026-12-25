import os from "os";
import path from "path";
import {
  readJsonFile,
  readRedisKey,
  runWithFileLock,
  writeJsonFileAtomic,
  writeRedisKey,
} from "@/lib/server/redis";
import type { LeadPriorityScore } from "@/lib/server/automations";

export type InquiryStatus = "new" | "contacted" | "scheduled" | "resolved";
export type InquiryDepartment = "sales" | "technical";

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
    | "whatsapp"
    | "instagram"
    | "n8n";
  department: InquiryDepartment;
  status: InquiryStatus;
  consentAccepted: boolean;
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
const DATA_DIR =
  process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "rashi-real-estate-data")
    : path.join(process.cwd(), "data");
const INQUIRIES_FILE = path.join(DATA_DIR, "inquiries.json");

export async function readInquiries(): Promise<InquiryRecord[]> {
  const fromRedis = await readRedisKey<InquiryRecord[]>(REDIS_INQUIRIES_KEY);
  if (Array.isArray(fromRedis)) return fromRedis;
  const fromFile = await readJsonFile<InquiryRecord[]>(INQUIRIES_FILE, []);
  return Array.isArray(fromFile) ? fromFile : [];
}

export async function persistInquiries(
  items: InquiryRecord[]
): Promise<"redis" | "file" | "memory"> {
  const trimmed = items.slice(-500);
  const redisOk = await writeRedisKey(REDIS_INQUIRIES_KEY, trimmed);
  const fileOk = await writeJsonFileAtomic(INQUIRIES_FILE, trimmed);
  if (redisOk) return "redis";
  if (fileOk) return "file";
  return "memory";
}

export async function mutateInquiries<T>(
  fn: (current: InquiryRecord[]) => Promise<{ next: InquiryRecord[]; result: T }> | { next: InquiryRecord[]; result: T }
): Promise<{ result: T; storageBackend: "redis" | "file" | "memory" }> {
  return runWithFileLock("inquiries-store", async () => {
    const current = await readInquiries();
    const { next, result } = await fn(current);
    const storageBackend = await persistInquiries(next);
    return { result, storageBackend };
  });
}
