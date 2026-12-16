import { beforeEach, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OWNER, OWNER_STORE_2, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/**
 * Share catalog for staff of a shared store (F-09d, marketing.manage): reads
 * and signs in the OWNER's account for that store only; the store list holds
 * only that store. Other roles, stores and removed members get nothing.
 */

let world: World = defaultWorld();
const fake = vi.hoisted(() => ({ wheres: [] as unknown[][] }));
const groups = vi.hoisted(() => ({ storeCategoryGroups: vi.fn(async () => [{ key: "k", parentKey: null, name: "Cat", nameAr: null, productCount: 2 }]) }));

vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("@workspace/db", async () => {
  const drizzle = await import("drizzle-orm");
  const { PgDialect } = await import("drizzle-orm/pg-core");
  const dialect = new PgDialect();
  const select = () => {
    const c: Record<string, unknown> = {};
    for (const key of ["from", "orderBy", "limit"]) c[key] = () => c;
    c.where = (w: unknown) => {
      fake.wheres.push(dialect.sqlToQuery(w as never).params);
      return c;
    };
    c.then = (ok: (v: unknown) => unknown) => Promise.resolve([{ id: STORE, name: "S", siteStatus: "published", catalogMode: "all" }]).then(ok);
    return c;
  };
  return { ...drizzle, db: { select } };
});
vi.mock("@workspace/lib/store-sites/catalog-data", () => groups);
vi.mock("@workspace/lib/catalog-share/server", () => ({ catalogShareKey: () => Buffer.alloc(32) }));
vi.mock("@workspace/lib/storefront/server", () => ({ findActiveCustomDomainForSubdomain: async () => null }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: async () => true }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "en" }));

const { listCatalogShareCategoriesAction, listCatalogShareStoresAction } = await import("./catalog-share.server");

beforeEach(() => {
  world = defaultWorld();
  fake.wheres = [];
  vi.clearAllMocks();
});

it("the owner lists every own store and reads categories as before", async () => {
  expect(await listCatalogShareStoresAction()).toHaveLength(1);
  expect(fake.wheres[0]).toEqual([OWNER, "active"]);
  expect(await listCatalogShareCategoriesAction(STORE)).toHaveLength(1);
  expect(groups.storeCategoryGroups).toHaveBeenCalledWith(OWNER, expect.objectContaining({ storeId: STORE }));
});

it("a manager of THIS store lists only it and reads it in the owner's account", async () => {
  asStaff(world, "manager");
  expect(await listCatalogShareStoresAction(STORE)).toHaveLength(1);
  expect(fake.wheres[0]).toEqual([STORE, OWNER, "active"]);
  expect(await listCatalogShareCategoriesAction(STORE)).toHaveLength(1);
  expect(groups.storeCategoryGroups).toHaveBeenCalledWith(OWNER, expect.objectContaining({ storeId: STORE }));
});

it("gives other roles, another store and a removed member nothing", async () => {
  for (const [role, store, status] of [
    ["orders", STORE, "active"],
    ["products", STORE, "active"],
    ["website", STORE, "active"],
    ["manager", OWNER_STORE_2, "active"],
    ["manager", STORE, "removed"],
  ] as const) {
    asStaff(world, role, store, status);
    expect(await listCatalogShareStoresAction(STORE)).toEqual([]);
    expect(await listCatalogShareCategoriesAction(STORE)).toEqual([]);
  }
  expect(fake.wheres).toEqual([]);
  expect(groups.storeCategoryGroups).not.toHaveBeenCalled();
});
