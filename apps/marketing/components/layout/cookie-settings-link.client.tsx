"use client";

import { openCookieSettings } from "@/lib/tracking-consent.client";

/** "Cookie settings" for docs. and themes.tallaby.com, whose client messages don't hold the banner's strings. */
export function CookieSettingsLink({ label, className }: { label: string; className?: string }) {
  return (
    <button type="button" className={`cursor-pointer text-start ${className ?? ""}`} onClick={openCookieSettings}>
      {label}
    </button>
  );
}
