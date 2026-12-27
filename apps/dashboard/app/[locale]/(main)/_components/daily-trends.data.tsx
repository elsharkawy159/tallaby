import { getLocale, getTranslations } from "next-intl/server";
import { LEAD_RETENTION_DAYS } from "@workspace/lib/checkout-leads";
import { SellerCard, SellerCardHeader } from "@/components/seller-ui";
import { cairoToday } from "@/lib/analytics/cairo-days.lib";
import { formatNumber, moneyUnitText } from "@/lib/i18n/format";
import { getHomeChannelStores, getHomeTrafficFor, getSalesOverview, getStoreActivity, getStoreFunnel } from "./home.queries";
import { homeRangeBounds, type HomeChannel, type HomeRange } from "./home.shared";
import { firstKeptDay, share, trendPoints, type TrendMetric } from "./home-trends.lib";
import { DailyTrends } from "./daily-trends.client";

/** Visits, checkouts started, conversion and average order, day by day: one chart, one figure at a time. */
export async function DailyTrendsData({ range, channel = "all" }: { range: HomeRange; channel?: HomeChannel }) {
  const [sales, activity, funnel, traffic, { storeIds }, t, locale] = await Promise.all([
    getSalesOverview(range, channel),
    getStoreActivity(range, channel),
    getStoreFunnel(range, channel),
    getHomeTrafficFor(range, channel),
    getHomeChannelStores(channel),
    getTranslations("home.trends"),
    getLocale(),
  ]);

  const bounds = homeRangeBounds(range);
  const checkoutsFrom = firstKeptDay(bounds.start, cairoToday(), LEAD_RETENTION_DAYS);
  const data = trendPoints({
    start: bounds.start,
    days: bounds.days,
    visits: traffic ? traffic.daily : null,
    activity: activity.days,
    sales: sales.series,
    checkoutsFrom,
  });

  // The period's own figures, the same as the cards above: never an average of the days.
  const conversion = traffic ? share(funnel.orders, traffic.visits) : null;
  const unit = moneyUnitText(locale, { currency: sales.currency });
  const totals: Record<TrendMetric, string> = {
    visits: traffic ? formatNumber(traffic.visits, locale) : "—",
    checkouts: formatNumber(activity.checkouts, locale),
    conversion: conversion === null ? "—" : formatNumber(conversion, locale, { style: "percent", maximumFractionDigits: 1 }),
    aov: sales.currencyOrders > 0 ? `${formatNumber(sales.revenue / sales.currencyOrders, locale, { maximumFractionDigits: 0 })} ${unit}` : "—",
  };

  return (
    <SellerCard aria-labelledby="trends-title">
      <SellerCardHeader id="trends-title" title={t("title")} />
      <DailyTrends
        data={data}
        totals={totals}
        unit={unit}
        checkoutsFrom={checkoutsFrom}
        keptDays={LEAD_RETENTION_DAYS}
        visitsState={storeIds.length === 0 ? "storesOnly" : traffic ? "ok" : "visitsUnavailable"}
      />
    </SellerCard>
  );
}
