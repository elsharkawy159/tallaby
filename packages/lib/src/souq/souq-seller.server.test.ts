import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { souqProductGap, souqStoreEligibility, type SouqStoreFacts } from "./souq-seller.lib";
import {
  souqSellerCountsSql,
  souqSellerHideSql,
  souqSellerProductsSql,
  souqSellerShowSql,
  souqStoreFactsSql,
} from "./souq-seller.server";

const dialect = new PgDialect();
const render = (q: SQL) => dialect.sqlToQuery(q);
const SELLER = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";
const P1 = "33333333-3333-4333-8333-333333333333";

describe("souqStoreEligibility", () => {
  const facts = (overrides: Partial<SouqStoreFacts> = {}): SouqStoreFacts => ({
    storeStatus: "active",
    siteStatus: "published",
    currency: "EGP",
    sellerStatus: "approved",
    activated: true,
    hiddenByAdmin: false,
    adultHeavy: false,
    ...overrides,
  });

  it("is listed when every catalog condition holds", () => {
    expect(souqStoreEligibility(facts())).toBe("listed");
  });

  it("names the first blocker", () => {
    expect(souqStoreEligibility(facts({ hiddenByAdmin: true, activated: false }))).toBe("hidden_by_admin");
    expect(souqStoreEligibility(facts({ storeStatus: "archived" }))).toBe("store_inactive");
    expect(souqStoreEligibility(facts({ sellerStatus: "pending" }))).toBe("seller_pending");
    expect(souqStoreEligibility(facts({ activated: false, siteStatus: "draft" }))).toBe("not_activated");
    expect(souqStoreEligibility(facts({ siteStatus: "unpublished" }))).toBe("not_published");
    expect(souqStoreEligibility(facts({ currency: "USD" }))).toBe("not_egp");
    expect(souqStoreEligibility(facts({ adultHeavy: true, activated: false }))).toBe("adult_content");
    expect(souqStoreEligibility(facts({ adultHeavy: true, hiddenByAdmin: true }))).toBe("hidden_by_admin");
  });
});

describe("souqProductGap", () => {
  it("needs a photo, then a category", () => {
    expect(souqProductGap({ hasImage: false, hasCategory: false })).toBe("photo");
    expect(souqProductGap({ hasImage: true, hasCategory: false })).toBe("category");
    expect(souqProductGap({ hasImage: true, hasCategory: true })).toBeNull();
  });
});

describe("souqStoreFactsSql", () => {
  it("binds seller and store and reads the store table only when it exists", () => {
    const off = render(souqStoreFactsSql({ sellerId: SELLER, storeId: STORE, storeTable: false }));
    expect(off.params).toEqual(expect.arrayContaining([SELLER, STORE]));
    expect(off.sql).not.toContain("souq_store_exclusions");
    expect(off.sql).toContain("s.seller_id =");
    expect(off.sql).toContain("seller_wallet_top_ups");
    expect(render(souqStoreFactsSql({ sellerId: SELLER, storeId: STORE, storeTable: true })).sql).toContain("souq_store_exclusions");
  });

  it("works out the content filter's store rule (F-118j)", () => {
    const { sql: text } = render(souqStoreFactsSql({ sellerId: SELLER, storeId: STORE, storeTable: false }));
    expect(text).toContain("AS adult_heavy");
    expect(text).toContain("ah_p.store_id = s.id AND ah_p.status = 'active' AND ah_p.deleted_at IS NULL");
    expect(text).toContain("ah.adult >= 5 AND ah.adult * 100 >= 20 * ah.active");
  });
});

describe("seller product reads", () => {
  it("scopes the list to that seller's store and binds an escaped search", () => {
    const { sql: text, params } = render(
      souqSellerProductsSql({ sellerId: SELLER, storeId: STORE, locale: "ar", q: "50%_", limit: 50, offset: 0 }),
    );
    expect(text).toContain("p.seller_id =");
    expect(text).toContain("p.store_id =");
    expect(text).toContain("p.status = 'active'");
    expect(text).toContain("p.deleted_at IS NULL");
    expect(params).toEqual(expect.arrayContaining([SELLER, STORE, "%50\\%\\_%"]));
    expect(text).not.toContain("50");
    expect(text).toContain("AS not_allowed");
  });

  it("counts over the whole store, ignoring the search", () => {
    const { sql: text } = render(souqSellerCountsSql({ sellerId: SELLER, storeId: STORE }));
    expect(text).not.toContain("ILIKE");
    expect(text).toContain("hidden_by = 'admin'");
    expect(text).toContain("AS not_allowed_count");
  });
});

describe("seller writes", () => {
  it("hides with a 'seller' row and never overwrites an existing one", () => {
    const { sql: text, params } = render(souqSellerHideSql({ sellerId: SELLER, storeId: STORE, target: { ids: [P1] } }));
    expect(text).toContain("'seller'");
    expect(text).toContain("ON CONFLICT (store_id, product_id) DO NOTHING");
    expect(text).not.toContain("DO UPDATE");
    expect(text).toContain("p.store_id =");
    expect(params).toEqual(expect.arrayContaining([SELLER, STORE, P1]));
  });

  it("lists again by deleting the seller's own rows only", () => {
    const { sql: text } = render(souqSellerShowSql({ sellerId: SELLER, storeId: STORE, target: { all: true, q: "x" } }));
    expect(text).toContain("x.hidden_by = 'seller'");
    expect(text).toContain("x.seller_id =");
    expect(text).toContain("x.store_id =");
    expect(text).toContain("ILIKE");
    expect(text).not.toContain("p.id IN");
  });
});
