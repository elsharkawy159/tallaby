"use client";

import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { Check, CreditCard, MoreHorizontal } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import {
  CopyButton,
  Pill,
  StatusBadge,
  date,
  money,
  number,
  statusMeta,
  time,
  type DataTableFilter,
} from "@/components/admin-ui";
import { ORDER_STATUSES, orderStatusChoices, PAYMENT_STATUSES } from "@/lib/orders/order-status.lib";
import { DataTableColumnHeader } from "../../_components/data-table/data-table-column-header";
import { getSelectColumn } from "../../_components/data-table/data-table-select-column";
import { customerHref, orderHref, storeHref } from "../../_components/entity/entity-href.lib";
import { formatPaymentMethodLabel, isAdminEditablePaymentMethod, orderCustomer } from "../orders.lib";
import type { Order } from "../orders.types";

/** Server-side filters (URL params) for the orders table. */
export function getOrdersFilters(paymentMethods: string[]): DataTableFilter[] {
  return [
    {
      id: "status",
      title: "Status",
      options: ORDER_STATUSES.map((value) => ({ value, label: statusMeta("order", value).label })),
    },
    {
      id: "paymentStatus",
      title: "Payment",
      options: PAYMENT_STATUSES.map((value) => ({ value, label: statusMeta("payment", value).label })),
    },
    {
      id: "paymentMethod",
      title: "Method",
      options: paymentMethods.map((value) => ({ value, label: formatPaymentMethodLabel(value) })),
    },
    {
      id: "source",
      title: "Source",
      options: [
        { value: "website", label: "Website" },
        { value: "external", label: "External" },
        { value: "storefront", label: "Seller storefront" },
      ],
    },
    { id: "created", title: "Date", type: "dateRange" },
  ];
}

interface OrdersColumnsOptions {
  onStatusChange: (order: Order, status: Order["status"]) => void;
  onMarkPaid: (order: Order) => void;
}

export function getOrdersColumns({ onStatusChange, onMarkPaid }: OrdersColumnsOptions): ColumnDef<Order>[] {
  return [
    getSelectColumn<Order>(),
    {
      accessorKey: "orderNumber",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Order" />,
      enableHiding: false,
      meta: { label: "Order" },
      cell: ({ row: { original: order } }) => (
        <>
          <span className="flex items-center">
            <Link href={orderHref(order.id)} className="font-semibold whitespace-nowrap tabular-nums hover:underline">
              {order.orderNumber}
            </Link>
            <CopyButton value={order.orderNumber} className="size-6" />
          </span>
          {order.isTest && <Pill>Test</Pill>}
        </>
      ),
    },
    {
      id: "customer",
      accessorFn: (order) => orderCustomer(order).name,
      header: "Customer",
      enableSorting: false,
      meta: { label: "Customer" },
      cell: ({ row: { original: order } }) => {
        const { name, phone, email } = orderCustomer(order);
        return (
          <div className="flex max-w-[130px] flex-col max-sm:max-w-[220px] items-start max-sm:items-end" title={email ?? undefined}>
            {order.user?.id ? (
              <Link href={customerHref(order.user.id)} title={name} className="max-w-full truncate font-medium hover:underline">
                {name}
              </Link>
            ) : (
              <span className="max-w-full truncate font-medium" title={name}>{name}</span>
            )}
            <span className="max-w-full truncate text-xs text-muted-foreground tabular-nums">
              {phone ?? email ?? "No phone"}
            </span>
          </div>
        );
      },
    },
    {
      id: "store",
      accessorFn: (order) => order.store?.name,
      header: "Store",
      enableSorting: false,
      meta: { label: "Store" },
      cell: ({ row: { original: order } }) =>
        order.store ? (
          <Link
            href={storeHref(order.store.id)}
            title={order.store.name}
            className="block max-w-[120px] truncate max-sm:max-w-[220px] hover:underline"
          >
            {order.store.name}
          </Link>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      accessorKey: "totalAmount",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Total" />,
      meta: { label: "Total", align: "end" },
      cell: ({ row: { original: order } }) => (
        <span className="font-medium whitespace-nowrap">{money(order.totalAmount, order.currency ?? undefined)}</span>
      ),
    },
    {
      accessorKey: "itemsCount",
      id: "items",
      header: "Items",
      enableSorting: false,
      meta: { label: "Items", align: "end" },
      cell: ({ row }) => number(row.original.itemsCount),
    },
    {
      accessorKey: "status",
      header: "Status",
      enableSorting: false,
      meta: { label: "Status" },
      cell: ({ row }) => <StatusBadge kind="order" status={row.original.status} />,
    },
    {
      accessorKey: "paymentStatus",
      header: "Payment",
      enableSorting: false,
      meta: { label: "Payment" },
      cell: ({ row: { original: order } }) => (
        <>
          <StatusBadge kind="payment" status={order.paymentStatus} />
          {order.paymentMethod && (
            <span className="mt-1 block text-xs whitespace-nowrap text-muted-foreground">
              {formatPaymentMethodLabel(order.paymentMethod)}
            </span>
          )}
        </>
      ),
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Date" />,
      meta: { label: "Date" },
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {date(row.original.createdAt)}
          <span className="text-xs text-muted-foreground sm:block"> {time(row.original.createdAt)}</span>
        </span>
      ),
    },
    {
      id: "actions",
      enableSorting: false,
      enableHiding: false,
      cell: ({ row: { original: order } }) => (
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="soft" size="icon" className="size-8">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>Order {order.orderNumber}</DropdownMenuLabel>
              <DropdownMenuItem asChild>
                <Link href={orderHref(order.id)}>View details</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`${orderHref(order.id)}/edit`}>Edit order</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>Change status</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {orderStatusChoices(order).map((status) => (
                    <DropdownMenuItem
                      key={status}
                      onClick={() => onStatusChange(order, status)}
                      disabled={order.status === status}
                    >
                      {statusMeta("order", status).label}
                      {order.status === status && <Check className="ml-auto" aria-hidden />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>

              {isAdminEditablePaymentMethod(order.paymentMethod) && order.paymentStatus !== "paid" && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => onMarkPaid(order)}>
                    <CreditCard />
                    Mark payment as paid
                  </DropdownMenuItem>
                </>
              )}

              {order.status !== "cancelled" && order.status !== "delivered" && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={() => onStatusChange(order, "cancelled")}>
                    Cancel order
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    },
  ];
}
