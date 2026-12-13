"use client";

import { useEffect, useState } from "react";
import { RefreshCw, X } from "lucide-react";

const CURRENT_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || "";
const CHECK_INTERVAL_MS = 60_000;

export function UpdateNotice() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !CURRENT_VERSION) {
      return;
    }

    let cancelled = false;

    async function checkVersion() {
      try {
        const res = await fetch("/api/version", {
          cache: "no-store",
          headers: { "Cache-Control": "no-cache" },
        });
        if (!res.ok) return;
        const data = (await res.json()) as { version?: string };
        if (
          !cancelled &&
          data.version &&
          data.version !== CURRENT_VERSION
        ) {
          setUpdateAvailable(true);
        }
      } catch {
        // Stay silent when check fails
      }
    }

    const interval = window.setInterval(checkVersion, CHECK_INTERVAL_MS);

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void checkVersion();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  if (!updateAvailable || dismissed) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-xl border border-slate-200 bg-white/95 px-4 py-2.5 text-sm text-slate-800 shadow-lg backdrop-blur-md animate-fade-up"
    >
      <span className="h-2 w-2 rounded-full bg-[#C81E2B]" />
      <span className="font-medium">An update is available.</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#C81E2B] px-3 py-1 text-xs font-semibold text-white transition hover:bg-[#A61722] active:scale-[0.98]"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Refresh
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss update notice"
        className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
