"use client";

import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";

/** Every 4 s for about a minute. */
const EVERY_MS = 4_000;
const TIMES = 15;

/**
 * While a top-up is still "processing" on the return page, re-reads the page
 * a few times so the credit shows up on its own when the provider's callback
 * (or the server's check with Paymob) lands. Reads only; the server decides
 * the status. Stops after about a minute; the Refresh button stays.
 */
export function TopUpAutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    let count = 0;
    const timer = window.setInterval(() => {
      count += 1;
      if (count > TIMES || document.visibilityState !== "visible") {
        if (count > TIMES) window.clearInterval(timer);
        return;
      }
      router.refresh();
    }, EVERY_MS);
    return () => window.clearInterval(timer);
  }, [router]);
  return null;
}
