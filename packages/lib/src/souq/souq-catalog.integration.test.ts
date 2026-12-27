import { randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq, sql } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createAuthUsers } from "../../../db/src/testing/auth-users";
import * as DB_SCHEMA from "@workspace/db/schema";
import { parseSouqQuery } from "./souq-query.lib";
import type { SouqQuery } from "./souq.types";

/**
 * Souq eligibility, dedupe, stock, search, sale and category tree against the
 * staging copy (docs/plans/souq-marketplace.md §4). Everything runs in ONE
 * transaction on one connection that is rolled back at the end; only the auth
 * rows (createAuthUsers) are committed, and that fixture deletes them. The
 * app's `db` is pointed at the transaction and the cache calls through.
 * Skipped without TEST_DATABASE_URL; never point it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

const holder = vi.hoisted(() => ({ db: null as unknown }));

vi.mock("@workspace/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@workspace/db")>();
  const db = new Proxy({} as typeof actual.db, {
    get: (_target, prop) => {
      const target = (holder.db ?? actual.db) as Record<PropertyKey, unknown>;
      const value = target[prop];
      return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(target) : value;
    },
  });
  return { ...actual, db };
});

vi.mock("@workspace/cache", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@workspace/cache")>();
  return {
    ...actual,
    createCachedQuery:
      <A extends readonly unknown[], R>(cfg: { query: (...args: A) => Promise<R> }) =>
      (...args: A) =>
        cfg.query(...args),
  };
});

describe.skipIf(!TEST_DATABASE_URL)("souq catalog (integration)", { timeout: 60_000 }, () => {
  // max 1: postgres.js allows a manual BEGIN/ROLLBACK only on a single connection.
  const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 1 });
  const db = drizzle(client, { schema: DB_SCHEMA });
  const s = DB_SCHEMA;
  const tag = randomUUID().slice(0, 8);
  const token = `zq${tag}`;
  const ids = { A: randomUUID(), B: randomUUID(), C: randomUUID(), D: randomUUID(), E: randomUUID() };
  const adminId = randomUUID();
  const store: Record<string, string> = {};
  const product: Record<string, string> = {};
  let catalog: typeof import("./souq-catalog.server");
  let parentCat = "";
  let childCat = "";
  let emptyCat = "";

  /** The app's `db` here: a `db.transaction` is a savepoint inside the suite's one transaction (a real one would commit it). */
  const suiteDb = new Proxy(db, {
    get: (target, prop) => {
      if (prop === "transaction") {
        return async (fn: (tx: unknown) => Promise<unknown>) => {
          await client.unsafe("SAVEPOINT souq_tx");
          try {
            const result = await fn(db);
            await client.unsafe("RELEASE SAVEPOINT souq_tx");
            return result;
          } catch (error) {
            await client.unsafe("ROLLBACK TO SAVEPOINT souq_tx");
            throw error;
          }
        };
      }
      const value = (target as unknown as Record<PropertyKey, unknown>)[prop];
      return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(target) : value;
    },
  });

  const q = (overrides: Partial<SouqQuery> = {}): SouqQuery => ({ ...parseSouqQuery({}), q: token, ...overrides });

  async function makeSeller(key: keyof typeof ids, extra: Partial<typeof s.sellers.$inferInsert> = {}) {
    const id = ids[key];
    await db.insert(s.users).values({ id, isGuest: false, role: "seller" });
    await db.insert(s.sellers).values({
      id,
      businessName: `Souq ${key}`,
      displayName: `Souq ${key}`,
      slug: `sq-${tag}-${key.toLowerCase()}`,
      subdomain: `sq-${tag}-${key.toLowerCase()}`,
      supportEmail: "souq@example.com",
      status: "approved",
      ...extra,
    });
  }

  async function makeStore(name: string, sellerId: string, extra: Partial<typeof s.stores.$inferInsert> = {}) {
    const [row] = await db
      .insert(s.stores)
      .values({
        sellerId,
        name: `Store ${name}`,
        subdomain: `sq-${tag}-${name.toLowerCase()}`,
        status: "active",
        siteStatus: "published",
        settings: { currency: "EGP" },
        ...extra,
      })
      .returning({ id: s.stores.id });
    store[name] = row!.id;
    return row!.id;
  }

  async function makeProduct(
    name: string,
    storeId: string,
    sellerId: string,
    opts: {
      title?: string;
      price?: Record<string, unknown>;
      quantity?: number;
      slugs?: { ar: string; en: string };
      extra?: Partial<typeof s.products.$inferInsert>;
    } = {},
  ) {
    const [row] = await db
      .insert(s.products)
      .values({
        sellerId,
        storeId,
        categoryId: childCat,
        status: "active",
        quantity: String(opts.quantity ?? 5),
        images: [`https://example.com/${name}.jpg`],
        price: opts.price ?? { base: 100, list: 100, final: 100 },
        ...opts.extra,
      })
      .returning({ id: s.products.id });
    const id = row!.id;
    await db.insert(s.productTranslations).values([
      { productId: id, locale: "ar", title: opts.title ?? `منتج ${name} ${token}`, slug: opts.slugs?.ar ?? `p-${tag}-${name.toLowerCase()}` },
      { productId: id, locale: "en", title: `Product ${name} ${token}`, slug: opts.slugs?.en ?? `p-${tag}-${name.toLowerCase()}` },
    ]);
    product[name] = id;
    return id;
  }

  const listedIds = async (query: SouqQuery, scope = {}) =>
    (await catalog.getSouqListing(query, scope, "en")).items.map((item) => item.id);

  beforeAll(async () => {
    await createAuthUsers(...Object.values(ids), adminId);
    await client.unsafe("BEGIN");
    holder.db = suiteDb;
    // As on production: the marketplace rule takes for granted that billing is on.
    await db.execute(sql`UPDATE billing_settings SET billing_live = true`);
    catalog = await import("./souq-catalog.server");

    const [parent] = await db.insert(s.categories).values({ name: `Parent ${tag}`, nameAr: "أب", slug: `sq-parent-${tag}` }).returning({ id: s.categories.id });
    parentCat = parent!.id;
    const [child] = await db
      .insert(s.categories)
      .values({ name: `Child ${tag}`, nameAr: "ابن", slug: `sq-child-${tag}`, parentId: parentCat })
      .returning({ id: s.categories.id });
    childCat = child!.id;
    const [empty] = await db.insert(s.categories).values({ name: `Empty ${tag}`, nameAr: "فارغ", slug: `sq-empty-${tag}` }).returning({ id: s.categories.id });
    emptyCat = empty!.id;

    // A: succeeded top-up.
    await makeSeller("A");
    await db.insert(s.sellerWalletTopUps).values({ sellerId: ids.A, amount: "1", status: "succeeded", provider: "manual" });
    // B: nothing. C: active Pro. D: Pro over, grace over. E: a USD ledger entry once above zero.
    await makeSeller("B");
    await makeSeller("C", { plan: "pro", planExpiresAt: new Date(Date.now() + 86_400_000).toISOString() });
    await makeSeller("D", {
      plan: "pro",
      planExpiresAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
      planGraceUntil: new Date(Date.now() - 86_400_000).toISOString(),
    });
    await makeSeller("E");
    await db.insert(s.walletTransactions).values({ sellerId: ids.E, type: "adjustment", amount: "1", currency: "USD", balanceAfter: "1" });

    const old = new Date(Date.now() - 30 * 86_400_000).toISOString();
    await makeStore("SA", ids.A, { createdAt: old });
    await makeStore("SB", ids.B);
    await makeStore("SC", ids.C);
    await makeStore("SD", ids.D);
    await makeStore("SE", ids.E);
    await makeStore("SUSD", ids.A, { settings: { currency: "USD" } });
    await makeStore("SOFF", ids.A, { siteStatus: "unpublished" });
    await makeStore("S2", ids.A);

    await makeProduct("PA", store.SA!, ids.A, { title: `أحذية رياضية ${token}` });
    await makeProduct("PB", store.SB!, ids.B);
    await makeProduct("PC", store.SC!, ids.C);
    await makeProduct("PD", store.SD!, ids.D);
    await makeProduct("PE", store.SE!, ids.E);
    await makeProduct("PUSD", store.SUSD!, ids.A);
    await makeProduct("POFF", store.SOFF!, ids.A);
    await makeProduct("PTRASH", store.SA!, ids.A, { extra: { deletedAt: new Date().toISOString(), status: "draft" } });
    await makeProduct("PDRAFT", store.SA!, ids.A, { extra: { status: "draft" } });
    await makeProduct("PNOIMG", store.SA!, ids.A, { extra: { images: [] } });
    await makeProduct("PPCT", store.SA!, ids.A, { title: `عرض ${token}% خصم` });
    await makeProduct("PCHEAPOUT", store.SA!, ids.A, { quantity: 0, price: { base: 1, list: 1, final: 1 } });
    await makeProduct("PEXPIRED", store.SA!, ids.A, {
      price: { base: 200, list: 200, final: 150, discountEndsAt: new Date(Date.now() - 86_400_000).toISOString() },
    });
    await makeProduct("PDEAL", store.SA!, ids.A, {
      price: { base: 200, list: 200, final: 150, discountEndsAt: new Date(Date.now() + 86_400_000).toISOString() },
    });
    // Catalog split: P1 kept in SA (older store), P2 its copy in S2.
    await makeProduct("P1", store.SA!, ids.A);
    await makeProduct("P2", store.S2!, ids.A);
    await db.insert(s.productStoreSplit).values({ entity: "product", oldId: product.P1!, storeId: store.S2!, newId: product.P2!, kind: "copy" });
    await makeProduct("PSLUG", store.SA!, ids.A, { slugs: { ar: `حذاء-${tag}`, en: `shoe-${tag}` } });
  });

  afterAll(async () => {
    holder.db = null;
    await client.unsafe("ROLLBACK").catch(() => undefined);
    await client.end();
  });

  it("lists only eligible sellers' published EGP stores", async () => {
    const listed = await listedIds(q());
    expect(listed).toContain(product.PA);
    expect(listed).not.toContain(product.PB);
    expect(listed).toContain(product.PC);
    expect(listed).not.toContain(product.PD);
    expect(listed).toContain(product.PE);
    expect(listed).not.toContain(product.PUSD);
    expect(listed).not.toContain(product.POFF);
  });

  it("leaves out trashed, draft and photo-less products", async () => {
    const listed = await listedIds(q());
    for (const key of ["PTRASH", "PDRAFT", "PNOIMG"]) expect(listed).not.toContain(product[key]);
  });

  it("shows one copy of a split product, from the oldest eligible store", async () => {
    let listed = await listedIds(q());
    expect(listed).toContain(product.P1);
    expect(listed).not.toContain(product.P2);
    await db.update(s.stores).set({ siteStatus: "unpublished" }).where(eq(s.stores.id, store.SA!));
    listed = await listedIds(q());
    expect(listed).not.toContain(product.P1);
    expect(listed).toContain(product.P2);
    await db.update(s.stores).set({ siteStatus: "published" }).where(eq(s.stores.id, store.SA!));
  });

  it("shows one card when a product has two translations in one locale", async () => {
    const before = await catalog.getSouqListing(q(), {}, "ar");
    // A database with a unique (product_id, locale) index refuses the duplicate:
    // nothing to test there, so the savepoint keeps the transaction usable.
    await client.unsafe("SAVEPOINT dup_translation");
    try {
      await db.insert(s.productTranslations).values({ productId: product.PA!, locale: "ar", title: `نسخة ${token}`, slug: `p-${tag}-pa-dup` });
    } catch {
      await client.unsafe("ROLLBACK TO SAVEPOINT dup_translation");
      return;
    }
    const after = await catalog.getSouqListing(q(), {}, "ar");
    expect(after.items.filter((item) => item.id === product.PA)).toHaveLength(1);
    expect(after.total).toBe(before.total);
    await client.unsafe("ROLLBACK TO SAVEPOINT dup_translation");
  });

  it("puts out-of-stock products last even when cheapest", async () => {
    const listed = await listedIds(q({ sort: "price_asc" }));
    expect(listed.at(-1)).toBe(product.PCHEAPOUT);
    const card = (await catalog.getSouqListing(q({ sort: "price_asc" }), {}, "en")).items.at(-1);
    expect(card?.inStock).toBe(false);
    // No orders in the fixture: every sort returns the 30-day count, 0 here.
    expect(card?.orderCount30d).toBe(0);
  });

  it("matches Arabic search without hamza or teh marbuta, and escapes %", async () => {
    expect(await listedIds(q({ q: `احذيه ${token}` }))).toEqual([product.PA]);
    expect(await listedIds(q({ q: `${token}%` }))).toEqual([product.PPCT]);
  });

  it("never shows an expired sale", async () => {
    const items = (await catalog.getSouqListing(q(), {}, "en")).items;
    const expired = items.find((item) => item.id === product.PEXPIRED);
    expect(expired?.listPrice).toBeNull();
    expect(expired?.price).toBe(200);
    const deal = items.find((item) => item.id === product.PDEAL);
    expect(deal?.listPrice).toBe(200);
    expect(deal?.discountPercent).toBe(25);
    const deals = await listedIds(q(), { dealsOnly: true });
    expect(deals).toContain(product.PDEAL);
    expect(deals).not.toContain(product.PEXPIRED);
  });

  it("returns a store's default language for links to its pages", async () => {
    const sub = `sq-${tag}-sc`;
    expect((await catalog.getSouqStoreBySubdomain(sub))?.defaultLocale).toBe("ar");
    await db.update(s.stores).set({ defaultLocale: "en" }).where(eq(s.stores.id, store.SC!));
    expect((await catalog.getSouqStoreBySubdomain(sub))?.defaultLocale).toBe("en");
    expect((await catalog.getSouqStores()).find((row) => row.id === store.SC)?.defaultLocale).toBe("en");
    await db.update(s.stores).set({ defaultLocale: "ar" }).where(eq(s.stores.id, store.SC!));
  });

  it("gives a store's created_at (on Tallaby since)", async () => {
    const created = (await catalog.getSouqStoreBySubdomain(`sq-${tag}-sa`))?.createdAt ?? "";
    expect(Math.abs(Date.parse(created) - (Date.now() - 30 * 86_400_000))).toBeLessThan(86_400_000);
  });

  it("gives every store's newest photos and categories in one read, listed products only", async () => {
    const showcase = await catalog.getSouqStoreShowcase();
    const sa = showcase.find((row) => row.storeId === store.SA);
    expect(sa?.thumbs.length).toBe(3);
    const listed = await listedIds(q());
    for (const thumb of sa?.thumbs ?? []) expect(listed).toContain(thumb.productId);
    expect(sa?.thumbs.map((t) => t.productId)).not.toContain(product.PTRASH);
    expect(sa?.categoryIds).toContain(childCat);
    // Ineligible stores and the store whose only product is a hidden split copy have no row.
    expect(showcase.find((row) => row.storeId === store.SB)).toBeUndefined();
    expect(showcase.find((row) => row.storeId === store.S2)).toBeUndefined();
  });

  it("resolves a listed product's Souq page to its store and seller", async () => {
    const ref = await catalog.getSouqProductRef(`sq-${tag}-sa`, `p-${tag}-pa`, "ar");
    expect(ref).toMatchObject({ productId: product.PA, storeId: store.SA, sellerId: ids.A, categoryId: childCat });
    expect(ref?.store.subdomain).toBe(`sq-${tag}-sa`);
  });

  it("gives no product page to a hidden split copy, an ineligible store or a Trash product", async () => {
    expect(await catalog.getSouqProductRef(`sq-${tag}-s2`, `p-${tag}-p2`, "ar")).toBeNull();
    expect(await catalog.getSouqProductRef(`sq-${tag}-sb`, `p-${tag}-pb`, "ar")).toBeNull();
    expect(await catalog.getSouqProductRef(`sq-${tag}-soff`, `p-${tag}-poff`, "ar")).toBeNull();
    expect(await catalog.getSouqProductRef(`sq-${tag}-sa`, `p-${tag}-ptrash`, "ar")).toBeNull();
    // A listed product's slug under another store's subdomain.
    expect(await catalog.getSouqProductRef(`sq-${tag}-sc`, `p-${tag}-pa`, "ar")).toBeNull();
  });

  it("falls back to the other language's slug", async () => {
    expect((await catalog.getSouqProductRef(`sq-${tag}-sa`, `shoe-${tag}`, "ar"))?.productId).toBe(product.PSLUG);
    expect((await catalog.getSouqProductRef(`sq-${tag}-sa`, `حذاء-${tag}`, "en"))?.productId).toBe(product.PSLUG);
  });

  it("builds the category tree from listed products only", async () => {
    const tree = await catalog.getSouqCategoryTree();
    const parent = tree.find((node) => node.id === parentCat);
    expect(parent?.children.map((c) => c.id)).toContain(childCat);
    expect(tree.find((node) => node.id === emptyCat)).toBeUndefined();
  });

  it("gives a category with no image the photo of the first listed product added to its subtree", async () => {
    await client.unsafe("SAVEPOINT category_photo");
    try {
      const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
      // Oldest of all, but its store is not on Souq (seller B is not activated).
      await db.update(s.products).set({ createdAt: daysAgo(900) }).where(eq(s.products.id, product.PB!));
      // Older still, but a hidden split copy.
      await db.update(s.products).set({ createdAt: daysAgo(950) }).where(eq(s.products.id, product.P2!));
      // Listed, in the parent itself, but its first photo is a split-import fragment.
      await db
        .update(s.products)
        .set({ createdAt: daysAgo(800), categoryId: parentCat, images: ["https://artisanalscent", "jpg"] })
        .where(eq(s.products.id, product.PE!));
      // Listed, in the parent itself, newer than PDEAL.
      await db.update(s.products).set({ createdAt: daysAgo(300), categoryId: parentCat }).where(eq(s.products.id, product.PC!));
      // The first listed product with a usable photo, in the child.
      await db.update(s.products).set({ createdAt: daysAgo(400) }).where(eq(s.products.id, product.PDEAL!));

      let tree = await catalog.getSouqCategoryTree();
      let parent = tree.find((node) => node.id === parentCat);
      expect(parent?.image).toEqual({ key: "https://example.com/PDEAL.jpg", bucket: "products" });
      expect(parent?.children.find((c) => c.id === childCat)?.image).toEqual({
        key: "https://example.com/PDEAL.jpg",
        bucket: "products",
      });

      // A category's own image wins; its parent still uses the subtree's first product.
      await db.update(s.categories).set({ imageUrl: "child.png" }).where(eq(s.categories.id, childCat));
      tree = await catalog.getSouqCategoryTree();
      parent = tree.find((node) => node.id === parentCat);
      expect(parent?.children.find((c) => c.id === childCat)?.image).toEqual({ key: "child.png", bucket: "categories" });
      expect(parent?.image).toEqual({ key: "https://example.com/PDEAL.jpg", bucket: "products" });
    } finally {
      await client.unsafe("ROLLBACK TO SAVEPOINT category_photo");
    }
  });

  it("agrees with the billing activation check for sellers A to E", async () => {
    const { isActivatedByMoney } = await import("../billing/order-lock.server");
    const { isPaidActive } = await import("../billing/billing.lib");
    const { souqActivatedSellerSql } = await import("./souq-sql.server");
    for (const id of Object.values(ids)) {
      const [seller] = await db
        .select({ plan: s.sellers.plan, planExpiresAt: s.sellers.planExpiresAt, planGraceUntil: s.sellers.planGraceUntil })
        .from(s.sellers)
        .where(eq(s.sellers.id, id));
      const expected = (await isActivatedByMoney(id)) || isPaidActive(seller!);
      const rows = await db.execute<{ ok: boolean }>(sql`SELECT ${souqActivatedSellerSql(sql`${id}::uuid`)} AS ok`);
      expect(rows[0]?.ok).toBe(expected);
    }
  });

  it("hides excluded products and stores once 0195 exists, and the seller switch never touches an Admin hide (F-118f)", async () => {
    await client.unsafe("SAVEPOINT souq_exclusions");
    try {
      // Applies 0195 inside the rolled-back transaction (a no-op where it is applied).
      const { readFileSync } = await import("node:fs");
      const migration = readFileSync(new URL("../../../db/migrations/0195_souq_exclusions.sql", import.meta.url), "utf8");
      await client.unsafe(migration);
      const seller = await import("./souq-seller.server");
      expect(await seller.getSouqExclusionTables()).toEqual({ products: true, stores: true });

      // Seller A hides PA; Admin hides PDEAL; the seller's "list all" leaves the Admin row.
      expect(await seller.setSouqProductsListed({ sellerId: ids.A, storeId: store.SA!, listed: false, target: { ids: [product.PA!] } })).toBe(1);
      await db.insert(s.souqProductExclusions).values({ sellerId: ids.A, storeId: store.SA!, productId: product.PDEAL!, hiddenBy: "admin" });
      // A product of another store is never touched through SA.
      expect(await seller.setSouqProductsListed({ sellerId: ids.A, storeId: store.SA!, listed: false, target: { ids: [product.P2!] } })).toBe(0);
      // Another seller can't hide SA's products.
      expect(await seller.setSouqProductsListed({ sellerId: ids.C, storeId: store.SA!, listed: false, target: { ids: [product.PEXPIRED!] } })).toBe(0);

      let listed = await listedIds(q());
      expect(listed).not.toContain(product.PA);
      expect(listed).not.toContain(product.PDEAL);
      expect(listed).toContain(product.PEXPIRED);

      const page = await seller.listSouqSellerProducts({ sellerId: ids.A, storeId: store.SA!, locale: "en", q: token, page: 1, pageSize: 50 });
      expect(page.items.find((item) => item.id === product.PA)?.hiddenBy).toBe("seller");
      expect(page.items.find((item) => item.id === product.PDEAL)?.hiddenBy).toBe("admin");
      expect(page.items.find((item) => item.id === product.PNOIMG)?.gap).toBe("photo");
      expect(page.counts).toMatchObject({ hiddenBySeller: 1, hiddenByAdmin: 1 });

      await seller.setSouqProductsListed({ sellerId: ids.A, storeId: store.SA!, listed: true, target: { all: true } });
      listed = await listedIds(q());
      expect(listed).toContain(product.PA);
      expect(listed).not.toContain(product.PDEAL);

      // The guard refuses a row whose product isn't in that store of that seller.
      await client.unsafe("SAVEPOINT souq_guard");
      await expect(
        db.insert(s.souqProductExclusions).values({ sellerId: ids.A, storeId: store.SA!, productId: product.P2!, hiddenBy: "seller" }),
      ).rejects.toThrow();
      await client.unsafe("ROLLBACK TO SAVEPOINT souq_guard");

      // A hidden store takes all its products off Souq.
      await db.insert(s.souqStoreExclusions).values({ storeId: store.SE!, reason: "test" });
      expect(await listedIds(q())).not.toContain(product.PE);
      expect(await seller.getSouqStoreEligibility({ sellerId: ids.E, storeId: store.SE!, tables: { products: true, stores: true } })).toBe("hidden_by_admin");
      expect(await seller.getSouqStoreEligibility({ sellerId: ids.B, storeId: store.SB!, tables: { products: true, stores: true } })).toBe("not_activated");
      expect(await seller.getSouqStoreEligibility({ sellerId: ids.A, storeId: store.SOFF!, tables: { products: true, stores: true } })).toBe("not_published");
      expect(await seller.getSouqStoreEligibility({ sellerId: ids.A, storeId: store.SA!, tables: { products: true, stores: true } })).toBe("listed");
      // A foreign store reads as nothing.
      expect(await seller.getSouqStoreEligibility({ sellerId: ids.B, storeId: store.SA!, tables: { products: true, stores: true } })).toBeNull();
    } finally {
      await client.unsafe("ROLLBACK TO SAVEPOINT souq_exclusions");
    }
  });

  it("lists the same from the 0218 snapshot, and drops a store or product that goes off at once", async () => {
    await client.unsafe("SAVEPOINT souq_snapshot");
    try {
      const { readFileSync } = await import("node:fs");
      const { souqRefreshListingSql } = await import("./souq-sql.server");
      const full = await listedIds(q());
      await client.unsafe(readFileSync(new URL("../../../db/migrations/0218_souq_listed_products.sql", import.meta.url), "utf8"));
      const refresh = async () => Number((await db.execute<{ changed: string }>(souqRefreshListingSql({ products: true, stores: true })))[0]!.changed);
      expect(await refresh()).toBeGreaterThan(0);
      expect(await refresh()).toBe(0);
      catalog.clearSouqSources();
      expect(await listedIds(q())).toEqual(full);

      await db.update(s.products).set({ status: "draft" }).where(eq(s.products.id, product.PA!));
      await db.update(s.stores).set({ siteStatus: "unpublished" }).where(eq(s.stores.id, store.SE!));
      const listed = await listedIds(q());
      expect(listed).not.toContain(product.PA);
      expect(listed).not.toContain(product.PE);
      expect(await refresh()).toBeGreaterThan(0);
    } finally {
      await client.unsafe("ROLLBACK TO SAVEPOINT souq_snapshot");
      catalog.clearSouqSources();
    }
  });

  it("lets only an admin hide a product (over the seller's row) or a store, with one audit row each (F-118h)", async () => {
    await client.unsafe("SAVEPOINT souq_admin");
    try {
      const { readFileSync } = await import("node:fs");
      await client.unsafe(readFileSync(new URL("../../../db/migrations/0195_souq_exclusions.sql", import.meta.url), "utf8"));
      await db.insert(s.users).values({ id: adminId, isGuest: false, role: "admin", isVerified: true });
      const admin = await import("./souq-admin.server");
      const exclusion = async (productId: string) =>
        (await db.select().from(s.souqProductExclusions).where(eq(s.souqProductExclusions.productId, productId)))[0] ?? null;
      const audits = async (action: string) =>
        (await db.execute<{ id: string }>(sql`SELECT id FROM admin_audit_log WHERE actor_id = ${adminId} AND action = ${action}`)).length;

      // A seller is not an admin: refused, nothing written.
      expect(await admin.setSouqProductHiddenByAdmin({ actorId: ids.A, productId: product.PA!, hidden: true })).toEqual({ ok: false, error: "not_admin" });
      expect(await exclusion(product.PA!)).toBeNull();

      // The seller hid PA; Admin's hide replaces that row with an admin one.
      const seller = await import("./souq-seller.server");
      await seller.setSouqProductsListed({ sellerId: ids.A, storeId: store.SA!, listed: false, target: { ids: [product.PA!] } });
      expect(await admin.setSouqProductHiddenByAdmin({ actorId: adminId, productId: product.PA!, hidden: true })).toEqual({
        ok: true,
        changed: true,
        sellerId: ids.A,
        storeId: store.SA!,
      });
      expect((await exclusion(product.PA!))?.hiddenBy).toBe("admin");
      expect((await admin.getSouqAdminProductState(product.PA!))?.hiddenBy).toBe("admin");
      // The seller's "list all" can't undo it.
      await seller.setSouqProductsListed({ sellerId: ids.A, storeId: store.SA!, listed: true, target: { all: true } });
      expect((await exclusion(product.PA!))?.hiddenBy).toBe("admin");
      expect(await listedIds(q())).not.toContain(product.PA);

      // Unhide removes the admin row; no seller row comes back, so PA is listed again.
      expect(await admin.setSouqProductHiddenByAdmin({ actorId: adminId, productId: product.PA!, hidden: false })).toMatchObject({ changed: true });
      expect(await exclusion(product.PA!)).toBeNull();
      expect(await listedIds(q())).toContain(product.PA);
      expect((await admin.getSouqAdminProductState(product.PA!))?.listed).toBe(true);
      expect(await audits("souq_hide_product")).toBe(1);
      expect(await audits("souq_unhide_product")).toBe(1);

      // A whole store, with a reason.
      expect(await admin.setSouqStoreHiddenByAdmin({ actorId: ids.A, storeId: store.SA!, hidden: true })).toEqual({ ok: false, error: "not_admin" });
      expect(await admin.setSouqStoreHiddenByAdmin({ actorId: adminId, storeId: store.SA!, hidden: true, reason: "Test reason" })).toMatchObject({
        ok: true,
        changed: true,
      });
      expect(await listedIds(q())).not.toContain(product.PA);
      const state = await admin.getSouqAdminStoreState(store.SA!);
      expect(state?.hidden?.reason).toBe("Test reason");
      expect(state?.eligibility).toBe("listed");
      expect(await admin.setSouqStoreHiddenByAdmin({ actorId: adminId, storeId: store.SA!, hidden: false })).toMatchObject({ changed: true });
      expect(await listedIds(q())).toContain(product.PA);
      expect(await audits("souq_hide_store")).toBe(1);
      expect(await audits("souq_unhide_store")).toBe(1);
    } finally {
      await client.unsafe("ROLLBACK TO SAVEPOINT souq_admin");
    }
  });
});
