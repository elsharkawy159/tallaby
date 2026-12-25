import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({
  ran: [] as string[],
  tables: { snapshot: true, products: true, stores: false } as Record<string, boolean>,
  changed: "3" as string,
  fresh: true,
  fail: false,
  log: vi.fn(),
}));

vi.mock("@workspace/db/log", () => ({ logServerError: fake.log }));
vi.mock("@workspace/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@workspace/db")>();
  const { PgDialect: Dialect } = await import("drizzle-orm/pg-core");
  const dialect = new Dialect();
  const execute = async (query: SQL) => {
    const text = dialect.sqlToQuery(query).sql.replace(/\s+/g, " ").trim();
    fake.ran.push(text);
    if (fake.fail) throw new Error("db down");
    if (text.includes("to_regclass")) return [fake.tables];
    if (text.startsWith("SELECT 1 AS ok FROM souq_listing_refresh")) return fake.fresh ? [{ ok: 1 }] : [];
    if (text.includes("DELETE FROM souq_product_exclusions")) return [{ product_id: "p" }];
    if (text.includes("INSERT INTO souq_product_exclusions")) return [{ product_id: "p" }];
    if (text.includes("stamp AS")) return [{ changed: fake.changed }];
    return [];
  };
  return { ...actual, db: { execute, transaction: (work: (tx: unknown) => unknown) => work({ execute }) } };
});
const cachedNames = vi.hoisted(() => [] as string[]);
vi.mock("@workspace/cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/cache")>()),
  createCachedQuery:
    <A extends readonly unknown[], R>(cfg: { name: string; query: (...args: A) => Promise<R> }) =>
    (...args: A) => {
      cachedNames.push(`${cfg.name} ${JSON.stringify(args)}`);
      return cfg.query(...args);
    },
}));

const { refreshSouqListing } = await import("./souq-snapshot.server");
const { souqListingSql, souqRefreshListingSql, souqStoresSql } = await import("./souq-sql.server");
const { clearSouqSources, getSouqStores } = await import("./souq-catalog.server");
const { setSouqProductsListed } = await import("./souq-seller.server");
const { parseSouqQuery } = await import("./souq-query.lib");

const text = (query: SQL) => new PgDialect().sqlToQuery(query).sql.replace(/\s+/g, " ");

beforeEach(() => {
  clearSouqSources();
  Object.assign(fake, { ran: [], tables: { snapshot: true, products: true, stores: false }, changed: "3", fresh: true, fail: false });
  fake.log.mockClear();
});

describe("refreshSouqListing", () => {
  it("does nothing before migration 0218", async () => {
    fake.tables.snapshot = false;
    expect(await refreshSouqListing()).toEqual({ ready: false });
    expect(fake.ran).toHaveLength(1);
  });

  it("locks first, then writes, and says whether the list changed", async () => {
    expect(await refreshSouqListing()).toEqual({ ready: true, changed: true });
    expect(fake.ran[1]).toContain("pg_advisory_xact_lock");
    expect(fake.ran[2]).toContain("INSERT INTO souq_listed_products");
    fake.changed = "0";
    expect(await refreshSouqListing()).toEqual({ ready: true, changed: false });
  });

  it("is always worked out by the full query, never from the snapshot itself", () => {
    const built = text(souqRefreshListingSql({ products: true, stores: true }));
    expect(built).toContain("souq_flagged AS");
    expect(built).toContain("souq_eligible AS");
    expect(built).not.toContain("JOIN souq_listed_products");
  });
});

describe("the catalog over the snapshot", () => {
  const snapshot = { products: true, stores: true, snapshot: true };
  const listing = (exclusions: Parameters<typeof souqStoresSql>[0]["exclusions"]) =>
    text(souqListingSql({ query: parseSouqQuery({}), scope: {}, locale: "ar", exclusions, limit: 24, offset: 0 }));

  it("skips the slow work and still checks the live rows", () => {
    const built = listing(snapshot);
    for (const slow of ["souq_flagged", "souq_eligible", "wallet_transactions", "product_store_split"]) expect(built).not.toContain(slow);
    for (const live of [
      "stores.site_status = 'published'",
      "stores.deleted_at IS NULL",
      "se.status = 'approved'",
      "p.status = 'active'",
      "p.deleted_at IS NULL",
      "NOT p.hide_from_listings",
      "p.store_id = lp.store_id",
      "souq_product_exclusions x WHERE x.product_id = p.id",
      "souq_store_exclusions sx WHERE sx.store_id = stores.id",
    ]) {
      expect(built).toContain(live);
    }
  });

  it("never caches the freshness answer or puts it in a key: a build would freeze it", async () => {
    cachedNames.length = 0;
    await getSouqStores();
    expect(cachedNames).toEqual(["souq:stores:v3 []"]);
  });

  it("uses it only while it is fresh", async () => {
    await getSouqStores();
    expect(fake.ran.at(-1)).toContain("souq_listed_stores");
    fake.fresh = false;
    clearSouqSources();
    await getSouqStores();
    expect(fake.ran.at(-1)).toContain("souq_flagged AS");
    fake.tables.snapshot = false;
    fake.ran = [];
    clearSouqSources();
    await getSouqStores();
    // Never reads a table that isn't there.
    expect(fake.ran.some((ran) => ran.includes("FROM souq_listing_refresh"))).toBe(false);
    expect(fake.ran.at(-1)).toContain("souq_flagged AS");
  });
});

describe("the seller's switch", () => {
  const input = { sellerId: "s", storeId: "t", target: { ids: ["p"] } };

  it("rewrites the list when a product is shown again, not when it is hidden", async () => {
    expect(await setSouqProductsListed({ ...input, listed: false })).toBe(1);
    expect(fake.ran.some((ran) => ran.includes("stamp AS"))).toBe(false);
    expect(await setSouqProductsListed({ ...input, listed: true })).toBe(1);
    expect(fake.ran.some((ran) => ran.includes("stamp AS"))).toBe(true);
  });
});
