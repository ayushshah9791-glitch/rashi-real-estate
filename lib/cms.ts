import { promises as fs } from "fs";
import os from "os";
import path from "path";
import {
  getLocalCacheEntry,
  invalidateServerCache,
  readRedisKey,
  setLocalCacheEntry,
  writeRedisKey,
} from "@/lib/server/ops";
import {
  getDefaultCmsState,
  mergeCmsState,
  type CmsState,
} from "@/lib/cms-shared";

export * from "@/lib/cms-shared";

const REDIS_CMS_KEY = "rashi:cms:v1";
const REDIS_CMS_PREV_KEY = "rashi:cms:prev:v1";
const DATA_DIR =
  process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "rashi-real-estate-data")
    : path.join(process.cwd(), "data");
const CMS_FILE = path.join(DATA_DIR, "cms-overrides.json");
const CMS_PREV_FILE = path.join(DATA_DIR, "cms-previous.json");

const CMS_LOCAL_MEM_KEY = "cms:state:v1";

export async function getCmsData(): Promise<CmsState> {
  const mem = getLocalCacheEntry<CmsState>(CMS_LOCAL_MEM_KEY);
  if (mem) return mem;

  const fromRedis = await readRedisKey<Partial<CmsState>>(REDIS_CMS_KEY);
  if (fromRedis) {
    const merged = mergeCmsState(fromRedis);
    setLocalCacheEntry(CMS_LOCAL_MEM_KEY, merged, 30_000);
    return merged;
  }

  try {
    const raw = await fs.readFile(CMS_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<CmsState>;
    const merged = mergeCmsState(parsed);
    setLocalCacheEntry(CMS_LOCAL_MEM_KEY, merged, 30_000);
    return merged;
  } catch {
    return getDefaultCmsState();
  }
}

export async function saveCmsData(
  incoming: Partial<CmsState>
): Promise<{ cms: CmsState; backend: "redis" | "file" | "memory" }> {
  const current = await getCmsData();
  const merged = mergeCmsState({
    ...current,
    ...incoming,
    brand: { ...current.brand, ...(incoming.brand || {}) },
    hero: { ...current.hero, ...(incoming.hero || {}) },
    shree_tower: { ...current.shree_tower, ...(incoming.shree_tower || {}) },
    floorAvailability: {
      "Block A": {
        ...current.floorAvailability["Block A"],
        ...(incoming.floorAvailability?.["Block A"] || {}),
      },
      "Block B": {
        ...current.floorAvailability["Block B"],
        ...(incoming.floorAvailability?.["Block B"] || {}),
      },
    },
    bookingConfig: { ...current.bookingConfig, ...(incoming.bookingConfig || {}) },
    pages: { ...current.pages, ...(incoming.pages || {}) },
    imageAlts: { ...current.imageAlts, ...(incoming.imageAlts || {}) },
    seo: { ...current.seo, ...(incoming.seo || {}) },
    version: current.version + 1,
    updatedAt: new Date().toISOString(),
  });

  const redisOk = await writeRedisKey(REDIS_CMS_KEY, merged);
  await writeRedisKey(REDIS_CMS_PREV_KEY, current);
  invalidateServerCache("cms:");
  invalidateServerCache("units:");
  invalidateServerCache("brochure:");

  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(CMS_PREV_FILE, JSON.stringify(current, null, 2), "utf8");
    await fs.writeFile(CMS_FILE, JSON.stringify(merged, null, 2), "utf8");
    return { cms: merged, backend: redisOk ? "redis" : "file" };
  } catch {
    return { cms: merged, backend: redisOk ? "redis" : "memory" };
  }
}

export async function getPreviousCmsData(): Promise<CmsState | null> {
  const fromRedis = await readRedisKey<Partial<CmsState>>(REDIS_CMS_PREV_KEY);
  if (fromRedis) return mergeCmsState(fromRedis);
  try {
    const raw = await fs.readFile(CMS_PREV_FILE, "utf8");
    return mergeCmsState(JSON.parse(raw) as Partial<CmsState>);
  } catch {
    return null;
  }
}

export async function rollbackCmsToPrevious(): Promise<{
  cms: CmsState;
  rolledBack: boolean;
  backend: "redis" | "file" | "memory";
}> {
  const prev = await getPreviousCmsData();
  const current = await getCmsData();
  if (!prev) {
    return { cms: current, rolledBack: false, backend: "memory" };
  }
  const restored = mergeCmsState({
    ...prev,
    version: current.version + 1,
    updatedAt: new Date().toISOString(),
  });
  const redisOk = await writeRedisKey(REDIS_CMS_KEY, restored);
  await writeRedisKey(REDIS_CMS_PREV_KEY, current);
  invalidateServerCache("cms:");
  invalidateServerCache("units:");
  invalidateServerCache("brochure:");
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(CMS_PREV_FILE, JSON.stringify(current, null, 2), "utf8");
    await fs.writeFile(CMS_FILE, JSON.stringify(restored, null, 2), "utf8");
    return { cms: restored, rolledBack: true, backend: redisOk ? "redis" : "file" };
  } catch {
    return { cms: restored, rolledBack: true, backend: redisOk ? "redis" : "memory" };
  }
}

export async function resetCmsData(): Promise<CmsState> {
  const current = await getCmsData();
  const base = getDefaultCmsState();
  base.version = current.version + 1;
  base.updatedAt = new Date().toISOString();
  await writeRedisKey(REDIS_CMS_PREV_KEY, current);
  await writeRedisKey(REDIS_CMS_KEY, base);
  invalidateServerCache("cms:");
  invalidateServerCache("units:");
  invalidateServerCache("brochure:");
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(CMS_PREV_FILE, JSON.stringify(current, null, 2), "utf8");
    await fs.writeFile(CMS_FILE, JSON.stringify(base, null, 2), "utf8");
  } catch {}
  return base;
}
