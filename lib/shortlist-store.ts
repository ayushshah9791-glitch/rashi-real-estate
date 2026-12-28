"use client";

import { useCallback, useEffect, useState } from "react";
import { SHREE_TOWER_UNITS } from "@/lib/shreeTower3DData";

const SHORTLIST_KEY = "rashi_shortlisted_units_v1";
export const SHORTLIST_EVENT = "rashi:shortlist-changed";
export const COMPARE_OPEN_EVENT = "rashi:open-compare";

export function readShortlistedIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SHORTLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validSet = new Set(SHREE_TOWER_UNITS.map((u) => u.id));
    return parsed.filter((id): id is string => typeof id === "string" && validSet.has(id)).slice(0, 4);
  } catch {
    return [];
  }
}

export function writeShortlistedIds(ids: string[]) {
  if (typeof window === "undefined") return;
  const deduped = Array.from(new Set(ids)).slice(0, 4);
  try {
    window.localStorage.setItem(SHORTLIST_KEY, JSON.stringify(deduped));
    window.dispatchEvent(new CustomEvent(SHORTLIST_EVENT, { detail: { ids: deduped } }));
  } catch {
    // ignore storage quota errors
  }
}

export function toggleShortlistUnitId(unitId: string): string[] {
  const valid = SHREE_TOWER_UNITS.some((u) => u.id === unitId);
  if (!valid) return readShortlistedIds();
  const current = readShortlistedIds();
  const exists = current.includes(unitId);
  const next = exists
    ? current.filter((id) => id !== unitId)
    : [...current, unitId].slice(-4);
  writeShortlistedIds(next);
  return next;
}

export function useUnitShortlist() {
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => {
    setIds(readShortlistedIds());
    const sync = () => setIds(readShortlistedIds());
    window.addEventListener(SHORTLIST_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SHORTLIST_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const toggleUnit = useCallback((unitId: string) => {
    setIds(toggleShortlistUnitId(unitId));
  }, []);

  const clearAll = useCallback(() => {
    writeShortlistedIds([]);
    setIds([]);
  }, []);

  return { shortlistedIds: ids, toggleUnit, clearAll };
}
