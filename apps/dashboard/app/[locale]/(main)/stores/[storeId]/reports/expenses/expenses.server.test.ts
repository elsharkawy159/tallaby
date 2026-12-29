import { beforeEach, expect, it, vi } from "vitest";
import { cairoToday } from "@/lib/analytics/cairo-days.lib";
import { asStaff, defaultWorld, OWNER, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/** Reports › Expenses actions: the owner's only, checked input, ids and currency from the server (0235). */
let world: World = defaultWorld();
const query = vi.hoisted(() => ({ addExpense: vi.fn(async () => true), updateExpense: vi.fn(async () => true), deleteExpense: vi.fn(async () => true) }));

vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("./expenses.query", () => query);
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@/lib/rate-limit.lib", () => ({ createRateLimiter: () => ({ check: () => true }) }));
vi.mock("@/lib/stores/account-money.server", () => ({ loadStoreMoney: async () => ({ [STORE]: { currency: "SAR" } }) }));

const { deleteExpenseAction, saveExpenseAction } = await import("./expenses.server");

const ID = "99999999-9999-4999-8999-999999999999";
const REF = { sellerId: OWNER, storeId: STORE };
const input = { amount: 120.5, spentOn: "2026-12-01", category: "ads", note: "  Boost  " };

beforeEach(() => {
  world = defaultWorld();
  vi.clearAllMocks();
});

it("saves in the owner's store and currency, whatever the client adds", async () => {
  expect(await saveExpenseAction(STORE, null, { ...input, currency: "USD", sellerId: "x" })).toEqual({ success: true });
  expect(query.addExpense).toHaveBeenCalledWith(REF, { ...input, note: "Boost" }, "SAR");
  expect(await saveExpenseAction(STORE, ID, input)).toEqual({ success: true });
  expect(query.updateExpense).toHaveBeenCalledWith(REF, ID, { ...input, note: "Boost" });
});

it("refuses a bad amount, day, type or note before it writes", async () => {
  const tomorrow = new Date(Date.parse(`${cairoToday()}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  for (const [bad, error] of [
    [{ amount: 0 }, "amount"],
    [{ amount: -5 }, "amount"],
    [{ amount: Number.NaN }, "amount"],
    [{ amount: 100_000_000 }, "amount"],
    [{ spentOn: tomorrow }, "date"],
    [{ spentOn: "2026-02-30" }, "date"],
    [{ category: "bribes" }, "category"],
    [{ note: "x".repeat(201) }, "note"],
  ] as const) {
    expect(await saveExpenseAction(STORE, null, { ...input, ...bad })).toEqual({ success: false, error });
  }
  expect(query.addExpense).not.toHaveBeenCalled();
});

it("is not found for a manager, a bad id or another store's expense", async () => {
  expect(await saveExpenseAction(STORE, "1 OR 1=1", input)).toEqual({ success: false, error: "notFound" });
  expect(await deleteExpenseAction(STORE, "nope")).toEqual({ success: false, error: "notFound" });
  expect(query.updateExpense).not.toHaveBeenCalled();
  query.deleteExpense.mockResolvedValueOnce(false);
  expect(await deleteExpenseAction(STORE, ID)).toEqual({ success: false, error: "notFound" });
  asStaff(world, "manager");
  query.deleteExpense.mockClear();
  expect(await saveExpenseAction(STORE, null, input)).toEqual({ success: false, error: "notFound" });
  expect(await deleteExpenseAction(STORE, ID)).toEqual({ success: false, error: "notFound" });
  expect(query.addExpense).not.toHaveBeenCalled();
  expect(query.deleteExpense).not.toHaveBeenCalled();
});
