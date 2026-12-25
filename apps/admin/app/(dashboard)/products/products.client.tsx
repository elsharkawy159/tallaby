"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateProductStatus } from "@/actions/products";
import { DataTable } from "@/components/admin-ui";
import { getProductsColumns, getProductsFilters } from "./_components/table-columns";
import { useTableUrlState } from "../_components/data-table/use-table-url-state";
import { statusChangeMessage } from "./products.lib";
import { PRODUCTS_DEFAULT_SORT } from "./products.params";
import type { AdminProductListItem, ProductFilterOptions, ProductStatus } from "./products.types";

interface ProductsTableProps {
  products: AdminProductListItem[];
  totalCount: number;
  filterOptions: ProductFilterOptions;
}

export function ProductsTable({ products, totalCount, filterOptions }: ProductsTableProps) {
  const router = useRouter();
  const url = useTableUrlState();
  const [isRefreshing, startRefresh] = useTransition();
  const [updatingIds, setUpdatingIds] = useState<ReadonlySet<string>>(new Set());

  const handleStatusChange = useCallback(
    async (productId: string, status: ProductStatus) => {
      setUpdatingIds((prev) => new Set(prev).add(productId));
      try {
        const result = await updateProductStatus(productId, status);
        if (result.success) {
          toast.success(statusChangeMessage(status));
          // The URL (page, filters) stays as it is.
          startRefresh(() => router.refresh());
        } else {
          toast.error(result.error || "Failed to update product status");
        }
      } catch {
        toast.error("Failed to update product status");
      } finally {
        setUpdatingIds((prev) => {
          const next = new Set(prev);
          next.delete(productId);
          return next;
        });
      }
    },
    [router]
  );

  const columns = useMemo(
    () =>
      getProductsColumns({
        onStatusChange: handleStatusChange,
        isStatusUpdating: (productId) => updatingIds.has(productId),
      }),
    [handleStatusChange, updatingIds]
  );

  const showAiFilter = url.get("ai") !== "";
  const filters = useMemo(() => getProductsFilters(filterOptions, showAiFilter), [filterOptions, showAiFilter]);

  return (
    <DataTable
      columns={columns}
      data={products}
      getRowId={(product) => product.id}
      filterableColumns={filters}
      enableRowSelection={false}
      emptyMessage="No products match these filters."
      isLoading={isRefreshing}
      serverSide={{
        rowCount: totalCount,
        defaultSort: PRODUCTS_DEFAULT_SORT,
        searchPlaceholder: "Name, slug, SKU, brand or seller",
      }}
    />
  );
}
