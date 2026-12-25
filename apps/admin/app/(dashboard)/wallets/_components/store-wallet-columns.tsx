"use client";

import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { TriangleAlert } from "lucide-react";
import type { AdminStoreWalletEntryRow, AdminStoreWalletRow, StoreWalletAuditRow } from "@workspace/lib/admin/server";
import { Button } from "@workspace/ui/components/button";
import { Pill, StatusBadge, date, dateTime, number, time, type DataTableFilter } from "@/components/admin-ui";
import { AuditChange } from "../../_components/audit-change";
import { DataTableColumnHeader } from "../../_components/data-table/data-table-column-header";
import { auditActionLabel } from "../../sellers/[id]/seller-admin.lib";
import { TopUpReviewActions } from "../store-wallet-actions.client";
import type { StoreTopUpWithProof } from "../store-wallets.data";
import {
  BALANCE_OPTIONS,
  CHECK_OPTIONS,
  DIRECTION_OPTIONS,
  ENTRY_TYPE_OPTIONS,
  TOP_UP_PROVIDER_OPTIONS,
  TOP_UP_STATUS_OPTIONS,
  WALLET_STATUS_OPTIONS,
  egp,
  entryTypeLabel,
  shortId,
  signClass,
  topUpCreditLabel,
  topUpProviderLabel,
  walletMoney,
} from "../store-wallets.lib";

export const storeWalletFilters: DataTableFilter[] = [
  { id: "balance", title: "Balance", options: BALANCE_OPTIONS },
  { id: "status", title: "Wallet status", options: WALLET_STATUS_OPTIONS },
  { id: "check", title: "Ledger check", options: CHECK_OPTIONS },
];

export const storeWalletEntryFilters: DataTableFilter[] = [
  { id: "type", title: "Type", options: ENTRY_TYPE_OPTIONS },
  { id: "direction", title: "Direction", type: "select", options: DIRECTION_OPTIONS, allLabel: "Credits and debits" },
  { id: "created", title: "Date", type: "dateRange" },
];

export const storeTopUpFilters: DataTableFilter[] = [
  { id: "status", title: "Status", options: TOP_UP_STATUS_OPTIONS },
  { id: "provider", title: "Method", options: TOP_UP_PROVIDER_OPTIONS },
];

const sellerWalletHref = (sellerId: string) => `/wallets/sellers/${sellerId}`;

function SellerLink({ sellerId, name }: { sellerId: string; name: string | null }) {
  return (
    <Link
      href={sellerWalletHref(sellerId)}
      title={name ?? undefined}
      className="block max-w-[150px] truncate font-medium hover:underline max-sm:max-w-[220px]"
    >
      {name ?? shortId(sellerId)}
    </Link>
  );
}

function When({ value }: { value: string | null }) {
  if (!value) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="whitespace-nowrap">
      {date(value)}
      <span className="text-xs text-muted-foreground sm:block"> {time(value)}</span>
    </span>
  );
}

function Money({ value, currency, bold = false }: { value: string | null; currency: string | null; bold?: boolean }) {
  if (value === null) return <span className="text-muted-foreground">—</span>;
  return <span className={`whitespace-nowrap tabular-nums ${bold ? "font-semibold" : ""} ${signClass(value)}`}>{walletMoney(value, currency)}</span>;
}

/* Wallets ------------------------------------------------------------------ */

export function getStoreWalletColumns(): ColumnDef<AdminStoreWalletRow>[] {
  return [
    {
      id: "name",
      accessorKey: "sellerName",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Seller" />,
      enableHiding: false,
      meta: { label: "Seller" },
      cell: ({ row }) => (
        <div className="min-w-0">
          <SellerLink sellerId={row.original.sellerId} name={row.original.sellerName} />
          <div className="max-w-[180px] truncate text-xs text-muted-foreground max-sm:max-w-[220px]" title={row.original.sellerEmail ?? undefined}>
            {row.original.sellerEmail ?? "—"}
          </div>
        </div>
      ),
    },
    {
      id: "balance",
      accessorKey: "balance",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Balance" />,
      meta: { label: "Balance", align: "end" },
      cell: ({ row }) => (
        <div>
          <Money value={row.original.balance} currency={row.original.currency} bold />
          {row.original.mismatch && (
            <div className="flex items-center justify-end gap-1 text-xs font-medium whitespace-nowrap text-destructive-foreground">
              <TriangleAlert className="size-3" aria-hidden /> Ledger {walletMoney(row.original.ledgerTotal, row.original.currency)}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "walletStatus",
      header: "Wallet",
      meta: { label: "Wallet" },
      cell: ({ row }) =>
        row.original.walletStatus ? (
          <StatusBadge kind="wallet" status={row.original.walletStatus} />
        ) : (
          <span className="text-xs text-muted-foreground">Not opened yet</span>
        ),
    },
    {
      id: "negativeLimit",
      header: "Negative limit",
      meta: { label: "Negative limit", align: "end" },
      cell: ({ row }) =>
        row.original.negativeLimit ? (
          <span className="whitespace-nowrap">{walletMoney(`-${row.original.negativeLimit}`, row.original.currency)}</span>
        ) : (
          <span className="text-xs text-muted-foreground">None</span>
        ),
    },
    {
      id: "entries",
      header: "Entries",
      meta: { label: "Entries", align: "end" },
      cell: ({ row }) => number(row.original.entryCount),
    },
    {
      id: "lastEntryAt",
      accessorKey: "lastEntryAt",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Last entry" />,
      meta: { label: "Last entry" },
      cell: ({ row }) => <When value={row.original.lastEntryAt} />,
    },
    {
      id: "pendingTopUps",
      header: "To review",
      meta: { label: "Top-ups to review" },
      cell: ({ row }) =>
        row.original.pendingTopUps > 0 ? (
          <Pill tone="warning">
            {number(row.original.pendingTopUps)} {row.original.pendingTopUps === 1 ? "top-up" : "top-ups"}
          </Pill>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      id: "actions",
      enableHiding: false,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button asChild size="sm" variant="outline">
            <Link href={sellerWalletHref(row.original.sellerId)}>Open wallet</Link>
          </Button>
        </div>
      ),
    },
  ];
}

/* Ledger ------------------------------------------------------------------- */

function Reference({ entry }: { entry: AdminStoreWalletEntryRow }) {
  if (entry.orderId) {
    return (
      <Link href={`/orders/${entry.orderId}`} className="text-xs whitespace-nowrap hover:underline">
        Order {shortId(entry.orderId)}
      </Link>
    );
  }
  if (!entry.referenceType) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <span
      className="block max-w-[110px] truncate font-mono text-xs max-sm:max-w-[200px]"
      title={`${entry.referenceType}:${entry.referenceId ?? ""}`}
    >
      {entry.referenceType}:{entry.referenceId ?? ""}
    </span>
  );
}

export function getStoreWalletEntryColumns({ showSeller }: { showSeller: boolean }): ColumnDef<AdminStoreWalletEntryRow>[] {
  const columns: ColumnDef<AdminStoreWalletEntryRow>[] = [
    {
      id: "createdAt",
      accessorKey: "createdAt",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Date" />,
      meta: { label: "Date" },
      cell: ({ row }) => <When value={row.original.createdAt} />,
    },
  ];
  if (showSeller) {
    columns.push({
      id: "seller",
      header: "Seller",
      meta: { label: "Seller" },
      cell: ({ row }) => <SellerLink sellerId={row.original.sellerId} name={row.original.sellerName} />,
    });
  }
  columns.push(
    {
      id: "type",
      header: "Type",
      meta: { label: "Type" },
      cell: ({ row }) => (
        <div className="max-w-[170px] max-sm:max-w-[220px]">
          <div className="font-medium">{entryTypeLabel(row.original.type)}</div>
          {row.original.description && (
            <div className="truncate text-xs text-muted-foreground" title={row.original.description}>
              {row.original.description}
            </div>
          )}
          {row.original.reason && row.original.reason !== row.original.description && (
            <div className="truncate text-xs text-muted-foreground" title={row.original.reason}>
              Reason: {row.original.reason}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "store",
      header: "Store",
      meta: { label: "Store" },
      cell: ({ row }) => (
        <span className="block max-w-[110px] truncate max-sm:max-w-[200px]" title={row.original.storeName ?? undefined}>
          {row.original.storeName ?? "Account"}
        </span>
      ),
    },
    {
      id: "reference",
      header: "Reference",
      meta: { label: "Reference" },
      cell: ({ row }) => <Reference entry={row.original} />,
    },
    {
      id: "amount",
      accessorKey: "amount",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Amount" />,
      meta: { label: "Amount", align: "end" },
      cell: ({ row }) => <Money value={row.original.amount} currency={row.original.currency} bold />,
    },
    {
      id: "balance",
      header: "Balance after",
      meta: { label: "Balance after", align: "end" },
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          <Money value={row.original.balanceAfter} currency={row.original.currency} />
          {row.original.balanceBefore !== null && (
            <div className="text-xs text-muted-foreground">was {walletMoney(row.original.balanceBefore, row.original.currency)}</div>
          )}
        </div>
      ),
    },
    {
      id: "by",
      header: "By",
      meta: { label: "Posted by" },
      cell: ({ row }) => (
        <span className="block max-w-[80px] truncate text-xs text-muted-foreground max-sm:max-w-[200px]" title={row.original.createdByName ?? undefined}>
          {row.original.createdBy ? (row.original.createdByName ?? "Admin") : "System"}
        </span>
      ),
    },
  );
  return columns;
}

/* Top-ups ------------------------------------------------------------------ */

const topUpReference = (row: StoreTopUpWithProof) =>
  row.senderPhone ?? row.providerTransactionId ?? row.providerReference ?? "—";

export function getStoreTopUpColumns({ showSeller }: { showSeller: boolean }): ColumnDef<StoreTopUpWithProof>[] {
  const columns: ColumnDef<StoreTopUpWithProof>[] = [
    {
      id: "createdAt",
      accessorKey: "createdAt",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Requested" />,
      meta: { label: "Requested" },
      cell: ({ row }) => <When value={row.original.createdAt} />,
    },
  ];
  if (showSeller) {
    columns.push({
      id: "seller",
      header: "Seller",
      meta: { label: "Seller" },
      cell: ({ row }) => <SellerLink sellerId={row.original.sellerId} name={row.original.sellerName} />,
    });
  }
  columns.push(
    {
      id: "amount",
      accessorKey: "amount",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Paid" />,
      meta: { label: "Paid", align: "end" },
      cell: ({ row }) => {
        const credit = topUpCreditLabel(row.original);
        return (
          <div>
            <span className="font-semibold whitespace-nowrap">{egp(row.original.amount)}</span>
            {credit && <div className="text-xs whitespace-nowrap text-muted-foreground">Credits {credit}</div>}
          </div>
        );
      },
    },
    {
      id: "method",
      header: "Method",
      meta: { label: "Method" },
      cell: ({ row }) => (
        <div>
          <div>{topUpProviderLabel(row.original.provider)}</div>
          <div className="max-w-[120px] truncate font-mono text-xs text-muted-foreground max-sm:max-w-[200px]" title={topUpReference(row.original)}>
            {topUpReference(row.original)}
          </div>
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      meta: { label: "Status" },
      cell: ({ row }) => (
        <div className="max-w-[165px]">
          <StatusBadge kind="topUp" status={row.original.status} />
          {row.original.failureReason && (
            <div className="truncate text-xs text-destructive-foreground" title={row.original.failureReason}>
              {row.original.failureReason}
            </div>
          )}
          {row.original.status !== "pending" && (
            <div className="text-xs text-muted-foreground">Updated {dateTime(row.original.updatedAt)}</div>
          )}
        </div>
      ),
    },
    {
      id: "actions",
      enableHiding: false,
      cell: ({ row }) => <TopUpReviewActions row={row.original} />,
    },
  );
  return columns;
}

/* Audit -------------------------------------------------------------------- */

export function getStoreWalletAuditColumns({ showSeller }: { showSeller: boolean }): ColumnDef<StoreWalletAuditRow>[] {
  const columns: ColumnDef<StoreWalletAuditRow>[] = [
    {
      id: "createdAt",
      header: "Date",
      meta: { label: "Date" },
      cell: ({ row }) => <When value={row.original.createdAt} />,
    },
  ];
  if (showSeller) {
    columns.push({
      id: "seller",
      header: "Seller",
      meta: { label: "Seller" },
      cell: ({ row }) => <SellerLink sellerId={row.original.sellerId} name={row.original.sellerName} />,
    });
  }
  columns.push(
    {
      id: "action",
      header: "Action",
      meta: { label: "Action" },
      cell: ({ row }) => <span className="font-medium">{auditActionLabel(row.original.action)}</span>,
    },
    {
      id: "change",
      header: "Change",
      meta: { label: "Change" },
      cell: ({ row }) => (
        <AuditChange before={row.original.before} after={row.original.after} className="whitespace-normal sm:w-64" />
      ),
    },
    {
      id: "reason",
      header: "Reason",
      meta: { label: "Reason" },
      cell: ({ row }) => (
        <div className="whitespace-normal [overflow-wrap:anywhere] sm:w-44">{row.original.reason}</div>
      ),
    },
    {
      id: "actor",
      header: "Admin",
      meta: { label: "Admin" },
      cell: ({ row }) => (
        <span className="block max-w-[140px] truncate text-xs text-muted-foreground max-sm:max-w-[200px]" title={row.original.actorName ?? undefined}>
          {row.original.actorName ?? "—"}
        </span>
      ),
    },
  );
  return columns;
}
