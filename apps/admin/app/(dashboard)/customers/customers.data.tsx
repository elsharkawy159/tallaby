import { cache } from "react";
import { ShoppingBag, Store, Users, Wallet } from "lucide-react";
import { getAdminCustomers, getCustomerListStats } from "@/actions/customers-list";
import { LoadError, StatCard, StatGrid, UrlTabs, money, number, percent } from "@/components/admin-ui";
import { paramsWithout } from "../_components/data-table/search-params";
import { CustomersTable } from "./customers.client";
import { CUSTOMERS_VIEW_PARAM, parseCustomersParams } from "./customers.params";
import type { Customer, CustomersPageProps } from "./customers.types";

/** One read for the numbers and the tab counts. */
const loadStats = cache(getCustomerListStats);

/** The first card is registered customers only; the other three count buyers, guests included. */
export async function CustomersNumbers() {
  const result = await loadStats();
  if (!result.success) return <LoadError message="The customer numbers could not be loaded." />;
  const { counts, buyers, spenders, customersFromStores, originStoreCount, averageSpendPerCustomer, averageOrderValue } = result.data;
  const { registered, guest, all } = counts;
  return (
    <StatGrid>
      <StatCard
        label="Registered customers"
        value={registered.total}
        icon={Users}
        hint={`+${number(registered.newToday)} today, ${number(registered.newThisMonth)} new this month. ${number(guest.total)} guests not counted`}
      />
      <StatCard
        label="Came from a seller's store"
        value={customersFromStores}
        icon={Store}
        hint={`${percent(customersFromStores, buyers)} of buyers, from ${number(originStoreCount)} ${originStoreCount === 1 ? "store" : "stores"}. Guests included`}
      />
      <StatCard
        label="Average spend per customer"
        value={money(averageSpendPerCustomer)}
        icon={Wallet}
        hint={`EGP sales, across ${number(spenders)} customers who bought. Guests included`}
      />
      <StatCard
        label="Average order value"
        value={money(averageOrderValue)}
        icon={ShoppingBag}
        hint={`EGP sales. ${number(all.highValue)} customers spent over 1,000 EGP. Guests included`}
      />
    </StatGrid>
  );
}

/** Ready-made views; each count is for the accounts the list shows. */
export async function CustomersViews({ searchParams }: CustomersPageProps) {
  const [stats, params] = await Promise.all([loadStats(), searchParams]);
  const { view, account = "registered" } = parseCustomersParams(params);
  const counts = stats.success ? stats.data.counts[account] : null;
  return (
    <UrlTabs
      baseHref="/customers"
      param={CUSTOMERS_VIEW_PARAM}
      active={view ?? "all"}
      keep={paramsWithout(params, CUSTOMERS_VIEW_PARAM)}
      tabs={[
        { key: "all", label: account === "guest" ? "All guests" : "All customers", count: counts?.total },
        { key: "high-value", label: "High value", count: counts?.highValue },
        { key: "new", label: "New, 30 days", count: counts?.newRecent },
        { key: "unverified", label: "Unverified", count: counts?.unverified },
        { key: "suspended", label: "Suspended", count: counts?.suspended },
      ]}
    />
  );
}

export async function CustomersList({ searchParams }: CustomersPageProps) {
  const query = parseCustomersParams(await searchParams);
  const result = await getAdminCustomers(query);
  if (!result.success) return <LoadError message="The customers could not be loaded." />;
  return (
    <CustomersTable
      customers={result.data as Customer[]}
      totalCount={result.totalCount}
      registeredOnly={query.account === "registered"}
    />
  );
}
