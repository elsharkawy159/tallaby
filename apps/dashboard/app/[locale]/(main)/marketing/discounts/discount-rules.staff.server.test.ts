import { beforeEach, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OWNER, OWNER_STORE_2, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/**
 * Automatic discounts for staff of a shared store (F-09d, marketing.manage):
 * every write filters by the OWNER's account AND the checked store in SQL.
 */

let world: World = defaultWorld();
const fake = vi.hoisted(() => ({ writes: [] as { op: string; params: unknown[] }[], rows: [] as unknown[] }));

vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("@workspace/db", async () => {
  const drizzle = await import("drizzle-orm");
  const schema = await import("@workspace/db/schema");
  const { PgDialect } = await import("drizzle-orm/pg-core");
  const dialect = new PgDialect();
  const chain = (op: string) => () => {
    const c: Record<string, unknown> = {};
    for (const key of ["from", "set", "values", "returning", "orderBy", "limit"]) c[key] = () => c;
    c.where = (w: unknown) => {
      fake.writes.push({ op, params: dialect.sqlToQuery(w as never).params });
      return c;
    };
    c.then = (ok: (v: unknown) => unknown) => Promise.resolve(op === "update" ? [{ id: "r1" }] : fake.rows).then(ok);
    return c;
  };
  return { ...schema, ...drizzle, db: { select: chain("select"), update: chain("update"), delete: chain("delete"), insert: chain("insert") } };
});
vi.mock("@workspace/lib/orders/line-discounts/server", () => ({ toDiscountRule: (r: unknown) => r }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: async () => true }));

const { deleteDiscountRule, setDiscountRuleActive } = await import("./discount-rules.server");

const RULE = "77777777-7777-4777-8777-777777777777";

beforeEach(() => {
  world = defaultWorld();
  fake.writes = [];
});

const writesBy = (op: string) => fake.writes.filter((w) => w.op === op);

it("the owner toggles and deletes as before", async () => {
  expect(await setDiscountRuleActive({ storeId: STORE, id: RULE, isActive: false })).toMatchObject({ success: true });
  expect(writesBy("update")[0]!.params).toEqual(expect.arrayContaining([RULE, STORE, OWNER]));
});

it("a manager of THIS store writes in the owner's account, that store only", async () => {
  asStaff(world, "manager");
  expect(await setDiscountRuleActive({ storeId: STORE, id: RULE, isActive: true })).toMatchObject({ success: true });
  expect(await deleteDiscountRule({ storeId: STORE, id: RULE })).toMatchObject({ success: true });
  expect(writesBy("update")[0]!.params).toEqual(expect.arrayContaining([RULE, STORE, OWNER]));
  expect(writesBy("delete")[0]!.params).toEqual(expect.arrayContaining([RULE, STORE, OWNER]));
});

it("refuses other roles, another store and a removed member, before any write", async () => {
  for (const [role, store, status] of [
    ["orders", STORE, "active"],
    ["products", STORE, "active"],
    ["website", STORE, "active"],
    ["manager", OWNER_STORE_2, "active"],
    ["manager", STORE, "removed"],
  ] as const) {
    asStaff(world, role, store, status);
    expect(await setDiscountRuleActive({ storeId: STORE, id: RULE, isActive: true })).toEqual({ success: false, error: "notFound" });
    expect(await deleteDiscountRule({ storeId: STORE, id: RULE })).toEqual({ success: false, error: "notFound" });
  }
  expect(fake.writes).toEqual([]);
});
