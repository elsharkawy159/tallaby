"use client";

import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { Edit, Languages, MoreHorizontal, Star } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@workspace/ui/components/avatar";
import { Button } from "@workspace/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { Pill, dateTime, number } from "@/components/admin-ui";
import { DataTableColumnHeader } from "../../_components/data-table/data-table-column-header";
import { brandLogoPath, brandLogoSrc, getBrandDisplayDescription, getBrandDisplayName, getBrandDisplaySlug, webAddress } from "../brands.lib";
import type { Brand, Locale } from "../brands.types";
import { BrandDialog } from "./brands.chunks";

const none = <span className="text-muted-foreground">—</span>;

export function getBrandsColumns({
  locale,
  onStatusUpdate,
}: {
  locale: Locale;
  onStatusUpdate: (brandId: string, field: "isVerified" | "isOfficial", value: boolean) => void;
}): ColumnDef<Brand>[] {
  return [
    {
      accessorKey: "name",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Brand" />,
      enableHiding: false,
      meta: { label: "Brand" },
      cell: ({ row: { original: brand } }) => {
        const name = getBrandDisplayName(brand, locale);
        const slug = getBrandDisplaySlug(brand, locale);
        return (
          <div className="flex items-center gap-3">
            <Avatar className="size-9">
              <AvatarImage src={brandLogoSrc(brand.logoUrl)} alt="" />
              <AvatarFallback>{name.substring(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="max-w-[130px] min-w-0 max-sm:max-w-[200px]">
              <div className="truncate font-medium" title={name}>{name}</div>
              <div className="truncate text-xs text-muted-foreground" title={slug}>{slug}</div>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "description",
      header: "Description",
      enableSorting: false,
      meta: { label: "Description" },
      cell: ({ row }) => {
        const description = getBrandDisplayDescription(row.original, locale);
        if (!description) return none;
        return <span className="block max-w-[120px] truncate max-sm:max-w-[200px]" title={description}>{description}</span>;
      },
    },
    {
      accessorKey: "website",
      header: "Website",
      enableSorting: false,
      meta: { label: "Website" },
      cell: ({ row }) => {
        const site = webAddress(row.original.website);
        if (!site) return none;
        return (
          <a
            href={site.href}
            title={site.href}
            target="_blank"
            rel="noopener noreferrer"
            className="block max-w-[110px] truncate max-sm:max-w-[200px] text-primary-ink hover:underline"
          >
            {site.label}
          </a>
        );
      },
    },
    {
      accessorKey: "productCount",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Products" />,
      meta: { label: "Products", align: "end" },
      cell: ({ row }) => number(row.original.productCount ?? 0),
    },
    {
      accessorKey: "averageRating",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Rating" />,
      meta: { label: "Rating", align: "end" },
      cell: ({ row: { original: brand } }) =>
        brand.averageRating ? (
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <Star className="size-3.5 text-faint" aria-hidden />
            {brand.averageRating.toFixed(1)}
            <span className="text-xs text-muted-foreground">({number(brand.reviewCount ?? 0)})</span>
          </span>
        ) : (
          none
        ),
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Created" />,
      meta: { label: "Created" },
      cell: ({ row }) => <span className="whitespace-nowrap">{dateTime(row.original.createdAt)}</span>,
    },
    {
      accessorKey: "isVerified",
      header: "Verified",
      enableSorting: false,
      meta: { label: "Verified" },
      cell: ({ row }) => (row.original.isVerified ? <Pill tone="success">Verified</Pill> : <Pill>Unverified</Pill>),
    },
    {
      accessorKey: "isOfficial",
      header: "Official",
      enableSorting: false,
      meta: { label: "Official" },
      cell: ({ row }) => (row.original.isOfficial ? <Pill tone="primary">Official</Pill> : none),
    },
    {
      id: "actions",
      enableSorting: false,
      enableHiding: false,
      cell: ({ row: { original: brand } }) => (
        <div className="flex justify-end gap-1">
          <BrandDialog
            mode="edit"
            brandId={brand.id}
            locale={locale}
            brandData={{
              name: brand.name,
              slug: brand.slug,
              logoPath: brandLogoPath(brand.logoUrl),
              description: brand.description || "",
              website: brand.website || "",
              isVerified: brand.isVerified || false,
              isOfficial: brand.isOfficial || false,
              locale,
            }}
            trigger={
              <Button variant="soft" size="icon" className="size-8" title="Edit brand">
                <Edit className="size-4" aria-hidden />
                <span className="sr-only">Edit {getBrandDisplayName(brand, locale)}</span>
              </Button>
            }
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="soft" size="icon" className="size-8">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel dir="auto" className="max-w-56 truncate text-left">{getBrandDisplayName(brand, locale)}</DropdownMenuLabel>
              <DropdownMenuItem asChild>
                <Link href={`/products?brandId=${brand.id}`}>View products</Link>
              </DropdownMenuItem>
              {(!brand.locale || brand.locale === "en") && (
                <BrandDialog
                  mode="create-arabic"
                  locale={locale}
                  sourceBrand={brand}
                  trigger={
                    <DropdownMenuItem onSelect={(event) => event.preventDefault()}>
                      <Languages aria-hidden />
                      Create Arabic version
                    </DropdownMenuItem>
                  }
                />
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onStatusUpdate(brand.id, "isVerified", !brand.isVerified)}>
                {brand.isVerified ? "Unverify brand" : "Verify brand"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onStatusUpdate(brand.id, "isOfficial", !brand.isOfficial)}>
                {brand.isOfficial ? "Remove official status" : "Mark as official"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    },
  ];
}
