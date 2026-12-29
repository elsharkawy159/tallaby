import { STAFF_PERMISSIONS } from "@workspace/lib/staff";
import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * F-87d: the seller categories and brands are per store. Every action takes an
 * explicit `storeId`, asks `requireProductStore` for it (stubbed here; the
 * guard is tested in lib/products/product-store.server.test.ts and against a
 * database in packages/lib/src/stores/store-separation.integration.test.ts),
 * and matches every item with `taxonomyInStore` (real) in the same WHERE:
 * - a refused store (foreign, deleted, forged) is notFound with no query;
 * - switch on: every WHERE carries `store_id` = the checked store;
 * - switch off: the seller's list, no `store_id` (today's behaviour);
 * - new rows write `store_id` = the checked store in both modes.
 * The database is a fake that records each WHERE and insert values.
 */

const STORE = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const ITEM = "33333333-3333-4333-8333-333333333333";
const PRODUCT = "44444444-4444-4444-8444-444444444444";
const SELLER_ID = "55555555-5555-4555-8555-555555555555";
const SELLER = { userId: "u1", sellerId: SELLER_ID, status: "approved", plan: "free", maxStoresOverride: null };

const dialect = new PgDialect();
const render = (where: unknown) => dialect.sqlToQuery(where as SQL);

const mocks = vi.hoisted(() => ({
  requireProductStore: vi.fn(),
  invalidateStoreProducts: vi.fn((sellerId: string, storeId: string) => ({ tags: [`store:${sellerId}:${storeId}`], paths: [] })),
}));

const fake = vi.hoisted(() => {
  const state = {
    wheres: [] as unknown[],
    values: [] as unknown[],
    sets: [] as unknown[],
    orderBys: [] as unknown[][],
    calls: [] as string[],
    results: {
      select: [] as Array<unknown[] | Error>,
      update: [] as Array<unknown[] | Error>,
      insert: [] as Array<unknown[] | Error>,
      delete: [] as Array<unknown[] | Error>,
    },
  };
  const chain = (result: unknown[] | Error): unknown => {
    const proxy: unknown = new Proxy(() => undefined, {
      get(_t, prop) {
        if (prop === "then")
          return (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
            (result instanceof Error ? Promise.reject(result) : Promise.resolve(result)).then(resolve, reject);
        if (prop === "where") return (arg: unknown) => (state.wheres.push(arg), proxy);
        if (prop === "values") return (arg: unknown) => (state.values.push(arg), proxy);
        if (prop === "set") return (arg: unknown) => (state.sets.push(arg), proxy);
        if (prop === "orderBy") return (...args: unknown[]) => (state.orderBys.push(args), proxy);
        return () => proxy;
      },
    });
    return proxy;
  };
  const kind = (name: keyof typeof state.results) => () => {
    state.calls.push(name);
    return chain(state.results[name].shift() ?? []);
  };
  const queries = { select: kind("select"), update: kind("update"), insert: kind("insert"), delete: kind("delete") };
  // The category tree lock (changeCategoryTree) is `execute`.
  const tx = { ...queries, execute: async () => void state.calls.push("lock") };
  const db = { ...queries, transaction: <T,>(run: (t: typeof tx) => Promise<T>) => run(tx) };
  const reset = () => {
    state.wheres.length = 0;
    state.values.length = 0;
    state.sets.length = 0;
    state.orderBys.length = 0;
    state.calls.length = 0;
    for (const list of Object.values(state.results)) list.length = 0;
  };
  return { state, db, reset };
});

vi.mock("@workspace/db", async () => {
  const drizzle = await import("drizzle-orm");
  const schema = await import("@workspace/db/schema");
  return { ...schema, ...drizzle, db: fake.db };
});
vi.mock("@workspace/cache", () => ({
  applyInvalidation: async () => {},
  invalidateStoreProducts: mocks.invalidateStoreProducts,
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/auth/require-seller.server", () => {
  class AccessError extends Error {
    constructor(readonly code: string) {
      super(code);
    }
  }
  return { AccessError, isAccessError: (e: unknown) => e instanceof AccessError, requireSeller: async () => SELLER };
});
vi.mock("@/lib/products/product-store.server", () => ({
  requireProductStore: mocks.requireProductStore,
  taxonomyScopeOf: (ctx: { seller: { sellerId: string }; store: { id: string }; catalogSplit: boolean }) => ({
    sellerId: ctx.seller.sellerId,
    storeId: ctx.store.id,
    catalogSplit: ctx.catalogSplit,
  }),
}));

const { AccessError } = (await import("@/lib/auth/require-seller.server")) as unknown as {
  AccessError: new (code: string) => Error & { code: string };
};
const { sql } = await import("drizzle-orm");
const actions = await import("./categories-brands.server");

const MARKER = "PRODUCT_IN_STORE_MARKER";
const allowed = (catalogSplit: boolean) => ({ actor: { kind: "owner", permissions: STAFF_PERMISSIONS }, seller: SELLER, store: { id: STORE }, catalogSplit, inStore: sql.raw(`${MARKER} = ${MARKER}`) });
const wheres = () => fake.state.wheres.map(render);

beforeEach(() => {
  vi.clearAllMocks();
  fake.reset();
  mocks.requireProductStore.mockResolvedValue(allowed(true));
});

describe("a refused store (foreign, deleted, forged)", () => {
  it("is notFound for every action, with no query", async () => {
    mocks.requireProductStore.mockRejectedValue(new AccessError("not_found"));
    const notFound = { success: false, error: "notFound" };
    expect(await actions.addTaxonomyItem(OTHER, "category", { name: "Shoes" })).toEqual(notFound);
    expect(await actions.ensureTaxonomyItem(OTHER, "brand", { name: "Acme" })).toEqual(notFound);
    expect(await actions.updateTaxonomyItem(OTHER, "category", ITEM, { name: "Shoes" })).toEqual(notFound);
    expect(await actions.deleteTaxonomyItem(OTHER, "brand", ITEM)).toEqual(notFound);
    expect(await actions.reorderTaxonomyItems(OTHER, "category", [ITEM])).toEqual(notFound);
    expect(await actions.setProductSellerTaxonomy(OTHER, PRODUCT, { sellerCategoryId: ITEM, sellerBrandId: null })).toEqual(notFound);
    // Each action asks for its own switch (F-196).
    expect(mocks.requireProductStore.mock.calls.map(([storeId, options]) => [storeId, options.staff])).toEqual(
      ["products.add", "products.write", "products.edit", "products.delete", "products.edit", "products.write"].map((staff) => [OTHER, staff]),
    );
    expect(fake.state.calls).toEqual([]);
  });

  it("an archived store after the split is readOnly", async () => {
    mocks.requireProductStore.mockRejectedValue(new AccessError("store_read_only"));
    expect(await actions.deleteTaxonomyItem(STORE, "category", ITEM)).toEqual({ success: false, error: "readOnly" });
  });
});

describe("switch on: the store's own list", () => {
  it("update, delete and reorder match store_id = the checked store", async () => {
    fake.state.results.update.push([]);
    expect(await actions.updateTaxonomyItem(STORE, "category", ITEM, { name: "Shoes" })).toEqual({ success: false, error: "notFound" });
    fake.state.results.delete.push([]);
    expect(await actions.deleteTaxonomyItem(STORE, "brand", ITEM)).toEqual({ success: false, error: "notFound" });
    fake.state.results.select.push([]); // the store owns no items, so the list sent is stale
    expect(await actions.reorderTaxonomyItems(STORE, "category", [ITEM])).toEqual({ success: false, error: "notFound" });
    const [update, del, owned] = wheres();
    expect(update!.sql).toContain(`"seller_product_categories"."store_id"`);
    expect(update!.params).toEqual([ITEM, SELLER_ID, STORE]);
    expect(del!.sql).toContain(`"seller_product_brands"."store_id"`);
    expect(del!.params).toEqual([ITEM, SELLER_ID, STORE]);
    expect(owned!.params).toEqual([SELLER_ID, STORE]);
    expect(fake.state.calls).not.toContain("insert");
  });

  it("add counts and positions within the store and writes store_id", async () => {
    fake.state.results.select.push([{ total: 0 }]);
    fake.state.results.insert.push([{ id: ITEM }]);
    const result = await actions.addTaxonomyItem(STORE, "category", { name: "Shoes" });
    expect(result).toMatchObject({ success: true, data: { id: ITEM, name: "Shoes" } });
    expect(wheres()[0]!.params).toEqual([SELLER_ID, STORE]);
    const values = fake.state.values[0] as { sellerId: string; storeId: string; position: SQL };
    expect(values).toMatchObject({ sellerId: SELLER_ID, storeId: STORE });
    expect(render(values.position).sql).toContain("t.store_id");
    // A plain own-name category doesn't change a storefront; a brand purges this store (and the seller tags).
    expect(mocks.invalidateStoreProducts).not.toHaveBeenCalled();
    fake.state.results.select.push([{ total: 0 }]);
    fake.state.results.insert.push([{ id: ITEM }]);
    await actions.addTaxonomyItem(STORE, "brand", { name: "Acme" });
    expect(mocks.invalidateStoreProducts).toHaveBeenCalledWith(SELLER_ID, STORE);
  });

  it("ensure looks only in the store's list before adding there", async () => {
    fake.state.results.select.push([{ id: ITEM, name: "Shoes", nameAr: null, sourceId: null }]);
    expect(await actions.ensureTaxonomyItem(STORE, "category", { name: "shoes" })).toEqual({
      success: true,
      data: { id: ITEM, name: "Shoes", nameAr: null, sourceId: null },
    });
    expect(wheres()[0]!.sql).toContain(`"seller_product_categories"."store_id"`);
    expect(fake.state.calls).toEqual(["select"]);
  });

  it("a product can't be given another store's category: notFound, and the product is untouched", async () => {
    fake.state.results.select.push([]); // the category is not in this store's list
    expect(await actions.setProductSellerTaxonomy(STORE, PRODUCT, { sellerCategoryId: ITEM, sellerBrandId: null })).toEqual({
      success: false,
      error: "notFound",
    });
    expect(wheres()[0]!.params).toEqual([ITEM, SELLER_ID, STORE]);
    expect(fake.state.calls).not.toContain("update");
  });

  it("a product outside the store is notFound (inStore in the UPDATE)", async () => {
    fake.state.results.select.push([{ id: ITEM }]);
    fake.state.results.update.push([]);
    expect(await actions.setProductSellerTaxonomy(STORE, PRODUCT, { sellerCategoryId: ITEM, sellerBrandId: null })).toEqual({
      success: false,
      error: "notFound",
    });
    expect(wheres()[1]!.sql).toContain(MARKER);
  });
});

describe("switch off: today's per-seller list", () => {
  beforeEach(() => mocks.requireProductStore.mockResolvedValue(allowed(false)));

  it("matches by seller only, never store_id", async () => {
    fake.state.results.update.push([{ id: ITEM }]);
    expect(await actions.updateTaxonomyItem(STORE, "brand", ITEM, { name: "Acme" })).toEqual({ success: true });
    fake.state.results.select.push([{ id: ITEM }]);
    fake.state.results.update.push([{ id: PRODUCT }]);
    expect(await actions.setProductSellerTaxonomy(STORE, PRODUCT, { sellerCategoryId: ITEM, sellerBrandId: null })).toEqual({ success: true });
    for (const where of wheres().slice(0, 2)) {
      expect(where.sql).not.toContain("store_id");
      expect(where.params).toEqual([ITEM, SELLER_ID]);
    }
    expect(mocks.invalidateStoreProducts).toHaveBeenCalledWith(SELLER_ID, STORE);
  });

  it("still writes store_id on a new row (nothing reads it until the split)", async () => {
    fake.state.results.select.push([{ total: 0 }]);
    fake.state.results.insert.push([{ id: ITEM }]);
    await actions.addTaxonomyItem(STORE, "brand", { name: "Acme" });
    expect(wheres()[0]!.sql).not.toContain("store_id");
    expect(fake.state.values[0]).toMatchObject({ sellerId: SELLER_ID, storeId: STORE });
  });
});

describe("a category inside another (0171, 0201): same store, five levels", () => {
  const PARENT = "66666666-6666-4666-8666-666666666666";
  const CHILD = "77777777-7777-4777-8777-777777777777";
  const invalidParent = { success: false, error: "invalidParent" };

  const node = (id: string, parentId: string | null = null) => ({ id, parentId, position: 0, name: id, nameAr: null });
  const level = (n: number) => `88888888-8888-4888-8888-88888888888${n}`;
  /** A branch of five levels: level(1) › … › level(5). */
  const deep = [1, 2, 3, 4, 5].map((n) => node(level(n), n === 1 ? null : level(n - 1)));

  it("refuses a parent from another store (not in this store's list), before counting or inserting", async () => {
    fake.state.results.select.push([node(ITEM)]); // this store's list, without the parent sent
    expect(await actions.addTaxonomyItem(STORE, "category", { name: "Wires", parentId: PARENT })).toEqual(invalidParent);
    const [list] = wheres();
    expect(list!.sql).toContain(`"seller_product_categories"."store_id"`);
    expect(list!.params).toEqual([SELLER_ID, STORE]);
    expect(fake.state.calls).toEqual(["select"]);
  });

  it("goes down to level five, not six", async () => {
    fake.state.results.select.push(deep, [{ total: 5 }]);
    fake.state.results.insert.push([{ id: CHILD }]);
    expect(await actions.addTaxonomyItem(STORE, "category", { name: "Wires", parentId: level(4) })).toMatchObject({ success: true });
    fake.state.results.select.push(deep);
    expect(await actions.addTaxonomyItem(STORE, "category", { name: "Wires", parentId: level(5) })).toEqual(invalidParent);
    // A branch of two levels doesn't fit under level four.
    fake.state.results.select.push([...deep, node(PARENT), node(CHILD, PARENT)]);
    expect(await actions.updateTaxonomyItem(STORE, "category", PARENT, { name: "Rough-in", parentId: level(4) })).toEqual(invalidParent);
    expect(fake.state.calls).not.toContain("update");
  });

  it("refuses a category inside itself or inside one it holds", async () => {
    fake.state.results.select.push([node(PARENT), node(CHILD, PARENT)]);
    expect(await actions.updateTaxonomyItem(STORE, "category", PARENT, { name: "Rough-in", parentId: CHILD })).toEqual(invalidParent);
    fake.state.results.select.push([node(PARENT), node(CHILD, PARENT)]);
    expect(await actions.updateTaxonomyItem(STORE, "category", PARENT, { name: "Rough-in", parentId: PARENT })).toEqual(invalidParent);
    expect(fake.state.calls).not.toContain("update");
  });

  it("refuses parentId for brands, even null, with no query", async () => {
    const invalid = { success: false, error: "invalidInput" };
    expect(await actions.addTaxonomyItem(STORE, "brand", { name: "Acme", parentId: PARENT })).toEqual(invalid);
    expect(await actions.addTaxonomyItem(STORE, "brand", { name: "Acme", parentId: null })).toEqual(invalid);
    expect(await actions.updateTaxonomyItem(STORE, "brand", ITEM, { name: "Acme", parentId: null })).toEqual(invalid);
    expect(fake.state.calls).toEqual([]);
  });

  it("adds inside a category and writes parent_id", async () => {
    fake.state.results.select.push([node(PARENT)], [{ total: 3 }]);
    fake.state.results.insert.push([{ id: CHILD }]);
    const result = await actions.addTaxonomyItem(STORE, "category", { name: "Wires", parentId: PARENT });
    expect(result).toMatchObject({ success: true, data: { id: CHILD, parentId: PARENT, productCount: 0, ownProductCount: 0 } });
    expect(fake.state.values[0]).toMatchObject({ sellerId: SELLER_ID, storeId: STORE, parentId: PARENT });
    // It shows inside that category on the storefront.
    expect(mocks.invalidateStoreProducts).toHaveBeenCalledWith(SELLER_ID, STORE);
  });

  it("moving into a category (or to none) sets parent_id and puts it last, behind the tree lock; leaving it out keeps it", async () => {
    fake.state.results.select.push([node(PARENT), node(ITEM)]);
    fake.state.results.update.push([{ id: ITEM }]);
    expect(await actions.updateTaxonomyItem(STORE, "category", ITEM, { name: "Wires", parentId: PARENT })).toEqual({ success: true });
    expect(fake.state.calls).toEqual(["lock", "select", "update"]);
    const moved = fake.state.sets[0] as { parentId: string; position: SQL };
    expect(moved.parentId).toBe(PARENT);
    expect(render(moved.position).sql).toContain("t.store_id");

    fake.state.results.update.push([{ id: ITEM }]);
    expect(await actions.updateTaxonomyItem(STORE, "category", ITEM, { name: "Wires", parentId: null })).toEqual({ success: true });
    expect(fake.state.sets[1]).toMatchObject({ parentId: null });

    fake.state.results.update.push([{ id: ITEM }]);
    expect(await actions.updateTaxonomyItem(STORE, "category", ITEM, { name: "Wires" })).toEqual({ success: true });
    expect(fake.state.sets[2]).not.toHaveProperty("parentId");
    expect(fake.state.sets[2]).not.toHaveProperty("position");
  });

  it("saves a category's page texts cleaned, keeps them when left out, and refuses them for a brand (F-165)", async () => {
    fake.state.results.update.push([{ id: ITEM }]);
    const pageText = { ar: { description: " وصف ", seoTitle: "" }, en: { description: " " } };
    expect(await actions.updateTaxonomyItem(STORE, "category", ITEM, { name: "Wires", pageText })).toEqual({ success: true });
    expect(fake.state.sets[0]).toMatchObject({ pageText: { ar: { description: "وصف" } } });
    expect((fake.state.sets[0] as { pageText: object }).pageText).not.toHaveProperty("en");
    expect(mocks.invalidateStoreProducts).toHaveBeenCalledWith(SELLER_ID, STORE);

    fake.state.results.update.push([{ id: ITEM }]);
    expect(await actions.updateTaxonomyItem(STORE, "category", ITEM, { name: "Wires" })).toEqual({ success: true });
    expect(fake.state.sets[1]).not.toHaveProperty("pageText");

    const invalid = { success: false, error: "invalidInput" };
    const updates = fake.state.calls.length;
    expect(await actions.updateTaxonomyItem(STORE, "brand", ITEM, { name: "Acme", pageText: {} })).toEqual(invalid);
    expect(await actions.updateTaxonomyItem(STORE, "category", ITEM, { name: "Wires", pageText: { ar: { description: "x".repeat(601) } } })).toEqual(invalid);
    expect(fake.state.calls).toHaveLength(updates);
  });

  it("maps the database guard (check violation) to invalidParent and a sibling name clash to duplicate", async () => {
    fake.state.results.select.push([node(PARENT)], [{ total: 0 }]);
    fake.state.results.insert.push(Object.assign(new Error("guard"), { code: "23514" }));
    expect(await actions.addTaxonomyItem(STORE, "category", { name: "Wires", parentId: PARENT })).toEqual(invalidParent);
    fake.state.results.select.push([node(PARENT), node(ITEM)]);
    fake.state.results.update.push(Object.assign(new Error("dup"), { cause: { code: "23505" } }));
    expect(await actions.updateTaxonomyItem(STORE, "category", ITEM, { name: "Wires", parentId: PARENT })).toEqual({
      success: false,
      error: "duplicate",
    });
  });

  it("ensure prefers a main-category match, then the first by position (never adds a duplicate sibling)", async () => {
    fake.state.results.select.push([{ id: ITEM, name: "Accessories", nameAr: null, sourceId: null, parentId: null, parentName: null, parentNameAr: null }]);
    expect(await actions.ensureTaxonomyItem(STORE, "category", { name: "accessories" })).toMatchObject({ success: true, data: { id: ITEM } });
    expect(fake.state.calls).toEqual(["select"]);
    const order = fake.state.orderBys[0]!.map((part) => render(part).sql);
    expect(order).toHaveLength(2);
    expect(order[0]).toContain(`"seller_product_categories"."parent_id" IS NULL) DESC`);
    expect(order[1]).toContain(`"position"`);
    // Brands have no levels: position only.
    fake.state.results.select.push([{ id: ITEM, name: "Acme", nameAr: null, sourceId: null }]);
    await actions.ensureTaxonomyItem(STORE, "brand", { name: "acme" });
    expect(fake.state.orderBys[1]!.map((part) => render(part).sql)).toHaveLength(1);
  });
});

describe("limits and order: 1,000 categories, 300 brands", () => {
  const uuids = (n: number) => Array.from({ length: n }, (_, i) => `99999999-9999-4999-8999-${String(i).padStart(12, "0")}`);

  it("add stops at each list's own limit", async () => {
    const limit = { success: false, error: "limit" };
    fake.state.results.select.push([{ total: 300 }]);
    expect(await actions.addTaxonomyItem(STORE, "brand", { name: "Acme" })).toEqual(limit);
    fake.state.results.select.push([{ total: 999 }]);
    fake.state.results.insert.push([{ id: ITEM }]);
    expect(await actions.addTaxonomyItem(STORE, "category", { name: "Shoes" })).toMatchObject({ success: true });
    fake.state.results.select.push([{ total: 1000 }]);
    expect(await actions.addTaxonomyItem(STORE, "category", { name: "Shoes" })).toEqual(limit);
  });

  it("orders up to each limit; brands without the tree lock, as before", async () => {
    expect(await actions.reorderTaxonomyItems(STORE, "brand", uuids(301))).toEqual({ success: false, error: "invalidInput" });
    expect(fake.state.calls).toEqual([]);
    const many = uuids(301);
    fake.state.results.select.push(many.map((id) => ({ id })));
    expect(await actions.reorderTaxonomyItems(STORE, "category", many)).toEqual({ success: true });
    expect(fake.state.calls).toEqual(["lock", "select", "update"]);
    fake.state.calls.length = 0;
    fake.state.results.select.push([{ id: ITEM }, { id: OTHER }]);
    expect(await actions.reorderTaxonomyItems(STORE, "brand", [OTHER, ITEM])).toEqual({ success: true });
    expect(fake.state.calls).toEqual(["select", "update"]);
  });
});

describe("deleting a category (F-125)", () => {
  const id = (n: number) => `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa${n}`;
  const [TOP, GONE, CHILD_A, CHILD_B, SIBLING, ELSEWHERE] = [1, 2, 3, 4, 5, 6].map(id) as [string, string, string, string, string, string];
  const node = (nodeId: string, parentId: string | null, position: number) => ({ id: nodeId, parentId, position, name: nodeId, nameAr: null });
  /** TOP › (GONE › (CHILD_A, CHILD_B), SIBLING), ELSEWHERE */
  const list = [node(TOP, null, 0), node(GONE, TOP, 1), node(CHILD_A, GONE, 2), node(CHILD_B, GONE, 3), node(SIBLING, TOP, 4), node(ELSEWHERE, null, 5)];
  const ready = () => {
    fake.state.results.select.push(list);
    fake.state.results.delete.push([{ id: GONE }]);
  };
  const sets = () => fake.state.sets as Record<string, unknown>[];

  it("by default moves the categories inside up one level, in its place, and leaves the products with no category", async () => {
    ready();
    expect(await actions.deleteTaxonomyItem(STORE, "category", GONE)).toEqual({ success: true });
    // Frees its name, moves the two up, orders the place; the products' link is dropped by the foreign key.
    expect(fake.state.calls).toEqual(["lock", "select", "update", "update", "update", "delete"]);
    expect(sets()[0]).toEqual({ name: GONE });
    expect(sets()[1]).toMatchObject({ parentId: TOP });
    expect(wheres()[2]!.params).toEqual([CHILD_A, CHILD_B, SELLER_ID, STORE]);
    expect(render(sets()[2]!.position).params).toEqual([CHILD_A, 0, CHILD_B, 1, SIBLING, 2]);
    for (const where of wheres()) expect(where.sql).toContain("store_id");
  });

  it("moves the products and the categories inside where the seller chose", async () => {
    ready();
    expect(await actions.deleteTaxonomyItem(STORE, "category", GONE, { productsTo: SIBLING, childrenTo: ELSEWHERE })).toEqual({ success: true });
    expect(sets()[1]).toMatchObject({ parentId: ELSEWHERE });
    expect(render(sets()[2]!.position).params).toEqual([CHILD_A, 0, CHILD_B, 1]);
    expect(sets()[3]).toEqual({ sellerCategoryId: SIBLING });
    const moved = wheres()[4]!;
    expect(moved.sql).toContain(MARKER);
    expect(moved.params).toEqual([GONE, SELLER_ID]);
  });

  it("refuses itself, its own branch and another store's category as a place, changing nothing", async () => {
    const notFound = { success: false, error: "notFound" };
    for (const choices of [{ productsTo: GONE }, { productsTo: OTHER }, { childrenTo: OTHER }]) {
      fake.state.results.select.push(list);
      expect(await actions.deleteTaxonomyItem(STORE, "category", GONE, choices)).toEqual(notFound);
    }
    for (const childrenTo of [GONE, CHILD_A]) {
      fake.state.results.select.push(list);
      expect(await actions.deleteTaxonomyItem(STORE, "category", GONE, { childrenTo })).toEqual({ success: false, error: "invalidParent" });
    }
    fake.state.results.select.push(list);
    expect(await actions.deleteTaxonomyItem(STORE, "category", OTHER)).toEqual(notFound);
    expect(await actions.deleteTaxonomyItem(STORE, "category", GONE, { productsTo: "x" })).toEqual({ success: false, error: "invalidInput" });
    expect(fake.state.calls).not.toContain("update");
    expect(fake.state.calls).not.toContain("delete");
  });

  it("answers childNameTaken when a category inside shares a name where it lands", async () => {
    fake.state.results.select.push(list);
    fake.state.results.update.push([], Object.assign(new Error("dup"), { code: "23505" }));
    expect(await actions.deleteTaxonomyItem(STORE, "category", GONE)).toEqual({ success: false, error: "childNameTaken" });
    expect(fake.state.calls).not.toContain("delete");
  });

  it("deletes a brand as before: one scoped delete, and no choices", async () => {
    fake.state.results.delete.push([{ id: ITEM }]);
    expect(await actions.deleteTaxonomyItem(STORE, "brand", ITEM)).toEqual({ success: true });
    expect(fake.state.calls).toEqual(["delete"]);
    expect(await actions.deleteTaxonomyItem(STORE, "brand", ITEM, { productsTo: null })).toEqual({ success: false, error: "invalidInput" });
  });
});
