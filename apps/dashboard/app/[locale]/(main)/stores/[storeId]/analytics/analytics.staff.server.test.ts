import { beforeEach, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OWNER, OWNER_STORE_2, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/** Store views › Refresh for staff of a shared store (F-09d, reports.view), in the OWNER's account. */

let world: World = defaultWorld();
const cache = vi.hoisted(() => ({ applyInvalidation: vi.fn(), invalidateStoreViews: vi.fn((seller: string, store: string) => `${seller}:${store}`) }));

vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("@workspace/cache", () => cache);
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@/lib/rate-limit.lib", () => ({ createRateLimiter: () => ({ check: () => true }) }));

const { refreshStoreViews } = await import("./analytics.server");

beforeEach(() => {
  world = defaultWorld();
  vi.clearAllMocks();
});

it("the owner and a manager of THIS store refresh in the owner's account", async () => {
  expect(await refreshStoreViews(STORE)).toEqual({ success: true });
  asStaff(world, "manager");
  expect(await refreshStoreViews(STORE)).toEqual({ success: true });
  expect(cache.invalidateStoreViews.mock.calls).toEqual([
    [OWNER, STORE],
    [OWNER, STORE],
  ]);
});

it("refuses other roles, another store and a removed member", async () => {
  for (const [role, store, status] of [
    ["orders", STORE, "active"],
    ["products", STORE, "active"],
    ["website", STORE, "active"],
    ["manager", OWNER_STORE_2, "active"],
    ["manager", STORE, "removed"],
  ] as const) {
    asStaff(world, role, store, status);
    expect(await refreshStoreViews(STORE)).toEqual({ success: false, error: "notFound" });
  }
  expect(cache.invalidateStoreViews).not.toHaveBeenCalled();
});
