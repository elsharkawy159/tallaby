import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaffWith, defaultWorld, OWNER, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/** F-196: what the product form saves after the product, for people who may add but not edit. */
let world: World = defaultWorld();
const fake = vi.hoisted(() => ({ rows: [] as { id: string }[], where: null as unknown }));

vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("@workspace/db", async () => {
  const drizzle = await import("drizzle-orm");
  const schema = await import("@workspace/db/schema");
  const db = {
    select: () => ({
      from: () => ({
        where: (where: unknown) => {
          fake.where = where;
          return { limit: async () => fake.rows };
        },
      }),
    }),
  };
  return { ...schema, ...drizzle, db };
});
vi.mock("./product-store.server", async () => {
  const { sql } = await import("drizzle-orm");
  return {
    requireProductStore: async (storeId: string, { staff }: { staff: never }) => ({
      ...(await staffWorldModule(() => world).requireStoreAccess(storeId, staff)),
      inStore: sql`store_id = ${storeId}`,
    }),
  };
});

const { requireProductExtras } = await import("./product-extras.server");
const PRODUCT = "77777777-7777-4777-8777-777777777777";

beforeEach(() => {
  world = defaultWorld();
  fake.rows = [];
  fake.where = null;
});

describe("requireProductExtras", () => {
  it("lets the owner, and a person who may edit, change any product without the age check", async () => {
    await expect(requireProductExtras(STORE, PRODUCT)).resolves.toBeTruthy();
    asStaffWith(world, ["products.view", "products.edit"]);
    await expect(requireProductExtras(STORE, PRODUCT)).resolves.toBeTruthy();
    expect(fake.where).toBeNull();
  });

  it("lets a person who may only add finish a product just made, in this store only", async () => {
    asStaffWith(world, ["products.view", "products.add"]);
    fake.rows = [{ id: PRODUCT }];
    await expect(requireProductExtras(STORE, PRODUCT)).resolves.toBeTruthy();
    const { PgDialect } = await import("drizzle-orm/pg-core");
    const query = new PgDialect().sqlToQuery(fake.where as never);
    expect(query.params).toEqual([PRODUCT, OWNER, STORE]);
    expect(query.sql).toContain("interval '30 minutes'");
  });

  it("refuses them an older product, a bad id, and anyone who may do neither", async () => {
    asStaffWith(world, ["products.view", "products.add"]);
    await expect(requireProductExtras(STORE, PRODUCT)).rejects.toMatchObject({ code: "forbidden" });
    await expect(requireProductExtras(STORE, "x")).rejects.toMatchObject({ code: "forbidden" });
    asStaffWith(world, ["products.view", "products.delete"]);
    fake.rows = [{ id: PRODUCT }];
    await expect(requireProductExtras(STORE, PRODUCT)).rejects.toMatchObject({ code: "forbidden" });
  });
});
