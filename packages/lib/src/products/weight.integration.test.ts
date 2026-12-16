import { randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as DB_SCHEMA from "@workspace/db/schema";
import { createIsolationWorld, type IsolationWorld } from "../stores/isolation.fixtures";
import { saveShippingRule } from "../stores/shipping-rules.server";
import { countProductsWithoutWeight, setProductsWeight, storeRequiresProductWeight } from "./weight.server";

/**
 * Product weight for shipping rules (ROADMAP.md F-150f): the "No weight" count,
 * the bulk "Set weight" (this store's products only, other dimensions kept) and
 * whether the product form asks for weight. Skipped without TEST_DATABASE_URL.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("product weight (integration)", { timeout: 90_000 }, () => {
  const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 4, onnotice: () => {} });
  const db = drizzle(client, { schema: DB_SCHEMA });
  const opts = { q: db };
  let w: IsolationWorld;
  let categoryId = "";

  const rows = <T>(result: unknown) => [...(result as Iterable<T>)];

  async function newProduct(
    sellerId: string,
    storeId: string,
    over: { dimensions?: unknown; type?: "physical" | "digital"; trashed?: boolean } = {},
  ) {
    const [row] = rows<{ id: string }>(
      await db.execute(sql`
        INSERT INTO products (seller_id, store_id, category_id, status, quantity, sku, images, dimensions, product_type, deleted_at)
        VALUES (${sellerId}, ${storeId}, ${categoryId}, 'active'::product_status, 3, ${`wt-${randomUUID().slice(0, 8)}`},
          '["p/a.jpg"]'::jsonb, ${over.dimensions === undefined ? null : JSON.stringify(over.dimensions)}::jsonb,
          ${over.type ?? "physical"}::product_type, ${over.trashed ? sql`now()` : null})
        RETURNING id
      `),
    );
    return row!.id;
  }

  const dimensionsOf = async (id: string) =>
    rows<{ dimensions: Record<string, unknown> | null }>(await db.execute(sql`SELECT dimensions FROM products WHERE id = ${id}`))[0]!.dimensions;

  beforeAll(async () => {
    w = await createIsolationWorld(db);
    const [category] = rows<{ id: string }>(await db.execute(sql`SELECT id FROM categories LIMIT 1`));
    categoryId = category!.id;
  }, 60_000);
  afterAll(async () => {
    await w?.cleanup();
    await client.end();
  });

  it("count excludes digital and trashed products and products with a weight", async () => {
    const before = await countProductsWithoutWeight(w.a.sellerId, w.a.a1, opts);
    await newProduct(w.a.sellerId, w.a.a1); // no dimensions
    await newProduct(w.a.sellerId, w.a.a1, { dimensions: { weight: 0, weightUnit: "kg" } });
    await newProduct(w.a.sellerId, w.a.a1, { dimensions: { weight: 2, weightUnit: "kg" } });
    await newProduct(w.a.sellerId, w.a.a1, { dimensions: { weight: "1.5" } });
    await newProduct(w.a.sellerId, w.a.a1, { type: "digital" });
    await newProduct(w.a.sellerId, w.a.a1, { trashed: true });
    expect(await countProductsWithoutWeight(w.a.sellerId, w.a.a1, opts)).toBe(before + 2);
    // Another seller never sees this store's count.
    expect(await countProductsWithoutWeight(w.b.sellerId, w.a.a1, opts)).toBe(0);
  });

  it("setProductsWeight ignores another store's ids and keeps other dimensions keys", async () => {
    const own = await newProduct(w.a.sellerId, w.a.a1, { dimensions: { length: 10, unit: "cm", weight: 3, weightUnit: "kg" } });
    const bare = await newProduct(w.a.sellerId, w.a.a1);
    const digital = await newProduct(w.a.sellerId, w.a.a1, { type: "digital" });
    const foreign = await newProduct(w.b.sellerId, w.b.b1);

    const result = await setProductsWeight(w.a.sellerId, w.a.a1, [own, bare, digital, foreign], 750, opts);
    expect(result.updated).toBe(2);
    expect(new Set(result.ids)).toEqual(new Set([own, bare]));
    expect(await dimensionsOf(own)).toEqual({ length: 10, unit: "cm", weight: 750, weightUnit: "g" });
    expect(await dimensionsOf(bare)).toEqual({ weight: 750, weightUnit: "g" });
    expect(await dimensionsOf(digital)).toBeNull();
    expect(await dimensionsOf(foreign)).toBeNull();

    // A foreign seller naming this store changes nothing.
    expect(await setProductsWeight(w.b.sellerId, w.a.a1, [bare], 900, opts)).toEqual({ updated: 0, ids: [] });
    expect((await dimensionsOf(bare))?.weight).toBe(750);
  });

  it("setProductsWeight refuses bad weights and too many ids", async () => {
    const id = await newProduct(w.a.sellerId, w.a.a1);
    expect((await setProductsWeight(w.a.sellerId, w.a.a1, [id], 0, opts)).updated).toBe(0);
    expect((await setProductsWeight(w.a.sellerId, w.a.a1, [id], 1.5, opts)).updated).toBe(0);
    expect((await setProductsWeight(w.a.sellerId, w.a.a1, [id], 1_000_001, opts)).updated).toBe(0);
    const many = Array.from({ length: 501 }, () => randomUUID());
    expect((await setProductsWeight(w.a.sellerId, w.a.a1, [id, ...many], 500, opts)).updated).toBe(0);
  });

  it("storeRequiresProductWeight follows enabled weight rules", async () => {
    expect(await storeRequiresProductWeight(w.a.sellerId, w.a.a2, opts)).toBe(false);
    const saved = await saveShippingRule(
      w.a.sellerId,
      w.a.a2,
      null,
      {
        enabled: false,
        conditions: [],
        action: { type: "per_unit_over", unit: "kg", over: 3, amount: 10, scope: "cart" },
        stopAfter: false,
      },
      opts,
    );
    if (!saved.ok) throw new Error("rule save failed");
    expect(await storeRequiresProductWeight(w.a.sellerId, w.a.a2, opts)).toBe(false);
    await saveShippingRule(
      w.a.sellerId,
      w.a.a2,
      saved.id,
      {
        enabled: true,
        conditions: [],
        action: { type: "per_unit_over", unit: "kg", over: 3, amount: 10, scope: "cart" },
        stopAfter: false,
      },
      opts,
    );
    expect(await storeRequiresProductWeight(w.a.sellerId, w.a.a2, opts)).toBe(true);
    // Another seller naming the store gets false, never the store's rules.
    expect(await storeRequiresProductWeight(w.b.sellerId, w.a.a2, opts)).toBe(false);
  });
});
