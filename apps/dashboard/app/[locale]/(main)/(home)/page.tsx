import { Suspense } from "react";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { AttentionData } from "../_components/attention.data";
import { HomeGreeting, HomeHeaderView, HomeSubtitle } from "../_components/home-header.data";
import { HomeKpisData, HomeLockedMetricsData, HomeMetricsData } from "../_components/home-kpis.data";
import { AffiliateCard, AffiliateCardSkeleton } from "../_components/affiliate-card";
import { CommunityCard } from "../_components/community-card";
import { CustomerJourneyData } from "../_components/customer-journey.data";
import { TrafficSourcesData } from "../_components/traffic-sources.data";
import { ChannelSelect, HomeRangeProvider, RangePending, RangeSelect } from "../_components/home-range.client";
import { parseHomeChannel, parseHomeRange, resolveHomeChannel } from "../_components/home.shared";
import { currentOrderLock } from "@/lib/auth/require-seller.server";
import { OrdersLockedNotice, StoreOfflineHomeCard } from "@/components/orders/orders-locked";
import { currentGraceNoticeStoreReady } from "@/lib/billing/grace-notice.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import {
  ChartSkeleton,
  HomeLayout,
  HomeLockedLayout,
  HomeOfflineLayout,
  HomeSkeleton,
  KpisSkeleton,
  MetricsSkeleton,
  ListCardSkeleton,
  TableCardSkeleton,
} from "../_components/home.skeletons";
import { RecentOrdersData } from "../_components/recent-orders.data";
import { SalesChartData } from "../_components/sales-chart.data";
import { StoreActivityData } from "../_components/store-activity.data";
import { DailyTrendsData } from "../_components/daily-trends.data";
import { SetupChecklistData } from "../_components/setup-checklist.data";
import { TopProductsData } from "../_components/top-products.data";
import { TrialBannerData } from "../_components/trial-banner.data";
import { UnansweredQuestionsData } from "../_components/unanswered-questions.data";
import { SignupPixelData } from "../_components/signup-pixel.data";
import { getHomeSellerId, getHomeSnapshot } from "../_components/home.queries";
import { isSetupDone, showSetupOnlyHome } from "../_components/setup-checklist.lib";
import { AiStoreData } from "../_components/ai-store.data";
import { SetupHomeData } from "../_components/setup-home.data";
import { PushOfferCard } from "../_components/push-offer.client";
import { getVapidPublicKey } from "@/lib/push/push-alerts.server";
import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";
import { staffOnlyLandingHref } from "@/lib/staff/staff-landing.server";

export const instant = true;

type SearchParams = { range?: string | string[]; channel?: string | string[]; welcome?: string | string[]; signup?: string | string[] };

/**
 * Seller home. The shell is the home skeleton; the lock, the stores and the
 * snapshot pick the layout below it, then each section streams in behind its
 * own Suspense boundary. The period (`?range=7|30|90`) only re-renders the
 * sections that depend on it.
 */
export default function VendorDashboardPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <VendorDashboardContent searchParams={searchParams} />
    </Suspense>
  );
}

async function VendorDashboardContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  // A user with only shared stores has no Home of their own (F-09c): their first shared store's page.
  const staffLanding = await staffOnlyLandingHref();
  if (staffLanding) redirect({ href: staffLanding, locale: await getLocale() });
  const lockPromise = currentOrderLock();
  const [{ range: rawRange, channel: rawChannel, welcome, signup }, { stores, selected }, orderLock, snapshot, graceStoreReady] = await Promise.all([
    searchParams,
    getSellerStores(),
    lockPromise,
    // Cached per request; the sections below read the same snapshot.
    getHomeSnapshot(),
    // The top-up notice waits for a published store with a product (owner, 2026-11-13).
    lockPromise.then(currentGraceNoticeStoreReady),
  ]);
  // The seller deleted their only store: My stores is where they restore it or start a new one (F-192).
  if (stores.length === 0) redirect({ href: "/stores", locale: await getLocale() });
  const range = parseHomeRange(rawRange);
  // A store channel must be one of the seller's own stores (never trust the URL); with none, the sidebar's active store.
  const channel = resolveHomeChannel(
    parseHomeChannel(rawChannel),
    stores.map((store) => store.id),
    selected?.id ?? null,
  );

  const setupOnly =
    snapshot !== null &&
    showSetupOnlyHome({ flags: snapshot.setup, storeId: snapshot.setupStoreId, hasRealOrders: snapshot.hasRealOrders });

  const title = (
    <Suspense fallback={<Skeleton className="h-8 w-48" />}>
      <HomeGreeting />
    </Suspense>
  );
  const subtitle = (
    <Suspense fallback={<Skeleton className="mt-2 h-4 w-64" />}>
      <HomeSubtitle channel={channel} />
    </Suspense>
  );

  // Every store offline (the trial's days ended with no top-up, docs/seller-top-up-rules.md §4): only the
  // reason and the top-up, ahead of the setup-only home too; no metric, list or setup section renders, so
  // none of their queries run (ROADMAP.md F-84j). No subtitle: its "almost ready" and "how your store is
  // doing" lines don't fit an offline store.
  if (orderLock.storeOffline) {
    return (
      <HomeOfflineLayout
        header={<HomeHeaderView title={title} subtitle={null} rangeControl={null} />}
        offline={<StoreOfflineHomeCard lock={orderLock} />}
      />
    );
  }

  const notices = (
    <>
      {/* Before any order, the top-up notice also waits for the whole home setup (owner, 2026-11-18): sellers left on seeing it too early. */}
      <OrdersLockedNotice
        lock={orderLock}
        storeReady={graceStoreReady && snapshot !== null && isSetupDone(snapshot.setup, snapshot.setupStoreId)}
      />
      {/* First visit after signup (`?welcome=1`): the Meta signup event (the welcome page and banner are gone, owner 2026-11-28). */}
      {welcome === "1" && signup && (
        <Suspense fallback={null}>
          <SignupPixelData signup={signup} />
        </Suspense>
      )}
      <Suspense fallback={null}>
        <TrialBannerData />
      </Suspense>
      {/* Phone alerts are offered from a card, never asked on first load: once there is a real order or setup is done (F-145a). */}
      {snapshot !== null && (snapshot.hasRealOrders || isSetupDone(snapshot.setup, snapshot.setupStoreId)) && (
        <PushOfferCard publicKey={getVapidPublicKey()} />
      )}
    </>
  );

  const header = (
    <HomeHeaderView
      title={title}
      subtitle={subtitle}
      rangeControl={
        <>
          <RangeSelect />
          {/* One store: nothing to pick between, so no stores dropdown. */}
          {stores.length > 1 && <ChannelSelect stores={stores.map(({ id, name }) => ({ id, name }))} />}
        </>
      }
    />
  );
  // New seller, setup open, no real order yet: the setup steps come first (ROADMAP.md F-86). The dismiss
  // cookie never hides the steps; it only hides the checklist card shown once they are done.
  const setup = (
    <>
      {notices}
      {setupOnly ? (
        <>
          <Suspense fallback={null}>
            <AiStoreData snapshot={snapshot} />
          </Suspense>
          <SetupHomeData snapshot={snapshot} />
        </>
      ) : (
        <Suspense fallback={null}>
          <SetupChecklistData />
        </Suspense>
      )}
    </>
  );
  const attention = (
    <Suspense fallback={<ListCardSkeleton />}>
      <AttentionData channel={channel} />
    </Suspense>
  );
  const sources = (
    <RangePending>
      <Suspense fallback={<ListCardSkeleton />}>
        <TrafficSourcesData range={range} channel={channel} />
      </Suspense>
    </RangePending>
  );
  const questions = (
    <Suspense fallback={<ListCardSkeleton rows={2} />}>
      <UnansweredQuestionsData />
    </Suspense>
  );

  const sellerId = await getHomeSellerId();
  const affiliate = sellerId && (
    <Suspense fallback={<AffiliateCardSkeleton />}>
      <AffiliateCard sellerId={sellerId} />
    </Suspense>
  );

  // Orders locked (not activated): the sales sections aren't rendered, so their queries never run; the strip shows only the order count (ROADMAP.md F-68, F-84).
  if (orderLock.ordersLocked) {
    return (
      <HomeRangeProvider range={range} channel={channel}>
        <HomeLockedLayout
          header={header}
          setup={setup}
          metrics={
            <RangePending>
              <Suspense fallback={<MetricsSkeleton />}>
                <HomeLockedMetricsData range={range} channel={channel} />
              </Suspense>
            </RangePending>
          }
          attention={attention}
          sources={sources}
          questions={questions}
          affiliate={affiliate}
          community={<CommunityCard />}
        />
      </HomeRangeProvider>
    );
  }

  return (
    <HomeRangeProvider range={range} channel={channel}>
      <HomeLayout
        header={header}
        setup={setup}
        kpis={
          <RangePending>
            <Suspense fallback={<KpisSkeleton />}>
              <HomeKpisData range={range} channel={channel} />
            </Suspense>
          </RangePending>
        }
        metrics={
          <RangePending>
            <Suspense fallback={<MetricsSkeleton items={5} />}>
              <HomeMetricsData range={range} channel={channel} />
            </Suspense>
          </RangePending>
        }
        activity={
          <RangePending>
            <Suspense fallback={<MetricsSkeleton />}>
              <StoreActivityData range={range} channel={channel} />
            </Suspense>
          </RangePending>
        }
        chart={
          <RangePending>
            <Suspense fallback={<ChartSkeleton />}>
              <SalesChartData range={range} channel={channel} />
            </Suspense>
          </RangePending>
        }
        trends={
          <RangePending>
            <Suspense fallback={<ChartSkeleton />}>
              <DailyTrendsData range={range} channel={channel} />
            </Suspense>
          </RangePending>
        }
        journey={
          <RangePending>
            <Suspense fallback={<ListCardSkeleton rows={3} />}>
              <CustomerJourneyData range={range} channel={channel} />
            </Suspense>
          </RangePending>
        }
        attention={attention}
        topProducts={
          <RangePending>
            <Suspense fallback={<ListCardSkeleton />}>
              <TopProductsData range={range} channel={channel} />
            </Suspense>
          </RangePending>
        }
        sources={sources}
        orders={
          <Suspense fallback={<TableCardSkeleton />}>
            <RecentOrdersData />
          </Suspense>
        }
        questions={questions}
        affiliate={affiliate}
        community={<CommunityCard />}
      />
    </HomeRangeProvider>
  );
}
