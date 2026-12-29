import { loadShellStaffOnly } from "@/components/layout/shell.server";
import { getSelectedSharedStore, getSharedStores } from "./memberships.server";
import { staffLandingPath } from "./staff-access.lib";

/**
 * Where Home sends a user with no seller account and stores shared with them
 * (F-09c): the first page their role may open in the selected shared store
 * (else the first one). Null for everyone else, sellers included, so a user
 * with no seller row and no membership keeps today's /signup redirect.
 */
export async function staffOnlyLandingHref(): Promise<string | null> {
  if (!(await loadShellStaffOnly())) return null;
  const [shared, selected] = await Promise.all([getSharedStores(), getSelectedSharedStore()]);
  const store = selected ?? shared.find((s) => s.status !== "archived") ?? shared[0];
  return store ? staffLandingPath(store.id, store.permissions) : null;
}
