"use client";

import { useEffect } from "react";

/**
 * Registers public/sw.js on every page (root layout), so the dashboard is an
 * installable app with an offline page (PWABuilder / Android TWA). Same script,
 * scope and options as the push alerts registration (settings/notifications/
 * push-alerts.client.tsx), so both share one registration.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => undefined);
  }, []);
  return null;
}
