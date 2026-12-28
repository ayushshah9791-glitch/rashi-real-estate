"use client";

export interface OfflineQueuedSubmission {
  localId: string;
  endpoint: "/api/inquiries" | "/api/ai/concierge";
  idempotencyKey: string;
  payload: Record<string, unknown>;
  createdAt: string;
  label: string;
}

const OUTBOX_STORAGE_KEY = "rashi_offline_outbox_v1";
export const OUTBOX_CHANGE_EVENT = "rashi:outbox-changed";

export function readOfflineOutbox(): OfflineQueuedSubmission[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(OUTBOX_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOfflineOutbox(items: OfflineQueuedSubmission[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(items.slice(-25)));
    window.dispatchEvent(new CustomEvent(OUTBOX_CHANGE_EVENT, { detail: { count: items.length } }));
  } catch {
    // ignore quota errors
  }
}

export function enqueueOfflineSubmission(item: OfflineQueuedSubmission): OfflineQueuedSubmission[] {
  const existing = readOfflineOutbox();
  if (existing.some((x) => x.idempotencyKey === item.idempotencyKey)) {
    return existing;
  }
  const next = [...existing, item];
  writeOfflineOutbox(next);
  return next;
}

export async function flushOfflineOutbox(): Promise<{
  synced: number;
  remaining: number;
  referenceIds: string[];
}> {
  if (typeof window === "undefined" || (typeof navigator !== "undefined" && !navigator.onLine)) {
    const cur = readOfflineOutbox();
    return { synced: 0, remaining: cur.length, referenceIds: [] };
  }

  const queue = readOfflineOutbox();
  if (queue.length === 0) {
    return { synced: 0, remaining: 0, referenceIds: [] };
  }

  const remaining: OfflineQueuedSubmission[] = [];
  const referenceIds: string[] = [];
  let synced = 0;

  for (const job of queue) {
    try {
      const res = await fetch(job.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": job.idempotencyKey,
        },
        body: JSON.stringify(job.payload),
      });
      if (res.ok) {
        synced++;
        const json = (await res.json().catch(() => null)) as { referenceId?: string } | null;
        if (json?.referenceId) referenceIds.push(json.referenceId);
      } else if (res.status >= 500 || res.status === 429) {
        remaining.push(job);
      }
    } catch {
      remaining.push(job);
    }
  }

  writeOfflineOutbox(remaining);
  return { synced, remaining: remaining.length, referenceIds };
}
