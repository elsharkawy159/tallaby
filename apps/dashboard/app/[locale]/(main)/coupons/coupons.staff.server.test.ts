import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, asStaffWith, defaultWorld, OTHER_STORE, OWNER, OWNER_STORE_2, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/**
 * Coupons for staff of a shared store (F-09d, marketing.*). A coupon
 * given by id has its store read in SQL; staff act only on that store's own
 * coupons (never "All stores" ones), in the OWNER's account. The coupon rules
 * lib is faked; its `where` must pin the store.
 */

let world: World = defaultWorld();
const fake = vi.hoisted(() => ({ couponStore: null as string | null, listed: [] as unknown[] }));
const lib = vi.hoisted(() => ({
  saveCoupon: vi.fn(async (_args: Record<string, unknown>) => ({ success: true, data: { id: "c1" } })),
  setCouponActive: vi.fn(async (_args: Record<string, unknown>) => true),
  deleteCoupon: vi.fn(async (_args: Record<string, unknown>) => "deleted"),
  toSellerCouponRow: (c: unknown) => c,
}));

vi.mock("@/lib/auth/require-seller.server", () => ({
  ...staffWorldModule(() => world),
  loadOrderAccessLock: async () => ({ ordersLocked: false }),
}));
vi.mock("@workspace/lib/store-api/coupon-rules/server", () => lib);
vi.mock("@workspace/db", async () => {
  const drizzle = await import("drizzle-orm");
  const schema = await import("@workspace/db/schema");
  const { PgDialect } = await import("drizzle-orm/pg-core");
  const dialect = new PgDialect();
  const select = () => {
    const c: Record<string, unknown> = {};
    for (const key of ["from", "where", "limit", "innerJoin", "groupBy"]) c[key] = () => c;
    c.then = (ok: (v: unknown) => unknown) => Promise.resolve(fake.couponStore ? [{ storeId: fake.couponStore }] : []).then(ok);
    return c;
  };
  const db = {
    select,
    query: {
      coupons: {
        findMany: async ({ where }: { where: unknown }) => {
          fake.listed.push(dialect.sqlToQuery(where as never).params);
          return [];
        },
      },
      sellers: { findFirst: async () => ({ subdomain: "owner" }) },
    },
  };
  return { ...schema, ...drizzle, db };
});
vi.mock("@workspace/cache", () => ({ applyInvalidation: vi.fn(), invalidateSellerCoupons: vi.fn() }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: async () => true }));
vi.mock("@/lib/stores/current-store.server", () => ({ getSellerStores: async () => ({ stores: [{ id: STORE, name: "Mine", status: "active" }] }) }));
vi.mock("@/lib/products/product-store.server", () => ({ requireProductStore: vi.fn() }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "en" }));
vi.mock("@/actions/auth", () => ({ getUser: async () => (world.session ? { user: { id: world.session } } : null) }));

const { deleteSellerCoupon, getSellerCouponsPage, saveSellerCoupon, setSellerCouponActive } = await import("@/actions/coupons");

const COUPON = "77777777-7777-4777-8777-777777777777";
const INPUT = { code: "SAVE" } as never;
const { PgDialect } = await import("drizzle-orm/pg-core");
const params = (where: unknown) => new PgDialect().sqlToQuery(where as never).params;

beforeEach(() => {
  world = defaultWorld();
  fake.couponStore = STORE;
  fake.listed = [];
  vi.clearAllMocks();
});

it("the owner runs the owner code: own account, no store pin", async () => {
  expect(await setSellerCouponActive(COUPON, false)).toEqual({ success: true });
  expect(lib.setCouponActive).toHaveBeenCalledWith({ sellerId: OWNER, couponId: COUPON, isActive: false });
  expect(await deleteSellerCoupon(COUPON)).toEqual({ success: true });
  expect(lib.deleteCoupon).toHaveBeenCalledWith({ sellerId: OWNER, couponId: COUPON });
  const page = await getSellerCouponsPage(STORE);
  expect(page.productStoreId).toBe(STORE);
});

describe("a manager of THIS store", () => {
  beforeEach(() => asStaff(world, "manager"));

  it("lists only this store's own coupons, in the owner's account", async () => {
    const page = await getSellerCouponsPage(STORE);
    expect(page).toMatchObject({ productStoreId: STORE, stores: [{ id: STORE }], storeHost: "owner.tallaby.com" });
    expect(fake.listed[0]).toEqual([OWNER, STORE]);
  });

  it("saves, toggles and deletes a coupon of this store, pinned to it", async () => {
    expect(await saveSellerCoupon(STORE, INPUT, COUPON)).toMatchObject({ success: true });
    const saved = lib.saveCoupon.mock.calls[0]![0];
    expect(saved).toMatchObject({ sellerId: OWNER, storeId: STORE, couponId: COUPON });
    expect(params(saved.where)).toEqual([STORE]);
    expect(await (saved.loadStore as (id: string) => Promise<unknown>)(OWNER_STORE_2)).toBeNull();

    expect(await setSellerCouponActive(COUPON, true)).toEqual({ success: true });
    expect(lib.setCouponActive.mock.calls[0]![0]).toMatchObject({ sellerId: OWNER, couponId: COUPON, isActive: true });
    expect(params(lib.setCouponActive.mock.calls[0]![0].where)).toEqual([STORE]);
    expect(await deleteSellerCoupon(COUPON)).toEqual({ success: true });
    expect(params(lib.deleteCoupon.mock.calls[0]![0].where)).toEqual([STORE]);
  });

  it("never touches an \"All stores\" coupon or a coupon of the owner's other store", async () => {
    // "All stores" (no store): the owner code, with the member's own id, finds nothing of the owner's.
    fake.couponStore = null;
    lib.setCouponActive.mockResolvedValueOnce(false);
    expect(await setSellerCouponActive(COUPON, true)).toEqual({ success: false });
    expect(lib.setCouponActive.mock.calls[0]![0].sellerId).not.toBe(OWNER);
    // A coupon in the owner's store 2 (not shared): refused before any write.
    fake.couponStore = OWNER_STORE_2;
    lib.setCouponActive.mockClear();
    expect(await setSellerCouponActive(COUPON, true)).toEqual({ success: false });
    expect(await deleteSellerCoupon(COUPON)).toEqual({ success: false });
    expect(lib.setCouponActive).not.toHaveBeenCalled();
    expect(lib.deleteCoupon).not.toHaveBeenCalled();
  });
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
    expect(await getSellerCouponsPage(STORE)).toMatchObject({ coupons: [], productStoreId: null });
    expect(await saveSellerCoupon(STORE, INPUT)).toEqual({ success: false, error: "invalid_store" });
    expect(await setSellerCouponActive(COUPON, true)).toEqual({ success: false });
    expect(await deleteSellerCoupon(COUPON)).toEqual({ success: false });
  }
  // A coupon of another owner's store: not found for its non-member.
  asStaff(world, "manager");
  fake.couponStore = OTHER_STORE;
  expect(await setSellerCouponActive(COUPON, true)).toEqual({ success: false });
  expect(lib.saveCoupon).not.toHaveBeenCalled();
  expect(lib.setCouponActive).not.toHaveBeenCalled();
  expect(lib.deleteCoupon).not.toHaveBeenCalled();
});

it("each switch opens only its own action (F-196)", async () => {
  const run = async () => ({
    add: (await saveSellerCoupon(STORE, INPUT)).success,
    edit: (await setSellerCouponActive(COUPON, false)).success,
    delete: (await deleteSellerCoupon(COUPON)).success,
  });
  asStaffWith(world, ["marketing.view"]);
  expect(await run()).toEqual({ add: false, edit: false, delete: false });
  asStaffWith(world, ["marketing.view", "marketing.add"]);
  expect(await run()).toEqual({ add: true, edit: false, delete: false });
  asStaffWith(world, ["marketing.view", "marketing.edit"]);
  expect(await run()).toEqual({ add: false, edit: true, delete: false });
  asStaffWith(world, ["marketing.view", "marketing.delete"]);
  expect(await run()).toEqual({ add: false, edit: false, delete: true });
});
