import type { LucideIcon } from "lucide-react";
import type { StaffPermission } from "@workspace/lib/staff";
import { resolveSidebar, SIDEBAR_CONFIG, type NavEntry } from "@/components/dashboard/sidebar.config";
import type { NavKey } from "@/components/layout/dashboard-routes.lib";

export type StaffAreaLink = { key: NavKey; href: string; icon?: LucideIcon };

/**
 * The areas of a shared store a staff member's role opens, for the store's
 * "Your access" page: the same entries their sidebar shows (resolveSidebar
 * with the role's permissions), one per menu section, pointing at its first
 * page. Presentation only; every page checks its own permission.
 */
export function staffAreaLinks(
  storeId: string,
  permissions: readonly StaffPermission[],
  storeBuilder: boolean,
  config: NavEntry[] = SIDEBAR_CONFIG,
): StaffAreaLink[] {
  const out: StaffAreaLink[] = [];
  for (const entry of resolveSidebar(config, { storeId, features: { storeBuilder }, staff: { permissions } })) {
    if (entry.kind === "divider") continue;
    if (entry.kind === "link") {
      // This page itself is the sidebar's first link.
      if (entry.key !== "sharedStore" && !entry.disabled) out.push({ key: entry.key, href: entry.href, icon: entry.icon });
      continue;
    }
    if (entry.href) out.push({ key: entry.key, href: entry.href, icon: entry.icon });
  }
  return out;
}
