import { Suspense } from "react";
import Link from "next/link";
import { isUuid, pageCount } from "@workspace/lib/admin";
import {
  TALLABY_PAY_SALE_FILTERS,
  parseAdminPage,
  parseAdminSearch,
  parseDateRange,
  parseSaleFilter,
  type TallabyPaySaleFilter,
} from "@workspace/lib/tallaby-pay";
import type { TallabyPayAdminSaleRow } from "@workspace/lib/tallaby-pay/server";
import {
  AdminTable,
  FilterBar,
  NameLink,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  dateTime,
  money,
  number,
  type AdminTableColumn,
  type DataTableFilter,
} from "@/components/admin-ui";
import { AdminPager, buildHref } from "../../_components/admin-pager";
import { OrderLink, PayLoadError } from "../tallaby-pay.chunks";
import { loadTallabyPaySales } from "../tallaby-pay.data";
import { PAID_RANGE_FILTER, bpsPercent, saleStatusLabel } from "../tallaby-pay.lib";

export const metadata = { title: "Tallaby Pay sales" };
export const instant = true;

const FILTER_LABEL: Record<TallabyPaySaleFilter, string> = {
  all: "All",
  pending: "Pending",
  available: "Available",
  refunded: "Refunded",
  refund_requested: "Refund requested",
};

const FILTERS: DataTableFilter[] = [
  {
    id: "status",
    title: "Status",
    type: "select",
    defaultValue: "all",
    options: TALLABY_PAY_SALE_FILTERS.map((value) => ({ value, label: FILTER_LABEL[value] })),
  },
  PAID_RANGE_FILTER,
];

interface PageProps {
  searchParams: Promise<{ q?: string; status?: string; from?: string; to?: string; page?: string; store?: string }>;
}

/** Every Tallaby Pay payment: store, order, gross, fee, net and where the money is now. */
export default function TallabyPaySalesPage({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TallabyPaySalesContent searchParams={searchParams} />
    </Suspense>
  );
}

type SalesInput = Parameters<typeof loadTallabyPaySales>[0];

/** URL params: `q`, `status`, `from`, `to`, `store` (one store's id), `page`. */
async function TallabyPaySalesContent({ searchParams }: PageProps) {
  const params = await searchParams;
  const input: SalesInput = {
    range: parseDateRange(params),
    filter: parseSaleFilter(params.status),
    search: parseAdminSearch(params.q),
    storeId: typeof params.store === "string" && isUuid(params.store) ? params.store : null,
    page: parseAdminPage(params.page),
  };
  return (
    <>
      <FilterBar
        search={{ param: "q", placeholder: "Store, order number or EasyKash reference" }}
        filters={FILTERS}
        alsoClear={["store"]}
      />
      <Suspense key={JSON.stringify(input)} fallback={<PageSkeleton />}>
        <SalesTable input={input} />
      </Suspense>
    </>
  );
}

const COLUMNS: AdminTableColumn[] = [
  { id: "store", header: "Store" },
  { id: "order", header: "Order and time" },
  { id: "gross", header: "Gross", align: "end" },
  { id: "fee", header: "Fee", align: "end" },
  { id: "net", header: "Net", align: "end" },
  { id: "status", header: "Status" },
  { id: "easykash", header: "EasyKash" },
];

async function SalesTable({ input }: { input: SalesInput }) {
  const result = await loadTallabyPaySales(input);
  if (!result.data) return <PayLoadError error={result.error} />;
  const { rows, total, pageSize } = result.data;
  const href = (next: { store?: string | null; page?: number | null }) =>
    buildHref("/tallaby-pay/sales", {
      q: input.search,
      status: input.filter === "all" ? null : input.filter,
      from: input.range.from,
      to: input.range.to,
      store: input.storeId,
      ...next,
    });
  return (
    <Panel>
      <PanelHeader
        title={`${number(total)} ${total === 1 ? "payment" : "payments"}`}
        action={
          input.storeId && (
            <p className="text-[13px] text-muted-foreground">
              One store only.{" "}
              <Link href={href({ store: null })} className="font-medium text-primary-ink hover:underline">
                Show every store
              </Link>
            </p>
          )
        }
      />
      <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={COLUMNS}
          emptyMessage="No Tallaby Pay payments match these filters."
          rows={rows.map((row) => ({ id: row.id, cells: cells(row) }))}
        />
        <AdminPager page={input.page} pages={pageCount(total, pageSize)} href={(to) => href({ page: to > 1 ? to : null })} />
      </PanelBody>
    </Panel>
  );
}

function cells(row: TallabyPayAdminSaleRow) {
  const status = saleStatusLabel(row);
  return {
    store: (
      <div className="min-w-0 sm:max-w-[240px]">
        <NameLink href={`/stores/${row.storeId}`} name={row.storeName} className="font-medium" />
      </div>
    ),
    order: (
      <>
        <OrderLink orderId={row.orderId} orderNumber={row.orderNumber} deposit={row.purpose === "deposit"} />
        <span className="block text-xs whitespace-nowrap text-muted-foreground">{dateTime(row.paidAt)}</span>
      </>
    ),
    gross: money(row.gross),
    fee: (
      <>
        {money(row.fee)}
        <span className="block text-xs text-muted-foreground">{bpsPercent(row.feeBps)}</span>
      </>
    ),
    net: money(row.net),
    status: <Pill tone={status.tone}>{status.label}</Pill>,
    easykash: (
      <div className="min-w-0 text-xs sm:max-w-[160px]" title={row.easykashRef}>
        <span className="block truncate font-mono">{row.easykashRef}</span>
        {row.paymentMethod && <span className="block truncate text-muted-foreground">{row.paymentMethod}</span>}
      </div>
    ),
  };
}
