import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OWNER, OWNER_STORE_2, STAFF, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/**
 * Trash, restore and delete forever for staff (F-09d). The trash module is
 * faked: what matters here is who may call it, and that every call carries
 * the OWNER's account, the actor, and the checked store's product condition,
 * so ids of another store (or seller) match nothing in its SQL.
 */

let world: World = defaultWorld();
const mocks = vi.hoisted(() => ({
  trashProducts: vi.fn(async (_seller: string, _actor: string, ids: unknown) => ({ trashed: ids as string[], invalidation: {} })),
  restoreProducts: vi.fn(async (_seller: string, ids: unknown) => ({ restored: ids as string[], wentLive: false, invalidation: {} })),
  deleteTrashedProductsForever: vi.fn(async (_seller: string, ids: unknown) => ({ deleted: ids as string[] })),
}));

vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("@workspace/lib/products/trash/server", () => mocks);
vi.mock("@workspace/cache", () => ({ applyInvalidation: vi.fn() }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@/lib/stores/auto-publish-store.server", () => ({ autoPublishStoreIfReady: vi.fn(async () => null) }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: async () => true }));
vi.mock("@workspace/lib/stores/scope/server", () => ({
  productInStore: (storeId: string) => `IN:${storeId}`,
  storeHasProduct: async () => true,
  taxonomyItemsInStore: async () => true,
}));
vi.mock("next/navigation", () => ({ notFound: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ar" }));

const { deleteProductsForeverAction, restoreProductsAction, trashProductsAction } = await import("./trash.server");

const IDS = ["p1", "p-of-another-store"];

beforeEach(() => {
  world = defaultWorld();
  vi.clearAllMocks();
});

describe("the owner", () => {
  it("trashes, restores and deletes as before: their account, their store", async () => {
    expect(await trashProductsAction(STORE, IDS)).toMatchObject({ success: true });
    expect(mocks.trashProducts).toHaveBeenCalledWith(OWNER, OWNER, IDS, { inStore: `IN:${STORE}` });
    expect(await deleteProductsForeverAction(STORE, IDS)).toMatchObject({ success: true });
    expect(mocks.deleteTrashedProductsForever).toHaveBeenCalledWith(OWNER, IDS, { inStore: `IN:${STORE}` });
  });
});

describe("a products member of THIS store", () => {
  beforeEach(() => asStaff(world, "products"));

  it("trashes and restores in the owner's account, scoped to this store, with themself as deleted_by", async () => {
    expect(await trashProductsAction(STORE, IDS)).toMatchObject({ success: true });
    // ids of another store only match nothing: the store's condition is in the same SQL.
    expect(mocks.trashProducts).toHaveBeenCalledWith(OWNER, STAFF, IDS, { inStore: `IN:${STORE}` });
    expect(await restoreProductsAction(STORE, IDS)).toMatchObject({ success: true });
    expect(mocks.restoreProducts).toHaveBeenCalledWith(OWNER, IDS, { canPublish: true, inStore: `IN:${STORE}` });
  });

  it("may not delete forever; a manager may", async () => {
    expect(await deleteProductsForeverAction(STORE, IDS)).toEqual({ success: false, error: "unauthorized" });
    expect(mocks.deleteTrashedProductsForever).not.toHaveBeenCalled();
    asStaff(world, "manager");
    expect(await deleteProductsForeverAction(STORE, IDS)).toMatchObject({ success: true });
    expect(mocks.deleteTrashedProductsForever).toHaveBeenCalledWith(OWNER, IDS, { inStore: `IN:${STORE}` });
  });

  it("cannot reach the owner's other store", async () => {
    expect(await trashProductsAction(OWNER_STORE_2, IDS)).toEqual({ success: false, error: "unauthorized" });
    expect(mocks.trashProducts).not.toHaveBeenCalled();
  });
});

describe("orders and website roles, other stores, removed members", () => {
  it("never change anything", async () => {
    for (const [role, store, status] of [
      ["orders", STORE, "active"],
      ["website", STORE, "active"],
      ["products", OWNER_STORE_2, "active"],
      ["products", STORE, "removed"],
    ] as const) {
      asStaff(world, role, store, status);
      expect(await trashProductsAction(STORE, IDS)).toEqual({ success: false, error: "unauthorized" });
      expect(await restoreProductsAction(STORE, IDS)).toEqual({ success: false, error: "unauthorized" });
      expect(await deleteProductsForeverAction(STORE, IDS)).toEqual({ success: false, error: "unauthorized" });
    }
    expect(mocks.trashProducts).not.toHaveBeenCalled();
    expect(mocks.restoreProducts).not.toHaveBeenCalled();
    expect(mocks.deleteTrashedProductsForever).not.toHaveBeenCalled();
  });
});
