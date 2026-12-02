import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dialect = new PgDialect();
const render = (q: SQL) => dialect.sqlToQuery(q);

const ADMIN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SELLER = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";
const PRODUCT = "33333333-3333-4333-8333-333333333333";

/**
 * A fake transaction: answers each statement by what it starts with, records
 * every statement it ran. `state` is the exclusion row the tests start from.
 */
const fake = vi.hoisted(() => ({
  ran: [] as string[],
  productHiddenBy: null as null | "seller" | "admin",
  storeHidden: false,
  storeReason: null as string | null,
  tables: { products: true, stores: true },
}));

vi.mock("@workspace/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@workspace/db")>();
  const { PgDialect: Dialect } = await import("drizzle-orm/pg-core");
  const d = new Dialect();
  const execute = async (query: SQL) => {
    const text = d.sqlToQuery(query).sql.replace(/\s+/g, " ").trim();
    fake.ran.push(text);
    if (text.includes("to_regclass")) return [fake.tables];
    if (text.startsWith("SELECT p.id, p.seller_id")) {
      return [{ id: PRODUCT, seller_id: SELLER, store_id: STORE, status: "active", hidden_by: fake.productHiddenBy }];
    }
    if (text.startsWith("INSERT INTO souq_product_exclusions")) {
      if (fake.productHiddenBy === "admin") return [];
      fake.productHiddenBy = "admin";
      return [{ product_id: PRODUCT }];
    }
    if (text.startsWith("DELETE FROM souq_product_exclusions")) {
      if (fake.productHiddenBy !== "admin") return [];
      fake.productHiddenBy = null;
      return [{ product_id: PRODUCT }];
    }
    if (text.startsWith("SELECT id, seller_id FROM stores")) return [{ id: STORE, seller_id: SELLER }];
    if (text.startsWith("SELECT reason FROM souq_store_exclusions")) return fake.storeHidden ? [{ reason: fake.storeReason }] : [];
    if (text.startsWith("INSERT INTO souq_store_exclusions")) {
      fake.storeHidden = true;
      fake.storeReason = (d.sqlToQuery(query).params[1] as string | null) ?? null;
      return [{ store_id: STORE }];
    }
    if (text.startsWith("DELETE FROM souq_store_exclusions")) {
      const was = fake.storeHidden;
      fake.storeHidden = false;
      return was ? [{ store_id: STORE }] : [];
    }
    return [];
  };
  const tx = { execute };
  const db = { execute, transaction: async (fn: (t: unknown) => Promise<unknown>) => fn(tx) };
  return { ...actual, db };
});

const guard = vi.hoisted(() => ({ isAdmin: true, audits: [] as Array<Record<string, unknown>> }));

vi.mock("../admin/guard.server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../admin/guard.server")>();
  return {
    ...actual,
    assertAdminActor: vi.fn(async () => {
      if (!guard.isAdmin) throw new actual.AdminActorError();
      return { id: ADMIN, role: "admin" };
    }),
    writeAdminAudit: vi.fn(async (_q: unknown, entry: Record<string, unknown>) => {
      guard.audits.push(entry);
      return "audit-id";
    }),
  };
});

const admin = await import("./souq-admin.server");

beforeEach(() => {
  fake.ran = [];
  fake.productHiddenBy = null;
  fake.storeHidden = false;
  fake.storeReason = null;
  fake.tables = { products: true, stores: true };
  guard.isAdmin = true;
  guard.audits = [];
});

const writes = () => fake.ran.filter((text) => text.startsWith("INSERT") || text.startsWith("DELETE"));

describe("souq admin SQL", () => {
  it("hide overwrites a seller row with an admin row, and is a no-op on an admin row", () => {
    const { sql: text, params } = render(admin.souqAdminHideProductSql({ sellerId: SELLER, storeId: STORE, productId: PRODUCT }));
    expect(text).toContain("ON CONFLICT (store_id, product_id) DO UPDATE SET hidden_by = 'admin'");
    expect(text).toContain("WHERE souq_product_exclusions.hidden_by <> 'admin'");
    expect(params).toEqual([SELLER, STORE, PRODUCT]);
  });

  it("unhide deletes the admin row of that store's product only", () => {
    const { sql: text, params } = render(admin.souqAdminUnhideProductSql({ storeId: STORE, productId: PRODUCT }));
    expect(text).toContain("hidden_by = 'admin'");
    expect(text).toContain("store_id =");
    expect(params).toEqual([STORE, PRODUCT]);
  });

  it("caps the store reason", () => {
    expect(admin.souqStoreReason(undefined)).toBeNull();
    expect(admin.souqStoreReason("   ")).toBeNull();
    expect(admin.souqStoreReason(" spam ")).toBe("spam");
    expect(admin.souqStoreReason("x".repeat(admin.SOUQ_STORE_REASON_MAX))).toHaveLength(500);
    expect(admin.souqStoreReason("x".repeat(admin.SOUQ_STORE_REASON_MAX + 1))).toBeUndefined();
    expect(admin.souqStoreReason(5)).toBeUndefined();
  });
});

describe("setSouqProductHiddenByAdmin", () => {
  it("replaces the seller's row with an admin hide and audits it", async () => {
    fake.productHiddenBy = "seller";
    const result = await admin.setSouqProductHiddenByAdmin({ actorId: ADMIN, productId: PRODUCT, hidden: true });
    expect(result).toEqual({ ok: true, changed: true, sellerId: SELLER, storeId: STORE });
    expect(fake.productHiddenBy).toBe("admin");
    expect(guard.audits).toHaveLength(1);
    expect(guard.audits[0]).toMatchObject({
      action: "souq_hide_product",
      sellerId: SELLER,
      storeId: STORE,
      targetType: "product",
      targetId: PRODUCT,
      before: { souqHiddenBy: "seller" },
      after: { souqHiddenBy: "admin" },
    });
  });

  it("does nothing and writes no audit when already hidden by Tallaby", async () => {
    fake.productHiddenBy = "admin";
    const result = await admin.setSouqProductHiddenByAdmin({ actorId: ADMIN, productId: PRODUCT, hidden: true });
    expect(result).toMatchObject({ ok: true, changed: false });
    expect(guard.audits).toHaveLength(0);
  });

  it("unhide removes the admin row and leaves no seller row behind", async () => {
    fake.productHiddenBy = "admin";
    const result = await admin.setSouqProductHiddenByAdmin({ actorId: ADMIN, productId: PRODUCT, hidden: false });
    expect(result).toMatchObject({ ok: true, changed: true });
    expect(fake.productHiddenBy).toBeNull();
    expect(writes()).toEqual([expect.stringMatching(/^DELETE FROM souq_product_exclusions .*hidden_by = 'admin'/)]);
    expect(guard.audits[0]).toMatchObject({ action: "souq_unhide_product", after: { souqHiddenBy: null } });
  });

  it("never removes the seller's own hide", async () => {
    fake.productHiddenBy = "seller";
    const result = await admin.setSouqProductHiddenByAdmin({ actorId: ADMIN, productId: PRODUCT, hidden: false });
    expect(result).toMatchObject({ ok: true, changed: false });
    expect(fake.productHiddenBy).toBe("seller");
    expect(guard.audits).toHaveLength(0);
  });

  it("refuses a non-admin before any write", async () => {
    guard.isAdmin = false;
    const result = await admin.setSouqProductHiddenByAdmin({ actorId: ADMIN, productId: PRODUCT, hidden: true });
    expect(result).toEqual({ ok: false, error: "not_admin" });
    expect(fake.ran).toHaveLength(0);
    expect(guard.audits).toHaveLength(0);
  });

  it("refuses a bad id and says unavailable before 0195", async () => {
    expect(await admin.setSouqProductHiddenByAdmin({ actorId: ADMIN, productId: "nope", hidden: true })).toEqual({ ok: false, error: "invalid" });
    fake.tables = { products: false, stores: false };
    expect(await admin.setSouqProductHiddenByAdmin({ actorId: ADMIN, productId: PRODUCT, hidden: true })).toEqual({ ok: false, error: "unavailable" });
    expect(writes()).toHaveLength(0);
  });
});

describe("setSouqStoreHiddenByAdmin", () => {
  it("hides a store with its reason, audits it, then unhides it", async () => {
    const hidden = await admin.setSouqStoreHiddenByAdmin({ actorId: ADMIN, storeId: STORE, hidden: true, reason: " Fake products " });
    expect(hidden).toEqual({ ok: true, changed: true, sellerId: SELLER, storeId: STORE });
    expect(fake.storeHidden).toBe(true);
    expect(fake.storeReason).toBe("Fake products");
    expect(guard.audits[0]).toMatchObject({
      action: "souq_hide_store",
      sellerId: SELLER,
      storeId: STORE,
      reason: "Fake products",
      after: { souqHidden: true, reason: "Fake products" },
    });

    const shown = await admin.setSouqStoreHiddenByAdmin({ actorId: ADMIN, storeId: STORE, hidden: false });
    expect(shown).toMatchObject({ ok: true, changed: true });
    expect(fake.storeHidden).toBe(false);
    expect(guard.audits[1]).toMatchObject({ action: "souq_unhide_store", before: { souqHidden: true, reason: "Fake products" } });
  });

  it("uses the default audit reason when none is given", async () => {
    await admin.setSouqStoreHiddenByAdmin({ actorId: ADMIN, storeId: STORE, hidden: true });
    expect(guard.audits[0]).toMatchObject({ reason: "Admin edit", after: { reason: null } });
  });

  it("refuses a non-admin, a reason over 500 and an unknown table", async () => {
    guard.isAdmin = false;
    expect(await admin.setSouqStoreHiddenByAdmin({ actorId: ADMIN, storeId: STORE, hidden: true })).toEqual({ ok: false, error: "not_admin" });
    guard.isAdmin = true;
    expect(await admin.setSouqStoreHiddenByAdmin({ actorId: ADMIN, storeId: STORE, hidden: true, reason: "x".repeat(501) })).toEqual({
      ok: false,
      error: "invalid",
    });
    fake.tables = { products: true, stores: false };
    expect(await admin.setSouqStoreHiddenByAdmin({ actorId: ADMIN, storeId: STORE, hidden: true })).toEqual({ ok: false, error: "unavailable" });
    expect(writes()).toHaveLength(0);
    expect(guard.audits).toHaveLength(0);
  });
});
