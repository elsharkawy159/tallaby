import { Link } from "@/i18n/navigation";
import { Info, Lightbulb } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Note, SellerCard, SellerCardHeader } from "@/components/seller-ui";
import { cn } from "@workspace/ui/lib/utils";
import { formatNumber } from "@/lib/i18n/format";
import { getHomeChannelStores, getHomeTrafficFor, getStoreFunnel } from "./home.queries";
import type { HomeChannel, HomeRange } from "./home.shared";
import { HeaderLink } from "./home-ui";
import { homeAccountHref } from "./home-links.server";
import { isRouteHandlerHref } from "@/lib/stores/open-store.lib";

/** Show the drop-off tip only when enough shoppers left their cart. */
const DROPOFF_TIP_MIN = 0.3;

/** Store-website visits → carts → orders for the period (customer journey). */
export async function CustomerJourneyData({ range, channel = "all" }: { range: HomeRange; channel?: HomeChannel }) {
  const [traffic, funnel, { storeIds, analyticsStoreId }, t, locale, couponsHref] = await Promise.all([
    getHomeTrafficFor(range, channel),
    getStoreFunnel(range, channel),
    getHomeChannelStores(channel),
    getTranslations("home.journey"),
    getLocale(),
    // Coupons of the store this funnel is about (the open-store route when it isn't the selected one).
    homeAccountHref("/coupons", channel),
  ]);
  const couponsClass = "text-(--s-link) hover:underline";

  const visits = traffic?.visits ?? 0;
  // A cart count can trail orders (an order's cart may predate the range); keep the steps monotonic.
  const carts = Math.max(funnel.carts, funnel.orders);
  const top = Math.max(visits, carts, 1);
  const steps = [
    { key: "visits", value: visits, bar: "bg-(--s-primary)" },
    { key: "carts", value: carts, bar: "bg-(--tallaby-teal-500)" },
    { key: "orders", value: funnel.orders, bar: "bg-accent" },
  ] as const;
  const hasData = visits > 0 || carts > 0;
  const dropoff = carts > 0 ? 1 - funnel.orders / carts : 0;
  const percent = (v: number, digits = 1) =>
    formatNumber(v, locale, { style: "percent", maximumFractionDigits: digits });

  const note =
    storeIds.length === 0
      ? { icon: Info, text: t("storesOnly") }
      : !hasData
        ? { icon: Info, text: t("empty") }
        : dropoff >= DROPOFF_TIP_MIN
          ? {
              icon: Lightbulb,
              text: (
                <>
                  {t("dropoff", { percent: percent(dropoff, 0) })}{" "}
                  {isRouteHandlerHref(couponsHref) ? (
                    <a href={couponsHref} className={couponsClass}>
                      {t("dropoffCta")}
                    </a>
                  ) : (
                    <Link href={couponsHref} className={couponsClass}>
                      {t("dropoffCta")}
                    </Link>
                  )}
                </>
              ),
            }
          : null;

  return (
    <SellerCard aria-labelledby="journey-title" className="flex flex-col">
      <SellerCardHeader
        id="journey-title"
        title={t("title")}
        description={t("description")}
        action={
          analyticsStoreId && storeIds.length > 0 ? (
            <HeaderLink href={`/stores/${analyticsStoreId}/analytics`}>{t("viewAnalytics")}</HeaderLink>
          ) : undefined
        }
      />
      <ol className="flex flex-col gap-3.5 px-[22px] pb-5 pt-4 max-[600px]:px-4">
        {steps.map((step, i) => (
          <li key={step.key} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2 text-[13px]">
              <span>{t(step.key)}</span>
              {/* Flex keeps the gap between the count and the percent: in Arabic the two
                  numbers form one left-to-right run, so a margin lands on the outer side. */}
              <span className="inline-flex items-baseline gap-1.5">
                <b className="font-montserrat text-sm font-bold text-(--s-ink) tabular-nums">
                  {formatNumber(step.value, locale)}
                </b>
                {i > 0 && hasData && (
                  <em className="font-montserrat text-xs not-italic text-(--s-subtle) tabular-nums">
                    {percent(step.value / top)}
                  </em>
                )}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-(--s-fill)">
              <i
                className={cn("block h-full rounded-full transition-[width] duration-500", step.bar)}
                style={{ width: hasData ? `${Math.max(2, (step.value / top) * 100)}%` : "2%" }}
              />
            </div>
          </li>
        ))}
        {note && (
          <li>
            <Note icon={note.icon} className="text-xs">
              {note.text}
            </Note>
          </li>
        )}
      </ol>
    </SellerCard>
  );
}
