import { randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@workspace/db/schema";
import type { IsolationWorld } from "../stores/isolation.fixtures";

/** The supplier tables and wider checks of 0238 (F-99). Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("supplier_products (integration)", { timeout: 60_000 }, () => {
  const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 2 });
  const db = drizzle(client, { schema: s });
  let w: IsolationWorld;

  async function product(storeId: string, values: Partial<typeof s.products.$inferInsert> = {}) {
    const [category] = await db.select({ id: s.categories.id }).from(s.categories).limit(1);
    const tag = randomUUID().slice(0, 12);
    const [row] = await db
      .insert(s.products)
      .values({
        sku: `lamp-${tag}`,
        price: { base: 100, list: 100, final: 100, discountType: null, discountValue: null },
        quantity: "5",
        images: [],
        sellerId: w.a.sellerId,
        storeId,
        categoryId: category!.id,
        ...values,
      })
      .returning({ id: s.products.id });
    return row!.id;
  }

  const link = (storeId: string, productId: string, supplierProductId: string) =>
    db.insert(s.supplierProducts).values({
      storeId,
      sellerId: w.a.sellerId,
      provider: "taager",
      supplierProductId,
      productId,
      cost: "360.00",
      minPrice: "450.00",
      currency: "EGP",
    });

  /** The Postgres error code, whichever layer wrapped it. */
  const codeOf = (promise: Promise<unknown>) =>
    promise.then(
      () => "ok",
      (error: { code?: string; cause?: { code?: string } }) => error.cause?.code ?? error.code,
    );

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    const { createIsolationWorld } = await import("../stores/isolation.fixtures");
    w = await createIsolationWorld(db);
  }, 120_000);

  afterAll(async () => {
    await w?.cleanup();
    await client.end();
  });

  it("keeps one supplier id once per store", async () => {
    const [one, two, other] = [await product(w.a.a1), await product(w.a.a1), await product(w.a.a2)];
    expect(await codeOf(link(w.a.a1, one, "P-1"))).toBe("ok");
    expect(await codeOf(link(w.a.a1, two, "P-1"))).toBe("23505");
    expect(await codeOf(link(w.a.a2, other, "P-1"))).toBe("ok");
  });

  it("keeps one link per product and option", async () => {
    const id = await product(w.a.a1);
    expect(await codeOf(link(w.a.a1, id, "P-2"))).toBe("ok");
    expect(await codeOf(link(w.a.a1, id, "P-3"))).toBe("23505");
  });

  it("deletes the links with the product", async () => {
    const id = await product(w.a.a1);
    await link(w.a.a1, id, "P-4");
    await db.delete(s.products).where(eq(s.products.id, id));
    expect(await db.select().from(s.supplierProducts).where(eq(s.supplierProducts.productId, id))).toHaveLength(0);
  });

  it("widens the three checks and keeps what they allowed", async () => {
    const integration = (provider: string) =>
      db.insert(s.storeIntegrations).values({ storeId: w.a.a1, sellerId: w.a.sellerId, provider });
    expect(await codeOf(integration("taager"))).toBe("ok");
    expect(await codeOf(integration("tallaby_pay"))).toBe("ok");
    expect(await codeOf(integration("nobody"))).toBe("23514");

    const added = (addedVia: string) => codeOf(product(w.a.a1, { addedVia } as never));
    expect(await added("supplier")).toBe("ok");
    expect(await added("shopify")).toBe("ok");
    expect(await added("nobody")).toBe("23514");

    const bell = (type: string) =>
      codeOf(db.insert(s.sellerNotifications).values({ sellerId: w.a.sellerId, type, dedupeKey: `${type}:${randomUUID()}` }));
    expect(await bell("supplier_price_low")).toBe("ok");
    expect(await bell("supplier_disconnected")).toBe("ok");
    expect(await bell("domain_live")).toBe("ok");
    expect(await bell("nobody")).toBe("23514");
  });

  it("is closed to the browser", async () => {
    const [row] = await client`select relrowsecurity as rls from pg_class where oid = 'public.supplier_products'::regclass`;
    expect(row!.rls).toBe(true);
    expect(await client`select 1 from pg_policies where tablename = 'supplier_products'`).toHaveLength(0);
  });
});
