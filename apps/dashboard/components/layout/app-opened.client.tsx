"use client";

import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";
import { isAndroidApp } from "@/lib/app/installed-app.client";
import { recordAppOpened } from "./app-opened.server";

/** Once per app window: sessionStorage lives as long as it does. */
const SENT_KEY = "tallaby:app-opened-sent";

/**
 * Tells the server the seller opened the dashboard in the Android app (F-141),
 * once per session, so the home's "Get the app" card goes away. Renders nothing.
 */
export function AppOpenedTracker() {
  const router = useRouter();

  useEffect(() => {
    if (!isAndroidApp()) return;
    try {
      if (window.sessionStorage.getItem(SENT_KEY) === "1") return;
      window.sessionStorage.setItem(SENT_KEY, "1");
    } catch {
      // Private mode: the server write is a no-op once the mark is set.
    }
    recordAppOpened()
      .then(({ changed }) => {
        if (changed) router.refresh();
      })
      .catch(() => {
        // Best effort: the next app load tries again.
        try {
          window.sessionStorage.removeItem(SENT_KEY);
        } catch {
          // Private mode: nothing was stored.
        }
      });
  }, [router]);

  return null;
}
