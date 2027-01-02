"use client";

import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { ExternalLink, MoreHorizontal, Star } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { cn } from "@workspace/ui/lib/utils";
import { PRODUCT_ADDED_VIA } from "@workspace/lib/products/added-via";
import { searchProductSellers } from "@/actions/products-list";
import { Pill, StatusBadge, dateTime, money, number, statusMeta, type DataTableFilter } from "@/components/admin-ui";
import { DataTableColumnHeader } from "../../_components/data-table/data-table-column-header";
import { productHref, sellerHref } from "../../_components/entity/entity-href.lib";
import {
  ADDED_VIA_LABELS,
  LOW_STOCK_THRESHOLD,
  PRODUCT_FLAGS,
  STOCK_LEVELS,
  canApproveProduct,
  canRejectProduct,
  parseProductPrice,
  stockLevel,
} from "../products.lib";
import type { AdminProductListItem, ProductFilterOptions, ProductStatus } from "../products.types";
import { ProductImage } from "./product-image";

interface ProductsColumnsOptions {
  onStatusChange: (productId: string, status: ProductStatus) => void;
  isStatusUpdating: (productId: string) => boolean;
}

/** Server-side filters (URL params) for the products table. */
export function getProductsFilters(
  options: ProductFilterOptions,
  showAiFilter: boolean
): DataTableFilter[] {
  return [
    {
      id: "status",
      title: "Status",
      options: ["pending", "active", "rejected", "draft"].map((value) => ({
        value,
        label: statusMeta("product", value).label,
      })),
    },
    {
      id: "seller",
      title: "Seller",
      type: "search",
      options: options.sellers,
      search: searchProductSellers,
      placeholder: "Seller, store, phone or email",
      allLabel: "All sellers",
    },
    { id: "categoryId", title: "Category", options: options.categories },
    { id: "brandId", title: "Brand", options: options.brands },
    {
      id: "stock",
      title: "Stock",
      options: [
        { label: `In stock (${LOW_STOCK_THRESHOLD} or more, or not tracked)`, value: "in-stock" },
        { label: `Low stock (under ${LOW_STOCK_THRESHOLD})`, value: "low-stock" },
        { label: "Out of stock", value: "out-of-stock" },
      ],
    },
    {
      id: "flags",
      title: "Highlights",
      options: [
        { label: "Featured", value: "featured" },
        { label: "Trending", value: "trending" },
        { label: "Seasonal", value: "seasonal" },
        { label: "Sponsored", value: "sponsored" },
        { label: "Platform choice", value: "platform-choice" },
        { label: "Best seller", value: "most-selling" },
        { label: "Free delivery", value: "free-delivery" },
      ],
    },
    {
      id: "via",
      title: "Added via",
      options: [
        ...PRODUCT_ADDED_VIA.map((value) => ({ label: ADDED_VIA_LABELS[value], value })),
        { label: "Not recorded", value: "unknown" },
      ],
    },
    // Only when opened from a "made with AI" link (AI usage, seller page), so that filter shows and can be cleared.
    ...(showAiFilter
      ? [
          {
            id: "ai",
            title: "AI help",
            options: [
              { label: "Made with AI (any)", value: "ai" },
              { label: "Added with AI", value: "autofill_add" },
              { label: "Edited with AI", value: "autofill_edit" },
              { label: "Not AI", value: "not-ai" },
            ],
          },
        ]
      : []),
    { id: "created", title: "Created", type: "dateRange" },
  ];
}

const EMPTY = <span className="text-muted-foreground">—</span>;

export function getProductsColumns({
  onStatusChange,
  isStatusUpdating,
}: ProductsColumnsOptions): ColumnDef<AdminProductListItem>[] {
  return [
    {
      accessorKey: "title",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Product" />,
      enableHiding: false,
      meta: { label: "Product" },
      cell: ({ row: { original: product } }) => {
        const flags = PRODUCT_FLAGS.filter(([key]) => product[key]);
        return (
          <div className="flex min-w-0 items-center gap-3">
            <ProductImage image={product.image} alt="" sizes="40px" className="size-10" />
            <div className="flex min-w-0 flex-col items-start sm:max-w-44">
              <Link
                href={productHref(product.id)}
                className="max-w-full truncate font-medium hover:underline"
                title={product.title}
              >
                {product.title}
              </Link>
              <span className="max-w-full truncate text-xs text-muted-foreground" title={product.sku ?? undefined}>
                {product.sku || "No SKU"}
              </span>
              {flags.length > 0 && (
                <span className="mt-1 flex flex-wrap gap-1">
                  {flags.map(([key, label]) => (
                    <Pill key={key}>{label}</Pill>
                  ))}
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "status",
      header: "Status",
      enableSorting: false,
      meta: { label: "Status" },
      cell: ({ row }) => <StatusBadge kind="product" status={row.original.status} />,
    },
    {
      accessorKey: "price",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Price" />,
      meta: { label: "Price", align: "end" },
      cell: ({ row }) => {
        const { final, list } = parseProductPrice(row.original.price);
        return (
          <div className="whitespace-nowrap">
            <div className="font-medium">{money(final)}</div>
            {list && list > final ? (
              <div className="text-xs text-muted-foreground line-through">{money(list)}</div>
            ) : null}
          </div>
        );
      },
    },
    {
      // Sorts on `?sort=quantity`, the name older links use.
      id: "quantity",
      accessorFn: (product) => product.stock,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Stock" />,
      meta: { label: "Stock", align: "end" },
      cell: ({ row: { original: product } }) => {
        const level = stockLevel(product.stock, product.trackStock);
        return (
          <span
            className={cn("whitespace-nowrap", STOCK_LEVELS[level].text, level !== "not_tracked" && "font-medium")}
            title={STOCK_LEVELS[level].label}
          >
            {level === "not_tracked" ? "Not tracked" : number(product.stock)}
          </span>
        );
      },
    },
    {
      id: "seller",
      accessorFn: (product) => product.seller?.businessName || product.seller?.displayName || "",
      header: "Seller",
      enableSorting: false,
      meta: { label: "Seller" },
      cell: ({ row }) => {
        const seller = row.original.seller;
        if (!seller) return EMPTY;
        const name = seller.businessName || seller.displayName || "—";
        return (
          <Link
            href={sellerHref(seller.id)}
            className="block max-w-[120px] truncate hover:underline max-sm:max-w-[220px]"
            title={name}
          >
            {name}
          </Link>
        );
      },
    },
    {
      id: "category",
      accessorFn: (product) => product.category?.name ?? "",
      header: "Category and brand",
      enableSorting: false,
      meta: { label: "Category and brand" },
      cell: ({ row: { original: product } }) => (
        <div className="flex max-w-[140px] flex-col items-start max-sm:max-w-[180px] max-sm:items-end">
          <span className="max-w-full truncate" title={product.category?.name ?? undefined}>
            {product.category?.name || "—"}
          </span>
          {product.brand && (
            <span className="max-w-full truncate text-xs text-muted-foreground" title={product.brand.name}>
              {product.brand.name}
            </span>
          )}
        </div>
      ),
    },
    {
      accessorKey: "averageRating",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Rating" />,
      meta: { label: "Rating" },
      cell: ({ row: { original: product } }) =>
        product.averageRating ? (
          <span className="inline-flex items-center gap-1 whitespace-nowrap tabular-nums">
            <Star className="size-3.5 fill-accent text-accent" aria-hidden />
            {product.averageRating.toFixed(1)}
            <span className="text-xs text-muted-foreground">({number(product.reviewCount ?? 0)})</span>
          </span>
        ) : (
          EMPTY
        ),
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Created" />,
      meta: { label: "Created and added via" },
      cell: ({ row: { original: product } }) => (
        <div className="whitespace-nowrap">
          {dateTime(product.createdAt)}
          <div className="text-xs text-muted-foreground" title="How it was added">
            {product.addedVia ? ADDED_VIA_LABELS[product.addedVia] : "Not recorded"}
          </div>
        </div>
      ),
    },
    {
      id: "actions",
      enableHiding: false,
      meta: { sticky: true },
      cell: ({ row: { original: product } }) => {
        const isUpdating = isStatusUpdating(product.id);
        return (
          <div className="flex items-center justify-end gap-1">
            {canApproveProduct(product.status) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onStatusChange(product.id, "active")}
                disabled={isUpdating}
              >
                Approve
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              disabled={!product.storefrontUrl}
              title={product.storefrontUrl ? "View in store" : "No link: the store or the product's slug is missing"}
              asChild={Boolean(product.storefrontUrl)}
            >
              {product.storefrontUrl ? (
                <a href={product.storefrontUrl} target="_blank" rel="noopener noreferrer" aria-label="View in store">
                  <ExternalLink className="size-4" aria-hidden />
                </a>
              ) : (
                <ExternalLink className="size-4" aria-hidden />
              )}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8" aria-label="Open menu">
                  <MoreHorizontal className="size-4" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                <DropdownMenuItem asChild>
                  <Link href={productHref(product.id)}>View details</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={`${productHref(product.id)}/edit`}>Edit product</Link>
                </DropdownMenuItem>
                {canRejectProduct(product.status) && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => onStatusChange(product.id, "rejected")}
                      disabled={isUpdating}
                      className="text-destructive-foreground"
                    >
                      Reject product
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];
}
