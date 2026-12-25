import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { ordersWhere, type AdminOrdersFilters } from "./orders-list.lib";

const id = "11111111-2222-4333-8444-555555555555";
const compiled = (query: AdminOrdersFilters) => {
  const where = ordersWhere(query);
  return where ? new PgDialect().sqlToQuery(where) : null;
};

describe("ordersWhere", () => {
  it("adds nothing without filters, or with values that don't exist", () => {
    expect(compiled({})).toBeNull();
    expect(compiled({ status: ["nope"], paymentStatus: [], source: ["x"], sellerId: "1", storeId: "'; --", search: "  " })).toBeNull();
  });

  it("keeps every known status of a mixed list", () => {
    expect(compiled({ status: ["pending", "nope", "payment_processing"] })!.params).toEqual(["pending", "payment_processing"]);
  });

  it("filters by seller, store and customer", () => {
    const query = compiled({ sellerId: id, storeId: id, customerId: id })!;
    expect(query.sql).toContain('"order_items"."seller_id"');
    expect(query.sql).toContain('"orders"."store_id"');
    expect(query.sql).toContain('"orders"."user_id"');
    expect(query.params).toEqual([id, id, id]);
  });

  it("searches the account and the delivery address, where a guest's name and phone are", () => {
    const query = compiled({ search: " 0101 " })!;
    for (const column of ['"orders"."order_number"', '"users"."email"', '"users"."phone"', '"user_addresses"."full_name"', '"user_addresses"."phone"']) {
      expect(query.sql).toContain(`${column} ilike`);
    }
    expect(query.params.filter((value) => value === "%0101%")).toHaveLength(6);
  });
});
