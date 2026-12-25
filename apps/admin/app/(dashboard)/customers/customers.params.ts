import {
  parseDateParam,
  parseList,
  parseTableSearchParams,
  pickAllowed,
  type RawSearchParams,
} from "../_components/data-table/search-params";
import type { AdminCustomersQuery, AdminCustomersSortId } from "@/actions/customers-list";
import { CUSTOMER_ACCOUNTS, CUSTOMERS_VIEWS, type CustomerAccount } from "./customers.lib";

export const CUSTOMERS_VIEW_PARAM = "view";

const SORTABLE: readonly AdminCustomersSortId[] = [
  "createdAt",
  "fullName",
  "totalOrders",
  "totalSpent",
  "lastOrderDate",
  "lastLoginAt",
];

export const CUSTOMERS_DEFAULT_SORT = { id: "createdAt" as const, desc: true };

/**
 * `?account=`: `registered` (also when it is absent), `guest` or `all`.
 * Older links could hold both values, which means everyone.
 */
export function parseCustomerAccount(value: string | string[] | undefined): CustomerAccount {
  const picked = new Set(pickAllowed(parseList(value), CUSTOMER_ACCOUNTS));
  if (picked.has("all") || picked.size > 1) return "all";
  return picked.has("guest") ? "guest" : "registered";
}

/** URL search params → `getAdminCustomers` query. */
export function parseCustomersParams(
  searchParams: RawSearchParams
): AdminCustomersQuery {
  const query = parseTableSearchParams(searchParams, {
    filters: ["origin", "verification", "accountStatus"] as const,
    sortable: SORTABLE,
    defaultSort: CUSTOMERS_DEFAULT_SORT,
  });
  const [view] = pickAllowed(
    [String(searchParams[CUSTOMERS_VIEW_PARAM] ?? "all")],
    CUSTOMERS_VIEWS
  );

  return {
    limit: query.pageSize,
    offset: query.offset,
    sort: query.sort,
    search: query.search || undefined,
    view: view ?? "all",
    ...query.filters,
    account: parseCustomerAccount(searchParams.account),
    storeId: typeof searchParams.store === "string" ? searchParams.store : undefined,
    createdFrom: parseDateParam(searchParams.createdFrom),
    createdTo: parseDateParam(searchParams.createdTo, true),
  };
}
