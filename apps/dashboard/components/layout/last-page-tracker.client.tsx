"use client";

import { useEffect } from "react";
import { usePathname } from "@/i18n/navigation";
import { LAST_PAGE_STORAGE_KEY, isReturnablePage } from "@/lib/wallet/top-up-return.lib";

/**
 * Keeps the last dashboard page opened before the wallet (path and query, no
 * locale) in sessionStorage, so a finished top-up can offer "Back to where you
 * were" (ROADMAP.md F-145g, lib/wallet/top-up-return.lib.ts). Renders nothing.
 * Navigation only; the return page checks the path again before using it.
 */
export function LastPageTracker() {
  const pathname = usePathname();
  useEffect(() => {
    const path = `${pathname}${window.location.search}`;
    if (!isReturnablePage(path)) return;
    try {
      window.sessionStorage.setItem(LAST_PAGE_STORAGE_KEY, path);
    } catch {
      // Private mode or blocked storage: the return page offers the next step instead.
    }
  }, [pathname]);
  return null;
}
