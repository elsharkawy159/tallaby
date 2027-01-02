"use client";

import { ColumnDef } from "@tanstack/react-table";
import { AlertTriangle, Check, CheckCircle2, Eye, MoreHorizontal, X } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import Link from "next/link";
import { StoreSiteLink } from "@/app/(dashboard)/_components/entity/store-site-link";
import {
  Avatar,
  AvatarImage,
  AvatarFallback,
} from "@workspace/ui/components/avatar";
import { cn } from "@workspace/ui/lib/utils";
import { realEmail } from "@workspace/lib/customers";
import { DataTableColumnHeader } from "@/app/(dashboard)/_components/data-table/data-table-column-header";
import { getSelectColumn } from "@/app/(dashboard)/_components/data-table/data-table-select-column";
import { Pill, dateTime, money, number } from "@/components/admin-ui";
import type { DataTableFilter } from "@/app/(dashboard)/_components/data-table/data-table.types";
import type { Customer } from "../customers.types";
import {
  getCustomerContact,
  getCustomerInitials,
  getCustomerDisplayName,
  getCustomerDisplayPhone,
} from "../customers.lib";

/** Server-side filters (URL params) for the customers table. */
export const customersFilters: DataTableFilter[] = [
  {
    id: "origin",
    title: "Came from",
    options: [
      { label: "A seller's store", value: "store" },
      { label: "Marketplace", value: "marketplace" },
      { label: "No orders yet", value: "none" },
    ],
  },
  {
    id: "verification",
    title: "Verification",
    options: [
      { label: "Verified", value: "verified" },
      { label: "Unverified", value: "unverified" },
    ],
  },
  {
    id: "accountStatus",
    title: "Status",
    options: [
      { label: "Active", value: "active" },
      { label: "Suspended", value: "suspended" },
    ],
  },
  {
    id: "account",
    title: "Account",
    type: "select",
    defaultValue: "registered",
    options: [
      { label: "Registered", value: "registered" },
      { label: "Guest", value: "guest" },
      { label: "All", value: "all" },
    ],
  },
  { id: "created", title: "Joined", type: "dateRange" },
];

interface GetCustomersColumnsProps {
  onQuickView?: (customer: Customer) => void;
}

export function getCustomersColumns({
  onQuickView,
}: GetCustomersColumnsProps = {}): ColumnDef<Customer>[] {
  return [
    getSelectColumn<Customer>(),
    {
      accessorKey: "fullName",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Name" />
      ),
      enableHiding: false,
      meta: { label: "Name" },
      cell: ({ row }) => {
        const customer = row.original;
        const displayName = getCustomerDisplayName(customer);
        const initials = getCustomerInitials(customer);
        const contact = getCustomerContact(customer);

        return (
          <button
            type="button"
            title="Quick view"
            className="group flex max-w-full cursor-pointer items-center gap-3 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => onQuickView?.(customer)}
          >
            <Avatar className="h-9 w-9">
              {customer.avatarUrl && (
                <AvatarImage src={customer.avatarUrl} alt={displayName} />
              )}
              <AvatarFallback className="bg-primary-soft text-primary-ink">
                {initials}
              </AvatarFallback>
            </Avatar>
            <span className="min-w-0">
              <span className="flex items-center gap-1.5">
                <span className="block max-w-52 truncate font-medium group-hover:underline" title={displayName}>
                  {displayName}
                </span>
                {customer.isSuspended && (
                  <AlertTriangle className="size-4 shrink-0 text-destructive-foreground" aria-label="Suspended" />
                )}
                {customer.isVerified && !customer.isSuspended && (
                  <CheckCircle2 className="size-4 shrink-0 text-success" aria-label="Verified" />
                )}
              </span>
              <span className="block max-w-56 truncate text-xs text-muted-foreground" title={contact ?? undefined}>
                {contact}
              </span>
            </span>
          </button>
        );
      },
    },
    {
      accessorKey: "phone",
      header: "Phone",
      enableSorting: false,
      meta: { label: "Phone" },
      cell: ({ row }) => {
        const customer = row.original;
        const phone = getCustomerDisplayPhone(customer);
        return (
          <span className="whitespace-nowrap tabular-nums" dir="ltr">
            {phone || "—"}
          </span>
        );
      },
    },
    {
      id: "origin",
      header: "Came from",
      enableSorting: false,
      meta: { label: "Came from" },
      cell: ({ row }) => {
        const { originStore, totalOrders } = row.original;
        if (originStore) {
          return (
            <div className="space-y-0.5">
              <StoreSiteLink store={originStore} domain={originStore.domain} />
              {(totalOrders ?? 0) === 0 && (
                <p className="ms-4 text-xs text-muted-foreground">
                  Cart only, no orders yet
                </p>
              )}
            </div>
          );
        }
        return (
          <span className="text-sm text-muted-foreground">
            {(totalOrders ?? 0) > 0 ? "Marketplace" : "No orders yet"}
          </span>
        );
      },
    },
    {
      accessorKey: "totalOrders",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Orders" />
      ),
      meta: { label: "Orders", align: "end" },
      cell: ({ row }) => number(row.original.totalOrders ?? 0),
    },
    {
      accessorKey: "totalSpent",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Total spent (EGP)" />
      ),
      meta: { label: "Total spent (EGP)", align: "end" },
      cell: ({ row }) => {
        const amount = Number(row.getValue("totalSpent")) || 0;
        return (
          <span
            className={cn(
              "font-medium whitespace-nowrap",
              amount > 1000 && "text-success",
              amount === 0 && "text-muted-foreground"
            )}
          >
            {money(amount)}
          </span>
        );
      },
    },
    {
      accessorKey: "lastOrderDate",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Last order" />
      ),
      meta: { label: "Last order" },
      cell: ({ row }) => {
        const { lastOrderDate } = row.original;
        return (
          <span className="whitespace-nowrap text-muted-foreground">
            {lastOrderDate ? dateTime(lastOrderDate) : "No orders"}
          </span>
        );
      },
    },
    {
      accessorKey: "isGuest",
      header: "Account",
      enableSorting: false,
      meta: { label: "Account" },
      cell: ({ row }) =>
        row.original.isGuest ? (
          <Pill>Guest</Pill>
        ) : (
          <Pill tone="primary">Registered</Pill>
        ),
    },
    {
      accessorKey: "isVerified",
      header: "Verified",
      enableSorting: false,
      meta: { label: "Verified" },
      cell: ({ row }) => {
        const isVerified = row.getValue("isVerified") as boolean;

        return isVerified ? (
          <Check className="size-4 text-success" aria-label="Verified" />
        ) : (
          <X className="size-4 text-destructive-foreground" aria-label="Not verified" />
        );
      },
    },
    {
      id: "lastLoginAt",
      accessorFn: (customer) => (customer.lastSignIn?.state === "known" ? customer.lastSignIn.at : null),
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Last sign-in" />
      ),
      meta: { label: "Last sign-in" },
      cell: ({ row }) => {
        const { lastSignIn } = row.original;
        return (
          <span className="whitespace-nowrap text-muted-foreground">
            {lastSignIn?.state === "known" ? dateTime(lastSignIn.at) : lastSignIn?.state === "never" ? "Never" : "—"}
          </span>
        );
      },
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Joined" />
      ),
      meta: { label: "Joined" },
      cell: ({ row }) => <span className="whitespace-nowrap">{dateTime(row.original.createdAt)}</span>,
    },
    {
      id: "actions",
      enableHiding: false,
      meta: { sticky: true },
      cell: ({ row }) => {
        const customer = row.original;

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              {onQuickView && (
                <DropdownMenuItem onClick={() => onQuickView(customer)}>
                  <Eye className="mr-2 h-4 w-4" />
                  Quick view
                </DropdownMenuItem>
              )}
              <DropdownMenuItem asChild>
                <Link href={`/customers/${customer.id}`} className="w-full">
                  View profile
                </Link>
              </DropdownMenuItem>
              {realEmail(customer.email) && (
                <DropdownMenuItem asChild>
                  <a href={`mailto:${customer.email}`} className="w-full">
                    Send email
                  </a>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];
}
