"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { CmsState } from "@/lib/cms";

interface SiteDataContextValue {
  cms: CmsState;
  setCms: React.Dispatch<React.SetStateAction<CmsState>>;
  refreshCms: () => Promise<void>;
  isLivePreviewDraft: boolean;
}

const SiteDataContext = createContext<SiteDataContextValue | null>(null);

export function SiteDataProvider({
  initialCms,
  children,
}: {
  initialCms: CmsState;
  children: React.ReactNode;
}) {
  const [cms, setCms] = useState<CmsState>(initialCms);
  const [isLivePreviewDraft, setIsLivePreviewDraft] = useState(false);

  const refreshCms = useCallback(async () => {
    try {
      const res = await fetch("/api/superadmin/cms", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { ok?: boolean; cms?: CmsState };
      if (json?.ok && json.cms) {
        setCms(json.cms);
      }
    } catch {
      // Retain current snapshot cleanly on network hiccup
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || window.self === window.top) return;

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; cms?: CmsState } | null;
      if (data?.type === "RASHI_CMS_DRAFT_PREVIEW" && data.cms) {
        setCms(data.cms);
        setIsLivePreviewDraft(true);
      }
    };

    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "RASHI_PREVIEW_READY" }, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const value = useMemo<SiteDataContextValue>(
    () => ({ cms, setCms, refreshCms, isLivePreviewDraft }),
    [cms, refreshCms, isLivePreviewDraft]
  );

  return (
    <SiteDataContext.Provider value={value}>
      {children}
    </SiteDataContext.Provider>
  );
}

export function useSiteData(): SiteDataContextValue | null {
  return useContext(SiteDataContext);
}
