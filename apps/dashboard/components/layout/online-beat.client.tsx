"use client";

import { useEffect } from "react";

/**
 * Says "the dashboard is open" now and then, for the admin's live count of who
 * is online (ROADMAP.md F-215h). Only while the tab is on screen. Renders nothing.
 */
export function OnlineBeat({ everyMs }: { everyMs: number }) {
  useEffect(() => {
    let last = 0;
    const beat = () => {
      // A little early is fine: timers drift, and coming back to the tab beats at once.
      if (document.hidden || Date.now() - last < everyMs / 2) return;
      last = Date.now();
      void fetch("/api/online", { method: "POST", keepalive: true }).catch(() => undefined);
    };
    beat();
    const timer = setInterval(beat, everyMs);
    document.addEventListener("visibilitychange", beat);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", beat);
    };
  }, [everyMs]);
  return null;
}
