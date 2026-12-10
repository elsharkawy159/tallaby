import { Suspense } from "react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { parseStoreSeo } from "@workspace/lib/stores";
import { storeUrl } from "@workspace/lib/storefront";
import { findActiveCustomDomainForSubdomain } from "@workspace/lib/storefront/server";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { loadOrderLock } from "@/lib/auth/require-seller.server";
import { FormCardSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { loadStorePage } from "@/lib/stores/store-page.server";
import { SearchConsoleApp } from "../../apps/search-console.client";
import { searchConsoleUrls } from "../../apps/search-console.lib";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("trackingTools.searchConsole");
  return { title: t("title") };
}

/** Tracking tools › Google Search Console settings (ROADMAP.md F-120): the Search Console app's own steps. */
export default function SearchConsoleSettingsPage({ params }: { params: Promise<{ storeId: string }> }) {
  const t = useTranslations("trackingTools.searchConsole");
  return (
    <PageContainer narrow>
      <PageHeader title={t("title")} />
      <Suspense fallback={<FormCardSkeleton rows={3} />}>
        <SearchConsoleSettingsPageContent params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function SearchConsoleSettingsPageContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const store = await loadStorePage(storeId);
  const [customDomain, lock] = await Promise.all([
    findActiveCustomDomainForSubdomain(store.subdomain),
    loadOrderLock(store.sellerId),
  ]);

  return (
    <SearchConsoleApp
      storeId={store.id}
      initial={parseStoreSeo(store.seo).googleSiteVerification}
      urls={searchConsoleUrls(storeUrl(store.subdomain, customDomain))}
      published={store.siteStatus === "published"}
      readOnly={store.status !== "active"}
      needsTopUp={!lock.activated}
    />
  );
}
