import { Suspense } from "react";
import Link from "next/link";
import { pageCount } from "@workspace/lib/admin";
import {
  TALLABY_PAY_WALLET_FILTERS,
  parseAdminPage,
  parseAdminSearch,
  parseWalletFilter,
  type TallabyPayWalletFilter,
} from "@workspace/lib/tallaby-pay";
import type { TallabyPayAdminWalletRow } from "@workspace/lib/tallaby-pay/server";
import { cn } from "@workspace/ui/lib/utils";
import {
  AdminTable,
  FilterBar,
  NameLink,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  StatusBadge,
  dateTime,
  money,
  number,
  type AdminTableColumn,
  type DataTableFilter,
} from "@/components/admin-ui";
import { AdminPager, buildHref } from "../../_components/admin-pager";
import { PayLoadError } from "../tallaby-pay.chunks";
import { loadTallabyPayWallets } from "../tallaby-pay.data";
import { isNegativeAmount } from "../tallaby-pay.lib";
import { AdjustAction, FreezeAction } from "./wallets.client";

export const metadata = { title: "Tallaby Pay earnings" };
export const instant = true;

const FILTER_LABEL: Record<TallabyPayWalletFilter, string> = {
  all: "All",
  has_money: "With a balance",
  negative: "Negative",
  frozen: "Frozen",
};

const FILTERS: DataTableFilter[] = [
  {
    id: "filter",
    title: "Wallets",
    type: "select",
    defaultValue: "all",
    options: TALLABY_PAY_WALLET_FILTERS.map((value) => ({ value, label: FILTER_LABEL[value] })),
  },
];

interface PageProps {
  searchParams: Promise<{ q?: string; filter?: string; page?: string }>;
}

/** Each store's Tallaby Pay earnings, with freeze and adjustments (chargeback fees). Frozen first, then the lowest. */
export default function TallabyPayWalletsPage({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TallabyPayWalletsContent searchParams={searchParams} />
    </Suspense>
  );
}

type WalletsInput = Parameters<typeof loadTallabyPayWallets>[0];

/** URL params: `q`, `filter`, `page`. */
async function TallabyPayWalletsContent({ searchParams }: PageProps) {
  const params = await searchParams;
  const input: WalletsInput = {
    filter: parseWalletFilter(params.filter),
    search: parseAdminSearch(params.q),
    page: parseAdminPage(params.page),
  };
  return (
    <>
      <FilterBar search={{ param: "q", placeholder: "Store or seller name" }} filters={FILTERS} />
      <Suspense key={JSON.stringify(input)} fallback={<PageSkeleton />}>
        <WalletsTable input={input} />
      </Suspense>
    </>
  );
}

const COLUMNS: AdminTableColumn[] = [
  { id: "store", header: "Store" },
  { id: "pending", header: "Pending", align: "end" },
  { id: "available", header: "Available", align: "end" },
  { id: "reserved", header: "Reserved", align: "end" },
  { id: "status", header: "Status" },
  { id: "actions", header: "", align: "end" },
];

async function WalletsTable({ input }: { input: WalletsInput }) {
  const result = await loadTallabyPayWallets(input);
  if (!result.data) return <PayLoadError error={result.error} />;
  const { rows, total, pageSize } = result.data;
  return (
    <Panel>
      <PanelHeader title={`${number(total)} store ${total === 1 ? "wallet" : "wallets"}`} description="Frozen ones first, then the lowest balance" />
      <PanelBody className="px-2 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={COLUMNS}
          emptyMessage="No store wallet matches."
          rows={rows.map((row) => ({ id: row.walletId, cells: cells(row) }))}
        />
        <AdminPager
          page={input.page}
          pages={pageCount(total, pageSize)}
          href={(to) =>
            buildHref("/tallaby-pay/wallets", {
              q: input.search,
              filter: input.filter === "all" ? null : input.filter,
              page: to > 1 ? to : null,
            })
          }
        />
      </PanelBody>
    </Panel>
  );
}

function cells(row: TallabyPayAdminWalletRow) {
  const wallet = { walletId: row.walletId, storeName: row.storeName };
  return {
    store: (
      <div className="min-w-0 sm:max-w-[280px]">
        <NameLink href={`/stores/${row.storeId}`} name={row.storeName} className="font-medium" />
        <NameLink href={`/sellers/${row.sellerId}`} name={row.sellerName} className="text-xs text-muted-foreground" />
        <Link href={`/tallaby-pay/sales?store=${row.storeId}`} className="block text-xs text-muted-foreground hover:underline">
          {number(row.sales)} {row.sales === 1 ? "sale" : "sales"}
        </Link>
      </div>
    ),
    pending: money(row.pending),
    available: <span className={cn("font-medium", isNegativeAmount(row.available) && "text-destructive-foreground")}>{money(row.available)}</span>,
    reserved: money(row.reserved),
    status: (
      <>
        <StatusBadge kind="wallet" status={row.status} />
        {row.status === "frozen" && (
          <span className="mt-1 block text-xs whitespace-normal text-muted-foreground sm:max-w-[240px]">
            <span dir="auto" className="block text-left">
              {row.frozenReason}
            </span>
            {dateTime(row.frozenAt)}
          </span>
        )}
      </>
    ),
    actions: (
      <div className="flex flex-wrap justify-end gap-2">
        <AdjustAction {...wallet} available={row.available} />
        <FreezeAction {...wallet} sellerName={row.sellerName} frozen={row.status === "frozen"} />
      </div>
    ),
  };
}
