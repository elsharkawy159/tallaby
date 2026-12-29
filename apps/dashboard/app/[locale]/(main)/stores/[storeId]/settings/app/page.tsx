import { Suspense } from "react";
import { SettingsTabSkeleton } from "../settings.skeleton";
import { appShortName, parseStoreApp } from "@workspace/lib/stores/app";
import { storeUrl } from "@workspace/lib/storefront";
import { loadStoreSettingsPage } from "@/lib/stores/store-page.server";
import { StoreAppSettings } from "./app.client";
import { SettingsHeader } from "../settings-header";

export const instant = true;

/** Store settings › App (ROADMAP.md F-36): the store website as an installable app. */
export default function StoreAppPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <>
      <SettingsHeader page="storeApp" />
      <Suspense fallback={<SettingsTabSkeleton />}>
        <StoreAppPageContent params={params} />
      </Suspense>
    </>
  );
}

async function StoreAppPageContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const { store } = await loadStoreSettingsPage(storeId, "store.settings");

  return (
    <StoreAppSettings
      storeId={store.id}
      name={store.name}
      shortName={appShortName(store.name)}
      icon={store.faviconUrl || store.logoUrl || null}
      usesLogo={!store.faviconUrl && Boolean(store.logoUrl)}
      siteUrl={storeUrl(store.subdomain, null)}
      initial={parseStoreApp(store.settings)}
      readOnly={store.status !== "active"}
    />
  );
}
