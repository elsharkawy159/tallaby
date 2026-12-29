import { getApp } from "@workspace/apps";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { appHomeHref, marketingToolsHref, trackingHref } from "./app-home.lib";

/** Refreshes a built-in feature's own page and the list that shows its state, after a save. */
export function revalidateAppHome(storeId: string, appId: string): void {
  const app = getApp(appId);
  const home = app && appHomeHref(storeId, app);
  if (!home) return;
  revalidateDashboardPath(home.split(/[?#]/)[0]!);
  for (const list of [marketingToolsHref(storeId), trackingHref(storeId)]) if (home.startsWith(`${list}/`)) revalidateDashboardPath(list);
}
