"use client";

import type { ReactNode } from "react";
import type { Table } from "@tanstack/react-table";

import { FilterControls, type FilterSearchControl } from "@/components/admin-ui/filter-bar.client";

import { DataTableViewOptions } from "./data-table-view-options";
import type { DataTableFilter } from "./data-table.types";

interface DataTableToolbarProps<TData> {
  table: Table<TData>;
  search?: FilterSearchControl | null;
  filters: DataTableFilter[];
  /** Current value per filter: list for multi/select, [from, to] for dateRange. */
  getFilterValue: (filter: DataTableFilter) => string[];
  setFilterValue: (filter: DataTableFilter, values: string[]) => void;
  /** Row counts per option (client mode). */
  getFacets?: (filter: DataTableFilter) => Map<unknown, number> | undefined;
  isFiltered: boolean;
  onReset: () => void;
  actions?: ReactNode;
}

/** The kit's filter bar plus the table's own "View" menu (columns). */
export function DataTableToolbar<TData>({
  table,
  search,
  filters,
  getFilterValue,
  setFilterValue,
  getFacets,
  isFiltered,
  onReset,
  actions,
}: DataTableToolbarProps<TData>) {
  return (
    <FilterControls
      search={search}
      filters={filters}
      getValue={getFilterValue}
      setValue={setFilterValue}
      getFacets={getFacets}
      isFiltered={isFiltered}
      onClear={onReset}
      actions={
        <>
          {actions}
          <DataTableViewOptions table={table} />
        </>
      }
    />
  );
}
