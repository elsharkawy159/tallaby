"use client";

import { useMemo, useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs";
import { ShoppingBag, Store, Users, Wallet } from "lucide-react";
import { StatCard, StatGrid, number, percent } from "@/components/admin-ui";
import {
  customersFilters,
  getCustomersColumns,
} from "./_components/table-columns";
import { DataTable } from "../_components/data-table/data-table";
import { useTableUrlState } from "../_components/data-table/use-table-url-state";
import {
  CUSTOMERS_DEFAULT_SORT,
  CUSTOMERS_VIEW_PARAM,
} from "./customers.params";
import type { Customer, CustomerStats } from "./customers.types";
import { formatCurrency } from "./customers.lib";
import { CustomerQuickViewDialog } from "./_components/customer-quick-view-dialog";

interface CustomersContentProps {
  customers: Customer[];
  totalCount: number;
  stats: CustomerStats;
}

export function CustomersContent({
  customers,
  totalCount,
  stats,
}: CustomersContentProps) {
  const url = useTableUrlState();
  const activeView = url.get(CUSTOMERS_VIEW_PARAM) || "all";
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null
  );

  const columns = useMemo(
    () => getCustomersColumns({ onQuickView: setSelectedCustomer }),
    []
  );

  return (
    <>
      <StatGrid className="mb-6">
        <StatCard
          label="Customers"
          value={stats.totalCustomers}
          icon={Users}
          hint={`+${number(stats.newCustomersToday)} today, ${number(stats.newCustomersThisMonth)} new this month, ${number(stats.guestCustomers)} guests`}
        />
        <StatCard
          label="Came from a seller's store"
          value={stats.customersFromStores}
          icon={Store}
          hint={`${percent(stats.customersFromStores, stats.buyers)} of buyers, from ${number(stats.originStoreCount)} ${stats.originStoreCount === 1 ? "store" : "stores"}`}
        />
        <StatCard
          label="Avg. spend per customer (EGP orders)"
          value={formatCurrency(stats.averageSpendPerCustomer)}
          icon={Wallet}
          hint={`Across ${number(stats.buyers)} customers who ordered`}
        />
        <StatCard
          label="Avg. order value (EGP orders)"
          value={formatCurrency(stats.averageOrderValue)}
          icon={ShoppingBag}
          hint={`${number(stats.highValueCustomers)} customers spent over 1,000 EGP`}
        />
      </StatGrid>

      <Tabs
        value={activeView}
        onValueChange={(value) =>
          url.setParams({
            [CUSTOMERS_VIEW_PARAM]: value === "all" ? null : value,
          })
        }
      >
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="all">
            All Customers ({stats.totalCustomers.toLocaleString()})
          </TabsTrigger>
          <TabsTrigger value="high-value">
            High Value ({stats.highValueCustomers.toLocaleString()})
          </TabsTrigger>
          <TabsTrigger value="new">
            New · 30 days ({stats.newCustomersRecent.toLocaleString()})
          </TabsTrigger>
          <TabsTrigger value="unverified">
            Unverified ({stats.unverifiedCustomers.toLocaleString()})
          </TabsTrigger>
          <TabsTrigger value="suspended">
            Suspended ({stats.suspendedCustomers.toLocaleString()})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="mt-4">
        <DataTable
          columns={columns}
          data={customers}
          getRowId={(customer) => customer.id}
          filterableColumns={customersFilters}
          emptyMessage="No customers match these filters."
          serverSide={{
            rowCount: totalCount,
            defaultSort: CUSTOMERS_DEFAULT_SORT,
            searchPlaceholder: "Search name, email or phone…",
          }}
        />
      </div>

      {/* Quick View Dialog */}
      <CustomerQuickViewDialog
        customer={selectedCustomer}
        open={!!selectedCustomer}
        onOpenChange={() => setSelectedCustomer(null)}
      />
    </>
  );
}
