import { Suspense } from "react";
import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";
import { APPS, appPaths, getApp } from "@workspace/apps";
import { getStoreApp } from "@workspace/lib/integrations";
import { storeHostname } from "@workspace/lib/storefront";
import { PageContainer } from "@/components/seller-ui";
import { CardGridSkeleton, PageHeaderSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { AppCenter } from "./app-center.client";
import { loadAppCenterPage } from "./app-center.data";
import { appState, isAppCenterListed } from "./app-center.lib";
import { staffMayUseApp } from "./app-staff.lib";

export const instant = true;

/**
 * Store › App Center (ROADMAP.md F-93): every app and integration from the
 * registry, with this store's install state. Per store (rule 5): the state
 * comes from this store's rows only and is never cached (rule 8).
 */
export default function StoreAppCenterPage({ params, searchParams }: Props) {
  return (
    <PageContainer>
      <Suspense
        fallback={
          <>
            <PageHeaderSkeleton />
            <CardGridSkeleton />
          </>
        }
      >
        <StoreAppCenterContent params={params} searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

type Props = {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function StoreAppCenterContent({ params, searchParams }: Props) {
  const [{ storeId }, query] = await Promise.all([params, searchParams]);
  const { store, state, readOnly, staff } = await loadAppCenterPage(storeId);
  // Old Google OAuth round-trips came back to the Apps page (`?google=…`); the toast now lives on Google Sheets › Settings.
  const google = typeof query.google === "string" ? query.google : null;
  if (google) redirect({ href: `${appPaths.settings(store.id, getApp("google_sheets")!)}?google=${encodeURIComponent(google)}`, locale: await getLocale() });
  // A staff member (manager, F-09d) sees only the apps they may set up: no owner-only or paid ones.
  const items = APPS.filter((manifest) => isAppCenterListed(manifest, state) && (!staff || staffMayUseApp(manifest))).map((manifest) => ({ id: manifest.id, state: appState(getStoreApp(manifest.id)!, state) }));

  return (
    <AppCenter
      storeId={store.id}
      store={{ name: store.name, logoUrl: store.logoUrl, hostname: storeHostname(store.subdomain), siteStatus: store.siteStatus }}
      items={items}
      readOnly={readOnly}
    />
  );
}
