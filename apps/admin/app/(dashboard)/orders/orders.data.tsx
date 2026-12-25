import { CircleCheck, CircleX, Clock, ShoppingBag } from "lucide-react";
import { getOrderStats } from "@/actions/orders";
import { getAdminOrders, getOrderPaymentMethods } from "@/actions/orders-list";
import { LoadError, StatCard, StatGrid, money } from "@/components/admin-ui";
import type { RawSearchParams } from "../_components/data-table/search-params";
import { RelationFilterBar } from "../_components/entity/relation-filter-bar";
import { getRelationFilterLabels } from "../_components/entity/relations.server";
import { OrdersTable } from "./orders.client";
import { parseOrdersParams } from "./orders.params";
import type { Order } from "./orders.types";

/** The numbers ignore the filters; each hint says what is counted. */
export async function OrdersStats() {
  const result = await getOrderStats();
  if (!result.success) return <LoadError message="The order numbers could not be loaded." />;
  const { byStatus, revenue } = result.data;
  const countOf = (status: string) => byStatus.find((row) => row.status === status)?.count ?? 0;
  const total = byStatus.reduce((sum, row) => sum + row.count, 0);

  return (
    <div className="flex flex-col gap-2">
      <StatGrid>
        <StatCard
          label="Orders"
          value={total}
          icon={ShoppingBag}
          hint={`${money(revenue)} in sales`}
        />
        <StatCard
          label="Pending"
          value={countOf("pending")}
          icon={Clock}
          href="/orders?status=pending"
          hint="Not confirmed yet. Orders awaiting an online payment aren't in this number"
        />
        <StatCard
          label="Delivered"
          value={countOf("delivered")}
          icon={CircleCheck}
          href="/orders?status=delivered"
          hint="Reached the customer"
        />
        <StatCard
          label="Cancelled"
          value={countOf("cancelled")}
          icon={CircleX}
          href="/orders?status=cancelled"
          hint="Without refunded and returned orders"
        />
      </StatGrid>
      <p className="text-xs text-muted-foreground">
        All time, whatever the filters. The counts include every order, tests too. Sales are EGP orders only, online ones once
        paid, without cancelled, refunded, returned and test orders.
      </p>
    </div>
  );
}

/** Read one after the other to stay within the database pool. */
export async function OrdersList({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const query = parseOrdersParams(await searchParams);
  const result = await getAdminOrders(query);
  const methods = await getOrderPaymentMethods();
  const filterLabels =
    query.sellerId || query.storeId || query.customerId
      ? await getRelationFilterLabels(query).catch(() => null)
      : null;

  return (
    <>
      {filterLabels ? <RelationFilterBar labels={filterLabels} clearHref="/orders" noun="orders" /> : null}
      {result.success ? (
        <OrdersTable orders={result.data as Order[]} totalCount={result.totalCount} paymentMethods={methods.data} />
      ) : (
        <LoadError message="The orders could not be loaded." />
      )}
    </>
  );
}
