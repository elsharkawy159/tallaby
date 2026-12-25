"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { DataTable, Pill, money, number, type DataTableFilter } from "@/components/admin-ui";
import { STOCK_LEVELS } from "../products.lib";
import type { ProductInventoryRow } from "../products.types";

const PRICE_COLUMN: ColumnDef<ProductInventoryRow> = {
  accessorKey: "price",
  header: "Price",
  meta: { align: "end" },
  cell: ({ row }) => <span className="whitespace-nowrap">{money(row.original.price)}</span>,
};

const columnsFor = (hasVariants: boolean): ColumnDef<ProductInventoryRow>[] => [
  {
    id: "variantName",
    // The search covers the options too.
    accessorFn: (row) => [row.variantName, ...row.options].join(" "),
    header: hasVariants ? "Variant" : "Stock of",
    cell: ({ row: { original: row } }) => {
      const options = row.options.join(" · ");
      return (
        <div className="flex min-w-0 flex-col items-start sm:max-w-60">
          <span className="max-w-full truncate font-medium" title={row.variantName}>
            {row.variantName}
          </span>
          {options && options !== row.variantName && (
            <span className="max-w-full truncate text-xs text-muted-foreground" title={options}>
              {options}
            </span>
          )}
        </div>
      );
    },
  },
  ...(hasVariants ? [PRICE_COLUMN] : []),
  {
    accessorKey: "sku",
    header: "SKU",
    cell: ({ row }) => (
      <span className="block max-w-28 truncate max-sm:max-w-[200px]" title={row.original.sku}>
        {row.original.sku}
      </span>
    ),
  },
  {
    accessorKey: "quantity",
    header: "Stock",
    meta: { align: "end" },
    cell: ({ row }) => (row.original.status === "not_tracked" ? "—" : number(row.original.quantity)),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const { label, tone } = STOCK_LEVELS[row.original.status];
      return <Pill tone={tone}>{label}</Pill>;
    },
  },
  ...(hasVariants
    ? [{ accessorKey: "position", header: "Position", meta: { align: "end" } } satisfies ColumnDef<ProductInventoryRow>]
    : []),
];

const STATUS_FILTER: DataTableFilter = {
  id: "status",
  title: "Status",
  options: (["in_stock", "low_stock", "out_of_stock"] as const).map((value) => ({ value, label: STOCK_LEVELS[value].label })),
};

/** Every variant with its price and stock; one row for a product without variants. */
export function ProductStockTable({
  rows,
  hasVariants,
  trackStock,
}: {
  rows: ProductInventoryRow[];
  hasVariants: boolean;
  trackStock: boolean;
}) {
  return (
    <DataTable
      columns={columnsFor(hasVariants)}
      data={rows}
      getRowId={(row) => row.id}
      enableRowSelection={false}
      emptyMessage="No variants match."
      searchableColumns={
        hasVariants
          ? [
              { id: "variantName", title: "Variant or option" },
              { id: "sku", title: "SKU" },
            ]
          : []
      }
      filterableColumns={hasVariants && trackStock ? [STATUS_FILTER] : []}
    />
  );
}
