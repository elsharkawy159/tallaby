import { notFound } from "next/navigation";
import type { AppManifest } from "@workspace/apps";
import { loadAppCenterPage } from "../app-center.data";
import { staffMayUseApp } from "../app-staff.lib";
import { APP_SETTINGS_SCREENS, hasSettingsScreen } from "./settings-routes.data";

/**
 * One app's settings screen, wherever it is shown: the App Center, Marketing
 * tools, Tracking & pixels or Store settings (F-93, F-193). The store is the
 * session seller's, or one shared with a manager; an owner-only or paid app is
 * a 404 for staff (F-09d, app-staff.lib.ts).
 */
export async function AppScreen({ storeId, manifest }: { storeId: string; manifest: AppManifest }) {
  const { store, state, readOnly, staff } = await loadAppCenterPage(storeId);
  if (staff && !staffMayUseApp(manifest)) notFound();
  const route = manifest.settingsRoute;
  if (!route || !hasSettingsScreen(route)) notFound();
  return <div className="flex flex-col gap-5">{await APP_SETTINGS_SCREENS[route]({ store, manifest, state, readOnly, staff })}</div>;
}
