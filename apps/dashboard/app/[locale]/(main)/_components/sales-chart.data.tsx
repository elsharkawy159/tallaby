import { Link } from "@/i18n/navigation";
import { FileText } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { SellerButton, SellerCard, SellerCardHeader } from "@/components/seller-ui";
import { formatDate, formatNumber, moneyUnitMarked, moneyUnitText } from "@/lib/i18n/format";
import { MoneyLines, MoneyText } from "@/components/money";
import { getHomeSnapshot, getSalesOverview } from "./home.queries";
import { homeRangeBounds, type HomeChannel, type HomeRange } from "./home.shared";
import { SalesChart } from "./sales-chart.client";
import { homeAccountHref } from "./home-links.server";

export async function SalesChartData({ range, channel = "all" }: { range: HomeRange; channel?: HomeChannel }) {
  const [sales, snapshot, t, locale, reportsHref] = await Promise.all([
    getSalesOverview(range, channel),
    getHomeSnapshot(),
    getTranslations("home.chart"),
    getLocale(),
    // That store's Insights › Reports; with no store, /reports sends the seller to My stores.
    homeAccountHref("/reports", channel),
  ]);

  const bounds = homeRangeBounds(range);
  const dayText = (day: string) => formatDate(new Date(`${day}T12:00:00Z`), locale, { dateStyle: "medium", timeZone: "UTC" });

  return (
    <SellerCard aria-labelledby="sales-title">
      <SellerCardHeader
        id="sales-title"
        title={t("title")}
        description={
          bounds.custom
            ? bounds.start === bounds.end
              ? dayText(bounds.start)
              : t("period", { from: dayText(bounds.start), to: dayText(bounds.end) })
            : t("lastDays", { count: bounds.days })
        }
        action={
          <SellerButton asChild variant="mini" size="xs">
            <Link href={reportsHref}>
              <FileText aria-hidden />
              {t("reports")}
            </Link>
          </SellerButton>
        }
      />
      <div className="flex flex-wrap gap-[18px] px-(--s-pad-card) pt-3.5 max-[600px]:px-4">
        <ChartSummary
          label={t("revenue")}
          swatch="bg-(--s-primary)"
          value={formatNumber(sales.revenue, locale, { maximumFractionDigits: 0 })}
          unit={<MoneyText locale={locale}>{moneyUnitMarked(locale, { currency: sales.currency })}</MoneyText>}
        />
        {sales.otherTotals.length > 0 && (
          <div className="self-end text-xs font-medium text-(--s-subtle) tabular-nums">
            <MoneyLines totals={sales.otherTotals} locale={locale} />
          </div>
        )}
        <ChartSummary label={t("orders")} swatch="bg-accent" value={formatNumber(sales.orders, locale)} />
      </div>
      <div className="px-(--s-pad-card) pb-[18px] pt-2 max-[600px]:px-4">
        <SalesChart
          data={sales.series}
          unit={moneyUnitText(locale, { currency: sales.currency })}
          hasOrders={snapshot?.hasOrders ?? false}
        />
      </div>
    </SellerCard>
  );
}

function ChartSummary({
  label,
  swatch,
  value,
  unit,
}: {
  label: string;
  swatch: string;
  value: string;
  unit?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col">
      <small className="flex items-center gap-1.5 text-xs text-(--s-subtle)">
        <i className={`size-2 rounded-[3px] ${swatch}`} aria-hidden />
        {label}
      </small>
      <b className="font-montserrat text-xl font-bold text-(--s-ink) tabular-nums">
        {value}
        {unit && <span className="ms-1 font-sans text-xs font-medium text-(--s-subtle)">{unit}</span>}
      </b>
    </div>
  );
}
