"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";

/**
 * Sections of the old /settings page and the store settings page each one moved to.
 * Not #contact: General has its own section with that id (the store's phone);
 * #support is the Contact page's (the phone Tallaby uses to reach the seller).
 */
const OLD_SETTINGS_ANCHORS: Record<string, string> = {
  policies: "policies",
  "push-alerts": "notifications",
  support: "contact",
};

/** An old `/settings#…` link lands on General (the /settings redirect keeps the hash): send it on. Render under <Suspense>. */
export function OldSettingsLinks() {
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    const page = OLD_SETTINGS_ANCHORS[window.location.hash.slice(1)];
    if (page) router.replace(`${pathname}/${page}`);
  }, [pathname, router]);
  return null;
}
