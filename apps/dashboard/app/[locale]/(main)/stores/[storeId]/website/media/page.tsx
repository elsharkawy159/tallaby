import { AccessProvider } from "@/lib/auth/can.client";
import { Suspense } from "react";
import { CardGridSkeleton, PageHeaderSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { storeBuilderEnabled } from "@/components/dashboard/sidebar.config";
import { MediaAdapterProvider } from "@/components/media/media-adapter.client";
import { PageContainer } from "@/components/seller-ui";
import { loadStorePageFor } from "@/lib/stores/store-page.server";
import { SiteOfflineNote } from "../_components/site-offline-note";
import { loadMediaLibrary } from "./media.data";
import { MediaManager } from "./media-manager.client";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("mediaLibrary");
  return { title: t("title") };
}

/**
 * Media library of one store (PLAN.md P4-09): this store's images plus the
 * seller's shared ones. The store id is checked by loadStorePage (404 for a
 * foreign store); every action checks it again. The picker and the editor's
 * panel keep the shared `MediaLibrary` from @workspace/store-editor.
 */
export default function StoreMediaPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <PageContainer>
      <Suspense fallback={<><PageHeaderSkeleton /><CardGridSkeleton /></>}>
        <StoreMediaPageContent params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function StoreMediaPageContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  // Staff of a shared store need media.view (website and products roles, F-09d).
  const { actor, store } = await loadStorePageFor(storeId, "media.view");
  if (!storeBuilderEnabled(store.sellerId)) notFound();
  const library = await loadMediaLibrary(store.sellerId, store.id);
  if (!library) notFound();

  return (
    <AccessProvider permissions={actor.permissions}>
    <MediaAdapterProvider storeId={store.id}>
      <MediaManager initial={library} readOnly={store.status !== "active"}>
        <SiteOfflineNote storeId={store.id} siteStatus={store.siteStatus} />
      </MediaManager>
    </MediaAdapterProvider>
    </AccessProvider>
  );
}
