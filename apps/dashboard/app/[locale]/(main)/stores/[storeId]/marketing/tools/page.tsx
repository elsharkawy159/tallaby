import { Suspense } from "react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { listStoreAppInstalls } from "@workspace/lib/billing/apps";
import { DOWNSELL_APP } from "@workspace/lib/downsell";
import { SIZE_CHART_APP } from "@workspace/lib/size-charts/server";
import { COUNTDOWN_BAR_APP } from "@workspace/lib/stores/countdown-bar";
import { parseStoreOfferSwitches } from "@workspace/lib/stores/offer-switches";
import { parseStoreSalesPopup } from "@workspace/lib/stores/sales-popup";
import { getStoreShipping } from "@workspace/lib/stores/server";
import { TRUST_BADGES_APP } from "@workspace/lib/stores/trust-badges";
import { CardGridSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { loadStorePageFor } from "@/lib/stores/store-page.server";
import { MarketingTools } from "./marketing-tools.client";
import { marketingToolCards } from "./marketing-tools.lib";

export const instant = true;

type Params = Promise<{ storeId: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("marketingTools");
  return { title: t("title") };
}

/** Marketing › Marketing tools (F-193). The title is in the static shell; the cards stream. */
export default function MarketingToolsPage({ params }: { params: Params }) {
  const t = useTranslations("marketingTools");
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<CardGridSkeleton cards={11} />}>
        <MarketingToolsContent params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function MarketingToolsContent({ params }: { params: Params }) {
  // The session seller's store, or a shared one for marketing.view (F-09d), or a 404 (rule 5); the reads below filter by its owner and id.
  const { actor, store } = await loadStorePageFor((await params).storeId, "marketing.view");
  const [installs, shipping] = await Promise.all([listStoreAppInstalls(store.sellerId, store.id), getStoreShipping(store.sellerId, store.id)]);
  const installed = (appKey: string) => installs.some((install) => install.appKey === appKey);
  const tools = marketingToolCards(store.id, {
    crossSell: store.crossSellEnabled,
    downsell: installed(DOWNSELL_APP),
    ...parseStoreOfferSwitches(store.settings),
    // For the whole store, or in one of its delivery areas.
    freeDelivery: Boolean(shipping && (shipping.settings.freeShippingOver !== null || shipping.zones.some((zone) => zone.enabled && zone.freeOver !== null))),
    salesPopup: parseStoreSalesPopup(store.settings).enabled,
    countdownBar: installed(COUNTDOWN_BAR_APP),
    trustBadges: installed(TRUST_BADGES_APP),
    sizeChart: installed(SIZE_CHART_APP),
  });
  return <MarketingTools storeId={store.id} tools={tools} readOnly={store.status !== "active" || !actor.permissions.includes("marketing.edit")} />;
}
