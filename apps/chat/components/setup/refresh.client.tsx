"use client";

import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";

/** Asks the server for the page again while something is going on. Not while the tab is hidden. */
export function Refresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === "visible" && router.refresh(), seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds]);
  return null;
}
