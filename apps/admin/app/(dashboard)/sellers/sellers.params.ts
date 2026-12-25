import {
  parseDateParam,
  parseList,
  parseTableSearchParams,
  type RawSearchParams,
} from "../_components/data-table/search-params";
import type { SellersQuery, SellersSortId } from "./sellers.server";

const SORTABLE: readonly SellersSortId[] = [
  "joinDate",
  "businessName",
  "productCount",
  "storeRating",
  "walletBalance",
];

export const SELLERS_DEFAULT_SORT = { id: "joinDate" as const, desc: true };

const STATUS_TABS = ["approved", "pending", "suspended"] as const;

/** Tabs are presets over the `status` filter; a custom mix highlights none. */
export function activeStatusTab(searchParams: RawSearchParams): string {
  const status = parseList(searchParams.status);
  if (status.length === 0) return "all";
  return status.length === 1 && (STATUS_TABS as readonly string[]).includes(status[0]!) ? status[0]! : "";
}

/** URL search params → `getSellers` query. */
export function parseSellersParams(searchParams: RawSearchParams): SellersQuery {
  const query = parseTableSearchParams(searchParams, {
    filters: [
      "status",
      "verification",
      "source",
      "site",
      "wallet",
      "trial",
    ] as const,
    sortable: SORTABLE,
    defaultSort: SELLERS_DEFAULT_SORT,
  });

  return {
    limit: query.pageSize,
    offset: query.offset,
    sort: query.sort,
    search: query.search || undefined,
    ...query.filters,
    joinedFrom: parseDateParam(searchParams.joinedFrom),
    joinedTo: parseDateParam(searchParams.joinedTo, true),
  };
}
