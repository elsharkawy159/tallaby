import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** Rows the fake database returns, picked by what the rendered SQL reads. */
const fake = vi.hoisted(() => ({ stores: [] as Record<string, unknown>[], showcase: [] as Record<string, unknown>[], calls: 0 }));

vi.mock("@workspace/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@workspace/db")>();
  const dialect = new PgDialect();
  return {
    ...actual,
    db: {
      execute: vi.fn(async (query: SQL) => {
        fake.calls += 1;
        const text = dialect.sqlToQuery(query).sql;
        if (text.includes("to_regclass")) return [{ ready: false }];
        if (text.includes("souq_store_photos")) return fake.showcase;
        if (text.includes("product_count")) return fake.stores;
        return [];
      }),
    },
  };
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

const { clearSouqSources, getSouqStoreBySubdomain, getSouqStores, getSouqStoreShowcase } = await import("./souq-catalog.server");

const storeRow = (overrides: Record<string, unknown> = {}) => ({
  id: "s1",
  name: "Faster",
  subdomain: "faster",
  logo_url: null,
  banner_url: null,
  description: null,
  default_locale: "ar",
  custom_domain: null,
  product_count: "12",
  created_at: new Date("2026-03-04T10:00:00Z"),
  ...overrides,
});

beforeEach(() => {
  clearSouqSources();
  fake.stores = [];
  fake.showcase = [];
  fake.calls = 0;
});

describe("SouqStore.createdAt", () => {
  it("is the store's created_at as ISO (a Date or a string from the driver)", async () => {
    fake.stores = [storeRow(), storeRow({ id: "s2", subdomain: "b", created_at: "2025-12-01T00:00:00.000Z" })];
    const stores = await getSouqStores();
    expect(stores.map((s) => s.createdAt)).toEqual(["2026-03-04T10:00:00.000Z", "2025-12-01T00:00:00.000Z"]);
  });

  it("is empty when unknown", async () => {
    fake.stores = [storeRow({ created_at: null })];
    expect((await getSouqStoreBySubdomain("faster"))?.createdAt).toBe("");
  });
});

describe("getSouqStoreShowcase", () => {
  it("maps every store's thumbs and categories from one query", async () => {
    fake.showcase = [
      {
        store_id: "s1",
        category_ids: ["c1", "c2"],
        thumbs: [
          { id: "p3", key: "https://x.supabase.co/storage/v1/object/public/products/a.jpg" },
          { id: "p2", key: "s1/b.webp" },
        ],
      },
      // The driver may hand json back as text; a store with no usable photo has [].
      { store_id: "s2", category_ids: '["c3"]', thumbs: "[]" },
      // Broken values are dropped, never thrown on.
      { store_id: "s3", category_ids: "not json", thumbs: [{ id: "p9", key: "" }, null, { id: null, key: "a.jpg" }] },
    ];
    const showcase = await getSouqStoreShowcase();
    expect(showcase).toEqual([
      {
        storeId: "s1",
        categoryIds: ["c1", "c2"],
        thumbs: [
          { productId: "p3", imageKey: "https://x.supabase.co/storage/v1/object/public/products/a.jpg" },
          { productId: "p2", imageKey: "s1/b.webp" },
        ],
      },
      { storeId: "s2", categoryIds: ["c3"], thumbs: [] },
      { storeId: "s3", categoryIds: [], thumbs: [] },
    ]);
    // The exclusions check and the one showcase query: no query per store.
    expect(fake.calls).toBe(2);
  });
});
