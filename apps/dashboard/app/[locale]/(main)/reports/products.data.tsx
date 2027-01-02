import { getTranslations } from "next-intl/server";
import { Package, PackageX, ShoppingBag, Wallet } from "lucide-react";
import { EmptyState, KpiCard, KpiGrid, PageTabs, ResponsiveTable } from "@/components/seller-ui";
import { storeProductsHref } from "@/lib/products/product-routes.lib";
import { Link } from "@/i18n/navigation";
import { ProductThumb } from "../_components/home-ui";
import { reportHref, ReportCard, type ReportContext } from "./report-page";
import { ReportPager, shownPage } from "./report-parts";
import { parseProductSort, parseProductView, parseReportPage, PRODUCT_SORTS, PRODUCT_VIEWS, REPORT_PRODUCTS_PAGE } from "./report-products.lib";
import { sampleProducts } from "./report-samples.lib";
import { NO_SALES } from "./report-series.lib";
import { getDailySales, getProductCounts, getProductsReport } from "./reports.server";

const NUMBER = "font-montserrat tabular-nums";

/** Reports › Products (ROADMAP.md F-197): what sold in the period, best or weakest first. */
export async function ProductsReport({ context }: { context: ReportContext }) {
  const { store, sellerId, period, currency, format, query, sample } = context;
  const view = parseProductView(query.view);
  const sort = parseProductSort(query.sort);
  const asked = parseReportPage(query.page);
  const t = await getTranslations("reports");
  const readReport = async () => {
    const [report, counts, sales] = await Promise.all([
      getProductsReport(sellerId, store.id, period, currency, { locale: format.locale, view, sort, page: asked }),
      getProductCounts(sellerId, store.id, period, currency),
      getDailySales(sellerId, store.id, period, currency),
    ]);
    return { report, counts, totals: sales?.totals ?? NO_SALES };
  };
  const { report, counts, totals } = sample ? sampleProducts((n) => t("products.example", { n })) : await readReport();
  const rows = report?.rows ?? [];
  const total = report?.total ?? 0;
  const href = (params: Record<string, string | null>) =>
    reportHref(context, "/products", { view: view === "best" ? null : view, sort: sort === "sales" ? null : sort, ...params });

  return (
    <>
      <KpiGrid className="[&>*>div:last-child]:hidden">
        <KpiCard icon={Wallet} label={t("metrics.sales")} value={format.money(totals.revenuePiastres)} unit={format.unit} />
        <KpiCard icon={Package} label={t("metrics.units")} value={format.count(totals.units)} />
        <KpiCard icon={ShoppingBag} tone="success" label={t("products.sold")} value={format.count(counts?.sold ?? 0)} />
        <KpiCard icon={PackageX} tone="accent" label={t("products.unsold")} value={format.count(counts?.unsold ?? 0)} />
      </KpiGrid>

      <PageTabs
        sticky={false}
        label={t("products.pick")}
        value={view}
        tabs={PRODUCT_VIEWS.map((v) => ({ key: v, label: t(`products.${v}`), href: href({ view: v === "best" ? null : v }) }))}
      />

      <ReportCard
        id="products-title"
        title={t(`products.${view}`)}
        description={t(`products.${view}Description`)}
        action={
          <nav aria-label={t("products.sortBy")} className="flex flex-wrap items-center gap-1 text-xs text-(--s-subtle)">
            <span className="me-1">{t("products.sortBy")}</span>
            {PRODUCT_SORTS.map((s) => (
              <Link
                key={s}
                href={href({ sort: s === "sales" ? null : s })}
                scroll={false}
                aria-current={s === sort ? "true" : undefined}
                className="rounded-full px-3 py-1.5 font-semibold text-(--s-muted) transition-colors duration-150 hover:bg-(--s-tint) aria-[current=true]:bg-(--s-fill) aria-[current=true]:text-(--s-ink)"
              >
                {t(`metrics.${s}`)}
              </Link>
            ))}
          </nav>
        }
      >
        {rows.length === 0 ? (
          <EmptyState icon={Package} title={t(`products.${view}Empty`)} description={t("products.emptyDescription")} />
        ) : (
          <div className="px-5 pt-4 max-[600px]:px-4">
            <ResponsiveTable
              label={t(`products.${view}`)}
              rows={rows}
              rowKey={(p) => p.productId}
              columns={[
                {
                  key: "product",
                  header: t("products.product"),
                  phone: "title",
                  cell: (p) => (
                    <span className="flex min-w-0 items-center gap-3">
                      <ProductThumb src={p.image} />
                      {p.deleted ? (
                        <span className="min-w-0">
                          <span className="line-clamp-2">{p.title || "—"}</span>
                          <small className="block font-normal text-(--s-subtle)">{t("products.deleted")}</small>
                        </span>
                      ) : sample ? (
                        <span className="line-clamp-2 min-w-0 font-semibold text-(--s-text)">{p.title}</span>
                      ) : (
                        <Link href={storeProductsHref(store.id, `/${p.productId}/edit`)} className="line-clamp-2 min-w-0 font-semibold text-(--s-text) hover:underline">
                          {p.title || "—"}
                        </Link>
                      )}
                    </span>
                  ),
                },
                {
                  key: "sales",
                  header: t("metrics.sales"),
                  phone: "end",
                  className: `${NUMBER} font-semibold`,
                  cell: (p) => (
                    <>
                      {format.money(p.revenuePiastres)} <span className="text-xs font-normal text-(--s-subtle)">{format.unit}</span>
                    </>
                  ),
                },
                { key: "units", header: t("metrics.units"), phone: "full", className: NUMBER, cell: (p) => format.count(p.units) },
                { key: "orders", header: t("metrics.orders"), phone: "full", className: NUMBER, cell: (p) => format.count(p.orders) },
              ]}
            />
          </div>
        )}
        <ReportPager
          page={shownPage(asked, REPORT_PRODUCTS_PAGE, total)}
          size={REPORT_PRODUCTS_PAGE}
          total={total}
          format={format}
          href={(page) => href({ page: page === 1 ? null : String(page) })}
        />
      </ReportCard>
    </>
  );
}
