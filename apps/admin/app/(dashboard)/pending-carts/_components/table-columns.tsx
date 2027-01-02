"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Pill, date, dateTime, money, number, time, type DataTableFilter } from "@/components/admin-ui";
import { DataTableColumnHeader } from "../../_components/data-table/data-table-column-header";
import { StoreSiteLink } from "../../_components/entity/store-site-link";
import { getCartContactPhone, getContactEmail, getCustomerName, shortenId } from "../pending-carts.lib";
import type { PendingCart } from "../pending-carts.types";

/** Server-side filters (URL params) for the pending carts table. */
export const pendingCartsFilters: DataTableFilter[] = [
  {
    id: "source",
    title: "Store",
    options: [
      { value: "store", label: "A seller's store" },
      { value: "marketplace", label: "Marketplace" },
    ],
  },
  {
    id: "reminder",
    title: "Reminder",
    options: [
      { value: "reminded", label: "Reminded" },
      { value: "not-reminded", label: "Not reminded" },
    ],
  },
  {
    id: "customer",
    title: "Customer type",
    options: [
      { value: "registered", label: "Registered" },
      { value: "guest", label: "Guest" },
    ],
  },
  {
    id: "marketing",
    title: "Marketing",
    options: [
      { value: "opted-in", label: "Opted in" },
      { value: "opted-out", label: "Opted out" },
    ],
  },
];

export function getPendingCartsColumns(onQuickView: (cart: PendingCart) => void): ColumnDef<PendingCart>[] {
  return [
    {
      id: "customer",
      accessorFn: (cart) => getCustomerName(cart),
      header: "Customer",
      enableSorting: false,
      enableHiding: false,
      meta: { label: "Customer" },
      cell: ({ row: { original: cart } }) => (
        <button type="button" onClick={() => onQuickView(cart)} className="group block max-w-[170px] text-left max-sm:max-w-[240px]">
          <span className="block truncate font-medium group-hover:underline" title={getCustomerName(cart)}>
            {getCustomerName(cart)}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {getContactEmail(cart) ?? getCartContactPhone(cart) ?? "No contact"}
          </span>
          <span className="block text-xs text-muted-foreground">
            {cart.user?.isGuest ? "Guest" : "Registered"}, marketing {cart.user?.receiveMarketingEmails ? "on" : "off"}
          </span>
        </button>
      ),
    },
    {
      accessorKey: "id",
      header: "Cart ID",
      enableSorting: false,
      enableHiding: false,
      meta: { label: "Cart ID" },
      cell: ({ row: { original: cart } }) => (
        <button
          type="button"
          onClick={() => onQuickView(cart)}
          title="Open the cart"
          className="font-mono text-xs text-primary-ink hover:underline"
        >
          {shortenId(cart.id)}
        </button>
      ),
    },
    {
      id: "store",
      accessorFn: (cart) => cart.store?.name ?? "Marketplace",
      header: "Store",
      enableSorting: false,
      meta: { label: "Store" },
      cell: ({ row: { original: { store } } }) =>
        store ? (
          <StoreSiteLink store={store} domain={store.domain} />
        ) : (
          <span className="text-muted-foreground">Marketplace</span>
        ),
    },
    {
      accessorKey: "itemCount",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Items" />,
      meta: { label: "Items", align: "end" },
      cell: ({ row }) => number(row.original.itemCount),
    },
    {
      accessorKey: "totalValue",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Value" />,
      meta: { label: "Value", align: "end" },
      cell: ({ row: { original: cart } }) => (
        <span className="font-medium whitespace-nowrap">{money(cart.totalValue, cart.currency)}</span>
      ),
    },
    {
      id: "reminder",
      accessorFn: (cart) => (cart.reminderSentAt ? "reminded" : "not-reminded"),
      header: "Reminder",
      enableSorting: false,
      meta: { label: "Reminder" },
      cell: ({ row: { original: cart } }) =>
        cart.reminderSentAt ? (
          <span title={dateTime(cart.reminderSentAt)}>
            <Pill tone="success">Reminded</Pill>
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      accessorKey: "lastActivity",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Last activity" />,
      meta: { label: "Last activity" },
      cell: ({ row: { original: cart } }) => (
        <>
          <span className="block whitespace-nowrap">{date(cart.lastActivity)}</span>
          <span className="block text-xs whitespace-nowrap text-muted-foreground">
            {time(cart.lastActivity)}
            {cart.isAbandoned && ", abandoned"}
          </span>
        </>
      ),
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Created" />,
      meta: { label: "Created" },
      cell: ({ row: { original: cart } }) => (
        <span className="whitespace-nowrap text-muted-foreground" title={dateTime(cart.createdAt)}>
          {dateTime(cart.createdAt)}
        </span>
      ),
    },
  ];
}
