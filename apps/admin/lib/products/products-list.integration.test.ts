import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createAuthUsers } from "../../../../packages/db/src/testing/auth-users";

/**
 * The SQL behind Admin › Products, run on a real Postgres (F-156,
 * docs/ops/test-database.md). Only the session is stubbed. Skipped without
 * TEST_DATABASE_URL; deletes its own rows.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const session = vi.hoisted(() => ({ id: "", role: "admin" }));
vi.mock("@/supabase/server", () => ({
  createClient: async () => {
    const profile = {
      select: () => profile,
      eq: () => profile,
      single: async () => ({ data: { ...session, isVerified: true }, error: null }),
    };
    return {
      auth: { getUser: async () => ({ data: { user: { id: session.id } }, error: null }) },
      from: () => profile,
    };
  },
}));

describe.skipIf(!TEST_DATABASE_URL)("admin products (integration)", { timeout: 60_000 }, () => {
  const run = randomUUID().slice(0, 8);
  const admin = randomUUID();
  const seller = randomUUID();
  const other = randomUUID();
  const categoryId = randomUUID();
  const sellerName = `متجر الأناقة ${run}`;
  let storeId: string;

  let d: typeof import("@workspace/db");
  let list: typeof import("@/actions/products-list");
  let detail: typeof import("@/actions/products");
  let parse: typeof import("@/app/(dashboard)/products/products.params").parseProductsParams;
  let before: Record<string, number>;

  const statusCounts = async () => {
    const result = await list.getProductStatusCounts();
    if (!result.success) throw new Error(result.error);
    return result.data;
  };
  /** The products a URL shows, by the last letter of their SKU. Always narrowed to this run. */
  const productsOf = async (params: Record<string, string> = {}) => {
    const result = await list.getAdminProducts(parse({ search: `PRD-${run}`, ...params }));
    if (!result.success) throw new Error(result.error);
    return { ...result, keys: result.data.map((row) => row.sku!.at(-1)!).join("") };
  };
  const sorted = async (params: Record<string, string>) => [...(await productsOf(params)).keys].sort().join("");

  beforeAll(async () => {
    d = await import("@workspace/db");
    list = await import("@/actions/products-list");
    detail = await import("@/actions/products");
    ({ parseProductsParams: parse } = await import("@/app/(dashboard)/products/products.params"));

    await createAuthUsers(admin, seller, other);
    session.id = admin;
    before = await statusCounts();
    await d.db.insert(d.users).values([
      { id: admin, isGuest: false, role: "admin", isVerified: true },
      { id: seller, isGuest: false, role: "seller", email: `products-${run}@example.test` },
      { id: other, isGuest: false, role: "seller", email: `products-other-${run}@example.test` },
    ]);
    await d.db.insert(d.sellers).values(
      [[seller, sellerName, "a"], [other, `Other ${run}`, "b"]].map(([id, name, key]) => ({
        id: id!, businessName: name!, displayName: name!, slug: `products-${run}-${key}`, subdomain: `products-${run}-${key}`,
        supportEmail: "products@example.test", status: "approved" as const,
      })),
    );
    const storeRows = await d.db
      .select({ id: d.stores.id, sellerId: d.stores.sellerId })
      .from(d.stores)
      .where(d.inArray(d.stores.sellerId, [seller, other]));
    const storeOf = (id: string) => storeRows.find((row) => row.sellerId === id)!.id;
    storeId = storeOf(seller);
    await d.db.insert(d.categories).values({ id: categoryId, name: `Products ${run}`, slug: `products-${run}`, level: 1 });

    const product = (key: string, day: number, values: Partial<typeof d.products.$inferInsert> = {}) => ({
      categoryId, sellerId: seller, storeId, status: "active" as const, images: ["p/a.jpg"], quantity: "0", sku: `PRD-${run}-${key}`,
      price: { base: 100, list: 150, final: 100 + day }, createdAt: `2026-02-${10 + day}T10:00:00Z`, ...values,
    });
    const rows = await d.db
      .insert(d.products)
      .values([
        // Variants count, not the product's own number: 3 + 0 = 3, low.
        product("A", 1, { quantity: "500" }),
        // Not tracked, with an old zero on the row.
        product("B", 2, { trackStock: false }),
        // No variants: its own number.
        product("C", 3, { quantity: "40", status: "pending" }),
        // Variants all sold out while the product says 12.
        product("D", 4, { quantity: "12", status: "draft" }),
        product("E", 5, { quantity: "12", sellerId: other, storeId: storeOf(other), status: "rejected" }),
      ])
      .returning({ id: d.products.id, sku: d.products.sku });
    const idOf = (key: string) => rows.find((row) => row.sku!.endsWith(key))!.id;
    await d.db.insert(d.productTranslations).values(
      ["A", "B", "C", "D", "E"].map((key) => ({
        productId: idOf(key), locale: key === "B" ? "ar" : "en", title: key === "B" ? "كوب" : `Mug ${key}`, slug: `mug-${run}-${key.toLowerCase()}`,
      })),
    );
    const variant = (key: string, title: string, stock: number) => ({
      productId: idOf(key), title, stock, sku: `V-${run}-${key}-${title}`, price: { base: 100, list: 100, final: 100 },
    });
    await d.db.insert(d.productVariants).values([variant("A", "S", 3), variant("A", "M", 0), variant("D", "S", 0)]);
  }, 180_000);

  afterAll(async () => {
    if (!d) return;
    await d.db.delete(d.products).where(d.inArray(d.products.sellerId, [seller, other]));
    await d.db.delete(d.categories).where(d.eq(d.categories.id, categoryId));
  }, 120_000);

  beforeEach(() => {
    session.role = "admin";
  });

  it("shows the sum of the variants, else the product's own stock, and what isn't tracked", async () => {
    const rows = Object.fromEntries((await productsOf()).data.map((row) => [row.sku!.at(-1), { stock: row.stock, trackStock: row.trackStock }]));
    expect(rows).toEqual({
      A: { stock: 3, trackStock: true },
      B: { stock: 0, trackStock: false },
      C: { stock: 40, trackStock: true },
      D: { stock: 0, trackStock: true },
      E: { stock: 12, trackStock: true },
    });
  });

  it("filters and sorts by the stock it shows", async () => {
    expect(await sorted({ stock: "out-of-stock" })).toBe("D");
    expect(await sorted({ stock: "low-stock" })).toBe("A");
    expect(await sorted({ stock: "in-stock" })).toBe("BCE");
    expect(await sorted({ stock: "low-stock,out-of-stock" })).toBe("AD");
    // Not tracked comes last both ways.
    expect((await productsOf({ sort: "quantity.desc" })).keys).toBe("CEADB");
    expect((await productsOf({ sort: "quantity.asc" })).keys).toBe("DAECB");
  });

  it("keeps the other filters, sorts and pages", async () => {
    expect((await productsOf()).keys).toBe("CEDBA");
    expect(await sorted({ status: "pending,draft" })).toBe("CD");
    expect(await sorted({ categoryId })).toBe("ABCDE");
    expect(await sorted({ createdFrom: "2026-02-12", createdTo: "2026-02-13" })).toBe("BC");
    expect((await productsOf({ sort: "price.asc" })).keys).toBe("ABCDE");
    const second = await productsOf({ sort: "createdAt.asc", pageSize: "2", page: "2" });
    expect(second.keys).toBe("CD");
    expect(second.totalCount).toBe(5);
  });

  it("filters by seller id or slug, and by nothing for an unknown one", async () => {
    expect(await sorted({ seller })).toBe("ABCD");
    expect(await sorted({ seller: `products-${run}-b` })).toBe("E");
    expect(await sorted({ seller: `${seller},products-${run}-b` })).toBe("ABCDE");
    expect(await sorted({ seller: "nobody-here" })).toBe("");
  });

  it("names the sellers of the URL under the value it holds", async () => {
    const values = [seller, `products-${run}-a`, "nobody-here", randomUUID()];
    expect(await list.getProductSellerLabels(values)).toEqual({
      success: true,
      data: [{ value: seller, label: sellerName }, { value: `products-${run}-a`, label: sellerName }],
    });
    expect(await list.getProductSellerLabels([])).toEqual({ success: true, data: [] });
  });

  it("finds a seller by name or email", async () => {
    for (const term of [sellerName, `products-${run}@example.test`]) {
      const result = await list.searchProductSellers(term);
      expect(result, term).toMatchObject({ success: true, data: [{ value: seller, label: sellerName, hint: `products-${run}@example.test` }] });
    }
    expect(await list.searchProductSellers("x")).toEqual({ success: true, data: [] });
  });

  it("links each product to its own store: the active domain, else the subdomain", async () => {
    const urlOf = async () => (await productsOf({ search: `PRD-${run}-A` })).data[0]!.storefrontUrl;
    expect(await urlOf()).toContain(`products-${run}-a.`);
    const [domain] = await d.db
      .insert(d.sellerCustomDomains)
      .values({ sellerId: seller, storeId, domain: `shop-${run}.com`, status: "pending" })
      .returning({ id: d.sellerCustomDomains.id });
    expect(await urlOf()).toContain(`products-${run}-a.`);
    const { loadStoreOrigins } = await import("./store-origins.server");
    await d.db.update(d.sellerCustomDomains).set({ status: "active" }).where(d.eq(d.sellerCustomDomains.id, domain!.id));
    expect((await loadStoreOrigins([storeId, storeId, null])).size).toBe(1);
    await d.db.update(d.stores).set({ deletedAt: new Date().toISOString() }).where(d.eq(d.stores.id, storeId));
    expect(await urlOf()).toBeNull();
    await d.db.update(d.stores).set({ deletedAt: null }).where(d.eq(d.stores.id, storeId));
  });

  it("counts every product by status", async () => {
    const after = await statusCounts();
    const added = Object.fromEntries(Object.entries(after).map(([status, count]) => [status, count - before[status]!]));
    expect(added).toEqual({ active: 2, pending: 1, draft: 1, rejected: 1 });
  });

  it("refuses someone who isn't an admin", async () => {
    session.role = "customer";
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (const read of [
      () => list.getAdminProducts(),
      () => list.getProductStatusCounts(),
      () => list.getProductFilterOptions(),
      () => list.getProductSellerLabels([seller]),
      () => list.searchProductSellers(sellerName),
      () => detail.getProductById(randomUUID()),
    ]) {
      expect(await read()).toMatchObject({ success: false });
    }
    vi.restoreAllMocks();
  });
});
