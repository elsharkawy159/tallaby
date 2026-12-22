import { describe, expect, it } from "vitest";
import {
  ORDER_GRACE_DAYS,
  ORDER_GRACE_DAYS_NEW,
  ORDER_GRACE_DAYS_SHORT,
  ORDER_GRACE_START_FLOOR,
  ORDERS_UNLOCKED,
  NEW_GRACE_FROM,
  SHORT_GRACE_FROM,
  daysUntilOffline,
  graceDaysLeft,
  isActivated,
  orderGraceDays,
  orderGraceStart,
  orderLockState,
  storeMayBeBillingOffline,
  trialDaysOver,
} from "./order-lock.lib";

const DAY = 86_400_000;
const FLOOR = new Date(ORDER_GRACE_START_FLOOR).getTime();
/** A seller who signed up after the floor: their own sign-up starts a 3-day window (every cohort has 3 days since 2026-12-22). */
const SIGNUP = "2026-11-12T10:00:00.000Z";
const SIGNUP_MS = Date.parse(SIGNUP);
const iso = (ms: number) => new Date(ms).toISOString();

const free = { plan: "free", planExpiresAt: null, planGraceUntil: null, createdAt: SIGNUP };
const base = {
  billingLive: true,
  seller: free,
  hasTopUp: false,
  hasHadPositiveBalance: false,
  hasPendingManualTopUp: false,
  firstOrders: [] as { id: string; createdAt: string }[],
  at: new Date(SIGNUP_MS + DAY),
};
const order = (id: string, ms: number) => ({ id, createdAt: iso(ms) });

describe("activation", () => {
  it("changes nothing while billing is off", () => {
    expect(orderLockState({ ...base, billingLive: false, at: new Date(SIGNUP_MS + 40 * DAY) })).toEqual(ORDERS_UNLOCKED);
    expect(isActivated({ ...base, billingLive: false })).toBe(true);
  });

  it("a seller who never topped up is not activated, and their orders are not hidden (owner, 2026-12-01)", () => {
    const lock = orderLockState(base);
    expect(lock.activated).toBe(false);
    expect(lock.ordersLocked).toBe(false);
    expect(lock.firstOrderId).toBeNull();
    expect(lock.grace).toEqual({ endsAt: iso(SIGNUP_MS + 3 * DAY), firstOrderReceived: false, endedBy: null, offlineAt: iso(SIGNUP_MS + 3 * DAY) });
    expect(lock.storeOffline).toBe(false);
  });

  it("activates for good after one approved top-up, even past the window", () => {
    const late = { ...base, at: new Date(SIGNUP_MS + 40 * DAY), firstOrders: [order("a", SIGNUP_MS + DAY), order("b", SIGNUP_MS + 2 * DAY)] };
    expect(orderLockState({ ...late, hasTopUp: true })).toEqual(ORDERS_UNLOCKED);
    expect(orderLockState({ ...late, hasTopUp: true, hasPendingManualTopUp: true })).toEqual(ORDERS_UNLOCKED);
  });

  it("activates for good once the balance has been above zero", () => {
    expect(orderLockState({ ...base, hasHadPositiveBalance: true, at: new Date(SIGNUP_MS + 40 * DAY) })).toEqual(ORDERS_UNLOCKED);
  });

  it("exempts active Pro, including admin-granted Pro with no end date", () => {
    const at = new Date(SIGNUP_MS + 40 * DAY);
    expect(orderLockState({ ...base, seller: { ...free, plan: "pro" }, at })).toEqual(ORDERS_UNLOCKED);
    const paid = { ...free, plan: "pro", planExpiresAt: iso(SIGNUP_MS + 60 * DAY) };
    expect(orderLockState({ ...base, seller: paid, at })).toEqual(ORDERS_UNLOCKED);
  });

  it("exempts active Basic like Pro, and an ended Basic is back on the grace rule (Basic plan)", () => {
    const at = new Date(SIGNUP_MS + 40 * DAY);
    const basic = { ...free, plan: "basic", planExpiresAt: iso(SIGNUP_MS + 60 * DAY) };
    expect(orderLockState({ ...base, seller: basic, at })).toEqual(ORDERS_UNLOCKED);
    expect(isActivated({ ...base, seller: basic, at })).toBe(true);
    const ended = { ...basic, planExpiresAt: iso(SIGNUP_MS + 5 * DAY) };
    expect(isActivated({ ...base, seller: ended, at })).toBe(false);
  });

  it("an ended Pro with no top-up is back on the grace rule", () => {
    const ended = { ...free, plan: "pro", planExpiresAt: iso(SIGNUP_MS + DAY) };
    const lock = orderLockState({ ...base, seller: ended, at: new Date(SIGNUP_MS + 20 * DAY) });
    expect(lock.activated).toBe(false);
    expect(lock.ordersLocked).toBe(false);
  });

  it("doesn't lock when the seller row is missing", () => {
    expect(orderLockState({ ...base, seller: null })).toEqual(ORDERS_UNLOCKED);
  });

  it("never hides orders from a seller who isn't activated, during the trial or after it (owner, 2026-12-01)", () => {
    for (const createdAt of [SIGNUP, SHORT_GRACE_FROM, NEW_GRACE_FROM]) {
      const seller = { ...free, createdAt };
      const start = Date.parse(createdAt);
      const orders = [order("a", start + 1), order("b", start + 2)];
      const during = orderLockState({ ...base, seller, firstOrders: orders, at: new Date(start + 2 * DAY) });
      const after = orderLockState({ ...base, seller, firstOrders: orders, at: new Date(start + 30 * DAY) });
      expect(during).toMatchObject({ activated: false, ordersLocked: false, storeOffline: false });
      // The trial's other rules are unchanged: every store goes offline once the days end.
      expect(after).toMatchObject({ activated: false, ordersLocked: false, storeOffline: true });
      expect(trialDaysOver(after, new Date(start + 30 * DAY))).toBe(true);
    }
  });
});

describe("the 3-day window (every cohort since 2026-12-22, owner)", () => {
  it("is 3 days whatever the sign-up date, and the three names stay exported", () => {
    expect([ORDER_GRACE_DAYS, ORDER_GRACE_DAYS_SHORT, ORDER_GRACE_DAYS_NEW]).toEqual([3, 3, 3]);
    for (const createdAt of ["2026-10-01T00:00:00Z", SIGNUP, SHORT_GRACE_FROM, NEW_GRACE_FROM, null, "not a date"]) {
      expect(orderGraceDays(createdAt)).toBe(3);
    }
  });

  it("stays open through day 3", () => {
    const now = new Date(SIGNUP_MS + 3 * DAY - 1);
    const lock = orderLockState({ ...base, at: now });
    expect(lock.ordersLocked).toBe(false);
    expect(lock.grace?.endedBy).toBeNull();
    expect(graceDaysLeft(lock.grace!, now)).toBe(1);
    expect(graceDaysLeft(lock.grace!, new Date(SIGNUP_MS + DAY))).toBe(2);
  });

  it("closes after 3 days with no orders, and says why", () => {
    const now = new Date(SIGNUP_MS + 3 * DAY);
    const lock = orderLockState({ ...base, at: now });
    expect(lock).toMatchObject({ activated: false, ordersLocked: false, firstOrderId: null, storeOffline: true });
    expect(lock.grace).toMatchObject({ endedBy: "days", firstOrderReceived: false });
    expect(graceDaysLeft(lock.grace!, now)).toBe(0);
    expect(storeMayBeBillingOffline(SIGNUP, new Date(SIGNUP_MS + 3 * DAY - 1))).toBe(false);
    expect(storeMayBeBillingOffline(SIGNUP, now)).toBe(true);
  });

  it("the first order inside the window keeps it open", () => {
    const lock = orderLockState({ ...base, firstOrders: [order("first", SIGNUP_MS + DAY / 2)] });
    expect(lock.ordersLocked).toBe(false);
    expect(lock.firstOrderId).toBeNull();
    expect(lock.grace).toMatchObject({ firstOrderReceived: true, endedBy: null, endsAt: iso(SIGNUP_MS + 3 * DAY) });
  });

  it("the second order closes the window at once, but the store stays online until the days end", () => {
    const second = SIGNUP_MS + DAY;
    const firstOrders = [order("first", SIGNUP_MS + DAY / 2), order("second", second)];
    const now = new Date(SIGNUP_MS + 2 * DAY);
    const lock = orderLockState({ ...base, firstOrders, at: now });
    expect(lock).toMatchObject({ activated: false, ordersLocked: false, firstOrderId: null, storeOffline: false });
    expect(lock.grace).toEqual({ endsAt: iso(second), firstOrderReceived: true, endedBy: "second_order", offlineAt: iso(SIGNUP_MS + 3 * DAY) });
    expect(daysUntilOffline(lock.grace!, now)).toBe(1);
    expect(trialDaysOver(lock, now)).toBe(false);
    expect(orderLockState({ ...base, firstOrders, at: new Date(SIGNUP_MS + 3 * DAY) }).storeOffline).toBe(true);
  });

  it("after the days, orders are still not hidden", () => {
    const lock = orderLockState({ ...base, at: new Date(SIGNUP_MS + 30 * DAY), firstOrders: [order("first", SIGNUP_MS + 20 * DAY)] });
    expect(lock).toMatchObject({ ordersLocked: false, firstOrderId: null });
    expect(lock.grace?.endedBy).toBe("days");
  });

  it("a manual top-up in review keeps the stores online, but AI stays stopped", () => {
    const now = new Date(SIGNUP_MS + 20 * DAY);
    const lock = orderLockState({ ...base, hasPendingManualTopUp: true, at: now });
    expect(lock).toMatchObject({ ordersLocked: false, pendingReview: true, storeOffline: false });
    expect(trialDaysOver(lock, now)).toBe(true);
    // Rejected: offline again.
    expect(orderLockState({ ...base, hasPendingManualTopUp: false, at: now }).storeOffline).toBe(true);
    // In review during the trial changes nothing.
    expect(orderLockState({ ...base, hasPendingManualTopUp: true, at: new Date(SIGNUP_MS + DAY) }).storeOffline).toBe(false);
  });

  it("activation brings the store back online", () => {
    const late = new Date(SIGNUP_MS + 20 * DAY);
    expect(orderLockState({ ...base, at: late, hasTopUp: true })).toEqual(ORDERS_UNLOCKED);
    expect(orderLockState({ ...base, at: late, hasHadPositiveBalance: true }).storeOffline).toBe(false);
    expect(orderLockState({ ...base, at: late, seller: { ...free, plan: "pro" } }).storeOffline).toBe(false);
  });

  it("nothing applies while billing is off", () => {
    const late = new Date(SIGNUP_MS + 40 * DAY);
    const lock = orderLockState({ ...base, billingLive: false, at: late });
    expect(lock).toEqual(ORDERS_UNLOCKED);
    expect(trialDaysOver(lock, late)).toBe(false);
  });
});

describe("the window's start", () => {
  it("is sign-up, but never before 2026-11-09 00:00 Cairo", () => {
    expect(orderGraceStart("2026-10-01T00:00:00Z").getTime()).toBe(FLOOR);
    expect(orderGraceStart(null).getTime()).toBe(FLOOR);
    expect(orderGraceStart(SIGNUP).getTime()).toBe(SIGNUP_MS);
  });

  it("a seller from before the floor counts 3 days from the floor, and older orders don't count", () => {
    const old = { ...free, createdAt: "2026-10-01T00:00:00Z" };
    const lock = orderLockState({
      ...base,
      seller: old,
      at: new Date(FLOOR + 3 * DAY - 1),
      firstOrders: [order("old-1", FLOOR - 5 * DAY), order("old-2", FLOOR - 4 * DAY)],
    });
    expect(lock).toMatchObject({ ordersLocked: false, firstOrderId: null });
    expect(lock.grace).toMatchObject({ endsAt: iso(FLOOR + 3 * DAY), endedBy: null, firstOrderReceived: false });
    expect(orderLockState({ ...base, seller: old, at: new Date(FLOOR + 3 * DAY) }).grace?.endedBy).toBe("days");
  });
});
