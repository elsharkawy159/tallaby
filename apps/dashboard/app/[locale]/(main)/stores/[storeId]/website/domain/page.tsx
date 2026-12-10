import { Suspense } from "react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { FormCardSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { loadStorePage } from "@/lib/stores/store-page.server";
import { SiteOfflineNote } from "../_components/site-offline-note";
import { loadDomainTab } from "./domain.data";
import { DomainTab } from "./domain-tab.client";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sellerWebsite.domain");
  return { title: t("title") };
}

/**
 * Website › Domain (PLAN.md §7.3, P4-14): the store's Tallaby address
 * (subdomain), its own custom domain and how to buy one. SEO and the sitemap
 * live on Website › SEO since 2026-11-09 (owner).
 */
export default function StoreDomainPage({ params }: { params: Promise<{ storeId: string }> }) {
  const tw = useTranslations("sellerWebsite.domain");
  return (
    <PageContainer narrow>
      <PageHeader className="sui-rise" title={tw("title")} description={tw("description")} />
      <Suspense fallback={<FormCardSkeleton rows={3} />}>
        <StoreDomainContent params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function StoreDomainContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const store = await loadStorePage(storeId);
  const domainData = await loadDomainTab(store);
  const readOnly = store.status !== "active";

  return (
    <>
      <SiteOfflineNote storeId={store.id} siteStatus={store.siteStatus} />
      <DomainTab store={{ id: store.id, subdomain: store.subdomain, isPrimary: store.isPrimary, readOnly }} {...domainData} />
    </>
  );
}
