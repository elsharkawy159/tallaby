import { getTranslations } from "next-intl/server";
import { CreditCard, Eye, Package, Percent, ReceiptText, ShoppingBag, TrendingUp, Truck, Wallet } from "lucide-react";
import { LEAD_RETENTION_DAYS } from "@workspace/lib/checkout-leads";
import { EmptyState, KpiCard, KpiGrid, Note, ResponsiveTable } from "@/components/seller-ui";
import { getStoreTraffic } from "@/lib/analytics/store-traffic.server";
import { isStoreViewsConfigured } from "@/lib/analytics/store-views.server";
import { Link } from "@/i18n/navigation";
import { humanizeStatus } from "@/lib/i18n/status";
import { cn } from "@/lib/utils";
import { HeaderLink, percentChange } from "../_components/home-ui";
import { loadNetProfit } from "../_components/net-profit.query";
import { sumExpenses } from "../stores/[storeId]/reports/expenses/expenses.query";
import { reportHref, ReportCard, type ReportContext } from "./report-page";
import { REPORT_CARD_BODY, ShareList } from "./report-parts";
import { profitBreakdown, type ProfitBreakdown } from "./report-profit.lib";
import { EMPTY_SALES, metricKind, metricSeries, type ReportMetric } from "./report-series.lib";
import { FunnelChart, GovernorateChart } from "./reports.client";
import { funnelSteps, governorateRows, outcomeRates, paymentMethodRows, sumOutcomes } from "./reports.lib";
import { getDailySales, getStoreReport } from "./reports.server";
import { TrendChart } from "./trend-chart.client";

/** Governorates drawn in the chart; the table beside it lists them all. */
const CHART_GOVERNORATES = 8;

const KPI_ICONS = { sales: Wallet, orders: ShoppingBag, aov: ReceiptText, visits: Eye, conversion: Percent, units: Package } as const;

/** Reports › Overview (ROADMAP.md F-15a, F-197): one store and one period, next to the period before. */
export async function OverviewReport({ context }: { context: ReportContext }) {
  const { store, sellerId, isOwner, period, currency, format } = context;
  const [t, dailySales, report, traffic, profit] = await Promise.all([
    getTranslations("reports"),
    getDailySales(sellerId, store.id, period, currency),
    getStoreReport(sellerId, store.id, period, currency),
    getStoreTraffic(sellerId, store.id, period),
    // Costs and expenses are the owner's: never read for anyone else.
    isOwner ? loadProfit(context) : null,
  ]);
  const sales = dailySales ?? EMPTY_SALES;

  const governorates = governorateRows(report?.governorates ?? [], format.locale, t("governorates.unknown"));
  const totals = sumOutcomes(governorates);
  const rates = outcomeRates(totals);
  const methods = paymentMethodRows(report?.paymentMethods ?? []);
  const steps = funnelSteps({
    views: traffic ? traffic.totals.visits : null,
    abandonedCheckouts: report?.abandonedCheckouts ?? 0,
    orders: totals.orders,
    delivered: totals.delivered,
  });
  const methodLabel = (key: string) =>
    t.has(`paymentMethods.methods.${key}`) ? t(`paymentMethods.methods.${key}` as "paymentMethods.methods.cod") : humanizeStatus(key);

  const kpi = (metric: keyof typeof KPI_ICONS & ReportMetric) => {
    const noTraffic = !traffic && (metric === "visits" || metric === "conversion");
    const { total, previousTotal } = metricSeries(metric, period, sales, traffic);
    const known = !noTraffic && total !== null;
    return (
      <KpiCard
        href={reportHref(context, "/statistics", { metric })}
        icon={KPI_ICONS[metric]}
        label={t(`metrics.${metric}`)}
        value={known ? format.metric(metricKind(metric), total) : "—"}
        unit={known && metricKind(metric) === "money" ? format.unit : undefined}
        footer={noTraffic ? t("trafficUnavailable") : t("vsPrevious")}
        delta={known && previousTotal !== null ? percentChange(total, previousTotal) : null}
      />
    );
  };

  return (
    <>
      <KpiGrid className="grid-cols-3">
        {kpi("sales")}
        {kpi("orders")}
        {kpi("aov")}
        {kpi("visits")}
        {kpi("conversion")}
        {profit ? (
          <KpiCard
            icon={TrendingUp}
            tone="success"
            label={t("profit.net")}
            value={profit.known ? format.money(profit.net) : "—"}
            unit={profit.known ? format.unit : undefined}
            footer={profit.known ? t("profit.hint") : t("profit.noCosts")}
          />
        ) : (
          kpi("units")
        )}
      </KpiGrid>

      <ReportCard id="trend-title" title={t("trend.title")} action={<HeaderLink href={reportHref(context, "/statistics")}>{t("trend.more")}</HeaderLink>}>
        <div className={REPORT_CARD_BODY}>
          <TrendChart
            points={metricSeries("sales", period, sales, traffic).points}
            kind="money"
            unit={format.unitText}
            currentLabel={t("trend.current")}
            previousLabel={t("trend.previous")}
          />
        </div>
      </ReportCard>

      <div className={cn("grid gap-3.5", profit && "grid-cols-2 max-[1020px]:grid-cols-1")}>
        {profit && <ProfitCard profit={profit} context={context} />}
        <ReportCard id="funnel-title" title={t("funnel.title")} description={t("funnel.description")}>
          <div className="px-3 pt-3">
            <FunnelChart steps={steps} />
          </div>
          <ul className="mx-5 grid grid-cols-2 gap-2 text-xs text-(--s-subtle) max-[600px]:mx-4 sm:grid-cols-4">
            {steps.map((s) => (
              <li key={s.key} className="rounded-xl bg-(--s-tint) px-2.5 py-2">
                <span className="block truncate">{t(`funnel.${s.key}`)}</span>
                <b className="font-montserrat text-sm text-(--s-ink) tabular-nums">{format.count(s.value)}</b>
                {s.fromPrevious !== null && <span className="ms-1 tabular-nums">({format.percent(s.fromPrevious)})</span>}
              </li>
            ))}
          </ul>
          <Note className="mx-5 mt-4 max-[600px]:mx-4">
            {!isStoreViewsConfigured() ? t("funnel.noViews") : !traffic ? t("funnel.viewsUnavailable") : t("funnel.viewsNote")}{" "}
            {period.days > LEAD_RETENTION_DAYS && t("funnel.leadsRetention", { days: LEAD_RETENTION_DAYS })}
          </Note>
        </ReportCard>
      </div>

      <ReportCard id="payment-methods-title" title={t("paymentMethods.title")} description={t("paymentMethods.description")}>
        {methods.length === 0 ? (
          <EmptyState icon={CreditCard} title={t("paymentMethods.empty")} />
        ) : (
          <ShareList
            format={format}
            shareText={(value) => t("share", { value })}
            rows={methods.map((row) => ({
              key: row.key,
              icon: CreditCard,
              label: methodLabel(row.key),
              description: t("orderCount", { count: row.orders }),
              piastres: row.revenuePiastres,
              share: row.share,
            }))}
          />
        )}
      </ReportCard>

      <OutcomeCard rates={rates} format={format} />

      <ReportCard id="gov-title" title={t("governorates.title")} description={t("governorates.description")}>
        {governorates.length === 0 ? (
          <EmptyState icon={Truck} title={t("governorates.emptyTitle")} description={t("governorates.emptyDescription")} />
        ) : (
          <div className="grid gap-5 px-5 pt-4 max-[600px]:px-4 min-[1500px]:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <GovernorateChart rows={governorates.slice(0, CHART_GOVERNORATES)} />
            <ResponsiveTable
              label={t("governorates.title")}
              rows={governorates}
              rowKey={(g) => g.key}
              columns={[
                { key: "name", header: t("governorates.governorate"), phone: "title", cell: (g) => g.label },
                { key: "orders", header: t("governorates.orders"), phone: "end", className: NUMBER, cell: (g) => format.count(g.orders) },
                { key: "delivered", header: t("governorates.delivered"), className: NUMBER, cell: (g) => format.count(g.delivered) },
                { key: "refused", header: t("governorates.refused"), className: NUMBER, cell: (g) => format.count(g.refused) },
                { key: "refusalRate", header: t("governorates.refusalRate"), className: NUMBER, cell: (g) => format.percent(g.refusalRate) },
                { key: "cancelRate", header: t("governorates.cancelRate"), className: NUMBER, cell: (g) => format.percent(g.cancelRate) },
              ]}
            />
          </div>
        )}
        <Note className="mx-5 mt-4 max-[600px]:mx-4">{t("governorates.note")}</Note>
      </ReportCard>
    </>
  );
}

const NUMBER = "font-montserrat tabular-nums";

async function loadProfit({ sellerId, store, period, currency }: ReportContext): Promise<ProfitBreakdown> {
  const [net, expenses] = await Promise.all([
    loadNetProfit(sellerId, store.id, period, currency),
    sumExpenses({ sellerId, storeId: store.id }, period, currency),
  ]);
  return profitBreakdown(net, expenses);
}

/** How net profit is made, line by line. Owner only. */
async function ProfitCard({ profit, context }: { profit: ProfitBreakdown; context: ReportContext }) {
  const { store, format } = context;
  const t = await getTranslations("reports.profit");
  const lines = [
    { key: "sales", piastres: profit.sales, less: false },
    ...(profit.uncosted > 0 ? [{ key: "uncosted", piastres: profit.uncosted, less: true }] : []),
    { key: "costs", piastres: profit.costs, less: true },
    { key: "expenses", piastres: profit.expenses, less: true },
  ] as const;
  return (
    <ReportCard
      id="profit-title"
      title={t("title")}
      description={t("description")}
      action={<HeaderLink href={reportHref(context, "/expenses")}>{t("addExpense")}</HeaderLink>}
    >
      <dl className={`flex flex-col gap-3 text-(length:--s-fs-md) ${REPORT_CARD_BODY}`}>
        {lines.map((line) => (
          <div key={line.key} className="flex items-baseline justify-between gap-3">
            <dt className="min-w-0 text-(--s-muted)">{t(line.key)}</dt>
            <dd className="shrink-0 font-semibold text-(--s-text)">
              <Amount piastres={line.less ? -line.piastres : line.piastres} format={format} />
            </dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 border-t border-(--s-line) pt-3 font-bold text-(--s-ink)">
          <dt>{t("net")}</dt>
          <dd className="shrink-0">{profit.known ? <Amount piastres={profit.net} format={format} /> : "—"}</dd>
        </div>
      </dl>
      {profit.missingProducts > 0 && (
        <Note tone="amber" className="mx-5 mt-4 max-[600px]:mx-4">
          {t.rich("missing", { count: profit.missingProducts, link: (chunks) => <Link href={`/stores/${store.id}/products`}>{chunks}</Link> })}
        </Note>
      )}
      <p className="px-5 pt-4 text-xs text-(--s-subtle) max-[600px]:px-4">{t("note")}</p>
    </ReportCard>
  );
}

function Amount({ piastres, format }: { piastres: number; format: ReportContext["format"] }) {
  return (
    <>
      <span dir="ltr" className="font-montserrat tabular-nums">
        {format.money(piastres || 0)}
      </span>{" "}
      <span className="text-xs font-normal text-(--s-subtle)">{format.unit}</span>
    </>
  );
}

async function OutcomeCard({ rates, format }: { rates: ReturnType<typeof outcomeRates>; format: ReportContext["format"] }) {
  const t = await getTranslations("reports.outcomes");
  return (
    <ReportCard id="outcomes-title" title={t("title")} description={t("description")}>
      <dl className={`grid grid-cols-3 gap-2.5 ${REPORT_CARD_BODY}`}>
        {(["deliveryRate", "refusalRate", "cancelRate"] as const).map((key) => (
          <div key={key} className="rounded-xl bg-(--s-tint) px-3 py-3">
            <dt className="text-xs text-(--s-subtle)">{t(key)}</dt>
            <dd className="font-montserrat text-xl font-bold text-(--s-ink) tabular-nums">{format.percent(rates[key])}</dd>
          </div>
        ))}
      </dl>
    </ReportCard>
  );
}
