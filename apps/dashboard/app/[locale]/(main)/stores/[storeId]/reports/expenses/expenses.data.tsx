import { getTranslations } from "next-intl/server";
import { Box, Ellipsis, Home, Megaphone, Receipt, Truck, Users, Wrench, type LucideIcon } from "lucide-react";
import { EmptyState, Note } from "@/components/seller-ui";
import { reportHref, ReportCard, type ReportContext } from "@/app/[locale]/(main)/reports/report-page";
import { REPORT_CARD_BODY, ReportPager, ShareList, shownPage } from "@/app/[locale]/(main)/reports/report-parts";
import { parseReportPage } from "@/app/[locale]/(main)/reports/report-products.lib";
import { rate } from "@/app/[locale]/(main)/reports/reports.lib";
import { formatDate } from "@/lib/i18n/format";
import { ExpenseList } from "./expenses.client";
import type { ExpenseCategory } from "./expenses.dto";
import { EXPENSES_PAGE, expensesByCategory, listExpenses, monthlyExpenses } from "./expenses.query";

const ICONS: Record<ExpenseCategory, LucideIcon> = {
  ads: Megaphone,
  shipping: Truck,
  packaging: Box,
  salaries: Users,
  rent: Home,
  tools: Wrench,
  other: Ellipsis,
};

export async function ExpensesReport({ context }: { context: ReportContext }) {
  const { store, sellerId, period, currency, format, query } = context;
  const ref = { sellerId, storeId: store.id };
  const asked = parseReportPage(query.page);
  const [t, tReports, list, categories, months] = await Promise.all([
    getTranslations("reports.expenses"),
    getTranslations("reports"),
    listExpenses(ref, period, asked),
    expensesByCategory(ref, period, currency),
    monthlyExpenses(ref, currency),
  ]);
  const total = categories.reduce((sum, c) => sum + c.piastres, 0);
  const largestMonth = Math.max(1, ...months.map((m) => m.piastres));
  const readOnly = store.status !== "active";

  return (
    <>
      {readOnly && <Note tone="amber">{t("readOnly")}</Note>}
      <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] items-start gap-3.5 max-[1020px]:grid-cols-1">
        <ReportCard
          id="categories-title"
          title={t("total")}
          description={
            <span className="flex items-baseline gap-1.5 pt-1">
              <b className="font-montserrat text-[28px] font-bold leading-tight text-(--s-ink) tabular-nums">{format.money(total)}</b>
              {format.unit}
            </span>
          }
        >
          {categories.length === 0 ? (
            <p className={`text-[13px] text-(--s-subtle) ${REPORT_CARD_BODY}`}>{t("noneInPeriod")}</p>
          ) : (
            <ShareList
              format={format}
              shareText={(value) => t("share", { value })}
              rows={categories.map((c) => ({
                key: c.category,
                icon: ICONS[c.category],
                label: t(`categories.${c.category}`),
                piastres: c.piastres,
                share: rate(c.piastres, total),
              }))}
            />
          )}
        </ReportCard>

        <ReportCard id="months-title" title={t("months")}>
          <ul className={`grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 gap-y-2.5 text-[13px] ${REPORT_CARD_BODY}`}>
            {months.map((m) => (
              <li key={m.month} className="col-span-full grid grid-cols-subgrid items-center">
                <span className="text-(--s-muted)">{formatDate(`${m.month}-15T12:00:00Z`, format.locale, { month: "short", year: "numeric", timeZone: "UTC" })}</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-(--s-fill)" aria-hidden>
                  <span className="block h-full rounded-full bg-(--s-primary)" style={{ width: `${(m.piastres / largestMonth) * 100}%` }} />
                </span>
                <span className="text-end font-montserrat font-semibold text-(--s-text) tabular-nums">
                  {format.money(m.piastres)} <span className="text-xs font-normal text-(--s-subtle)">{format.unit}</span>
                </span>
              </li>
            ))}
          </ul>
        </ReportCard>
      </div>

      <ReportCard id="list-title" title={t("list")} description={t("listDescription")}>
        {list.rows.length === 0 ? (
          <EmptyState icon={Receipt} title={t("emptyTitle")} description={t("emptyDescription")} />
        ) : (
          <div className={REPORT_CARD_BODY}>
            <ExpenseList storeId={store.id} rows={list.rows} readOnly={readOnly} />
          </div>
        )}
        <ReportPager
          page={shownPage(asked, EXPENSES_PAGE, list.total)}
          size={EXPENSES_PAGE}
          total={list.total}
          format={format}
          href={(page) => reportHref(context, "/expenses", { page: page === 1 ? null : String(page) })}
        />
      </ReportCard>
      <p className="text-xs text-(--s-subtle)">{tReports("profit.expensesNote")}</p>
    </>
  );
}
