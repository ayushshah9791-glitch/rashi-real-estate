import { promises as fs } from "fs";
import os from "os";
import path from "path";

const fileLocks = new Map<string, Promise<void>>();

export function getDataDir(): string {
  return process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "rashi-real-estate-data")
    : path.join(process.cwd(), "data");
}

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

export interface StrictRedisReadResult<T> {
  ok: boolean;
  found: boolean;
  data: T | null;
  error?: string;
}

export async function readRedisKeyStrict<T>(key: string): Promise<StrictRedisReadResult<T>> {
  const redis = getRedisConfig();
  if (!redis) {
    return { ok: true, found: false, data: null };
  }
  try {
    const res = await fetch(`${redis.url}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${redis.token}` },
      signal: AbortSignal.timeout(1800),
      cache: "no-store",
    });
    if (!res.ok) {
      return { ok: false, found: false, data: null, error: `Redis HTTP ${res.status}` };
    }
    const json = (await res.json()) as { result?: unknown };
    if (json?.result === null || json?.result === undefined) {
      return { ok: true, found: false, data: null };
    }
    if (typeof json.result === "string") {
      try {
        const first = JSON.parse(json.result);
        const parsed =
          typeof first === "string" && (first.startsWith("{") || first.startsWith("["))
            ? (JSON.parse(first) as T)
            : (first as T);
        return { ok: true, found: true, data: parsed };
      } catch {
        return { ok: true, found: true, data: json.result as unknown as T };
      }
    }
    return { ok: true, found: true, data: json.result as T };
  } catch (err) {
    return {
      ok: false,
      found: false,
      data: null,
      error: err instanceof Error ? err.message : "Redis request failed",
    };
  }
}

export async function readRedisKey<T>(key: string): Promise<T | null> {
  const res = await readRedisKeyStrict<T>(key);
  return res.ok && res.found ? res.data : null;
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

export async function incrRedisCounter(
  key: string,
  ttlSec: number
): Promise<number | null> {
  const redis = getRedisConfig();
  if (!redis) return null;
  try {
    const res = await fetch(`${redis.url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${redis.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, Math.max(1, Math.round(ttlSec))],
      ]),
      signal: AbortSignal.timeout(1200),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ result?: number }>;
    const count = Number(data?.[0]?.result ?? 0);
    return Number.isFinite(count) && count > 0 ? count : null;
  } catch {
    return null;
  }
}

export async function readJsonFileStrict<T>(
  filePath: string,
  missingDefault: T
): Promise<{ data: T; found: boolean; error?: Error }> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return { data: JSON.parse(raw) as T, found: true };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT") {
      return { data: missingDefault, found: false };
    }
    return {
      data: missingDefault,
      found: true,
      error: err instanceof Error ? err : new Error(String(err)),
    };
  }
}

export async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  const res = await readJsonFileStrict<T>(filePath, fallback);
  return res.error ? fallback : res.data;
}

export async function writeJsonFileAtomic<T>(
  filePath: string,
  value: T
): Promise<boolean> {
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  try {
    const dir = path.dirname(filePath);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(tmpPath, JSON.stringify(value, null, 2), "utf8");
    await fs.rename(tmpPath, filePath);
    return true;
  } catch {
    await fs.unlink(tmpPath).catch(() => {});
    return false;
  }
}
