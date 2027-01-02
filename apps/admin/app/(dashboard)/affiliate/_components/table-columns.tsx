"use client";

import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { StatusBadge, dateTime, money, number } from "@/components/admin-ui";
import { DataTableColumnHeader } from "@/app/(dashboard)/_components/data-table/data-table-column-header";
import { EntityAvatar } from "@/app/(dashboard)/_components/entity/entity-avatar";
import type { AffiliateListRow } from "../affiliate.types";

type NumberKey = "totalOrders" | "deliveredOrders" | "pendingProfit" | "totalProfit" | "walletBalance";

const numberColumn = (accessorKey: NumberKey, label: string, format: (value: string | number) => string): ColumnDef<AffiliateListRow> => ({
  accessorKey,
  meta: { label, align: "end" },
  header: ({ column }) => <DataTableColumnHeader column={column} title={label} />,
  cell: ({ row }) => <span className="whitespace-nowrap">{format(row.original[accessorKey])}</span>,
});

export const affiliateColumns: ColumnDef<AffiliateListRow>[] = [
  {
    accessorKey: "fullName",
    enableSorting: false,
    enableHiding: false,
    meta: { label: "Affiliate" },
    header: "Affiliate",
    cell: ({ row }) => {
      const affiliate = row.original;
      const name = affiliate.fullName || "—";
      return (
        <Link href={`/affiliate/${affiliate.affiliateId}`} className="group flex max-w-full items-center gap-3">
          <EntityAvatar name={affiliate.fullName || affiliate.email} src={affiliate.avatarUrl} seed={affiliate.userId} />
          <span className="min-w-0">
            <span className="block truncate font-medium group-hover:underline sm:max-w-40" title={name}>
              {name}
            </span>
            <span className="block truncate text-xs text-muted-foreground sm:max-w-40" title={affiliate.email ?? undefined}>
              {affiliate.email}
            </span>
          </span>
        </Link>
      );
    },
  },
  {
    accessorKey: "code",
    enableSorting: false,
    meta: { label: "Code" },
    header: "Code",
    cell: ({ row }) => <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{row.original.code}</code>,
  },
  {
    accessorKey: "status",
    enableSorting: false,
    meta: { label: "Status" },
    header: "Status",
    cell: ({ row }) => <StatusBadge kind="coupon" status={row.original.status} />,
  },
  {
    accessorKey: "createdAt",
    meta: { label: "Joined" },
    header: ({ column }) => <DataTableColumnHeader column={column} title="Joined" />,
    cell: ({ row }) => <span className="whitespace-nowrap">{dateTime(row.original.createdAt)}</span>,
  },
  numberColumn("totalOrders", "Orders", number),
  numberColumn("deliveredOrders", "Delivered", number),
  numberColumn("pendingProfit", "Pending", (value) => money(value)),
  numberColumn("totalProfit", "Profit", (value) => money(value)),
  numberColumn("walletBalance", "Wallet", (value) => money(value)),
];
