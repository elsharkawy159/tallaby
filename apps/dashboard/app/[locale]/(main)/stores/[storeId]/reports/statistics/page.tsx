import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { logServerError } from "@workspace/db/log";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { PageContainer, PageHeader } from "@/components/seller-ui";
import { loadStorePageFor } from "@/lib/stores/store-page.server";
import { parseStoreViewsRange, type StoreViewsReport } from "@/lib/analytics/store-views.lib";
import { getStoreViews, isStoreViewsConfigured } from "@/lib/analytics/store-views.server";
import { ChartSkeleton, ListCardSkeleton } from "@/app/[locale]/(main)/_components/home.skeletons";
import { StoreViews } from "@/app/[locale]/(main)/stores/[storeId]/analytics/analytics.client";

export const instant = true;

type StoreParams = Promise<{ storeId: string }>;

/**
 * Insights › Visits: views of the store's website from Tallaby's GA4 (PLAN.md SA-01; F-145d,
 * `/stores/<id>/analytics` redirects here).
 * The title is in the static shell; the store name and the report stream.
 */
export default function StoreVisitsPage({
  params,
  searchParams,
}: {
  params: StoreParams;
  searchParams: Promise<{ range?: string | string[] }>;
}) {
  const t = useTranslations("storeAnalytics");

  return (
    <PageContainer>
      <PageHeader
        className="sui-rise"
        title={t("title")}
        description={
          <Suspense fallback={<Skeleton className="mt-1.5 h-4 w-80 max-w-full" />}>
            <AnalyticsDescription params={params} />
          </Suspense>
        }
      />
      <Suspense
        fallback={
          <>
            <ChartSkeleton />
            <ListCardSkeleton />
          </>
        }
      >
        <StoreAnalyticsContent params={params} searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}

async function AnalyticsDescription({ params }: { params: StoreParams }) {
  const [store, t] = await Promise.all([params.then(async (p) => (await loadStorePageFor(p.storeId, "reports.view")).store), getTranslations("storeAnalytics")]);
  return t("description", { store: store.name });
}

async function StoreAnalyticsContent({
  params,
  searchParams,
}: {
  params: StoreParams;
  searchParams: Promise<{ range?: string | string[] }>;
}) {
  const [{ storeId }, query] = await Promise.all([params, searchParams]);
  const { store } = await loadStorePageFor(storeId, "reports.view");
  const range = parseStoreViewsRange(query.range);

  let report: StoreViewsReport | null = null;
  let state: "ready" | "notConfigured" | "error" = "ready";
  if (!isStoreViewsConfigured()) {
    state = "notConfigured";
  } else {
    try {
      report = await getStoreViews(store.sellerId, store.id, range);
    } catch (error) {
      logServerError("integration", "store views load failed", { storeId: store.id, range }, error);
      state = "error";
    }
  }

  return <StoreViews storeId={store.id} range={range} report={report} state={state} offline={store.siteStatus !== "published"} />;
}
