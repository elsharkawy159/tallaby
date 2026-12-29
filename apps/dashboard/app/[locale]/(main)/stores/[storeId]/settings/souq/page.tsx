import { Suspense } from "react";
import { SettingsTabSkeleton } from "../settings.skeleton";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { SOUQ_SELLER_PAGE_SIZE } from "@workspace/lib/souq";
import {
  getSouqExclusionTables,
  getSouqStoreEligibility,
  listSouqSellerProducts,
  type SouqExclusionTables,
} from "@workspace/lib/souq/seller/server";
import { Note, SectionCard } from "@/components/seller-ui";
import { loadStoreSettingsPage } from "@/lib/stores/store-page.server";
import { parseSouqSettingsQuery } from "./souq.dto";
import { SouqListingSettings } from "./souq.client";
import { SettingsHeader } from "../settings-header";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("storeSouq");
  return { title: t("title"), description: t("description") };
}

/**
 * Store settings › Tallaby Souq (docs/plans/souq-marketplace.md §8, D8; F-118f):
 * whether the store shows on souq.tallaby.com (same rules as the catalog) and a
 * "List on Tallaby Souq" switch per active product, listed by default. The URL
 * store only; a foreign or forged store is a 404. Until migration 0195 is
 * applied the page says the feature isn't available yet.
 */
export default function StoreSouqPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<{ q?: string | string[]; page?: string | string[] }>;
}) {
  return (
    <>
      <SettingsHeader page="souq" />
      <Suspense fallback={<SettingsTabSkeleton />}>
        <StoreSouqPageContent params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function StoreSouqPageContent({
  params,
  searchParams,
}: {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<{ q?: string | string[]; page?: string | string[] }>;
}) {
  const { store } = await loadStoreSettingsPage((await params).storeId, "store.settings");
  const t = await getTranslations("storeSouq");
  const tables: SouqExclusionTables = await getSouqExclusionTables().catch(() => ({ products: false, stores: false }));

  if (!tables.products) {
    return (
      <SectionCard aria-label={t("title")}>
        <Note tone="amber">{t("unavailable")}</Note>
      </SectionCard>
    );
  }

  const locale = (await getLocale()) === "en" ? "en" : "ar";
  const { q, page } = parseSouqSettingsQuery(await searchParams);
  const [eligibility, list] = await Promise.all([
    getSouqStoreEligibility({ sellerId: store.sellerId, storeId: store.id, tables }),
    listSouqSellerProducts({ sellerId: store.sellerId, storeId: store.id, locale, q, page, pageSize: SOUQ_SELLER_PAGE_SIZE }),
  ]);

  return (
    <SouqListingSettings
      storeId={store.id}
      readOnly={store.status !== "active"}
      eligibility={eligibility ?? "store_inactive"}
      q={q}
      page={page}
      pageSize={SOUQ_SELLER_PAGE_SIZE}
      total={list.total}
      counts={list.counts}
      items={list.items}
    />
  );
}
