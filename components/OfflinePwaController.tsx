"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, CloudOff, RefreshCw, WifiOff } from "lucide-react";
import {
  flushOfflineOutbox,
  OUTBOX_CHANGE_EVENT,
  readOfflineOutbox,
} from "@/lib/offline-outbox";

export default function OfflinePwaController() {
  const [isOnline, setIsOnline] = useState(true);
  const [queuedCount, setQueuedCount] = useState(0);
  const [syncNotice, setSyncNotice] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;

    setIsOnline(navigator.onLine);
    setQueuedCount(readOfflineOutbox().length);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then(() => {
          // Background-warm RSC payloads after initial render so in-app <Link> clicks also work offline
          window.setTimeout(() => {
            if (!navigator.onLine) return;
            const rscRoutes = [
              "/",
              "/about",
              "/team",
              "/team/hajari-shah",
              "/team/subash-shah",
              "/team/rajesh-saha",
              "/shree-tower",
              "/projects",
              "/amenities",
              "/gallery",
              "/emi-calculator",
              "/blog",
              "/faqs",
              "/contact",
              "/schedule-site-visit",
              "/privacy-policy",
              "/privacy-rights",
              "/terms-and-conditions",
              "/cookies",
              "/rera-disclaimer",
            ];
            rscRoutes.forEach((route, i) => {
              window.setTimeout(() => {
                if (!navigator.onLine) return;
                fetch(route, { headers: { RSC: "1" }, credentials: "same-origin" }).catch(() => {});
              }, i * 110);
            });
          }, 1500);
        })
        .catch(() => {
          // Ignore registration error in restricted preview frames
        });
    }

    const syncNow = async () => {
      const q = readOfflineOutbox();
      setQueuedCount(q.length);
      if (q.length > 0 && navigator.onLine) {
        const res = await flushOfflineOutbox();
        setQueuedCount(res.remaining);
        if (res.synced > 0) {
          setSyncNotice(
            `Synced ${res.synced} queued visit request${res.synced > 1 ? "s" : ""}${
              res.referenceIds[0] ? ` (${res.referenceIds[0]})` : ""
            }`
          );
          window.setTimeout(() => setSyncNotice(""), 6500);
        }
      }
    };

    const handleOnline = () => {
      setIsOnline(true);
      syncNow();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    const handleOutboxChange = () => {
      setQueuedCount(readOfflineOutbox().length);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener(OUTBOX_CHANGE_EVENT, handleOutboxChange);
    syncNow();

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener(OUTBOX_CHANGE_EVENT, handleOutboxChange);
    };
  }, []);

  if (isOnline && queuedCount === 0 && !syncNotice) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 sm:bottom-6 sm:left-6 z-[140] max-w-[88vw] sm:max-w-[22rem]"
    >
      {!isOnline ? (
        <div className="rounded-full bg-[#111214] text-[#F6F3EC] border-[1px] border-[#D4BE98]/50 shadow-[0_12px_32px_rgba(0,0,0,0.45)] px-3.5 py-2 flex items-center gap-2 text-[0.75rem]">
          <WifiOff className="w-3.5 h-3.5 text-[#D4BE98] shrink-0" />
          <span className="truncate">
            Offline Ready · Floor Plans &amp; Shree AI active
            {queuedCount > 0 ? ` (${queuedCount} queued)` : ""}
          </span>
        </div>
      ) : queuedCount > 0 ? (
        <button
          type="button"
          onClick={() => flushOfflineOutbox()}
          className="rounded-full bg-[#111214] text-[#D4BE98] border-[1px] border-[#D4BE98]/50 shadow-[0_12px_32px_rgba(0,0,0,0.45)] py-[0.5em] px-[1em] flex items-center gap-2 text-[0.75rem] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span>Syncing {queuedCount} offline inquiry...</span>
        </button>
      ) : (
        <div className="rounded-full bg-[#16221C] text-[#D4BE98] border-[1px] border-[#D4BE98]/45 shadow-[0_12px_32px_rgba(0,0,0,0.45)] px-3.5 py-2 flex items-center gap-2 text-[0.75rem]">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{syncNotice}</span>
        </div>
      )}
      {!isOnline && queuedCount > 0 && (
        <p className="mt-1 ml-2 text-[0.6875rem] font-mono text-[#6E542B] bg-[#FAF8F5]/95 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 border-[1px] border-[#D4BE98]/40">
          <CloudOff className="w-3 h-3 shrink-0" />
          <span>Queued booking auto-sends on reconnect</span>
        </p>
      )}
    </div>
  );
}
