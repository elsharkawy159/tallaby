"use client";

import { DataTable, type DataTableFilter } from "@/components/admin-ui";
import { affiliateColumns } from "./_components/table-columns";
import { AFFILIATES_DEFAULT_SORT } from "./affiliate.params";
import type { AffiliateListRow } from "./affiliate.types";

const FILTERS: DataTableFilter[] = [
  {
    id: "status",
    title: "Status",
    options: [
      { value: "active", label: "Active" },
      { value: "inactive", label: "Inactive" },
    ],
  },
  {
    id: "performance",
    title: "Orders",
    type: "select",
    options: [
      { value: "has_orders", label: "Has orders" },
      { value: "no_orders", label: "No orders" },
      { value: "has_delivered", label: "Has delivered orders" },
    ],
  },
  {
    id: "earnings",
    title: "Earnings",
    type: "select",
    options: [
      { value: "has_pending", label: "Has pending profit" },
      { value: "has_earned", label: "Has earned profit" },
    ],
  },
  { id: "created", title: "Joined", type: "dateRange" },
];

export function AffiliatesTable({ rows, totalCount }: { rows: AffiliateListRow[]; totalCount: number }) {
  return (
    <DataTable
      columns={affiliateColumns}
      data={rows}
      getRowId={(row) => row.affiliateId}
      filterableColumns={FILTERS}
      enableRowSelection={false}
      emptyMessage="No affiliates match these filters."
      serverSide={{
        rowCount: totalCount,
        defaultSort: AFFILIATES_DEFAULT_SORT,
        searchPlaceholder: "Name, email or affiliate code",
      }}
    />
  );
}
