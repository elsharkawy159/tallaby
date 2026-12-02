"use client";

import { useEffect } from "react";
import { DRAFT_WATCH_INTERVAL_MS } from "./use-draft-watch.client";

/**
 * Runs `check` (does the draft have newer changes from elsewhere?) at once, on
 * focus and every 30 seconds while the page is visible: the Code Editor and UI
 * Blocks. At once too, because coming back with the browser's buttons shows
 * the page as it was left.
 */
export function useDraftCheck(check: () => Promise<unknown>) {
  useEffect(() => {
    let running = false;
    const run = async () => {
      if (running || document.visibilityState !== "visible") return;
      running = true;
      try {
        await check();
      } finally {
        running = false;
      }
    };
    void run();
    const timer = setInterval(() => void run(), DRAFT_WATCH_INTERVAL_MS);
    const onFocus = () => void run();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [check]);
}
