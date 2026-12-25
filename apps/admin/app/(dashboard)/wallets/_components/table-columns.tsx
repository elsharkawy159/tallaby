"use client";

import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { StatusBadge, date, dateTime, money, time, type DataTableFilter } from "@/components/admin-ui";
import { DataTableColumnHeader } from "../../_components/data-table/data-table-column-header";
import { customerHref } from "../../_components/entity/entity-href.lib";
import { topUpProviderLabel } from "../store-wallets.lib";
import { PayoutRequestActions, TopUpRequestActions, WalletLedgerButton } from "../wallets.chunks";
import { PAYOUT_STATUS_OPTIONS, TOP_UP_STATUS_OPTIONS, WALLET_STATUS_OPTIONS, describeDestination } from "../wallets.lib";
import type { PayoutRequestRow, TopUpRequestRow, WalletRow } from "../wallets.types";

export const payoutFilters: DataTableFilter[] = [
  { id: "status", title: "Status", options: PAYOUT_STATUS_OPTIONS },
];
export const topUpFilters: DataTableFilter[] = [
  { id: "status", title: "Status", options: TOP_UP_STATUS_OPTIONS },
];
export const walletFilters: DataTableFilter[] = [
  { id: "status", title: "Status", options: WALLET_STATUS_OPTIONS },
];

function UserCell({ row }: { row: { userId: string; userName: string | null; userEmail: string | null; userRole: string | null } }) {
  return (
    <div className="max-w-[170px] min-w-0 max-sm:max-w-[220px]">
      <Link href={customerHref(row.userId)} title={row.userName ?? undefined} className="block max-w-full truncate font-medium hover:underline">
        {row.userName ?? "—"}
      </Link>
      <div className="truncate text-xs text-muted-foreground" title={row.userEmail ?? undefined}>
        {row.userEmail ?? "—"} · {row.userRole ?? "—"}
      </div>
    </div>
  );
}

function WalletFiguresCell({ balance, reserved }: { balance: string; reserved: string }) {
  return (
    <div className="whitespace-nowrap">
      <div>{money(balance)}</div>
      <div className="text-xs text-muted-foreground">{money(reserved)} reserved</div>
    </div>
  );
}

const When = ({ value }: { value: string }) => (
  <span className="whitespace-nowrap">
    {date(value)}
    <span className="text-xs text-muted-foreground sm:block"> {time(value)}</span>
  </span>
);

export function getPayoutColumns(
  onChanged: () => void
): ColumnDef<PayoutRequestRow>[] {
  return [
    {
      id: "user",
      header: "Customer",
      enableHiding: false,
      meta: { label: "Customer" },
      cell: ({ row }) => (
        <UserCell row={row.original} />
      ),
    },
    {
      accessorKey: "amount",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Amount" />
      ),
      meta: { label: "Amount", align: "end" },
      cell: ({ row }) => (
        <span className="font-semibold whitespace-nowrap">{money(row.original.amount)}</span>
      ),
    },
    {
      id: "destination",
      header: "Destination",
      meta: { label: "Destination" },
      cell: ({ row }) => (
        <div>
          <div className="capitalize">{topUpProviderLabel(row.original.method).replaceAll("_", " ")}</div>
          {/* In full: this is what the admin copies to send the money. */}
          <div className="max-w-[190px] text-xs whitespace-normal text-muted-foreground [overflow-wrap:anywhere]">
            {describeDestination(row.original.destination)}
          </div>
        </div>
      ),
    },
    {
      id: "wallet",
      header: "Wallet",
      meta: { label: "Wallet", align: "end" },
      cell: ({ row }) => (
        <WalletFiguresCell
          balance={row.original.walletBalance}
          reserved={row.original.walletReservedBalance}
        />
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      enableSorting: false,
      meta: { label: "Status" },
      cell: ({ row }) => (
        <StatusBadge kind="payout" status={row.original.status} />
      ),
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Requested" />
      ),
      meta: { label: "Requested" },
      cell: ({ row }) => (
        <When value={row.original.createdAt} />
      ),
    },
    {
      id: "actions",
      enableHiding: false,
      cell: ({ row }) => (
        <PayoutRequestActions request={row.original} onChanged={onChanged} />
      ),
    },
  ];
}

export function getTopUpColumns(
  onChanged: () => void
): ColumnDef<TopUpRequestRow>[] {
  return [
    {
      id: "user",
      header: "Customer",
      enableHiding: false,
      meta: { label: "Customer" },
      cell: ({ row }) => (
        <UserCell row={row.original} />
      ),
    },
    {
      accessorKey: "amount",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Amount" />
      ),
      meta: { label: "Amount", align: "end" },
      cell: ({ row }) => (
        <span className="font-semibold whitespace-nowrap">{money(row.original.amount)}</span>
      ),
    },
    {
      id: "method",
      header: "Method",
      meta: { label: "Method" },
      cell: ({ row }) => {
        const request = row.original;
        return (
          <div>
            <div>{topUpProviderLabel(request.provider)}</div>
            {request.paymentSelfReported ? (
              <div className="text-xs text-success">
                Self-reported
                {request.paymentSelfReportedAt
                  ? ` · ${dateTime(request.paymentSelfReportedAt)}`
                  : ""}
              </div>
            ) : (
              ["pending", "processing"].includes(request.status) && (
                <div className="text-xs text-muted-foreground">Awaiting transfer</div>
              )
            )}
          </div>
        );
      },
    },
    {
      id: "wallet",
      header: "Wallet",
      meta: { label: "Wallet", align: "end" },
      cell: ({ row }) => (
        <WalletFiguresCell
          balance={row.original.walletBalance}
          reserved={row.original.walletReservedBalance}
        />
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      enableSorting: false,
      meta: { label: "Status" },
      cell: ({ row }) => (
        <div>
          <StatusBadge kind="topUp" status={row.original.status} />
          {row.original.failureReason ? (
            <div
              className="mt-1 max-w-40 truncate text-xs text-muted-foreground"
              title={row.original.failureReason}
            >
              {row.original.failureReason}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Requested" />
      ),
      meta: { label: "Requested" },
      cell: ({ row }) => (
        <When value={row.original.createdAt} />
      ),
    },
    {
      id: "actions",
      enableHiding: false,
      cell: ({ row }) => (
        <TopUpRequestActions request={row.original} onChanged={onChanged} />
      ),
    },
  ];
}

export function getWalletColumns(): ColumnDef<WalletRow>[] {
  return [
    {
      id: "user",
      header: "Customer",
      enableHiding: false,
      meta: { label: "Customer" },
      cell: ({ row }) => (
        <UserCell row={row.original} />
      ),
    },
    {
      accessorKey: "availableBalance",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Available" />
      ),
      meta: { label: "Available", align: "end" },
      cell: ({ row }) => (
        <span className="font-semibold">
          {money(row.original.availableBalance)}
        </span>
      ),
    },
    {
      accessorKey: "balance",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Balance" />
      ),
      meta: { label: "Balance", align: "end" },
      cell: ({ row }) => money(row.original.balance),
    },
    {
      accessorKey: "reservedBalance",
      header: "Reserved",
      enableSorting: false,
      meta: { label: "Reserved", align: "end" },
      cell: ({ row }) => money(row.original.reservedBalance),
    },
    {
      accessorKey: "status",
      header: "Status",
      enableSorting: false,
      meta: { label: "Status" },
      cell: ({ row }) => (
        <StatusBadge kind="wallet" status={row.original.status} />
      ),
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Opened" />
      ),
      meta: { label: "Opened" },
      cell: ({ row }) => (
        <When value={row.original.createdAt} />
      ),
    },
    {
      id: "actions",
      enableHiding: false,
      cell: ({ row }) => (
        <div className="text-right">
          <WalletLedgerButton wallet={row.original} />
        </div>
      ),
    },
  ];
}
