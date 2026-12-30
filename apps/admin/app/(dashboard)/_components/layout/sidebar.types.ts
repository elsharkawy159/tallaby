import type { TodoCounts } from "@workspace/lib/admin";
import type { AdminRole } from "@/lib/auth/middleware-types";

/** The signed-in admin, shown in the sidebar footer. */
export interface SidebarUser {
  name: string;
  email: string;
}

export interface SidebarProps {
  /** Work waiting on the team: the only thing a badge counts. */
  counts: TodoCounts;
  user: SidebarUser;
  /** Some groups are only for some roles. */
  role: AdminRole;
}

export const SIDEBAR_COUNT_BADGE_CLASS =
  "ml-2 shrink-0 tabular-nums text-xs px-1.5 py-0 h-4 min-w-4 font-normal leading-none";
