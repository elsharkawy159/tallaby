import { Suspense } from "react";
import { FormCardSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { notFound } from "next/navigation";
import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";
import { appPaths, getAppBySlug } from "@workspace/apps";
import { loadAppCenterPage } from "../../app-center.data";
import { APP_SETTINGS_SCREENS } from "../../_settings/settings-routes.data";
import { isMovedApp, movedAppHref } from "../../moved-apps.lib";
import { staffMayUseApp } from "../../app-staff.lib";

export const instant = true;

/**
 * Store › App Center › <app> › Settings (ROADMAP.md F-93). The registry's
 * `settingsRoute` picks the app's existing settings screen; an app with none
 * (not built yet, or install-only) goes back to its overview.
 */
export default function AppSettingsPage({ params }: { params: Promise<{ storeId: string; slug: string }> }) {
  return (
    <Suspense fallback={<FormCardSkeleton rows={3} />}>
      <AppSettingsPageContent params={params} />
    </Suspense>
  );
}

async function AppSettingsPageContent({ params }: { params: Promise<{ storeId: string; slug: string }> }) {
  const { storeId, slug } = await params;
  const manifest = getAppBySlug(slug);
  if (!manifest) notFound();
  const { store, state, readOnly, staff } = await loadAppCenterPage(storeId);
  // Owner-only and paid apps (payments, API keys, AI connections …) are a 404 for staff (F-09d, app-staff.lib.ts).
  if (staff && !staffMayUseApp(manifest)) notFound();
  const route = manifest.settingsRoute;
  if (!route) redirect({ href: appPaths.detail(store.id, manifest), locale: await getLocale() });
  if (isMovedApp(route)) redirect({ href: movedAppHref(store.id, route), locale: await getLocale() });

  return <div className="flex flex-col gap-5">{await APP_SETTINGS_SCREENS[route]({ store, manifest, state, readOnly, staff })}</div>;
}
