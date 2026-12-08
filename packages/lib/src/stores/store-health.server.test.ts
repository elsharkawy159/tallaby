import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SQL } from "drizzle-orm";
import { PgDialect, QueryBuilder } from "drizzle-orm/pg-core";

const fake = vi.hoisted(() => ({
  execute: vi.fn(),
  storeOffline: false,
  catalogSplit: true,
}));

vi.mock("@workspace/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/db")>()),
  db: {
    execute: fake.execute,
    // ownOrders builds its sub-select with db.select; a bare builder renders the same SQL.
    select: (...args: Parameters<QueryBuilder["select"]>) => new QueryBuilder().select(...args),
  },
}));
vi.mock("../billing/order-lock.server", () => ({
  getOrderLock: vi.fn(async () => ({ storeOffline: fake.storeOffline })),
}));
vi.mock("./platform-switches.server", () => ({
  isSwitchOn: vi.fn(async () => fake.catalogSplit),
}));

import { getStoreHealth } from "./store-health.server";

const SELLER = "0b3c1d2e-3f4a-4b5c-8d6e-7f8091a2b3c4";
const STORE = "6f1c1f3e-2b7a-4c3d-9e8f-0a1b2c3d4e5f";

const row = {
  site_status: "published",
  setup_product: true,
  setup_template: true,
  setup_brand: true,
  setup_shipping: true,
  setup_payments: true,
  setup_publish: true,
  setup_domain: false,
  setup_seo: false,
  setup_wallet: true,
  setup_wallet_funded: true,
  setup_marked_store: null,
  setup_marked_account: null,
  active_products: 12,
  active_without_photo: 1,
  low_stock_products: 2,
  unanswered_questions: 0,
  orders_waiting: 3,
  has_contact: true,
  has_return_policy: false,
  wallet_negative: false,
};

const sqlText = () => new PgDialect().sqlToQuery(fake.execute.mock.calls[0]![0] as SQL);

beforeEach(() => {
  fake.execute.mockReset();
  fake.storeOffline = false;
  fake.catalogSplit = true;
});

describe("getStoreHealth", () => {
  it("returns null without a query for malformed ids", async () => {
    expect(await getStoreHealth({ sellerId: "x", storeId: STORE })).toBeNull();
    expect(await getStoreHealth({ sellerId: SELLER, storeId: "'; drop" })).toBeNull();
    expect(fake.execute).not.toHaveBeenCalled();
  });

  it("returns null when the store isn't one of the seller's (no row)", async () => {
    fake.execute.mockResolvedValue({ rows: [] });
    expect(await getStoreHealth({ sellerId: SELLER, storeId: STORE })).toBeNull();
  });

  it("reads everything in one statement scoped to the seller and the store", async () => {
    fake.execute.mockResolvedValue({ rows: [row] });
    await getStoreHealth({ sellerId: SELLER, storeId: STORE });
    expect(fake.execute).toHaveBeenCalledTimes(1);
    const { sql, params } = sqlText();
    expect(sql).toContain("JOIN stores st ON st.id = $");
    expect(sql).toContain("AND st.seller_id = s.id AND st.deleted_at IS NULL");
    expect(params).toContain(SELLER);
    expect(params).toContain(STORE);
    // Products in the store (catalog split: store_id), not in Trash.
    expect(sql).toContain('"products"."store_id" = $');
    expect(sql).toContain("p.status = 'active' AND p.deleted_at IS NULL");
    // Waiting orders: this store, this seller's lines, no test orders, older than 24 h.
    expect(sql).toContain('"orders"."store_id" = $');
    expect(sql).toContain('"order_items"."seller_id" = $');
    expect(sql).toContain('"orders"."is_test" = $');
    expect(sql).toContain("now() - make_interval(hours =>");
    // The wallet's sign only.
    expect(sql).toContain("< 0) AS wallet_negative");
    expect(sql).not.toMatch(/AS wallet_balance/);
  });

  it("maps the row and the billing lock into the health", async () => {
    fake.execute.mockResolvedValue({ rows: [row] });
    fake.storeOffline = true;
    const health = await getStoreHealth({ sellerId: SELLER, storeId: STORE });
    expect(health).not.toBeNull();
    const byKey = Object.fromEntries(health!.checks.map((c) => [c.key, c]));
    expect(byKey.website_live).toMatchObject({ status: "fail", href: "/wallet" });
    expect(byKey.products).toMatchObject({ status: "ok", count: 12 });
    expect(byKey.product_photos).toMatchObject({ status: "warn", count: 1 });
    expect(byKey.orders_waiting).toMatchObject({ status: "warn", count: 3 });
    expect(byKey.stock).toMatchObject({ status: "warn", count: 2 });
    expect(byKey.return_policy).toMatchObject({ status: "warn" });
    expect(byKey.setup_domain).toMatchObject({ status: "tip" });
  });
});
