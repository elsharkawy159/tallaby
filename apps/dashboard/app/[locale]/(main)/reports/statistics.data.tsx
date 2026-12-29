import { getTranslations } from "next-intl/server";
import { Download, LineChart } from "lucide-react";
import { toCsv } from "@workspace/lib/store-forms";
import { DeltaBadge, EmptyState, Note, PageTabs, ResponsiveTable, SellerButton, SellerCard } from "@/components/seller-ui";
import { getStoreTraffic } from "@/lib/analytics/store-traffic.server";
import { isStoreViewsConfigured } from "@/lib/analytics/store-views.server";
import { formatDate, formatRelativeTime } from "@/lib/i18n/format";
import { loadStorePageFor } from "@/lib/stores/store-page.server";
import { Link } from "@/i18n/navigation";
import { percentChange } from "../_components/home-ui";
import { VisitsRefresh } from "../stores/[storeId]/analytics/analytics.client";
import { reportHref, ReportCard, type ReportContext } from "./report-page";
import { REPORT_CARD_BODY } from "./report-parts";
import { EMPTY_SALES, metricKind, metricSeries, needsSales, needsTraffic, parseMetric, REPORT_METRICS, type MetricPoint } from "./report-series.lib";
import { getDailySales } from "./reports.server";
import { TrendChart } from "./trend-chart.client";

/** Reports › Statistics (ROADMAP.md F-197): one number a day, as a chart, a table and a CSV file. */
export async function StatisticsReport({ context }: { context: ReportContext }) {
  const { store, sellerId, salesLocked, period, currency, format, query } = context;
  const metrics = REPORT_METRICS.filter((m) => !salesLocked || !needsSales(m));
  const metric = parseMetric(query.metric, metrics);
  const usesTraffic = needsTraffic(metric);

  const [t, tVisits, sales, traffic, page] = await Promise.all([
    getTranslations("reports"),
    getTranslations("storeAnalytics"),
    needsSales(metric) ? getDailySales(sellerId, store.id, period, currency) : null,
    usesTraffic ? getStoreTraffic(sellerId, store.id, period) : null,
    usesTraffic ? loadStorePageFor(store.id, "reports.view") : null,
  ]);
  const missing = usesTraffic && !traffic ? (isStoreViewsConfigured() ? "error" : "notConfigured") : null;

  const kind = metricKind(metric);
  const label = t(`metrics.${metric}`);
  const series = metricSeries(metric, period, sales ?? EMPTY_SALES, traffic);
  const day = (value: string) => formatDate(`${value}T12:00:00Z`, format.locale, { dateStyle: "medium", timeZone: "UTC" });
  const unit = kind === "money" ? format.unit : undefined;
  const delta = series.total !== null && series.previousTotal !== null ? percentChange(series.total, series.previousTotal) : null;

  // The file is in the page itself, so downloading it needs no script and no second read.
  const csv = toCsv(
    [t("statistics.day"), label, t("statistics.previousDay"), t("statistics.previousValue")],
    series.points.map((p) => [p.day, csvValue(kind, p.value), p.previousDay, csvValue(kind, p.previous)]),
  );

  return (
    <>
      <PageTabs
        sticky={false}
        label={t("statistics.pick")}
        value={metric}
        tabs={metrics.map((m) => ({ key: m, label: t(`metrics.${m}`), href: reportHref(context, "/statistics", { metric: m }) }))}
      />
      {salesLocked && <Note tone="info">{t("statistics.locked")}</Note>}
      {usesTraffic && page?.store.siteStatus !== "published" && <Note tone="amber">{tVisits("offline")}</Note>}

      {missing ? (
        <SellerCard>
          <EmptyState
            icon={LineChart}
            title={tVisits(`${missing}Title`)}
            description={tVisits(`${missing}Description`)}
            action={
              missing === "notConfigured" ? (
                <SellerButton asChild size="sm" variant="outline">
                  <Link href={`/stores/${store.id}/marketing/tracking/google-analytics`}>{tVisits("connectGoogleAnalytics")}</Link>
                </SellerButton>
              ) : undefined
            }
          />
        </SellerCard>
      ) : (
        <>
          <ReportCard
            id="metric-title"
            title={label}
            description={t(`metricHints.${metric}`)}
            action={
              usesTraffic && traffic ? (
                <VisitsRefresh storeId={store.id} updated={tVisits("updated", { time: formatRelativeTime(traffic.fetchedAt, format.locale) })} />
              ) : undefined
            }
          >
            <div className={REPORT_CARD_BODY}>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pb-4">
                <b className="font-montserrat text-[32px] font-bold leading-tight text-(--s-ink) tabular-nums">{format.metric(kind, series.total)}</b>
                {unit && <span className="text-sm text-(--s-subtle)">{unit}</span>}
                <DeltaBadge value={delta} />
                <span className="text-xs text-(--s-subtle)">{t("vsPrevious")}</span>
              </div>
              <TrendChart
                points={series.points}
                kind={kind}
                unit={kind === "money" ? format.unitText : undefined}
                currentLabel={t("trend.current")}
                previousLabel={t("trend.previous")}
              />
            </div>
          </ReportCard>

          <ReportCard
            id="days-title"
            title={t("statistics.daysTitle")}
            action={
              <SellerButton asChild variant="mini" size="sm">
                <a href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`} download={`${metric}-${period.start}-${period.end}.csv`}>
                  <Download aria-hidden />
                  {t("statistics.download")}
                </a>
              </SellerButton>
            }
          >
            <div className={`max-h-[480px] overflow-y-auto ${REPORT_CARD_BODY}`} tabIndex={0} role="region" aria-labelledby="days-title">
              <ResponsiveTable<MetricPoint>
                label={t("statistics.daysTitle")}
                rows={series.points.toReversed()}
                rowKey={(p) => p.day}
                columns={[
                  { key: "day", header: t("statistics.day"), phone: "title", cell: (p) => day(p.day) },
                  { key: "value", header: label, phone: "end", className: "font-montserrat font-semibold tabular-nums", cell: (p) => format.metric(kind, p.value) },
                  { key: "previousDay", header: t("statistics.previousDay"), phone: "sub", className: "text-(--s-subtle)", cell: (p) => day(p.previousDay) },
                  {
                    key: "previous",
                    header: t("statistics.previousValue"),
                    phone: "endSub",
                    className: "font-montserrat tabular-nums text-(--s-subtle)",
                    cell: (p) => format.metric(kind, p.previous),
                  },
                ]}
              />
            </div>
          </ReportCard>
          {usesTraffic && <p className="text-pretty text-xs text-(--s-subtle)">{tVisits("delayNote")}</p>}
        </>
      )}
    </>
  );
}

/** Plain numbers for a spreadsheet: money in the store's currency, a share as a percentage. */
function csvValue(kind: ReturnType<typeof metricKind>, value: number | null): string {
  if (value === null) return "";
  if (kind === "percent") return `${(value * 100).toFixed(2)}%`;
  return kind === "money" ? value.toFixed(2) : String(value);
}
