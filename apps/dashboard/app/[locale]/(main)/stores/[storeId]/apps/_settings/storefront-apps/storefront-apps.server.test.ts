import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OTHER_STORE, OWNER, STORE, type World } from "@/lib/auth/staff-world.fixture";

/** Trust badges and Countdown bar actions (F-124j, F-124k): only the store's owner or its manager writes, in the owner's account, and only these two apps. */

let world: World = defaultWorld();
const lib = vi.hoisted(() => ({
  installStoreApp: vi.fn(async (_target: unknown): Promise<unknown> => ({ success: true })),
  uninstallStoreApp: vi.fn(async (_target: unknown): Promise<unknown> => ({ success: true, endsAt: null })),
  where: vi.fn(async (_condition: unknown) => undefined),
}));

vi.mock("@/lib/auth/require-seller.server", async () => (await import("@/lib/auth/staff-world.fixture")).staffWorldModule(() => world));
vi.mock("@workspace/db", () => ({
  db: { update: () => ({ set: () => ({ where: lib.where }) }) },
  stores: { id: "id", sellerId: "sellerId", settings: "settings" },
  and: (...parts: unknown[]) => parts,
  eq: (column: unknown, value: unknown) => [column, value],
  sql: (_strings: unknown, ...values: unknown[]) => values,
}));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));
vi.mock("@workspace/cache", () => ({ applyInvalidation: vi.fn(), invalidateStorefront: vi.fn() }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@workspace/lib/billing/apps", () => ({ installStoreApp: lib.installStoreApp, uninstallStoreApp: lib.uninstallStoreApp }));
const afterAppChange = vi.hoisted(() => vi.fn());
vi.mock("../../apps-action.lib", () => ({ afterAppChange, appsSaveLimiter: { check: () => true } }));

const { saveStoreCountdownBar, saveStoreTrustBadges, setStorefrontAppInstalled } = await import("./storefront-apps.server");

const badges = { items: [{ icon: "cash", ar: "الدفع عند الاستلام", en: "Pay on delivery" }] };
const bar = { ar: "", en: "Sale ends in", endsAt: "2027-01-10T20:00:00.000Z", link: "/products", color: null };

beforeEach(() => {
  world = defaultWorld();
  vi.clearAllMocks();
});

describe("storefront app actions", () => {
  it("saves on the owner's store, filtered by store and seller", async () => {
    expect(await saveStoreTrustBadges(STORE, badges)).toEqual({ success: true, settings: badges });
    expect(await saveStoreCountdownBar(STORE, bar)).toEqual({ success: true, settings: bar });
    expect(lib.where).toHaveBeenCalledTimes(2);
    for (const [condition] of lib.where.mock.calls) expect(condition).toEqual([["id", STORE], ["sellerId", OWNER]]);
  });

  it("writes nothing on another seller's store", async () => {
    expect(await saveStoreTrustBadges(OTHER_STORE, badges)).toEqual({ success: false, error: "notFound" });
    expect(await saveStoreCountdownBar(OTHER_STORE, bar)).toEqual({ success: false, error: "notFound" });
    expect(await setStorefrontAppInstalled(OTHER_STORE, "trust_badges", true)).toEqual({ success: false, error: "notFound" });
    expect(lib.where).not.toHaveBeenCalled();
    expect(lib.installStoreApp).not.toHaveBeenCalled();
  });

  it("lets a manager in, in the owner's account, and no other role", async () => {
    asStaff(world, "manager");
    expect((await setStorefrontAppInstalled(STORE, "countdown_bar", true)).success).toBe(true);
    expect(lib.installStoreApp).toHaveBeenCalledWith(expect.objectContaining({ sellerId: OWNER, storeId: STORE, appKey: "countdown_bar" }));
    asStaff(world, "orders");
    expect((await saveStoreTrustBadges(STORE, badges)).success).toBe(false);
  });

  it("refuses a bad bar, and any other app", async () => {
    expect(await saveStoreCountdownBar(STORE, { ...bar, link: "https://evil.com" })).toEqual({ success: false, error: "invalidLink" });
    expect(await setStorefrontAppInstalled(STORE, "remove_branding" as never, true)).toEqual({ success: false, error: "notFound" });
    expect(lib.where).not.toHaveBeenCalled();
    expect(lib.installStoreApp).not.toHaveBeenCalled();
  });

  it("treats an app that is already installed or removed as done", async () => {
    lib.installStoreApp.mockResolvedValueOnce({ success: false, error: "already_installed" });
    lib.uninstallStoreApp.mockResolvedValueOnce({ success: false, error: "not_installed" });
    expect(await setStorefrontAppInstalled(STORE, "trust_badges", true)).toEqual({ success: true });
    expect(await setStorefrontAppInstalled(STORE, "trust_badges", false)).toEqual({ success: true });
    expect(afterAppChange).toHaveBeenCalledTimes(2);
  });
});
