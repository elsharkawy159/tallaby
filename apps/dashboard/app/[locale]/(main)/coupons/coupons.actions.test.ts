import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The dashboard's coupon writes, step by step (ROADMAP.md F-17b): recorded with
 * the code as it was inside actions/coupons.ts, before the rules moved to
 * @workspace/lib/store-api. A changed snapshot means sellers see a change.
 */
const fake = vi.hoisted(() => ({
  trace: [] as unknown[],
  state: {
    seller: true,
    store: true,
    ownedProducts: [] as unknown[],
    rows: [] as unknown[],
    found: {} as Record<string, unknown>,
    writeError: null as unknown,
  },
}));

const clean = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value ?? null).replace(/20(?!99)\d\d-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z/g, "<now>"));

vi.mock("@workspace/db", async () => {
  const drizzle = await import("drizzle-orm");
  const schema = await import("@workspace/db/schema");
  const { PgDialect } = await import("drizzle-orm/pg-core");
  const dialect = new PgDialect();
  const show = (value: unknown) => {
    const { sql, params } = dialect.sqlToQuery(value as never);
    return { sql, params };
  };
  const write = (op: string) => (table: never) => {
    const entry: Record<string, unknown> = { op: `${op} ${drizzle.getTableName(table)}` };
    const chain = {
      set: (v: unknown) => ((entry.set = v), chain),
      values: (v: unknown) => ((entry.values = v), chain),
      where: (w: unknown) => ((entry.where = show(w)), chain),
      returning: () => chain,
      then: (ok: (v: unknown) => unknown, fail: (e: unknown) => unknown) => {
        fake.trace.push(clean(entry));
        const result = fake.state.writeError ? Promise.reject(fake.state.writeError) : Promise.resolve(fake.state.rows);
        return result.then(ok, fail);
      },
    };
    return chain;
  };
  const read = () => {
    const entry: Record<string, unknown> = { op: "select" };
    const chain = {
      from: (table: never) => ((entry.op = `select ${drizzle.getTableName(table)}`), chain),
      where: (w: unknown) => ((entry.where = show(w)), chain),
      then: (ok: (v: unknown) => unknown, fail: (e: unknown) => unknown) => {
        fake.trace.push(clean(entry));
        return Promise.resolve(fake.state.ownedProducts).then(ok, fail);
      },
    };
    return chain;
  };
  const find = (name: string) => ({
    findFirst: async ({ where }: { where: unknown }) => {
      fake.trace.push(clean({ find: name, where: show(where) }));
      return fake.state.found[name];
    },
  });
  const db = {
    select: read,
    update: write("update"),
    insert: write("insert"),
    delete: write("delete"),
    query: { coupons: find("coupons"), couponUsage: find("couponUsage") },
  };
  return { ...schema, ...drizzle, db };
});
vi.mock("@workspace/cache", () => ({
  applyInvalidation: async (...args: unknown[]) => void fake.trace.push({ purge: args }),
  invalidateSellerCoupons: (id: string) => ({ coupons: id }),
}));
vi.mock("@workspace/cache/invalidate", () => ({ invalidateSellerCoupons: (id: string) => ({ coupons: id }) }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "en" }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({
  revalidateDashboardPath: (...args: unknown[]) => void fake.trace.push({ refresh: args }),
}));
vi.mock("@/actions/auth", () => ({ getUser: async () => (fake.state.seller ? { user: { id: SELLER } } : null) }));
vi.mock("@/lib/stores/current-store.server", () => ({ getSellerStores: async () => null }));
vi.mock("@/lib/auth/require-seller.server", () => {
  class AccessError extends Error {}
  return { AccessError, isAccessError: (e: unknown) => e instanceof AccessError, loadOrderAccessLock: async () => ({ ordersLocked: false }) };
});
// The owner path: no store shared with the session user (staff paths: coupons.staff.server.test.ts).
vi.mock("@/app/[locale]/(main)/coupons/_components/coupon-access.server", () => ({
  resolveCouponStore: async () => null,
  resolveCouponById: async () => null,
}));
vi.mock("@/lib/products/product-store.server", async () => {
  const { AccessError } = (await import("@/lib/auth/require-seller.server")) as unknown as { AccessError: new (m: string) => Error };
  const { sql } = await import("drizzle-orm");
  return {
    requireProductStore: async (storeId: string, options?: unknown) => {
      fake.trace.push({ requireProductStore: storeId, options });
      if (!fake.state.store) throw new AccessError("not_found");
      return { seller: { sellerId: SELLER }, store: { id: STORE }, inStore: sql`in_store` };
    },
  };
});

const SELLER = "11111111-1111-4111-8111-111111111111";
const STORE = "44444444-4444-4444-8444-444444444444";
const PRODUCT = "55555555-5555-4555-8555-555555555555";
const COUPON = "77777777-7777-4777-8777-777777777777";

const { saveSellerCoupon, setSellerCouponActive, deleteSellerCoupon } = await import("@/actions/coupons");

const input = (over: Record<string, unknown> = {}) =>
  ({
    code: " save-10 ",
    name: "Save",
    discountType: "percentage",
    discountValue: 10,
    minimumPurchase: 100,
    maximumDiscount: 50.5,
    usageLimit: 20,
    perUserLimit: 1,
    productIds: null,
    channels: ["storefront"],
    showInCart: true,
    popup: { trigger: "exit", durationMinutes: 30 },
    startsAt: "2099-01-01T00:00:00+02:00",
    expiresAt: "2099-02-01T00:00:00Z",
    ...over,
  }) as Parameters<typeof saveSellerCoupon>[1];

const row = {
  id: COUPON,
  code: "SAVE-10",
  name: "Save",
  discountType: "percentage",
  discountValue: "10.00",
  minimumPurchase: "100.00",
  maximumDiscount: "50.50",
  usageLimit: 20,
  usageCount: 3,
  perUserLimit: 1,
  applicableTo: { channels: ["storefront"] },
  popupTrigger: "exit",
  popupDurationMinutes: 30,
  showInCart: true,
  storeId: STORE,
  isActive: true,
  startsAt: "a",
  expiresAt: "b",
  createdAt: "c",
};

async function run(action: () => Promise<unknown>) {
  const result = await action();
  return { result, trace: fake.trace.splice(0) };
}

beforeEach(() => {
  fake.trace.length = 0;
  Object.assign(fake.state, { seller: true, store: true, ownedProducts: [{ id: PRODUCT }], rows: [row], found: { coupons: { id: COUPON } }, writeError: null });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("saveSellerCoupon", () => {
  const duplicate = Object.assign(new Error("duplicate"), { code: "23505", constraint_name: "coupons_code_unique" });
  const cases: [string, string | null, Record<string, unknown>, string | undefined, Partial<typeof fake.state>][] = [
    ["creates for one store", STORE, {}, undefined, {}],
    ["creates for all stores", null, {}, undefined, {}],
    ["updates", STORE, {}, COUPON, {}],
    ["drops the cap on a fixed amount", STORE, { discountType: "fixed_amount" }, undefined, {}],
    ["keeps each product once", STORE, { productIds: [PRODUCT, PRODUCT] }, undefined, {}],
    ["a product outside the store", STORE, { productIds: [PRODUCT] }, undefined, { ownedProducts: [] }],
    ["products with all stores", null, { productIds: [PRODUCT] }, undefined, {}],
    ["a foreign store", STORE, {}, undefined, { store: false }],
    ["a foreign store with products", STORE, { productIds: [PRODUCT] }, undefined, { store: false }],
    ["more than 90 percent", STORE, { discountValue: 91 }, undefined, {}],
    ["a marketplace channel", STORE, { channels: ["marketplace"] }, undefined, {}],
    ["dates the wrong way round", STORE, { expiresAt: "2098-01-01T00:00:00Z" }, undefined, {}],
    ["a taken code", STORE, {}, undefined, { writeError: duplicate }],
    ["a database error", STORE, {}, undefined, { writeError: new Error("down") }],
    ["a coupon that is gone", STORE, {}, COUPON, { rows: [] }],
    ["no session", STORE, {}, undefined, { seller: false }],
  ];
  it.each(cases)("%s", async (_name, storeId, over, couponId, state) => {
    Object.assign(fake.state, state);
    expect(await run(() => saveSellerCoupon(storeId, input(over), couponId))).toMatchSnapshot();
  });
});

describe("turning off and deleting", () => {
  const cases: [string, () => Promise<unknown>, Partial<typeof fake.state>][] = [
    ["off", () => setSellerCouponActive(COUPON, false), {}],
    ["off, not found", () => setSellerCouponActive(COUPON, false), { rows: [] }],
    ["off, no session", () => setSellerCouponActive(COUPON, false), { seller: false }],
    ["delete unused", () => deleteSellerCoupon(COUPON), {}],
    ["delete used keeps it off", () => deleteSellerCoupon(COUPON), { found: { coupons: { id: COUPON }, couponUsage: { id: "use" } } }],
    ["delete a foreign coupon", () => deleteSellerCoupon(COUPON), { found: {} }],
    ["delete, no session", () => deleteSellerCoupon(COUPON), { seller: false }],
  ];
  it.each(cases)("%s", async (_name, action, state) => {
    Object.assign(fake.state, state);
    expect(await run(action)).toMatchSnapshot();
  });
});
