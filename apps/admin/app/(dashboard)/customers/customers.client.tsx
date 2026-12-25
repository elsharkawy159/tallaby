"use client";

import { useMemo, useState } from "react";
import { DataTable } from "@/components/admin-ui";
import { customersFilters, getCustomersColumns } from "./_components/table-columns";
import { CustomerQuickViewDialog } from "./_components/customer-quick-view-dialog";
import { CUSTOMERS_DEFAULT_SORT } from "./customers.params";
import type { Customer } from "./customers.types";

export function CustomersTable({
  customers,
  totalCount,
  registeredOnly,
}: {
  customers: Customer[];
  totalCount: number;
  registeredOnly: boolean;
}) {
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const columns = useMemo(() => getCustomersColumns({ onQuickView: setSelectedCustomer }), []);

  return (
    <>
      <DataTable
        columns={columns}
        data={customers}
        getRowId={(customer) => customer.id}
        filterableColumns={customersFilters}
        emptyMessage={
          registeredOnly
            ? "No registered customers match these filters. Set Account to Guest or All to look among guests too."
            : "No customers match these filters."
        }
        serverSide={{
          rowCount: totalCount,
          defaultSort: CUSTOMERS_DEFAULT_SORT,
          searchPlaceholder: "Search name, email or phone",
        }}
      />
      <CustomerQuickViewDialog
        customer={selectedCustomer}
        open={!!selectedCustomer}
        onOpenChange={() => setSelectedCustomer(null)}
      />
    </>
  );
}
