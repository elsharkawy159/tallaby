"use client";

import { useCallback, useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";

import { DataTable } from "@/components/admin-ui";
import {
  getPayoutColumns,
  getTopUpColumns,
  getWalletColumns,
  payoutFilters,
  topUpFilters,
  walletFilters,
} from "./_components/table-columns";
import { WALLETS_DEFAULT_SORT } from "./wallets.params";
import type { PayoutRequestRow, TopUpRequestRow, WalletRow } from "./wallets.types";

type CustomerWalletsTableData =
  | { tab: "payouts"; rows: PayoutRequestRow[] }
  | { tab: "topups"; rows: TopUpRequestRow[] }
  | { tab: "wallets"; rows: WalletRow[] };

/** One server-paged table of the customer wallets view. */
export function CustomerWalletsTable({ data, totalCount }: { data: CustomerWalletsTableData; totalCount: number }) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();

  // Row actions change balances and counts; re-render the server page in place.
  const refresh = useCallback(() => {
    startRefresh(() => router.refresh());
  }, [router]);

  const payoutColumns = useMemo(() => getPayoutColumns(refresh), [refresh]);
  const topUpColumns = useMemo(() => getTopUpColumns(refresh), [refresh]);
  const walletColumns = useMemo(() => getWalletColumns(), []);

  const common = {
    enableRowSelection: false,
    isLoading: isRefreshing,
    serverSide: {
      rowCount: totalCount,
      defaultSort: WALLETS_DEFAULT_SORT[data.tab],
      searchPlaceholder: "Customer name or email",
    },
  };

  switch (data.tab) {
    case "payouts":
      return (
        <DataTable
          key="payouts"
          {...common}
          columns={payoutColumns}
          data={data.rows}
          getRowId={(row) => row.id}
          filterableColumns={payoutFilters}
          emptyMessage="No payout requests match these filters."
        />
      );
    case "topups":
      return (
        <DataTable
          key="topups"
          {...common}
          columns={topUpColumns}
          data={data.rows}
          getRowId={(row) => row.id}
          filterableColumns={topUpFilters}
          emptyMessage="No top-ups match these filters."
        />
      );
    case "wallets":
      return (
        <DataTable
          key="wallets"
          {...common}
          columns={walletColumns}
          data={data.rows}
          getRowId={(row) => row.id}
          filterableColumns={walletFilters}
          emptyMessage="No customer wallets match these filters."
        />
      );
  }
}
