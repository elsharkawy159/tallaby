"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";

/** Sections of the old /settings page and the store settings page each one moved to. */
const OLD_SETTINGS_ANCHORS: Record<string, string> = { "push-alerts": "notifications" };

/**
 * General's `#section` links, rendered after its form in the same <Suspense>. The form streams in after
 * the browser has looked for the section, so scroll to it here. An old `/settings#…` link of a section
 * that is a page now (the /settings redirect keeps the hash) is sent on.
 */
export function OldSettingsLinks() {
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    const section = window.location.hash.slice(1);
    const page = OLD_SETTINGS_ANCHORS[section];
    if (page) router.replace(`${pathname}/${page}`);
    else if (section) document.getElementById(section)?.scrollIntoView();
  }, [pathname, router]);
  return null;
}
