import { beforeEach, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OWNER, OWNER_STORE_2, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/**
 * Subscribers for staff of a shared store (F-09d): sign-ups are personal data,
 * so a role needs marketing.manage AND customers.view (only the manager has
 * both). Every call carries the OWNER's account and the checked store.
 */

let world: World = defaultWorld();
const lib = vi.hoisted(() => ({
  setStoreSubscribersStatus: vi.fn(async () => ({ success: true, count: 1 })),
  deleteStoreSubscribers: vi.fn(async () => ({ success: true, count: 1 })),
  listAllStoreSubscribers: vi.fn(async () => []),
}));

vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("@workspace/lib/store-forms/subscribers/server", () => lib);
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));

const { deleteSubscribers, exportSubscribers, setSubscribersStatus } = await import("./subscribers.server");

const IDS = ["s1"];

beforeEach(() => {
  world = defaultWorld();
  vi.clearAllMocks();
});

it("the owner handles sign-ups as before", async () => {
  expect(await deleteSubscribers({ storeId: STORE, ids: IDS })).toMatchObject({ success: true });
  expect(lib.deleteStoreSubscribers).toHaveBeenCalledWith(OWNER, STORE, IDS);
});

it("a manager of THIS store marks, deletes and exports in the owner's account", async () => {
  asStaff(world, "manager");
  expect(await setSubscribersStatus({ storeId: STORE, ids: IDS, status: "unsubscribed" } as never)).toMatchObject({ success: true });
  expect(lib.setStoreSubscribersStatus).toHaveBeenCalledWith(OWNER, STORE, IDS, expect.anything());
  expect(await deleteSubscribers({ storeId: STORE, ids: IDS })).toMatchObject({ success: true });
  expect(lib.deleteStoreSubscribers).toHaveBeenCalledWith(OWNER, STORE, IDS);
  await exportSubscribers({ storeId: STORE } as never);
  expect(lib.listAllStoreSubscribers).toHaveBeenCalledWith(OWNER, STORE, expect.anything());
});

it("refuses roles without marketing.manage + customers.view, another store and a removed member", async () => {
  const cases: [string, string, string][] = [
    ["orders", STORE, "active"], // customers.view but no marketing.manage
    ["products", STORE, "active"],
    ["website", STORE, "active"],
    ["manager", OWNER_STORE_2, "active"],
    ["manager", STORE, "left"],
  ];
  for (const [role, store, status] of cases) {
    asStaff(world, role, store, status);
    expect(await deleteSubscribers({ storeId: STORE, ids: IDS })).toEqual({ success: false, error: "notFound" });
    expect(await exportSubscribers({ storeId: STORE } as never)).toMatchObject({ success: false });
  }
  expect(lib.deleteStoreSubscribers).not.toHaveBeenCalled();
  expect(lib.listAllStoreSubscribers).not.toHaveBeenCalled();
});
