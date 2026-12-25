"use client";

import type { ColumnDef } from "@tanstack/react-table";
import {
  CheckCircle,
  Copy,
  MoreHorizontal,
  Pencil,
  Trash2,
  XCircle,
} from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import {
  CopyButton,
  StatusBadge,
  copyText,
  date,
  money,
  number,
  statusMeta,
  type DataTableFilter,
} from "@/components/admin-ui";
import { COUPON_STATES } from "@workspace/lib/admin";
import { DataTableColumnHeader } from "../../_components/data-table/data-table-column-header";
import { DISCOUNT_TYPE_LABELS, formatCouponDiscount, getCouponState } from "../coupons.lib";
import type { AdminCoupon } from "../coupons.types";

export const COUPON_FILTERS: DataTableFilter[] = [
  {
    id: "state",
    title: "Status",
    options: COUPON_STATES.map((state) => ({ value: state, label: statusMeta("coupon", state).label })),
  },
  {
    id: "type",
    title: "Type",
    options: Object.entries(DISCOUNT_TYPE_LABELS).map(([value, label]) => ({
      value,
      label,
    })),
  },
];

interface CouponColumnsOptions {
  onEdit: (coupon: AdminCoupon) => void;
  onToggleActive: (coupon: AdminCoupon) => void;
  onDelete: (coupon: AdminCoupon) => void;
  isBusy: (couponId: string) => boolean;
}

export function getCouponsColumns({
  onEdit,
  onToggleActive,
  onDelete,
  isBusy,
}: CouponColumnsOptions): ColumnDef<AdminCoupon>[] {
  return [
    {
      id: "code",
      accessorKey: "code",
      meta: { label: "Code" },
      header: ({ column }) => <DataTableColumnHeader column={column} title="Code" />,
      cell: ({ row }) => (
        <div className="max-w-[240px]">
          <div className="flex items-center gap-1">
            <span className="rounded border bg-muted px-2 py-0.5 font-mono text-[13px] font-medium">{row.original.code}</span>
            <CopyButton value={row.original.code} />
          </div>
          <p className="mt-1 truncate text-xs text-muted-foreground" title={row.original.name}>
            {row.original.name}
          </p>
        </div>
      ),
    },
    {
      id: "discountValue",
      accessorKey: "discountValue",
      meta: { label: "Discount" },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Discount" />
      ),
      cell: ({ row }) => (
        <div className="whitespace-nowrap">
          <p className="font-medium">{formatCouponDiscount(row.original)}</p>
          {row.original.minimumPurchase && (
            <p className="text-xs text-muted-foreground">
              Min. order {money(row.original.minimumPurchase)}
            </p>
          )}
        </div>
      ),
    },
    {
      id: "usageCount",
      accessorKey: "usageCount",
      meta: { label: "Usage", align: "end" },
      header: ({ column }) => <DataTableColumnHeader column={column} title="Usage" />,
      cell: ({ row }) => {
        const used = row.original.usageCount ?? 0;
        const limit = row.original.usageLimit;
        return (
          <div className="whitespace-nowrap tabular-nums">
            <p className="font-medium">
              {number(used)}
              {limit ? (
                <span className="font-normal text-muted-foreground">
                  {" "}
                  / {number(limit)}
                </span>
              ) : null}
            </p>
            <p className="text-xs text-muted-foreground">
              {row.original.isOneTimeUse
                ? "Once per customer"
                : row.original.perUserLimit
                  ? `${row.original.perUserLimit} per customer`
                  : "Unlimited per customer"}
            </p>
          </div>
        );
      },
    },
    {
      id: "expiresAt",
      accessorKey: "expiresAt",
      meta: { label: "Validity" },
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Validity" />
      ),
      cell: ({ row }) => (
        <div className="whitespace-nowrap text-sm">
          <p>{date(row.original.startsAt)}</p>
          <p className="text-muted-foreground">
            → {date(row.original.expiresAt)}
          </p>
        </div>
      ),
    },
    {
      id: "state",
      meta: { label: "Status" },
      header: "Status",
      enableSorting: false,
      cell: ({ row }) => {
        return <StatusBadge kind="coupon" status={getCouponState(row.original)} />;
      },
    },
    {
      id: "actions",
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => {
        const coupon = row.original;
        return (
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="soft"
                  size="icon"
                  className="size-8"
                  disabled={isBusy(coupon.id)}
                >
                  <span className="sr-only">Open menu</span>
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                <DropdownMenuItem onClick={() => onEdit(coupon)}>
                  <Pencil className="size-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => copyText(coupon.code)}>
                  <Copy className="size-4" />
                  Copy code
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onToggleActive(coupon)}>
                  {coupon.isActive ? (
                    <>
                      <XCircle className="size-4" />
                      Deactivate
                    </>
                  ) : (
                    <>
                      <CheckCircle className="size-4" />
                      Activate
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => onDelete(coupon)}
                >
                  <Trash2 className="size-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];
}
