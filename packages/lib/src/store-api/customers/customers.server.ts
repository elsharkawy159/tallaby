import type { z } from "zod";
import { listStoreCustomersAfter } from "../../customers/customers.server";
import { loadApiStore, requireScope, type StoreApiContext } from "../context.server";
import { decodeCursor, encodeCursor, pageOf } from "../cursor.lib";
import { parseStoreApiInput } from "../errors.lib";
import { isoDateTime, money } from "../format.lib";
import { listCustomersInputSchema, type ListCustomersInput, type listCustomersOutputSchema } from "./customers.dto";

/** The people who ordered from the store, latest buyer first. Scope: customers.read. */
export async function listCustomers(ctx: StoreApiContext, input: ListCustomersInput): Promise<z.infer<typeof listCustomersOutputSchema>> {
  requireScope(ctx, "customers.read");
  const v = parseStoreApiInput(listCustomersInputSchema, input);
  const after = decodeCursor("customers", ["timestamp", "text"], v.cursor);
  const store = await loadApiStore(ctx);
  const found = await listStoreCustomersAfter(ctx.sellerId, ctx.storeId, {
    q: v.search ?? "",
    filter: v.filter,
    limit: v.limit + 1,
    after: after ? { lastOrderAt: after[0]!, key: after[1]! } : null,
  });
  const { page, nextCursor } = pageOf(found, v.limit, (row) => encodeCursor("customers", [row.lastOrderAt, row.key]));
  return {
    data: page.map((row) => ({
      id: row.key,
      name: row.name || null,
      phone: row.phone,
      email: row.email,
      governorate: row.governorate,
      city: row.city,
      orders: row.orderCount,
      delivered: row.deliveredCount,
      refused: row.refusedCount,
      cancelled: row.cancelledCount,
      deliveryRate: row.successRate,
      totalSpent: money(row.totalSpent),
      currency: store.currency,
      firstOrderAt: isoDateTime(row.firstOrderAt),
      lastOrderAt: isoDateTime(row.lastOrderAt),
    })),
    nextCursor,
  };
}
