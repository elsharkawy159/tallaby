import { Suspense } from "react";
import { CreditCard, PackagePlus, ShoppingCart, TrendingUp } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { LEAD_RETENTION_DAYS } from "@workspace/lib/checkout-leads";
import { getApp } from "@workspace/apps";
import { StatItem, StatStrip } from "@/components/seller-ui";
import { cairoToday } from "@/lib/analytics/cairo-days.lib";
import { formatNumber } from "@/lib/i18n/format";
import { getHomeChannelStores, getHomeTrafficFor, getStoreActivity, getStoreFunnel } from "./home.queries";
import { homeAccountHref } from "./home-links.server";
import { homeRangeBounds, type HomeChannel, type HomeRange } from "./home.shared";
import { firstKeptDay, share } from "./home-trends.lib";
import { appHomeHref } from "@/app/[locale]/(main)/stores/[storeId]/apps/app-home.lib";

type Props = { range: HomeRange; channel: HomeChannel };

const percentText = (value: number, locale: string) => formatNumber(value, locale, { style: "percent", maximumFractionDigits: 1 });

/** Checkouts started, checkouts not completed, what conversion would be with them, and cross-sell adds. */
export async function StoreActivityData({ range, channel = "all" }: { range: HomeRange; channel?: HomeChannel }) {
  const [activity, funnel, { analyticsStoreId }, t, locale, missedHref] = await Promise.all([
    getStoreActivity(range, channel),
    getStoreFunnel(range, channel),
    getHomeChannelStores(channel),
    getTranslations("home.activity"),
    getLocale(),
    homeAccountHref("/orders/missed", channel),
  ]);

  const num = (value: number) => formatNumber(value, locale);
  // Older uncompleted checkouts are deleted: say so, and show no rate built on a partial count.
  const partial = firstKeptDay(homeRangeBounds(range).start, cairoToday(), LEAD_RETENTION_DAYS) !== null;
  const kept = partial ? t("kept", { days: LEAD_RETENTION_DAYS }) : undefined;
  const crossSellApp = getApp("cross_sell");
  const crossSellShare = share(activity.crossSellCarts, funnel.carts);

  // Visits come from Google: the seller's own numbers don't wait for it.
  return (
    <StatStrip aria-label={t("label")}>
      <StatItem
        icon={CreditCard}
        label={t("checkouts")}
        value={num(activity.checkouts)}
        note={
          kept ?? (
            <Suspense fallback={null}>
              <CheckoutsShare range={range} channel={channel} />
            </Suspense>
          )
        }
      />
      <StatItem
        href={missedHref}
        icon={ShoppingCart}
        label={t("missed")}
        value={num(activity.missed)}
        note={kept ?? (activity.missed > 0 ? t("missedHint") : undefined)}
      />
      {kept ? (
        <StatItem icon={TrendingUp} label={t("potential")} value="—" note={kept} />
      ) : (
        <Suspense fallback={<StatItem icon={TrendingUp} label={t("potential")} value="…" />}>
          <PotentialConversion range={range} channel={channel} />
        </Suspense>
      )}
      <StatItem
        href={analyticsStoreId && crossSellApp ? (appHomeHref(analyticsStoreId, crossSellApp) ?? undefined) : undefined}
        icon={PackagePlus}
        label={t("crossSells")}
        value={num(activity.crossSells)}
        note={activity.crossSells > 0 && crossSellShare !== null ? t("ofCarts", { percent: percentText(crossSellShare, locale) }) : undefined}
      />
    </StatStrip>
  );
}

/** "9% of visits" under the checkouts, or nothing without visits. */
async function CheckoutsShare({ range, channel }: Props) {
  const [activity, traffic, t, locale] = await Promise.all([
    getStoreActivity(range, channel),
    getHomeTrafficFor(range, channel),
    getTranslations("home.activity"),
    getLocale(),
  ]);
  const ofVisits = share(activity.checkouts, traffic?.visits ?? 0);
  return ofVisits === null ? null : t("ofVisits", { percent: percentText(ofVisits, locale) });
}

/** The conversion rate if every checkout not completed had become an order, beside today's rate. */
async function PotentialConversion({ range, channel }: Props) {
  const [activity, funnel, traffic, { storeIds }, t, tKpis, locale] = await Promise.all([
    getStoreActivity(range, channel),
    getStoreFunnel(range, channel),
    getHomeTrafficFor(range, channel),
    getHomeChannelStores(channel),
    getTranslations("home.activity"),
    getTranslations("home.kpis"),
    getLocale(),
  ]);
  const visits = traffic?.visits ?? 0;
  const potential = share(funnel.orders + activity.missed, visits);
  const current = share(funnel.orders, visits);
  // The same words as the Visits and Conversion rate cards above.
  const noNumber = storeIds.length === 0 ? tKpis("visitsStoresOnly") : traffic ? tKpis("noVisits") : tKpis("visitsUnavailable");

  return (
    <StatItem
      icon={TrendingUp}
      label={t("potential")}
      value={potential === null ? "—" : percentText(potential, locale)}
      note={current === null ? noNumber : t("currentRate", { percent: percentText(current, locale) })}
    />
  );
}
