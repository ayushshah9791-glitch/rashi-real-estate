import { timingSafeEqual } from "crypto";
import type { NextRequest } from "next/server";

/**
 * Server-only operational utilities:
 *  - Cache layer (Upstash Redis REST when env configured, in-memory LRU fallback)
 *  - Sliding-window rate limiting
 *  - Idempotency-Key response store
 *  - Circuit breaker & request timeout guard
 *  - Structured JSON logger & per-route p50/p95/p99 latency histogram
 *  - Role-Based Access Control (RBAC) & Secure cookie helpers
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

interface IdempotencyEntry {
  status: number;
  body: unknown;
  expiresAt: number;
}

interface RateBucket {
  timestamps: number[];
}

interface CircuitState {
  failures: number;
  openUntil: number;
  halfOpen: boolean;
}

const CACHE_MAX = 200;
const memoryCache = new Map<string, CacheEntry<unknown>>();
const idempotencyStore = new Map<string, IdempotencyEntry>();
const rateBuckets = new Map<string, RateBucket>();
const circuitBreakers = new Map<string, CircuitState>();
const latencySamples = new Map<string, number[]>();
const routeErrors = new Map<string, number>();

const cacheStats = { hits: 0, misses: 0, redisConfigured: false };

function getRedisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  cacheStats.redisConfigured = Boolean(url && token);
  return url && token ? { url: url.replace(/\/$/, ""), token } : null;
}

export async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label = "Operation"): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function runWithCircuitBreaker<T>(
  serviceName: string,
  fn: () => Promise<T>,
  fallback: () => Promise<T> | T,
  failureThreshold = 3,
  cooldownMs = 30_000
): Promise<{ data: T; degraded: boolean }> {
  const now = Date.now();
  const state = circuitBreakers.get(serviceName) || { failures: 0, openUntil: 0, halfOpen: false };

  if (state.openUntil > now && !state.halfOpen) {
    return { data: await fallback(), degraded: true };
  }

  try {
    const data = await fn();
    circuitBreakers.set(serviceName, { failures: 0, openUntil: 0, halfOpen: false });
    return { data, degraded: false };
  } catch (err) {
    const failures = state.failures + 1;
    const isOpen = failures >= failureThreshold;
    circuitBreakers.set(serviceName, {
      failures,
      openUntil: isOpen ? now + cooldownMs : 0,
      halfOpen: false,
    });
    logStructured("warn", "circuit_breaker_fallback", {
      serviceName,
      failures,
      circuitOpen: isOpen,
      error: err instanceof Error ? err.message : String(err),
    });
    return { data: await fallback(), degraded: true };
  }
}

export async function withServerCache<T>(
  key: string,
  ttlMs: number,
  compute: () => Promise<T> | T
): Promise<{ value: T; cached: boolean; backend: "redis" | "memory" }> {
  const now = Date.now();
  const redis = getRedisConfig();

  // Optional external Redis (Upstash REST) when configured via server env vars
  if (redis) {
    const { data, degraded } = await runWithCircuitBreaker(
      "upstash-redis",
      async () => {
        const res = await fetch(`${redis.url}/get/${encodeURIComponent(key)}`, {
          headers: { Authorization: `Bearer ${redis.token}` },
          signal: AbortSignal.timeout(1200),
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`Redis HTTP ${res.status}`);
        const json = (await res.json()) as { result?: string | null };
        if (json?.result) {
          cacheStats.hits++;
          return { hit: true as const, parsed: JSON.parse(json.result) as T };
        }
        return { hit: false as const, parsed: null };
      },
      () => ({ hit: false as const, parsed: null })
    );

    if (!degraded && data.hit && data.parsed !== null) {
      return { value: data.parsed, cached: true, backend: "redis" };
    }
  }

  const mem = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (mem && mem.expiresAt > now) {
    // Refresh LRU order
    memoryCache.delete(key);
    memoryCache.set(key, mem);
    cacheStats.hits++;
    return { value: mem.value, cached: true, backend: "memory" };
  }

  cacheStats.misses++;
  const fresh = await compute();

  if (memoryCache.size >= CACHE_MAX) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, { value: fresh, expiresAt: now + ttlMs });

  if (redis) {
    const ttlSec = Math.max(1, Math.round(ttlMs / 1000));
    fetch(`${redis.url}/set/${encodeURIComponent(key)}/${encodeURIComponent(JSON.stringify(fresh))}?EX=${ttlSec}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${redis.token}` },
      signal: AbortSignal.timeout(1200),
    }).catch(() => {});
  }

  return { value: fresh, cached: false, backend: redis ? "redis" : "memory" };
}

export function getClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  return realIp ? realIp.trim() : "127.0.0.1";
}

export function checkRateLimit(
  bucketKey: string,
  limit = 20,
  windowMs = 60_000
): { allowed: boolean; limit: number; remaining: number; resetAt: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const bucket = rateBuckets.get(bucketKey) || { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  const allowed = bucket.timestamps.length < limit;
  if (allowed) {
    bucket.timestamps.push(now);
  }
  rateBuckets.set(bucketKey, bucket);

  const oldest = bucket.timestamps[0] ?? now;
  return {
    allowed,
    limit,
    remaining: Math.max(0, limit - bucket.timestamps.length),
    resetAt: Math.ceil((oldest + windowMs) / 1000),
  };
}

export function readIdempotencyRecord(key: string | null): IdempotencyEntry | null {
  if (!key || key.length > 128) return null;
  const rec = idempotencyStore.get(key);
  if (!rec) return null;
  if (rec.expiresAt < Date.now()) {
    idempotencyStore.delete(key);
    return null;
  }
  return rec;
}

export function writeIdempotencyRecord(key: string | null, status: number, body: unknown, ttlMs = 600_000) {
  if (!key || key.length > 128) return;
  if (idempotencyStore.size > 500) {
    const first = idempotencyStore.keys().next().value;
    if (first) idempotencyStore.delete(first);
  }
  idempotencyStore.set(key, { status, body, expiresAt: Date.now() + ttlMs });
}

export type Role = "public" | "sales-admin";

export function authorizeAdminRequest(req: NextRequest): { authorized: boolean; role: Role } {
  const expected = process.env.INQUIRY_ADMIN_TOKEN?.trim();
  if (!expected) {
    return { authorized: false, role: "public" };
  }
  const auth = req.headers.get("authorization") || "";
  const cookieToken = req.cookies.get("rashi_admin_session")?.value || "";
  const candidate = auth.startsWith("Bearer ") ? auth.slice(7).trim() : cookieToken;
  if (!candidate) return { authorized: false, role: "public" };

  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { authorized: false, role: "public" };
  }
  return { authorized: true, role: "sales-admin" };
}

export function buildSecureCookieHeader(name: string, value: string, maxAgeSec = 86400): string {
  const secureFlag = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secureFlag}`;
}

export function recordApiLatency(route: string, durationMs: number, status: number) {
  const arr = latencySamples.get(route) || [];
  arr.push(Number(durationMs.toFixed(2)));
  if (arr.length > 300) arr.shift();
  latencySamples.set(route, arr);
  if (status >= 500) {
    routeErrors.set(route, (routeErrors.get(route) || 0) + 1);
  }
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

export function getOperationalTelemetry() {
  getRedisConfig();
  const routes: Record<string, { samples: number; p50Ms: number; p95Ms: number; p99Ms: number; errors5xx: number }> = {};
  latencySamples.forEach((samples, route) => {
    const sorted = [...samples].sort((a, b) => a - b);
    routes[route] = {
      samples: sorted.length,
      p50Ms: percentile(sorted, 50),
      p95Ms: percentile(sorted, 95),
      p99Ms: percentile(sorted, 99),
      errors5xx: routeErrors.get(route) || 0,
    };
  });

  const breakers: Record<string, { state: "closed" | "open"; failures: number }> = {};
  const now = Date.now();
  circuitBreakers.forEach((st, name) => {
    breakers[name] = { state: st.openUntil > now ? "open" : "closed", failures: st.failures };
  });

  return {
    cacheBackend: cacheStats.redisConfigured ? "upstash-redis" : "in-memory-lru",
    cacheHits: cacheStats.hits,
    cacheMisses: cacheStats.misses,
    circuitBreakers: breakers,
    routes,
  };
}

export function logStructured(level: "info" | "warn" | "error", event: string, meta: Record<string, unknown> = {}) {
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    ...meta,
  };
  if (level === "error") {
    console.error(JSON.stringify(payload));
  } else if (level === "warn") {
    console.warn(JSON.stringify(payload));
  } else {
    console.info(JSON.stringify(payload));
  }
}
