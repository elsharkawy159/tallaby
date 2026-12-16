import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OWNER, OTHER_STORE, OWNER_STORE_2, STAFF, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/**
 * The products guard for staff (F-09d): `requireProductStore` and friends with
 * the `staff` option, against the shared in-memory staff world (the real
 * resolveStaffStore is tested in lib/auth/order-access.server.test.ts).
 * Every query takes the OWNER's account and the checked store; the actor is
 * the signed-in user. Without `staff` the helpers stay owner-only.
 */

let world: World = defaultWorld();
const PRODUCT = "77777777-7777-4777-8777-777777777777";
const PRODUCT_OTHER_STORE = "88888888-8888-4888-8888-888888888888";
const productStore: Record<string, string> = { [PRODUCT]: STORE, [PRODUCT_OTHER_STORE]: OWNER_STORE_2 };

vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/i18n/navigation", () => ({
  redirect: ({ href }: { href: string }) => {
    throw new Error(`NEXT_REDIRECT ${href}`);
  },
}));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ar" }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: async () => true }));
vi.mock("@workspace/lib/stores/scope/server", () => ({
  productInStore: (storeId: string) => `IN:${storeId}`,
  storeHasProduct: async (storeId: string, productId: string) => productStore[productId] === storeId,
  taxonomyItemsInStore: async () => true,
}));

const { loadProductStorePage, requireProductSeller, requireProductStore, requireStoreProduct } = await import("./product-store.server");

async function codeOf(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
    return "ok";
  } catch (error) {
    return (error as { code?: string }).code ?? (error as Error).message;
  }
}

beforeEach(() => {
  world = defaultWorld();
});

describe("the owner path is unchanged", () => {
  it("checks the owner's own store with requireStore and acts as the owner", async () => {
    const ctx = await requireProductStore(STORE, { staff: "products.manage" });
    expect(ctx).toMatchObject({ seller: { sellerId: OWNER, userId: OWNER }, store: { id: STORE }, inStore: `IN:${STORE}` });
    expect(ctx.actor).toMatchObject({ kind: "owner", userId: OWNER });
  });

  it("without `staff` never even asks about memberships (coupons, apps and settings stay owner-only)", async () => {
    await requireProductStore(STORE);
    expect(world.calls).toEqual([]);
    asStaff(world, "manager");
    expect(await codeOf(() => requireProductStore(STORE))).toBe("not_found");
  });
});

describe("a products member of THIS store", () => {
  beforeEach(() => asStaff(world, "products"));

  it("works with the OWNER's account; the actor is the member", async () => {
    const ctx = await requireProductStore(STORE, { staff: "products.manage" });
    expect(ctx.seller).toMatchObject({ sellerId: OWNER, userId: STAFF });
    expect(ctx.actor).toMatchObject({ kind: "staff", role: "products", userId: STAFF });
    expect(ctx.inStore).toBe(`IN:${STORE}`);
    // After the split a write is a write to the store (forWrite reaches the staff check).
    expect(world.calls.at(-1)).toMatchObject({ fn: "resolveStaffStore", target: STORE, permission: "products.manage", options: { forWrite: true } });
  });

  it("opens the Products pages", async () => {
    const ctx = await loadProductStorePage(STORE, "products.manage");
    expect(ctx.seller.sellerId).toBe(OWNER);
  });

  it("reaches a product of this store, never one of the owner's other store", async () => {
    expect(await codeOf(() => requireStoreProduct(STORE, PRODUCT, { staff: "products.manage" }))).toBe("ok");
    expect(await codeOf(() => requireStoreProduct(STORE, PRODUCT_OTHER_STORE, { staff: "products.manage" }))).toBe("not_found");
    expect(await codeOf(() => requireStoreProduct(OWNER_STORE_2, PRODUCT_OTHER_STORE, { staff: "products.manage" }))).toBe("not_found");
  });

  it("may not delete forever (products.purge is the manager's)", async () => {
    expect(await codeOf(() => requireProductStore(STORE, { staff: "products.purge" }))).toBe("forbidden");
    asStaff(world, "manager");
    expect((await requireProductStore(STORE, { staff: "products.purge" })).seller.sellerId).toBe(OWNER);
  });

  it("gets the owner's account for per-account product actions given the page's store", async () => {
    expect(await requireProductSeller(STORE, "products.manage")).toMatchObject({ sellerId: OWNER, userId: STAFF });
    // No store: their own seller account only (they have none here).
    expect(await codeOf(() => requireProductSeller(undefined, "products.manage"))).toBe("no_seller");
  });
});

describe("the orders and website roles (products.view only)", () => {
  for (const role of ["orders", "website"]) {
    it(`${role}: reads are allowed, writes and the Products pages are not`, async () => {
      asStaff(world, role);
      expect((await requireProductStore(STORE, { read: true, staff: "products.view" })).seller.sellerId).toBe(OWNER);
      expect(await codeOf(() => requireProductStore(STORE, { staff: "products.manage" }))).toBe("forbidden");
      expect(await codeOf(() => requireStoreProduct(STORE, PRODUCT, { staff: "products.manage" }))).toBe("forbidden");
      expect(await codeOf(() => loadProductStorePage(STORE, "products.manage"))).toBe("NEXT_NOT_FOUND");
      expect(await codeOf(() => requireProductSeller(STORE, "products.manage"))).toBe("forbidden");
    });
  }
});

describe("staff of ANOTHER store, removed members and other sellers' stores", () => {
  it("is not_found everywhere", async () => {
    asStaff(world, "products", OWNER_STORE_2);
    expect(await codeOf(() => requireProductStore(STORE, { staff: "products.manage" }))).toBe("not_found");
    expect(await codeOf(() => loadProductStorePage(STORE, "products.manage"))).toBe("NEXT_NOT_FOUND");
    for (const status of ["removed", "left"]) {
      asStaff(world, "products", STORE, status);
      expect(await codeOf(() => requireProductStore(STORE, { read: true, staff: "products.view" }))).toBe("not_found");
      expect(await codeOf(() => requireProductSeller(STORE, "products.manage"))).toBe("not_found");
    }
    asStaff(world, "products");
    expect(await codeOf(() => requireProductStore(OTHER_STORE, { staff: "products.manage" }))).toBe("not_found");
  });
});
