import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The category tree actions (F-125), on the same fake database as
 * categories-brands.server.test.ts: it records each WHERE, SET and VALUES, and
 * a transaction just runs (a thrown error is the rollback).
 */

const STORE = "11111111-1111-4111-8111-111111111111";
const FOREIGN = "22222222-2222-4222-8222-222222222222";
const SELLER_ID = "55555555-5555-4555-8555-555555555555";
const SELLER = { userId: "u1", sellerId: SELLER_ID, status: "approved", plan: "free", maxStoresOverride: null };
const id = (n: number) => `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, "0")}`;

const dialect = new PgDialect();
const render = (part: unknown) => dialect.sqlToQuery(part as SQL);

const mocks = vi.hoisted(() => ({
  requireProductStore: vi.fn(),
  invalidateStoreProducts: vi.fn(() => ({ tags: [], paths: [] })),
}));

const fake = vi.hoisted(() => {
  type Kind = "select" | "update" | "insert" | "delete";
  const state = {
    wheres: [] as unknown[],
    values: [] as unknown[],
    sets: [] as unknown[],
    calls: [] as string[],
    results: { select: [], update: [], insert: [], delete: [] } as Record<Kind, Array<unknown[] | Error>>,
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
        return () => proxy;
      },
    });
    return proxy;
  };
  const query = (name: Kind) => () => {
    state.calls.push(name);
    return chain(state.results[name].shift() ?? []);
  };
  const queries = { select: query("select"), update: query("update"), insert: query("insert"), delete: query("delete") };
  const tx = { ...queries, execute: async () => void state.calls.push("lock") };
  const db = { ...queries, transaction: <T>(run: (t: typeof tx) => Promise<T>) => run(tx) };
  const reset = () => {
    for (const list of [state.wheres, state.values, state.sets, state.calls, ...Object.values(state.results)]) list.length = 0;
  };
  return { state, db, reset };
});

vi.mock("@workspace/db", async () => {
  const drizzle = await import("drizzle-orm");
  const schema = await import("@workspace/db/schema");
  return { ...schema, ...drizzle, db: fake.db };
});
vi.mock("@workspace/cache", () => ({ applyInvalidation: async () => {}, invalidateStoreProducts: mocks.invalidateStoreProducts }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ar" }));
vi.mock("@/lib/auth/require-seller.server", () => {
  class AccessError extends Error {
    constructor(readonly code: string) {
      super(code);
    }
  }
  return { AccessError, isAccessError: (e: unknown) => e instanceof AccessError };
});
vi.mock("@/lib/products/product-store.server", () => ({
  requireProductStore: mocks.requireProductStore,
  taxonomyScopeOf: (ctx: { seller: { sellerId: string }; store: { id: string }; catalogSplit: boolean }) => ({
    sellerId: ctx.seller.sellerId,
    storeId: ctx.store.id,
    catalogSplit: ctx.catalogSplit,
  }),
}));

const { AccessError } = (await import("@/lib/auth/require-seller.server")) as unknown as { AccessError: new (code: string) => Error };
const { sql } = await import("drizzle-orm");
const tree = await import("./category-tree.server");
const categoryProducts = await import("./category-products.server");
const { loadSellerTaxonomyOptions } = await import("./categories-brands.data");

const MARKER = "PRODUCT_IN_STORE_MARKER";
const { state } = fake;
/** A WHERE that holds a whole subquery (the title search) can't be rendered from the fake; the subquery's own WHERE is recorded too. */
const wheres = () =>
  state.wheres.flatMap((where) => {
    try {
      return [render(where)];
    } catch {
      return [];
    }
  });
const failed = (error: string) => ({ success: false, error });
const node = (n: number, parent: number | null, position = n, name = `c${n}`) => ({
  id: id(n),
  parentId: parent === null ? null : id(parent),
  position,
  name,
  nameAr: null as string | null,
});
const unique = () => Object.assign(new Error("dup"), { code: "23505" });

beforeEach(() => {
  vi.clearAllMocks();
  fake.reset();
  mocks.requireProductStore.mockResolvedValue({
    seller: SELLER,
    store: { id: STORE },
    catalogSplit: true,
    inStore: sql.raw(`${MARKER} = ${MARKER}`),
  });
});

it("a refused store is notFound for every action, with no query", async () => {
  mocks.requireProductStore.mockRejectedValue(new AccessError("not_found"));
  expect(await tree.loadCategoryTree(FOREIGN)).toEqual(failed("notFound"));
  expect(await tree.moveCategory(FOREIGN, { id: id(1), parentId: null, orderedIds: [id(1)] })).toEqual(failed("notFound"));
  expect(await tree.addCategoriesBulk(FOREIGN, { rows: [{ name: "A", level: 0 }] })).toEqual(failed("notFound"));
  expect(await categoryProducts.listCategoryProducts(FOREIGN, { categoryId: null })).toEqual(failed("notFound"));
  expect(await categoryProducts.moveProductsToCategory(FOREIGN, { productIds: [id(1)], categoryId: null })).toEqual(failed("notFound"));
  expect(state.calls).toEqual([]);
});

describe("loadCategoryTree", () => {
  it("rolls product counts up through every level and counts the products with no category in this store", async () => {
    const row = (n: number, parent: number | null, ownProductCount: number) => ({ ...node(n, parent), sourceId: null, image: null, ownProductCount });
    state.results.select.push([row(1, null, 1), row(2, 1, 2), row(3, 2, 4), row(4, null, 8)], [{ total: 5 }]);
    const result = await tree.loadCategoryTree(STORE);
    expect(result).toMatchObject({ success: true, data: { noCategoryCount: 5 } });
    if (result.success) expect(result.data.items.map((i) => i.productCount)).toEqual([7, 6, 4, 8]);
    expect(wheres()[1]!.sql).toContain(MARKER);
    expect(mocks.requireProductStore).toHaveBeenCalledWith(STORE, { read: true, staff: "products.lookup" });
  });
});

it("the product form's options name every category above, main one first", async () => {
  state.results.select.push([node(1, null, 0, "Men"), node(2, 1, 1, "Shoes"), node(3, 2, 2, "Sneakers")]);
  const { categories } = await loadSellerTaxonomyOptions({ sellerId: SELLER_ID, storeId: STORE, catalogSplit: true }, { brands: false });
  expect(categories.map((c) => c.path!.map((p) => p.name))).toEqual([[], ["Men"], ["Men", "Shoes"]]);
  expect(categories.map((c) => c.parentName)).toEqual([null, "Men", "Shoes"]);
});

describe("moveCategory", () => {
  /** 1 › (2 › 3, 4), 5 */
  const list = [node(1, null), node(2, 1), node(3, 2), node(4, 1), node(5, null)];
  const move = (input: object, nodes: unknown[] = list) => {
    state.results.select.push(nodes);
    return tree.moveCategory(STORE, input);
  };

  it("saves the place and the order there together, behind the tree lock", async () => {
    expect(await move({ id: id(5), parentId: id(1), orderedIds: [id(2), id(5), id(4)] })).toEqual({ success: true });
    expect(state.calls).toEqual(["lock", "select", "update", "update"]);
    expect(state.sets[0]).toMatchObject({ parentId: id(1) });
    // Only that place is renumbered.
    expect(render((state.sets[1] as { position: SQL }).position).params).toEqual([id(2), 0, id(5), 1, id(4), 2]);
    for (const where of wheres()) expect(where.params).toContain(STORE);
    expect(mocks.invalidateStoreProducts).toHaveBeenCalledWith(SELLER_ID, STORE);
  });

  it("only orders when the place stays", async () => {
    expect(await move({ id: id(4), parentId: id(1), orderedIds: [id(4), id(2)] })).toEqual({ success: true });
    expect(state.calls).toEqual(["lock", "select", "update"]);
    expect(state.sets[0]).not.toHaveProperty("parentId");
  });

  it("refuses a stale tree and changes nothing", async () => {
    // One was added, one removed, one moved away, or the category itself is gone.
    for (const orderedIds of [
      [id(2), id(5)],
      [id(2), id(4), id(9), id(5)],
      [id(2), id(3), id(5)],
    ]) {
      expect(await move({ id: id(5), parentId: id(1), orderedIds })).toEqual(failed("notFound"));
    }
    expect(await move({ id: id(9), parentId: null, orderedIds: [id(1), id(5), id(9)] })).toEqual(failed("notFound"));
    expect(state.calls).not.toContain("update");
  });

  it("refuses another store's parent, itself, its own branch and a sixth level", async () => {
    expect(await move({ id: id(5), parentId: FOREIGN, orderedIds: [id(5)] })).toEqual(failed("notFound"));
    expect(await move({ id: id(1), parentId: id(3), orderedIds: [id(1)] })).toEqual(failed("invalidParent"));
    const deep = [node(1, null), node(2, 1), node(3, 2), node(4, 3), node(5, null), node(6, 5)];
    expect(await move({ id: id(5), parentId: id(4), orderedIds: [id(5)] }, deep)).toEqual(failed("invalidParent"));
    expect(state.calls).not.toContain("update");
    state.calls.length = 0;
    expect(await tree.moveCategory(STORE, { id: id(1), parentId: id(1), orderedIds: [id(1)] })).toEqual(failed("invalidInput"));
    expect(await tree.moveCategory(STORE, { id: id(1), parentId: null, orderedIds: [id(2)] })).toEqual(failed("invalidInput"));
    expect(state.calls).toEqual([]);
  });

  it("answers nameTakenThere for a name already in that place, and invalidParent for the database guard", async () => {
    state.results.update.push(unique());
    expect(await move({ id: id(5), parentId: id(1), orderedIds: [id(2), id(4), id(5)] })).toEqual(failed("nameTakenThere"));
    state.results.update.push(Object.assign(new Error("guard"), { code: "23514" }));
    expect(await move({ id: id(5), parentId: id(1), orderedIds: [id(2), id(4), id(5)] })).toEqual(failed("invalidParent"));
    expect(mocks.invalidateStoreProducts).not.toHaveBeenCalled();
  });
});

describe("addCategoriesBulk", () => {
  const list = [node(1, null, 3, "Men"), node(2, 1, 7, "Shoes")];
  const rows = [
    { name: "men", level: 0 },
    { name: "Shoes", level: 1 },
    { name: "Sneakers", level: 2 },
    { name: "Bags", level: 1 },
    { name: "Women", level: 0 },
    { name: "Dresses", level: 1 },
  ];

  it("uses what is there and inserts the rest level by level, in the pasted order after the list", async () => {
    state.results.select.push(list);
    expect(await tree.addCategoriesBulk(STORE, { rows })).toEqual({ success: true, data: { added: 4 } });
    expect(state.calls).toEqual(["lock", "select", "insert", "insert", "insert"]);
    const [main, second, third] = state.values as Array<
      Array<{ id: string; name: string; parentId: string | null; position: number; storeId: string; sellerId: string }>
    >;
    expect(main!.map((v) => [v.name, v.parentId, v.position])).toEqual([["Women", null, 10]]);
    expect(second!.map((v) => [v.name, v.parentId, v.position])).toEqual([
      ["Bags", id(1), 9],
      ["Dresses", main![0]!.id, 11],
    ]);
    expect(third!.map((v) => [v.name, v.parentId, v.position])).toEqual([["Sneakers", id(2), 8]]);
    for (const value of [...main!, ...second!, ...third!]) expect(value).toMatchObject({ sellerId: SELLER_ID, storeId: STORE });
  });

  it("adds nothing, and clears no cache, when all of it is there", async () => {
    state.results.select.push(list);
    expect(await tree.addCategoriesBulk(STORE, { rows: rows.slice(0, 2) })).toEqual({ success: true, data: { added: 0 } });
    expect(state.calls).not.toContain("insert");
    expect(mocks.invalidateStoreProducts).not.toHaveBeenCalled();
  });

  it("is all or nothing: another store's parent, a sixth level and the limit stop it before any insert", async () => {
    state.results.select.push(list);
    expect(await tree.addCategoriesBulk(STORE, { parentId: FOREIGN, rows })).toEqual(failed("notFound"));
    state.results.select.push([node(1, null), node(2, 1), node(3, 2)]);
    expect(await tree.addCategoriesBulk(STORE, { parentId: id(3), rows })).toEqual(failed("invalidParent"));
    state.results.select.push(Array.from({ length: 998 }, (_, n) => node(n, null)));
    expect(await tree.addCategoriesBulk(STORE, { rows })).toEqual(failed("limit"));
    expect(state.calls).not.toContain("insert");
  });

  it("stops at the insert that fails", async () => {
    state.results.select.push(list);
    state.results.insert.push([], unique());
    expect(await tree.addCategoriesBulk(STORE, { rows })).toEqual(failed("duplicate"));
    expect(state.calls.filter((c) => c === "insert")).toHaveLength(2);
    expect(mocks.invalidateStoreProducts).not.toHaveBeenCalled();
  });

  it("refuses over 200 lines, an over-long name and a level that skips one", async () => {
    const bad = [
      Array.from({ length: 201 }, (_, n) => ({ name: `n${n}`, level: 0 })),
      [{ name: "x".repeat(81), level: 0 }],
      [{ name: "A", level: 1 }],
      [
        { name: "A", level: 0 },
        { name: "B", level: 2 },
      ],
      [],
    ];
    for (const list of bad) expect(await tree.addCategoriesBulk(STORE, { rows: list })).toEqual(failed("invalidInput"));
    expect(state.calls).toEqual([]);
  });
});

describe("the products in a category, or in none", () => {
  it("lists this store's products with no category, not in Trash, a page at a time", async () => {
    state.results.select.push([{ total: 30 }], [{ id: id(1), status: "draft", image: null, title: "قميص" }]);
    expect(await categoryProducts.listCategoryProducts(STORE, { categoryId: null, page: 2 })).toEqual({
      success: true,
      data: { products: [{ id: id(1), title: "قميص", image: null, status: "draft" }], total: 30, page: 2 },
    });
    const where = wheres().at(-1)!;
    expect(where.sql).toContain(MARKER);
    expect(where.sql).toContain(`"seller_category_id" is null`);
    expect(where.sql).toContain(`"deleted_at" is null`);
    // A search is matched as typed (`%` is a letter, not "anything").
    await categoryProducts.listCategoryProducts(STORE, { categoryId: null, query: "50%" });
    expect(wheres().some((w) => w.params.includes("%50\\%%"))).toBe(true);
  });

  it("refuses another store's category", async () => {
    state.results.select.push([]);
    expect(await categoryProducts.listCategoryProducts(STORE, { categoryId: FOREIGN })).toEqual(failed("notFound"));
    state.results.select.push([]);
    expect(await categoryProducts.moveProductsToCategory(STORE, { productIds: [id(1)], categoryId: FOREIGN })).toEqual(failed("notFound"));
    expect(wheres().every((w) => w.params.includes(STORE))).toBe(true);
    expect(state.calls).toEqual(["select", "select"]);
  });

  it("moves the picked products of this store together, or none of them", async () => {
    state.results.select.push([{ id: id(9) }]);
    state.results.update.push([{ id: id(1) }, { id: id(2) }]);
    expect(await categoryProducts.moveProductsToCategory(STORE, { productIds: [id(1), id(2)], categoryId: id(9) })).toEqual({
      success: true,
      data: { moved: 2 },
    });
    expect(state.sets[0]).toEqual({ sellerCategoryId: id(9) });
    expect(wheres().at(-1)!.sql).toContain(MARKER);
    expect(mocks.invalidateStoreProducts).toHaveBeenCalledTimes(1);
    // One of them is another store's, or in Trash.
    state.results.update.push([{ id: id(1) }]);
    expect(await categoryProducts.moveProductsToCategory(STORE, { productIds: [id(1), FOREIGN], categoryId: null })).toEqual(failed("notFound"));
    expect(mocks.invalidateStoreProducts).toHaveBeenCalledTimes(1);
    expect(
      await categoryProducts.moveProductsToCategory(STORE, { productIds: Array.from({ length: 201 }, (_, n) => id(n)), categoryId: null }),
    ).toEqual(failed("invalidInput"));
  });
});
