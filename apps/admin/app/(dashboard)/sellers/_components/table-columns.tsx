"use client";

import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { CheckCircle, MoreHorizontal } from "lucide-react";
import { HEARD_ABOUT_US_LABELS, HEARD_ABOUT_US_SOURCES, isHeardAboutUsSource } from "@workspace/lib/sellers";
import { Button } from "@workspace/ui/components/button";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { DataTableColumnHeader } from "../../_components/data-table/data-table-column-header";
import type { DataTableFilter } from "../../_components/data-table/data-table.types";
import { StatusBadge, dateTime, money, number } from "@/components/admin-ui";
import { SellerTrialBadge } from "../sellers.chunks";
import { SELLER_TRIAL_LABELS, SELLER_TRIAL_STATES } from "../seller-trial.lib";
import {
  canApproveSeller,
  canReactivateSeller,
  canSuspendSeller,
  getInitials,
  getStatusOptions,
} from "../sellers.lib";
import type { Seller, SellerRowAction } from "../sellers.types";
import { customerHref, ordersHref, sellerHref, sellerWalletHref } from "../../_components/entity/entity-href.lib";
import { PlatformFeeSummary } from "../../_components/entity/platform-fee.chunks";
import { StoreSiteLink } from "../../_components/entity/store-site-link";
import { SellerWhatsAppButton } from "./seller-whatsapp-button";

/** Server-side filters (URL params) for the sellers table. */
export const sellersFilters: DataTableFilter[] = [
  { id: "status", title: "Status", options: getStatusOptions() },
  {
    id: "verification",
    title: "Verification",
    options: [
      { value: "verified", label: "Verified" },
      { value: "unverified", label: "Unverified" },
    ],
  },
  {
    id: "source",
    title: "Heard from",
    options: [
      ...HEARD_ABOUT_US_SOURCES.map((value) => ({ value, label: HEARD_ABOUT_US_LABELS[value] })),
      { value: "unknown", label: "Not answered" },
    ],
  },
  {
    id: "site",
    title: "Website",
    options: [
      { value: "published", label: "Published" },
      { value: "not_published", label: "Not published" },
    ],
  },
  {
    id: "wallet",
    title: "Wallet",
    options: [
      { value: "negative", label: "Negative balance" },
      { value: "non_negative", label: "Zero or positive" },
    ],
  },
  {
    id: "trial",
    title: "Trial",
    options: SELLER_TRIAL_STATES.map((value) => ({ value, label: SELLER_TRIAL_LABELS[value] })),
  },
  { id: "joined", title: "Joined", type: "dateRange" },
];

export function getSellersColumns(
  onAction: (seller: Seller, action: SellerRowAction) => void
): ColumnDef<Seller>[] {
  return [
    {
      accessorKey: "businessName",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Seller" />
      ),
      enableHiding: false,
      meta: { label: "Seller" },
      cell: ({ row }) => {
        const seller = row.original;
        const name = seller.ownerName?.trim() || seller.displayName || seller.businessName;
        const contact = seller.ownerEmail || seller.supportEmail;
        const phone = seller.ownerPhone || seller.supportPhone;
        return (
          <div className="flex items-center gap-3">
            <Avatar className="h-9 w-9">
              <AvatarImage src={seller.logoUrl || undefined} />
              <AvatarFallback>{getInitials(name)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <Link
                  href={sellerHref(seller.id)}
                  className="block max-w-48 truncate font-medium hover:underline"
                  title={name}
                >
                  {name}
                </Link>
                {seller.isVerified && (
                  <CheckCircle className="h-3 w-3 shrink-0 text-primary" aria-label="Verified" />
                )}
              </div>
              <div className="max-w-52 truncate text-xs text-muted-foreground" dir="ltr" title={contact}>
                {contact}
              </div>
              {phone && (
                <div className="text-xs text-muted-foreground tabular-nums" dir="ltr">
                  {phone}
                </div>
              )}
            </div>
          </div>
        );
      },
    },
    {
      id: "store",
      header: "Store",
      enableSorting: false,
      meta: { label: "Store" },
      cell: ({ row }) => {
        const seller = row.original;
        const [store, ...more] = seller.stores ?? [];
        if (!store) {
          return <span className="text-sm text-muted-foreground">No store yet</span>;
        }
        return (
          <div className="space-y-0.5">
            <StoreSiteLink store={store} domain={store.domain} industry={store.industry} aiBuild={store.aiBuild} />
            {more.length > 0 && (
              <Link
                href={`/stores?seller=${seller.id}`}
                className="ms-4 block text-xs text-muted-foreground hover:underline"
              >
                +{more.length} more {more.length === 1 ? "store" : "stores"}
              </Link>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "joinDate",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Joined" />
      ),
      meta: { label: "Joined" },
      cell: ({ row }) => (
        <div className="whitespace-nowrap text-sm">
          {dateTime(row.original.joinDate)}
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      enableSorting: false,
      meta: { label: "Status" },
      cell: ({ row }) => (
        <div className="flex flex-col items-start gap-1 max-sm:items-end">
          <StatusBadge kind="seller" status={row.original.status || "pending"} />
          <SellerTrialBadge trial={row.original.trial} />
        </div>
      ),
    },
    {
      accessorKey: "walletBalance",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Balance" />
      ),
      meta: { label: "Balance", align: "end" },
      cell: ({ row }) => (
        <div
          className={
            Number(row.original.walletBalance) < 0
              ? "font-medium whitespace-nowrap text-destructive-foreground"
              : "font-medium whitespace-nowrap"
          }
        >
          {money(row.original.walletBalance)}
        </div>
      ),
    },
    {
      id: "lastOrder",
      header: "Last order",
      enableSorting: false,
      meta: { label: "Last order" },
      cell: ({ row }) => (
        <div className="whitespace-nowrap text-sm text-muted-foreground">
          {dateTime(row.original.lastOrderAt)}
        </div>
      ),
    },
    {
      accessorKey: "productCount",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Products" />
      ),
      meta: { label: "Products", align: "end" },
      cell: ({ row }) => (
        <Link
          href={`/products?seller=${encodeURIComponent(row.original.slug)}`}
          className="hover:underline"
        >
          {number(row.original.productCount)}
        </Link>
      ),
    },
    {
      id: "platformFee",
      header: "Platform fee",
      enableSorting: false,
      meta: { label: "Platform fee" },
      cell: ({ row }) => <PlatformFeeSummary seller={row.original} compact />,
    },
    {
      id: "heardAboutUs",
      header: "Heard from",
      enableSorting: false,
      meta: { label: "Heard from" },
      cell: ({ row }) => {
        const { heardAboutUs, heardAboutUsOther } = row.original;
        if (!isHeardAboutUsSource(heardAboutUs)) {
          return <span className="text-sm text-muted-foreground">Not answered</span>;
        }
        return (
          <div className="text-sm">
            {HEARD_ABOUT_US_LABELS[heardAboutUs]}
            {heardAboutUsOther && (
              <div className="max-w-40 truncate text-xs text-muted-foreground" title={heardAboutUsOther}>
                {heardAboutUsOther}
              </div>
            )}
          </div>
        );
      },
    },
    {
      id: "actions",
      enableHiding: false,
      meta: { sticky: true },
      cell: ({ row }) => {
        const seller = row.original;
        return (
          <div className="flex items-center justify-end gap-1">
            <SellerWhatsAppButton seller={seller} />
            {canApproveSeller(seller) && (
              <Button size="sm" variant="outline" onClick={() => onAction(seller, "approve")}>
                Approve
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0">
                  <span className="sr-only">Open menu</span>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                <DropdownMenuItem asChild>
                  <Link href={sellerHref(seller.id)} className="w-full">
                    View details
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={customerHref(seller.id)} className="w-full">
                    Owner account
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link
                    href={`/products?seller=${encodeURIComponent(seller.slug)}`}
                    className="w-full"
                  >
                    View products
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={ordersHref({ seller: seller.id })} className="w-full">
                    View orders
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={sellerWalletHref(seller.id)} className="w-full">
                    Store wallet
                  </Link>
                </DropdownMenuItem>
                {(canSuspendSeller(seller) || canReactivateSeller(seller)) && (
                  <DropdownMenuSeparator />
                )}
                {canSuspendSeller(seller) && (
                  <DropdownMenuItem
                    variant="destructive"
                    className="dark:data-[variant=destructive]:text-destructive-foreground"
                    onClick={() => onAction(seller, "suspend")}
                  >
                    Suspend seller
                  </DropdownMenuItem>
                )}
                {canReactivateSeller(seller) && (
                  <DropdownMenuItem onClick={() => onAction(seller, "reactivate")}>
                    Reactivate seller
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];
}
