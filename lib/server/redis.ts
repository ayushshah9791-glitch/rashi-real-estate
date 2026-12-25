import { promises as fs } from "fs";
import path from "path";

const fileLocks = new Map<string, Promise<void>>();

export function hasRedisConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL?.trim() &&
      process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  );
}

export function getRedisConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  return url && token ? { url: url.replace(/\/$/, ""), token } : null;
}

export async function runWithFileLock<T>(
  lockKey: string,
  fn: () => Promise<T>
): Promise<T> {
  const prev = fileLocks.get(lockKey) || Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((res) => {
    release = res;
  });
  fileLocks.set(lockKey, gate);
  await prev.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
    if (fileLocks.get(lockKey) === gate) {
      fileLocks.delete(lockKey);
    }
  }
}

export async function readRedisKey<T>(key: string): Promise<T | null> {
  const redis = getRedisConfig();
  if (!redis) return null;
  try {
    const res = await fetch(`${redis.url}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${redis.token}` },
      signal: AbortSignal.timeout(1800),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { result?: unknown };
    if (json?.result === null || json?.result === undefined) return null;
    if (typeof json.result === "string") {
      try {
        const first = JSON.parse(json.result);
        // Handle legacy double-encoded strings transparently
        return typeof first === "string" &&
          (first.startsWith("{") || first.startsWith("["))
          ? (JSON.parse(first) as T)
          : (first as T);
      } catch {
        return json.result as unknown as T;
      }
    }
    return json.result as T;
  } catch {
    return null;
  }
}

export async function writeRedisKey<T>(
  key: string,
  value: T,
  ttlSec?: number
): Promise<boolean> {
  const redis = getRedisConfig();
  if (!redis) return false;
  const suffix = ttlSec ? `?EX=${Math.max(1, Math.round(ttlSec))}` : "";
  const serialized = JSON.stringify(value);
  try {
    const res = await fetch(
      `${redis.url}/set/${encodeURIComponent(key)}${suffix}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${redis.token}`,
          "Content-Type": "text/plain; charset=utf-8",
        },
        body: serialized,
        signal: AbortSignal.timeout(2200),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Atomic single-use Redis SET NX EX guard (returns true only for the first caller).
 */
export async function claimRedisOnceKey(
  key: string,
  ttlSec: number
): Promise<boolean | null> {
  const redis = getRedisConfig();
  if (!redis) return null;
  try {
    const res = await fetch(
      `${redis.url}/set/${encodeURIComponent(key)}/1?NX=true&EX=${Math.max(
        1,
        Math.round(ttlSec)
      )}`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${redis.token}` },
        signal: AbortSignal.timeout(1500),
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { result?: string | null };
    return json?.result === "OK";
  } catch {
    return null;
  }
}

export async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function writeJsonFileAtomic<T>(
  filePath: string,
  value: T
): Promise<boolean> {
  try {
    const dir = path.dirname(filePath);
    await fs.mkdir(dir, { recursive: true });
    const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(value, null, 2), "utf8");
    await fs.rename(tmpPath, filePath);
    return true;
  } catch {
    return false;
  }
}
