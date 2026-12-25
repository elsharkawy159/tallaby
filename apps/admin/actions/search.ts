"use server";

import { logServerError } from "@workspace/db/log";
import type { SellerSearchResult } from "@workspace/lib/admin";
import {
  searchOrdersForAdmin,
  searchSellersForAdmin,
  searchStoresForAdmin,
  type OrderSearchResult,
  type StoreSearchResult,
} from "@workspace/lib/admin/server";
import { runLimited } from "@/lib/analytics/analytics.lib";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";

export interface AdminSearchResults {
  sellers: SellerSearchResult[];
  stores: StoreSearchResult[];
  orders: OrderSearchResult[];
  /** A group could not be read; the others are complete. */
  failed: boolean;
}

/** The top bar's search: at most 8 sellers, stores and orders. Shorter than 2 characters finds nothing. */
export async function searchAdmin(query: unknown): Promise<AdminSearchResults> {
  await getCurrentAdminUser();
  let failed = false;
  const guarded = <T>(group: string, read: () => Promise<T[]>) => async () => {
    try {
      return await read();
    } catch (error) {
      // The group only: what was typed can be a phone number.
      logServerError("admin", "search failed", { group }, error);
      failed = true;
      return [];
    }
  };
  const [sellers, stores, orders] = await runLimited([
    guarded("sellers", () => searchSellersForAdmin(query)),
    guarded("stores", () => searchStoresForAdmin(query)),
    guarded("orders", () => searchOrdersForAdmin(query)),
  ]);
  return { sellers, stores, orders, failed };
}
