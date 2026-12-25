"use client";

import { useMemo } from "react";
import type {
  AdminStoreWalletEntryRow,
  AdminStoreWalletRow,
  StoreWalletAuditRow,
} from "@workspace/lib/admin/server";

import { DataTable } from "@/components/admin-ui";
import {
  getStoreTopUpColumns,
  getStoreWalletAuditColumns,
  getStoreWalletColumns,
  getStoreWalletEntryColumns,
  storeTopUpFilters,
  storeWalletEntryFilters,
  storeWalletFilters,
} from "./_components/store-wallet-columns";
import type { StoreTopUpWithProof } from "./store-wallets.data";
import { STORE_WALLETS_DEFAULT_SORT, type StoreWalletsTab } from "./store-wallets.params";

export type StoreWalletTableData =
  | { tab: "wallets"; rows: AdminStoreWalletRow[] }
  | { tab: "topups"; rows: StoreTopUpWithProof[] }
  | { tab: "ledger"; rows: AdminStoreWalletEntryRow[] }
  | { tab: "audit"; rows: StoreWalletAuditRow[] };

/** What the search box looks in: every seller's rows, or one seller's. */
const SEARCH: Record<Exclude<StoreWalletsTab, "credits">, { all?: string; one?: string }> = {
  wallets: { all: "Seller name or email" },
  topups: { all: "Seller, reference or phone", one: "Reference or phone" },
  ledger: { all: "Seller, description or order id", one: "Description, reference or order id" },
  audit: {},
};

/**
 * One server-paged table for the store wallet screens. Used by /wallets (all
 * sellers) and /wallets/sellers/[sellerId] (one seller, `showSeller` false).
 * Row actions refresh the server page themselves.
 */
export function StoreWalletTable({
  data,
  totalCount,
  showSeller,
}: {
  data: StoreWalletTableData;
  totalCount: number;
  showSeller: boolean;
}) {
  const walletColumns = useMemo(() => getStoreWalletColumns(), []);
  const entryColumns = useMemo(() => getStoreWalletEntryColumns({ showSeller }), [showSeller]);
  const topUpColumns = useMemo(() => getStoreTopUpColumns({ showSeller }), [showSeller]);
  const auditColumns = useMemo(() => getStoreWalletAuditColumns({ showSeller }), [showSeller]);

  const common = {
    enableRowSelection: false,
    serverSide: {
      rowCount: totalCount,
      defaultSort: STORE_WALLETS_DEFAULT_SORT[data.tab],
      searchPlaceholder: showSeller ? SEARCH[data.tab].all : SEARCH[data.tab].one,
    },
  };

  switch (data.tab) {
    case "wallets":
      return (
        <DataTable
          key="wallets"
          {...common}
          columns={walletColumns}
          data={data.rows}
          getRowId={(row) => row.sellerId}
          filterableColumns={storeWalletFilters}
          emptyMessage="No store wallets match these filters."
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
          filterableColumns={storeTopUpFilters}
          emptyMessage="No top-ups match these filters."
        />
      );
    case "ledger":
      return (
        <DataTable
          key="ledger"
          {...common}
          columns={entryColumns}
          data={data.rows}
          getRowId={(row) => row.id}
          filterableColumns={storeWalletEntryFilters}
          emptyMessage="No transactions match these filters."
        />
      );
    case "audit":
      return (
        <DataTable
          key="audit"
          {...common}
          columns={auditColumns}
          data={data.rows}
          getRowId={(row) => row.id}
          emptyMessage="No admin wallet changes yet."
        />
      );
  }
}
