import { PgDialect } from "drizzle-orm/pg-core";
import { and, db, eq, reviews } from "@workspace/db";
import { describe, expect, it } from "vitest";
import { reviewInStore } from "./review-in-store.server";

/** Rendered without a database: which reviews count as one store's (stores are separate). */
const SELLER = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";
const dialect = new PgDialect();
const render = (catalogSplit: boolean) => dialect.sqlToQuery(reviewInStore(STORE, { catalogSplit }));

describe("reviewInStore", () => {
  it("scopes product reviews by their product's store after the split", () => {
    const { sql, params } = render(true);
    expect(sql).toContain(`"reviews"."product_id" in (select "id" from "products" where ("products"."store_id" = `);
    expect(params).toContain(STORE);
    // No seller parameter: the caller filters reviews.seller_id on the session seller.
    expect(params).not.toContain(SELLER);
  });

  it("scopes store reviews by the order's store, or the seller's items of this store in a marketplace order", () => {
    const { sql } = render(true);
    expect(sql).toContain(`"reviews"."product_id" is null`);
    expect(sql).toContain(`"reviews"."order_id" in (select "id" from "orders" where "orders"."store_id" = `);
    expect(sql).toContain(`"orders"."store_id" is null`);
    expect(sql).toContain(`"order_items"."seller_id" = "reviews"."seller_id"`);
  });

  it("before the split keeps the account catalog (scope managed: any product of the store's seller)", () => {
    const { sql } = render(false);
    expect(sql).not.toContain(`"products"."store_id"`);
    expect(sql).toContain("scope_store");
  });

  it("matches nothing for a malformed store id", () => {
    expect(dialect.sqlToQuery(reviewInStore("not-a-uuid", { catalogSplit: true })).sql).toBe("false");
  });

  it("keeps its table names inside the relational query of the Reviews page", () => {
    const { sql } = db.query.reviews
      .findMany({ where: and(eq(reviews.sellerId, SELLER), reviewInStore(STORE, { catalogSplit: true })), columns: { id: true } })
      .toSQL();
    expect(sql).toContain(`"reviews"."product_id" in (select "id" from "products"`);
    expect(sql).toContain(`"order_items"."seller_id" = "reviews"."seller_id"`);
  });
});
