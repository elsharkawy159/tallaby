import type { SQL } from "drizzle-orm";
import { DEFAULT_CURRENCY } from "@workspace/lib";
import { loadStoreMoney } from "@/lib/stores/account-money.server";
import { readProductCost } from "./product-cost.query";

/** The currency a store's costs are in: the one its prices are in. */
export async function productCostCurrency(sellerId: string, storeId: string): Promise<string> {
  return (await loadStoreMoney(sellerId))[storeId]?.currency ?? DEFAULT_CURRENCY;
}

/** The edit form's "Product cost". The store and `inStore` are the checked page store's. */
export async function loadProductCost(sellerId: string, storeId: string, productId: string, inStore: SQL): Promise<number | null> {
  return readProductCost({ sellerId, productId, inStore }, await productCostCurrency(sellerId, storeId));
}
