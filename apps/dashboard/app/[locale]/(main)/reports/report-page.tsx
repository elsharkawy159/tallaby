import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { useTranslations } from "next-intl";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { planAllows } from "@workspace/lib/billing";
import { PlanLockCard } from "@/components/dashboard/plan-lock-card";
import { MoneyText } from "@/components/money";
import { OrdersLocked, StaffOrdersLocked } from "@/components/orders/orders-locked";
import { PageContainer, PageHeader, SellerCard, SellerCardHeader } from "@/components/seller-ui";
import { loadOrderLock, loadSeller, type SellerContext, type StoreContext } from "@/lib/auth/require-seller.server";
import { formatNumber, moneyUnitMarked, moneyUnitText } from "@/lib/i18n/format";
import { loadStoreMoney } from "@/lib/stores/account-money.server";
import { loadStorePageAccess, loadStorePageAccessFor } from "@/lib/stores/store-page.server";
import { requireSeller } from "@/lib/auth/require-seller.server";
import { HomeRangeProvider, RangePending, RangeSelect } from "../_components/home-range.client";
import { homeRangeBounds, parseHomeRange, type HomeRange } from "../_components/home.shared";
import type { MetricKind } from "./report-series.lib";
import type { ReportPeriod } from "./reports.server";

/**
 * The frame every Reports page shares (ROADMAP.md F-197): the title, the period picker (the home
 * page's, `?range=`), the store check and the order lock. A report covers the store in the address
 * only. The old numbers stay on screen, dimmed, while a new period loads.
 */

export type ReportQuery = Record<string, string | string[] | undefined>;
export type ReportPageProps = { params: Promise<{ storeId: string }>; searchParams: Promise<ReportQuery> };
export type ReportName = "overview" | "statistics" | "products" | "channels" | "expenses";

/** The reports with the heavy queries: on Plus and Pro only (ROADMAP.md F-204). */
const PAID_REPORTS: ReadonlySet<ReportName> = new Set(["products", "channels"]);

export type ReportContext = {
  store: StoreContext;
  /** The store owner's account, also when a staff member is looking. */
  sellerId: string;
  /** Costs, expenses and profit are the owner's only. */
  isOwner: boolean;
  /** The store's sales wait for the first top-up (F-68). Only a page that `opensLocked` sees true. */
  salesLocked: boolean;
  query: ReportQuery;
  range: HomeRange;
  period: ReportPeriod;
  currency: string;
  format: ReportFormat;
};

/** One store's numbers as text. `money` takes integer piastres. */
export type ReportFormat = {
  locale: string;
  money: (piastres: number) => string;
  count: (n: number) => string;
  percent: (share: number | null) => string;
  /** The currency, to put beside `money`. */
  unit: React.ReactNode;
  unitText: string;
  /** A metric's value as metricSeries() gives it (money already in the store's currency). */
  metric: (kind: MetricKind, value: number | null) => string;
};

async function reportFormat(sellerId: string, storeId: string): Promise<{ currency: string; format: ReportFormat }> {
  const [locale, storeMoney] = await Promise.all([getLocale(), loadStoreMoney(sellerId)]);
  const storeUnit = { currency: storeMoney[storeId]?.currency ?? "EGP", label: storeMoney[storeId]?.label };
  const count = (n: number) => formatNumber(n, locale, { maximumFractionDigits: 0 });
  const percent = (share: number | null) => (share === null ? "—" : formatNumber(share, locale, { style: "percent", maximumFractionDigits: 1 }));
  return {
    currency: storeUnit.currency,
    format: {
      locale,
      money: (piastres) => count(piastres / 100),
      count,
      percent,
      unit: <MoneyText locale={locale}>{moneyUnitMarked(locale, storeUnit)}</MoneyText>,
      unitText: moneyUnitText(locale, storeUnit),
      metric: (kind, value) => (value === null ? "—" : kind === "percent" ? percent(value) : count(value)),
    },
  };
}

type Access = { seller: Pick<SellerContext, "sellerId">; store: StoreContext; staff: boolean };

/** A missing, deleted or foreign store is a 404, before anything else is read (CLAUDE.md rule 5). */
async function loadAccess(storeId: string, ownerOnly: boolean): Promise<Access> {
  if (ownerOnly) {
    const store = await loadStorePageAccess(storeId);
    return { seller: await requireSeller(), store, staff: false };
  }
  const { actor, seller, store } = await loadStorePageAccessFor(storeId, "reports.view");
  return { seller, store, staff: actor.kind === "staff" };
}

type FrameProps = ReportPageProps & {
  name: ReportName;
  /** Nobody the owner added sees the page: their costs are private. */
  ownerOnly?: boolean;
  /** Opens while the store's sales are locked, and hides them itself. */
  opensLocked?: boolean;
  /** Before the period picker. */
  actions?: (context: ReportContext) => React.ReactNode;
  children: (context: ReportContext) => React.ReactNode;
};

export function ReportPage(props: FrameProps) {
  return (
    <Suspense fallback={<ReportPageSkeleton name={props.name} />}>
      <ReportPageContent {...props} />
    </Suspense>
  );
}

export async function ReportPageContent({ name, params, searchParams, ownerOnly = false, opensLocked = false, actions, children }: FrameProps) {
  const { seller, store, staff } = await loadAccess((await params).storeId, ownerOnly);
  // Sales wait for activation like the orders behind them (F-68): the store OWNER's lock.
  const lock = await loadOrderLock(seller.sellerId);
  if (lock.ordersLocked && !opensLocked) return staff ? <StaffOrdersLocked /> : <OrdersLocked lock={lock} />;

  // The store OWNER's plan, also for staff, before any report is read.
  if (PAID_REPORTS.has(name) && !planAllows(await loadSeller(seller.sellerId), "advancedReports")) {
    const t = await getTranslations("reports");
    return (
      <PageContainer>
        <PageHeader title={t(`pages.${name}.title`)} description={t(`pages.${name}.description`)} />
        <PlanLockCard feature="advancedReports" isOwner={!staff} />
      </PageContainer>
    );
  }

  const [query, t, { currency, format }] = await Promise.all([searchParams, getTranslations("reports"), reportFormat(seller.sellerId, store.id)]);
  const range = parseHomeRange(query.range);
  const { start, end, days } = homeRangeBounds(range);
  const context: ReportContext = {
    store,
    sellerId: seller.sellerId,
    isOwner: !staff,
    salesLocked: lock.ordersLocked,
    query,
    range,
    period: { start, end, days },
    currency,
    format,
  };

  return (
    <HomeRangeProvider range={range}>
      <PageContainer>
        <PageHeader
          title={t(`pages.${name}.title`)}
          description={t(`pages.${name}.description`)}
          actions={
            <>
              {actions?.(context)}
              <RangeSelect />
            </>
          }
        />
        <RangePending className="flex flex-col gap-3.5">
          <Suspense key={`${store.id}:${range}`} fallback={<ReportBodySkeleton />}>
            {children(context)}
          </Suspense>
        </RangePending>
      </PageContainer>
    </HomeRangeProvider>
  );
}

/** The title is real from the first paint; only the numbers are placeholders. */
function ReportPageSkeleton({ name }: { name: ReportName }) {
  const t = useTranslations("reports");
  return (
    <PageContainer>
      <PageHeader
        title={t(`pages.${name}.title`)}
        description={t(`pages.${name}.description`)}
        actions={<Skeleton className="h-(--s-h-control) w-36 rounded-full" />}
      />
      <ReportBodySkeleton />
    </PageContainer>
  );
}

function ReportBodySkeleton() {
  return (
    <div className="flex flex-col gap-3.5">
      <div className="grid grid-cols-3 gap-3.5 max-[1180px]:grid-cols-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-[118px] rounded-(--s-r-card)" />
        ))}
      </div>
      <Skeleton className="h-[320px] rounded-(--s-r-card)" />
    </div>
  );
}

/** A report's link to itself or a sibling that keeps the period. */
export function reportHref({ store, query }: Pick<ReportContext, "store" | "query">, page: string, params: Record<string, string | null> = {}): string {
  const range = Array.isArray(query.range) ? query.range[0] : query.range;
  const search = new URLSearchParams();
  if (range) search.set("range", range);
  for (const [key, value] of Object.entries(params)) if (value !== null) search.set(key, value);
  const text = search.toString();
  return `/stores/${store.id}/reports${page}${text ? `?${text}` : ""}`;
}

export function ReportCard({
  id,
  title,
  description,
  action,
  children,
}: {
  id: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <SellerCard aria-labelledby={id} className="flex flex-col pb-5">
      <SellerCardHeader id={id} title={title} description={description} action={action} />
      {children}
    </SellerCard>
  );
}
