import path from "path";
import {
  getLocalCacheEntry,
  invalidateServerCache,
  readRedisKey,
  setLocalCacheEntry,
  writeRedisKey,
} from "@/lib/server/ops";
import {
  getDataDir,
  hasRedisConfigured,
  readJsonFileStrict,
  readRedisKeyStrict,
  runWithFileLock,
  writeJsonFileAtomic,
} from "@/lib/server/redis";
import {
  getDefaultCmsState,
  mergeCmsState,
  type CmsState,
} from "@/lib/cms-shared";

export * from "@/lib/cms-shared";

const REDIS_CMS_KEY = "rashi:cms:v1";
const REDIS_CMS_PREV_KEY = "rashi:cms:prev:v1";
const DATA_DIR = getDataDir();
const CMS_FILE = path.join(DATA_DIR, "cms-overrides.json");
const CMS_PREV_FILE = path.join(DATA_DIR, "cms-previous.json");

const CMS_LOCAL_MEM_KEY = "cms:state:v1";

export async function getCmsData(options?: { bypassL1Cache?: boolean }): Promise<CmsState> {
  if (!options?.bypassL1Cache) {
    const mem = getLocalCacheEntry<CmsState>(CMS_LOCAL_MEM_KEY);
    if (mem) return mem;
  }

  const redisRes = await readRedisKeyStrict<Partial<CmsState>>(REDIS_CMS_KEY);
  if (hasRedisConfigured() && !redisRes.ok) {
    if (options?.bypassL1Cache) {
      throw new Error("Unable to read live CMS state from Redis.");
    }
    const memFallback = getLocalCacheEntry<CmsState>(CMS_LOCAL_MEM_KEY);
    if (memFallback) return memFallback;
  }
  if (redisRes.found && redisRes.data) {
    const merged = mergeCmsState(redisRes.data);
    setLocalCacheEntry(CMS_LOCAL_MEM_KEY, merged, 30_000);
    return merged;
  }

  const fileRes = await readJsonFileStrict<Partial<CmsState> | null>(CMS_FILE, null);
  if (fileRes.error || !fileRes.data) {
    return getDefaultCmsState();
  }
  const merged = mergeCmsState(fileRes.data);
  setLocalCacheEntry(CMS_LOCAL_MEM_KEY, merged, 30_000);
  return merged;
}

export async function saveCmsData(
  incoming: Partial<CmsState>
): Promise<{ cms: CmsState; backend: "redis" | "file" | "memory" }> {
  return runWithFileLock("cms-store", async () => {
    const current = await getCmsData({ bypassL1Cache: true });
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
      emiConfig: { ...current.emiConfig, ...(incoming.emiConfig || {}) },
      reraConfig: { ...current.reraConfig, ...(incoming.reraConfig || {}) },
      legalExtra: { ...current.legalExtra, ...(incoming.legalExtra || {}) },
      teamConfig: { ...current.teamConfig, ...(incoming.teamConfig || {}) },
      featureVisibility: {
        ...current.featureVisibility,
        ...(incoming.featureVisibility || {}),
      },
      procedural3D: { ...current.procedural3D, ...(incoming.procedural3D || {}) },
      automationTemplates: {
        ...current.automationTemplates,
        ...(incoming.automationTemplates || {}),
      },
      version: current.version + 1,
      updatedAt: new Date().toISOString(),
    });

    const [redisOk, prevRedisOk, prevFileOk, fileOk] = await Promise.all([
      writeRedisKey(REDIS_CMS_KEY, merged),
      writeRedisKey(REDIS_CMS_PREV_KEY, current),
      writeJsonFileAtomic(CMS_PREV_FILE, current),
      writeJsonFileAtomic(CMS_FILE, merged),
    ]);
    void prevRedisOk;
    void prevFileOk;

    if (hasRedisConfigured() && !redisOk) {
      throw new Error("Failed to persist CMS changes to Redis.");
    }
    if (!hasRedisConfigured() && !fileOk) {
      throw new Error("Failed to persist CMS changes to local file store.");
    }

    invalidateServerCache("cms:");
    invalidateServerCache("units:");
    invalidateServerCache("brochure:");

    return { cms: merged, backend: redisOk ? "redis" : fileOk ? "file" : "memory" };
  });
}

export async function getPreviousCmsData(): Promise<CmsState | null> {
  const fromRedis = await readRedisKey<Partial<CmsState>>(REDIS_CMS_PREV_KEY);
  if (fromRedis) return mergeCmsState(fromRedis);
  const res = await readJsonFileStrict<Partial<CmsState> | null>(CMS_PREV_FILE, null);
  return res.error || !res.data ? null : mergeCmsState(res.data);
}

export async function rollbackCmsToPrevious(): Promise<{
  cms: CmsState;
  rolledBack: boolean;
  backend: "redis" | "file" | "memory";
}> {
  return runWithFileLock("cms-store", async () => {
    const prev = await getPreviousCmsData();
    const current = await getCmsData({ bypassL1Cache: true });
    if (!prev) {
      return { cms: current, rolledBack: false, backend: "memory" };
    }
    const restored = mergeCmsState({
      ...prev,
      version: current.version + 1,
      updatedAt: new Date().toISOString(),
    });
    const [redisOk, , fileOk] = await Promise.all([
      writeRedisKey(REDIS_CMS_KEY, restored),
      writeRedisKey(REDIS_CMS_PREV_KEY, current),
      writeJsonFileAtomic(CMS_FILE, restored),
      writeJsonFileAtomic(CMS_PREV_FILE, current),
    ]);
    if (hasRedisConfigured() && !redisOk) {
      throw new Error("Failed to persist rollback to Redis.");
    }
    if (!hasRedisConfigured() && !fileOk) {
      throw new Error("Failed to persist rollback locally.");
    }
    invalidateServerCache("cms:");
    invalidateServerCache("units:");
    invalidateServerCache("brochure:");
    return { cms: restored, rolledBack: true, backend: redisOk ? "redis" : fileOk ? "file" : "memory" };
  });
}

export async function resetCmsData(): Promise<CmsState> {
  return runWithFileLock("cms-store", async () => {
    const current = await getCmsData({ bypassL1Cache: true });
    const base = getDefaultCmsState();
    base.version = current.version + 1;
    base.updatedAt = new Date().toISOString();
    const [redisOk, , fileOk] = await Promise.all([
      writeRedisKey(REDIS_CMS_KEY, base),
      writeRedisKey(REDIS_CMS_PREV_KEY, current),
      writeJsonFileAtomic(CMS_FILE, base),
      writeJsonFileAtomic(CMS_PREV_FILE, current),
    ]);
    if (hasRedisConfigured() && !redisOk) {
      throw new Error("Failed to reset CMS in Redis.");
    }
    if (!hasRedisConfigured() && !fileOk) {
      throw new Error("Failed to reset CMS locally.");
    }
    invalidateServerCache("cms:");
    invalidateServerCache("units:");
    invalidateServerCache("brochure:");
    return base;
  });
}
