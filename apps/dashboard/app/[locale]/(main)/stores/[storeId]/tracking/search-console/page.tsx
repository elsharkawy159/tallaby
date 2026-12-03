import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { parseStoreSeo } from "@workspace/lib/stores";
import { storeUrl } from "@workspace/lib/storefront";
import { findActiveCustomDomainForSubdomain } from "@workspace/lib/storefront/server";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { loadOrderLock } from "@/lib/auth/require-seller.server";
import { loadStorePage } from "@/lib/stores/store-page.server";
import { SearchConsoleApp } from "../../apps/search-console.client";
import { searchConsoleUrls } from "../../apps/search-console.lib";

// TODO: Cache Components adoption. Refactor this route so this opt-out can be removed.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("trackingTools.searchConsole");
  return { title: t("title") };
}

/** Tracking tools › Google Search Console settings (ROADMAP.md F-120): the Search Console app's own steps. */
export default async function SearchConsoleSettingsPage({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const store = await loadStorePage(storeId);
  const [t, customDomain, lock] = await Promise.all([
    getTranslations("trackingTools.searchConsole"),
    findActiveCustomDomainForSubdomain(store.subdomain),
    loadOrderLock(store.sellerId),
  ]);

  return (
    <PageContainer narrow>
      <PageHeader title={t("title")} />
      <SearchConsoleApp
        storeId={store.id}
        initial={parseStoreSeo(store.seo).googleSiteVerification}
        urls={searchConsoleUrls(storeUrl(store.subdomain, customDomain))}
        published={store.siteStatus === "published"}
        readOnly={store.status !== "active"}
        needsTopUp={!lock.activated}
      />
    </PageContainer>
  );
}
