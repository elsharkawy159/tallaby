import { Suspense } from "react";
import { PageContainer } from "@/components/seller-ui";
import { StoreSiteStatusNote } from "@/components/stores/store-site-status-note";
import { loadStorePageFor } from "@/lib/stores/store-page.server";

type StoreParams = Promise<{ storeId: string }>;

/**
 * Store settings frame. The menu is the sidebar's settings panel and every page renders its own
 * header (settings-header.tsx), both F-191; the site status note streams in its own <Suspense> hole,
 * so the layout never blocks its pages (docs/plans/dashboard-performance.md B4). Not a guard: every
 * settings page loads the store itself (loadStorePage: a foreign, deleted or forged store is a 404).
 * A member of a shared store gets the frame (F-09d); each page checks its own permission or stays
 * owner only.
 */
export default function StoreSettingsLayout({ children, params }: { children: React.ReactNode; params: StoreParams }) {
  return (
    // The page's header stays first, above the note, so its title sits where every page's does.
    <PageContainer narrow className="[&>header]:order-first">
      <Suspense fallback={null}>
        <StoreStatusNote params={params} />
      </Suspense>
      {children}
    </PageContainer>
  );
}

async function StoreStatusNote({ params }: { params: StoreParams }) {
  const { store } = await loadStorePageFor((await params).storeId, "member");
  return <StoreSiteStatusNote siteStatus={store.siteStatus} className="text-[13px]" />;
}
