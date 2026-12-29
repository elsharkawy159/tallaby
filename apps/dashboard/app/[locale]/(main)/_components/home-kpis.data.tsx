import { Suspense } from "react";
import { Banknote, Coins, Eye, Percent, Receipt, ShoppingBag, Star, UserPlus, Wallet } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { formatNumber, moneyUnitMarked } from "@/lib/i18n/format";
import { MoneyLines, MoneyText } from "@/components/money";
import { KpiCard, KpiGrid, StatItem, StatStrip } from "@/components/seller-ui";
import {
  getHomeChannelStores,
  getHomeSnapshot,
  getHomeTrafficFor,
  getNetProfit,
  getNewCustomers,
  getOrdersCount,
  getSalesOverview,
  getStoreFunnel,
} from "./home.queries";
import type { HomeChannel, HomeRange } from "./home.shared";
import { StarRating, percentChange } from "./home-ui";
import { walletKpiState } from "./wallet-kpi.lib";
import { homeAccountHref } from "./home-links.server";
import { FIVE_ITEM_STRIP, KpiCardsSkeleton } from "./home.skeletons";
import { storePageHref } from "@/lib/navigation/storeless-routes.lib";

/** Sales, orders, store-website visits and conversion for the period, each linking to its page. */
export async function HomeKpisData({ range, channel = "all" }: { range: HomeRange; channel?: HomeChannel }) {
  const [sales, t, locale, ordersHref, reportsHref] = await Promise.all([
    getSalesOverview(range, channel),
    getTranslations("home.kpis"),
    getLocale(),
    // The orders behind the number: the home's store (F-145d: under that store).
    homeAccountHref("/orders", channel),
    // The sales behind the number: that store's Insights › Reports (Account statements was merged into it, 2026-12-14).
    homeAccountHref("/reports", channel),
  ]);

  const num = (value: number) => formatNumber(value, locale, { maximumFractionDigits: 0 });
  const hasSales = sales.orders > 0 || sales.previousOrders > 0;

  return (
    <KpiGrid>
      <KpiCard
        href={reportsHref}
        label={t("sales")}
        icon={Banknote}
        value={num(sales.revenue)}
        unit={<MoneyText locale={locale}>{moneyUnitMarked(locale, { currency: sales.currency })}</MoneyText>}
        also={sales.otherTotals.length > 0 && <MoneyLines totals={sales.otherTotals} locale={locale} />}
        footer={hasSales ? t("vsPrevious") : t("noSales")}
        delta={hasSales ? percentChange(sales.revenue, sales.previousRevenue) : null}
      />
      <KpiCard
        href={ordersHref}
        label={t("orders")}
        icon={ShoppingBag}
        value={num(sales.orders)}
        unit={t("ordersUnit")}
        footer={hasSales ? t("vsPrevious") : t("noOrders")}
        delta={hasSales ? percentChange(sales.orders, sales.previousOrders) : null}
      />
      {/* Visits come from Google: the seller's own numbers don't wait for it. */}
      <Suspense fallback={<KpiCardsSkeleton count={2} />}>
        <VisitCards range={range} channel={channel} />
      </Suspense>
    </KpiGrid>
  );
}

async function VisitCards({ range, channel }: { range: HomeRange; channel: HomeChannel }) {
  const [traffic, funnel, { storeIds, analyticsStoreId }, t, locale] = await Promise.all([
    getHomeTrafficFor(range, channel),
    getStoreFunnel(range, channel),
    getHomeChannelStores(channel),
    getTranslations("home.kpis"),
    getLocale(),
  ]);

  const num = (value: number, digits = 0) => formatNumber(value, locale, { maximumFractionDigits: digits });
  const analyticsHref = (metric: "visits" | "conversion") => (analyticsStoreId ? `/stores/${analyticsStoreId}/reports/statistics?metric=${metric}` : "/stores");
  const visits = traffic?.visits ?? 0;
  const hasVisits = visits > 0 || (traffic?.previousVisits ?? 0) > 0;
  const conversion = visits > 0 ? (funnel.orders / visits) * 100 : null;
  const previousConversion =
    traffic && traffic.previousVisits > 0 ? (funnel.previousOrders / traffic.previousVisits) * 100 : null;
  // Visits only exist for store websites (GA4), not for orders outside a store.
  const noNumber = storeIds.length === 0 ? t("visitsStoresOnly") : traffic ? t("noVisits") : t("visitsUnavailable");

  return (
    <>
      <KpiCard
        href={analyticsHref("visits")}
        label={t("visits")}
        icon={Eye}
        value={traffic ? num(visits) : "—"}
        unit={traffic ? t("visitsUnit") : undefined}
        footer={hasVisits ? t("vsPrevious") : noNumber}
        delta={hasVisits ? percentChange(visits, traffic?.previousVisits ?? 0) : null}
      />
      <KpiCard
        href={analyticsHref("conversion")}
        label={t("conversion")}
        icon={Percent}
        value={conversion === null ? "—" : num(conversion, 1)}
        unit={conversion === null ? undefined : "%"}
        footer={conversion === null ? noNumber : t("conversionHint")}
        delta={
          conversion !== null && previousConversion !== null ? percentChange(conversion, previousConversion) : null
        }
      />
    </>
  );
}

/** The store wallet and rating items of the strip. Neither follows from orders. */
async function WalletAndRatingItems() {
  const [snapshot, t, locale] = await Promise.all([getHomeSnapshot(), getTranslations("home.kpis"), getLocale()]);
  const num = (value: number, digits = 0) => formatNumber(value, locale, { maximumFractionDigits: digits });
  const wallet = snapshot?.walletBalance ?? 0;
  const walletState = walletKpiState(wallet);
  const rating = snapshot?.storeRating;
  const hasRating = rating != null && (snapshot?.totalRatings ?? 0) > 0;

  return (
    <>
      <StatItem
        // sellers.wallet_balance mirrors the store wallet, which pays platform fees (no withdrawals).
        href={walletState === "negative" ? "/wallet?topup=1" : "/wallet"}
        icon={Wallet}
        tone={walletState === "negative" ? "danger" : "accent"}
        label={t("storeWallet")}
        value={num(wallet, 2)}
        unit={t("currency")}
        note={walletState === "negative" ? t("walletNegative") : undefined}
        noteTone={walletState === "negative" ? "danger" : undefined}
      />
      <StatItem
        // The selected store's reviews (F-145d); the rating is the seller's.
        href={storePageHref(snapshot?.setupStoreId, "/reviews")}
        icon={Star}
        label={t("rating")}
        value={hasRating ? num(rating!, 1) : "—"}
        unit={hasRating ? "/ 5" : undefined}
        note={hasRating ? <StarRating value={rating!} label={t("ratingLabel", { rating: num(rating!, 1) })} /> : t("noRatings")}
      />
    </>
  );
}

/** Secondary numbers under the KPIs: net profit, average order, new customers, store wallet and rating. */
export async function HomeMetricsData({ range, channel = "all" }: { range: HomeRange; channel?: HomeChannel }) {
  const [sales, net, newCustomers, { analyticsStoreId }, tm, locale, ordersHref] = await Promise.all([
    getSalesOverview(range, channel),
    getNetProfit(range, channel),
    getNewCustomers(range, channel),
    getHomeChannelStores(channel),
    getTranslations("home.metrics"),
    getLocale(),
    homeAccountHref("/orders", channel),
  ]);
  const num = (value: number, digits = 0) => formatNumber(value, locale, { maximumFractionDigits: digits });
  const moneyUnit = <MoneyText locale={locale}>{moneyUnitMarked(locale, { currency: sales.currency })}</MoneyText>;
  // Sales, but no sold product has a cost: no profit to show, not a profit of 0.
  const noCosts = net.counted === 0 && net.missingProducts > 0;

  return (
    <StatStrip aria-label={tm("label")} className={FIVE_ITEM_STRIP}>
      <StatItem
        // Costs are added on the product, so the link shows only when one is missing.
        href={net.missingProducts > 0 && analyticsStoreId ? `/stores/${analyticsStoreId}/products` : undefined}
        icon={Coins}
        label={tm("netProfit")}
        value={noCosts ? "—" : num(net.profit)}
        unit={noCosts ? undefined : moneyUnit}
        note={noCosts ? tm("netProfitNoCosts") : net.missingProducts > 0 ? tm("netProfitMissing", { count: net.missingProducts }) : tm("netProfitHint")}
      />
      <StatItem
        href={ordersHref}
        icon={Receipt}
        label={tm("aov")}
        value={sales.currencyOrders > 0 ? num(sales.revenue / sales.currencyOrders) : "0"}
        unit={moneyUnit}
      />
      <StatItem href={ordersHref} icon={UserPlus} label={tm("newCustomers")} value={num(newCustomers)} unit={tm("customersUnit")} />
      <WalletAndRatingItems />
    </StatStrip>
  );
}

/**
 * The strip for a seller who isn't activated (ROADMAP.md F-68): how many orders came
 * in (owner, 2026-11-16: the count only, with a top-up hint), store visits, wallet and
 * rating. No amount or order detail reaches the browser.
 */
export async function HomeLockedMetricsData({ range, channel = "all" }: { range: HomeRange; channel?: HomeChannel }) {
  const [orderCount, traffic, { storeIds, analyticsStoreId }, t, tm, locale] = await Promise.all([
    getOrdersCount(range, channel),
    getHomeTrafficFor(range, channel),
    getHomeChannelStores(channel),
    getTranslations("home.kpis"),
    getTranslations("home.metrics"),
    getLocale(),
  ]);

  return (
    <StatStrip aria-label={tm("label")}>
      <StatItem
        href="/wallet/top-up"
        icon={ShoppingBag}
        label={t("orders")}
        value={formatNumber(orderCount, locale)}
        unit={t("ordersUnit")}
        note={t("ordersLockedHint")}
      />
      <StatItem
        href={analyticsStoreId ? `/stores/${analyticsStoreId}/reports/statistics?metric=visits` : "/stores"}
        icon={Eye}
        label={t("visits")}
        value={traffic ? formatNumber(traffic.visits, locale) : "—"}
        unit={traffic ? t("visitsUnit") : undefined}
        note={storeIds.length === 0 ? t("visitsStoresOnly") : traffic ? undefined : t("visitsUnavailable")}
      />
      <WalletAndRatingItems />
    </StatStrip>
  );
}
