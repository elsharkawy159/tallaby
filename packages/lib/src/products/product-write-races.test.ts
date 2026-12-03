import { drizzle as proxy } from "drizzle-orm/pg-proxy";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Two writes at once on a product (security review, 2026-12-03). An edit that
 * takes minutes must not put back the status it read at the start: Admin may
 * have taken the product down meanwhile. And a bulk change takes its locks in
 * the order checkout does. The fake db records each UPDATE with its WHERE.
 */
const SELLER = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";
const PRODUCT = "33333333-3333-4333-8333-333333333333";

const fake = vi.hoisted(() => ({ status: "active", stillThere: true, updates: [] as { set: Record<string, unknown>; sql: string; params: unknown[] }[], counts: [] as unknown[] }));

vi.mock("@workspace/db", async (original) => {
  const real = await original<typeof import("@workspace/db")>();
  const { PgDialect } = await import("drizzle-orm/pg-core");
  const dialect = new PgDialect();
  const row = () => ({ id: PRODUCT, sellerId: SELLER, storeId: STORE, categoryId: "category", status: fake.status, images: ["a.jpg"], price: { final: 10 }, sku: "S", productType: "physical", subdomain: "shop", productTranslations: [] });
  const reads = (rows: unknown[]) => {
    const chain: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => Promise.resolve(rows).then(ok) };
    for (const method of ["from", "where", "limit", "orderBy"]) chain[method] = () => chain;
    return chain;
  };
  const db = {
    // The store, then the product; `status` of the store row must be active.
    select: (fields?: Record<string, unknown>) => reads(!fields || "catalogMode" in fields ? [fields ? { id: STORE, status: "active", catalogMode: "all", subdomain: "shop" } : undefined].filter(Boolean) : "images" in fields && !("sku" in fields) ? [] : [row()]),
    execute: async () => [],
    query: { products: { findFirst: async () => row() } },
    update: () => {
      const entry = { set: {} as Record<string, unknown>, sql: "", params: [] as unknown[] };
      const chain = {
        set: (v: Record<string, unknown>) => ((entry.set = v), chain),
        where: (w: never) => (Object.assign(entry, dialect.sqlToQuery(w)), chain),
        returning: async () => {
          fake.updates.push(entry);
          return fake.stillThere ? [{ id: PRODUCT, sku: "S" }] : [];
        },
      };
      return chain;
    },
    transaction: async (fn: (tx: unknown) => unknown) => fn(db),
  };
  return { ...real, db };
});
vi.mock("@workspace/db/inventory", () => ({ setStockContext: async () => {} }));
vi.mock("@workspace/db/categories", () => ({
  syncCategoryProductCountForProductChange: async (p: unknown) => void fake.counts.push(p),
  syncCategoryProductCountForProductMutation: async (p: unknown) => void fake.counts.push(p),
}));
vi.mock("./digital-publish.server", () => ({ DIGITAL_FILE_REQUIRED: "file_required", digitalProductsWithoutFiles: async () => new Set() }));
vi.mock("../stores/platform-switches.server", () => ({ isSwitchOn: async () => true }));

const { agentSetProductStatus, agentUpdateProduct } = await import("./agent-products.server");
const { loadBulkRows } = await import("./bulk-edit.server");
const { sql } = await import("@workspace/db");

const ctx = { sellerId: SELLER, userId: SELLER, sellerStatus: "approved", storeId: STORE };
const input = (over: object = {}) => ({ storeId: STORE, productId: PRODUCT, quantity: 5, ...over }) as never;
const noUpload = async () => ({ ok: false as const, reason: "unused" });

beforeEach(() => {
  fake.status = "active";
  fake.stillThere = true;
  fake.updates.length = 0;
  fake.counts.length = 0;
});

describe("a product taken down while it is being edited", () => {
  it("an edit that doesn't change the status never writes it", async () => {
    await agentUpdateProduct(ctx, input(), noUpload);
    expect(fake.updates[0]!.set).toMatchObject({ quantity: "5" });
    expect(fake.updates[0]!.set).not.toHaveProperty("status");
  });

  it("doesn't count the takedown a second time", async () => {
    // Read as live; by the time the edit is saved, Admin has rejected it and adjusted the category itself.
    const upload = async () => {
      fake.status = "rejected";
      return { ok: true as const, path: "b.jpg" };
    };
    const saved = await agentUpdateProduct(ctx, input({ images: ["https://example.com/b.jpg"] }), upload);
    expect(saved).toMatchObject({ status: "rejected", wentLive: false });
    expect(fake.updates[0]!.set).not.toHaveProperty("status");
    expect(fake.counts).toMatchObject([{ previousStatus: "rejected", nextStatus: "rejected" }]);
  });

  it("an edit that changes the status only does so over the status it read", async () => {
    fake.status = "pending";
    await agentUpdateProduct(ctx, input(), noUpload);
    expect(fake.updates[0]!.set).toMatchObject({ status: "active" });
    expect(fake.updates[0]!.sql).toContain('"products"."status" = $');
    expect(fake.updates[0]!.params).toContain("pending");

    fake.stillThere = false;
    await expect(agentUpdateProduct(ctx, input(), noUpload)).rejects.toMatchObject({ code: "cannot_publish" });
  });

  it("publishing and hiding do the same", async () => {
    fake.status = "draft";
    await agentSetProductStatus(ctx, PRODUCT, "active");
    expect(fake.updates[0]!.sql).toContain('"products"."status" = $');
    expect(fake.updates[0]!.params).toContain("draft");

    fake.stillThere = false;
    await expect(agentSetProductStatus(ctx, PRODUCT, "active")).rejects.toMatchObject({ code: "cannot_publish" });
    expect(fake.counts).toHaveLength(1);
  });
});

describe("loadBulkRows", () => {
  const queries: string[] = [];
  const q = proxy(async (query) => {
    queries.push(query);
    // One product row of the 16 selected columns; no variants or translations.
    return { rows: queries.length === 1 ? [[PRODUCT, ...Array(15).fill(null)]] : [] };
  });

  it("locks products, then variants, each by id and without blocking a checkout's stock history", async () => {
    await loadBulkRows(q as never, SELLER, sql`true`, [PRODUCT], true, "en");
    expect(queries[0]).toMatch(/order by "products"\."id" asc for no key update$/);
    expect(queries[1]).toMatch(/order by "product_variants"\."id" asc for no key update$/);

    queries.length = 0;
    await loadBulkRows(q as never, SELLER, sql`true`, [PRODUCT], false, "en");
    expect(queries.join()).not.toContain("for ");
  });
});
