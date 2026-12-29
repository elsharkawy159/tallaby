import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Basic and yearly plans, scheduled downgrades (Basic plan design, "Plan
 * change charging"). Uses its own throwaway seller on an EGP wallet (EGP only since
 * 0217: Basic EGP 499 and Pro EGP 1,199 a month, a year is 10 months). The real
 * billing_live switch is never touched: only getBillingState is mocked to answer
 * "live". Runs only when TEST_DATABASE_URL is set; never point it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

vi.mock("./billing.server", async (original) => {
  const actual = await original<typeof import("./billing.server")>();
  return { ...actual, getBillingState: async () => ({ ...(await actual.getBillingState()), billingLive: true }) };
});

const DAY = 86_400_000;

describe.skipIf(!TEST_DATABASE_URL)("plan billing (integration)", { timeout: 120_000 }, () => {
  const sellerId = randomUUID();

  const load = async () => ({
    ...(await import("@workspace/db")),
    ...(await import("./plan-billing.server")),
  });

  const setBalance = async (egp: string) => {
    const { db, sellerWallet, eq } = await load();
    await db.update(sellerWallet).set({ balance: egp }).where(eq(sellerWallet.sellerId, sellerId));
  };
  const balance = async () => {
    const { db, sellerWallet, eq } = await load();
    const [row] = await db.select({ b: sellerWallet.balance }).from(sellerWallet).where(eq(sellerWallet.sellerId, sellerId));
    return Number(row!.b);
  };
  const seller = async () => {
    const { db, sellers, eq } = await load();
    const [row] = await db.select().from(sellers).where(eq(sellers.id, sellerId));
    return row!;
  };
  const setPlan = async (values: Record<string, unknown>) => {
    const { db, sellers, eq } = await load();
    await db.update(sellers).set(values).where(eq(sellers.id, sellerId));
  };
  const planCharges = async () => {
    const { db, walletTransactions, and, eq } = await load();
    const rows = await db
      .select({ amount: walletTransactions.amount, metadata: walletTransactions.metadata })
      .from(walletTransactions)
      .where(and(eq(walletTransactions.sellerId, sellerId), eq(walletTransactions.referenceType, "plan")))
      .orderBy(walletTransactions.createdAt);
    return rows.map((r) => ({ amount: Number(r.amount), ...(r.metadata as Record<string, unknown>) }));
  };

  const createSeller = async (id: string) => {
    const { db, sql, sellerWallet } = await load();
    const email = `qa-${id.slice(0, 8)}@example.test`;
    await db.execute(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${id}, ${email}, 'authenticated', 'authenticated')`);
    await db.execute(sql`INSERT INTO users (id, email, is_guest) VALUES (${id}, ${email}, false) ON CONFLICT DO NOTHING`);
    await db.execute(sql`
      INSERT INTO sellers (id, business_name, display_name, slug, support_email, status)
      SELECT ${id}, 'QA plans', 'QA plans', ${`qa-${id.slice(0, 8)}`}, ${email}, 'approved'
      FROM sellers LIMIT 1`);
    await db.insert(sellerWallet).values({ sellerId: id, balance: "0", currency: "EGP" }).onConflictDoUpdate({ target: sellerWallet.sellerId, set: { currency: "EGP", balance: "0" } });
  };

  beforeAll(() => createSeller(sellerId), 120_000);
  afterAll(async () => {
    const { db, sql } = await load();
    await db.execute(sql`DELETE FROM auth.users WHERE id = ${sellerId}`);
  }, 120_000);

  beforeEach(async () => {
    const { endProPlan } = await load();
    await endProPlan(sellerId);
  });

  it("charges Basic monthly EGP 499 once", async () => {
    const { startPaidPlan } = await load();
    await setBalance("1000.00");
    expect(await startPaidPlan(sellerId, sellerId, "basic", "monthly")).toEqual({ success: true });
    expect(await balance()).toBe(501);
    expect(await startPaidPlan(sellerId, sellerId, "basic", "monthly")).toEqual({ success: false, error: "already_on_plan" });
    expect(await balance()).toBe(501);
    const row = await seller();
    expect(row).toMatchObject({ plan: "basic", planInterval: "monthly", planNext: null });
    expect((await planCharges()).at(-1)).toMatchObject({ amount: -499, plan: "basic", interval: "monthly" });
  });

  it("upgrades Basic to Pro with the full EGP 1,199 now and a new period, no credit", async () => {
    const { startPaidPlan } = await load();
    await setBalance("3000.00");
    await startPaidPlan(sellerId, sellerId, "basic", "monthly");
    const before = Date.now();
    expect(await startPaidPlan(sellerId, sellerId, "pro", "monthly")).toEqual({ success: true });
    expect(await balance()).toBe(1302);
    const row = await seller();
    expect(row.plan).toBe("pro");
    expect(new Date(row.planStartedAt!).getTime()).toBeGreaterThanOrEqual(before - 1000);
  });

  it("renewing twice in a row charges once", async () => {
    const { renewOnePlan } = await load();
    await setBalance("1000.00");
    await setPlan({ plan: "basic", planInterval: "monthly", planExpiresAt: new Date(Date.now() - 3_600_000).toISOString() });
    const [a, b] = await Promise.all([renewOnePlan(sellerId), renewOnePlan(sellerId)]);
    expect([a, b].sort()).toEqual(["renewed", "skipped"]);
    expect(await renewOnePlan(sellerId)).toBe("skipped");
    expect(await balance()).toBe(501);
  });

  it("renews a yearly Pro for EGP 11,990 and one more year", async () => {
    const { renewOnePlan } = await load();
    await setBalance("20000.00");
    const end = new Date(Date.now() - 3_600_000);
    await setPlan({ plan: "pro", planInterval: "yearly", planExpiresAt: end.toISOString() });
    expect(await renewOnePlan(sellerId)).toBe("renewed");
    expect(await balance()).toBe(8010);
    const next = new Date((await seller()).planExpiresAt!);
    expect(next.getUTCFullYear()).toBe(end.getUTCFullYear() + 1);
    expect(next.getUTCMonth()).toBe(end.getUTCMonth());
  });

  it("scheduleDowngrade Pro to Basic keeps Pro until expiry, then renews as Basic at EGP 499", async () => {
    const { startPaidPlan, scheduleDowngrade, renewOnePlan } = await load();
    await setBalance("3000.00");
    await startPaidPlan(sellerId, sellerId, "pro", "monthly");
    expect(await scheduleDowngrade(sellerId, { plan: "basic" })).toEqual({ success: true });
    expect(await seller()).toMatchObject({ plan: "pro", planNext: "basic", planNextInterval: "monthly" });
    expect(await renewOnePlan(sellerId)).toBe("skipped");

    await setPlan({ planExpiresAt: new Date(Date.now() - 1000).toISOString() });
    expect(await renewOnePlan(sellerId)).toBe("renewed");
    expect(await seller()).toMatchObject({ plan: "basic", planInterval: "monthly", planNext: null });
    expect(await balance()).toBe(1302);
  });

  it("upgrading back before expiry clears planNext, with no double charge", async () => {
    const { startPaidPlan, scheduleDowngrade } = await load();
    await setBalance("5000.00");
    await startPaidPlan(sellerId, sellerId, "basic", "monthly");
    await scheduleDowngrade(sellerId, { plan: "free" });
    expect(await seller()).toMatchObject({ planNext: "free", planCancelAtPeriodEnd: true });
    expect(await startPaidPlan(sellerId, sellerId, "pro", "monthly")).toEqual({ success: true });
    expect(await seller()).toMatchObject({ plan: "pro", planNext: null, planNextInterval: null, planCancelAtPeriodEnd: false });
    expect(await balance()).toBe(3302);
  });

  it("keeping Pro after scheduling Basic clears planNext and charges nothing", async () => {
    const { startPaidPlan, scheduleDowngrade } = await load();
    await setBalance("3000.00");
    await startPaidPlan(sellerId, sellerId, "pro", "monthly");
    const expires = (await seller()).planExpiresAt;
    const charges = (await planCharges()).length;
    await scheduleDowngrade(sellerId, { plan: "basic" });
    expect(await startPaidPlan(sellerId, sellerId, "pro", "monthly")).toEqual({ success: true });
    expect(await seller()).toMatchObject({ plan: "pro", planNext: null, planNextInterval: null, planCancelAtPeriodEnd: false, planExpiresAt: expires });
    expect(await balance()).toBe(1801);
    expect((await planCharges()).length).toBe(charges);
    expect(await startPaidPlan(sellerId, sellerId, "pro", "monthly")).toEqual({ success: false, error: "already_on_plan" });
  });

  it("refuses Basic yearly to Pro monthly as an immediate upgrade", async () => {
    const { startPaidPlan } = await load();
    await setBalance("6000.00");
    await startPaidPlan(sellerId, sellerId, "basic", "yearly");
    expect(await startPaidPlan(sellerId, sellerId, "pro", "monthly")).toEqual({ success: false, error: "not_upgrade" });
    expect(await balance()).toBe(1010);
  });

  it("Renew now adds the period after the current end, once for the end the seller saw", async () => {
    const { startPaidPlan, renewPlanNow } = await load();
    await setBalance("5000.00");
    expect(await startPaidPlan(sellerId, sellerId, "basic", "monthly")).toEqual({ success: true });
    const before = await seller();
    const end = new Date(before.planExpiresAt!);
    await setPlan({ planCancelAtPeriodEnd: true, planNext: "free" });

    const results = await Promise.all([1, 2].map(() => renewPlanNow(sellerId, sellerId, "quarterly", end)));
    expect(results).toContainEqual({ success: true });
    expect(results).toContainEqual({ success: false, error: "period_changed" });

    const after = await seller();
    const expected = new Date(end);
    expected.setUTCMonth(expected.getUTCMonth() + 3);
    expect(Math.abs(new Date(after.planExpiresAt!).getTime() - expected.getTime())).toBeLessThan(4 * DAY);
    expect(after).toMatchObject({ plan: "basic", planInterval: "quarterly", planStartedAt: before.planStartedAt, planCancelAtPeriodEnd: false, planNext: null });
    expect((await planCharges()).slice(-2).map((c) => c.amount)).toEqual([-499, -1497]);
    expect(await balance()).toBe(3004);
  });

  it("Renew now the wallet can't pay changes nothing", async () => {
    const { startPaidPlan, renewPlanNow } = await load();
    await setBalance("499.00");
    await startPaidPlan(sellerId, sellerId, "basic", "monthly");
    const { planExpiresAt } = await seller();
    expect(await renewPlanNow(sellerId, sellerId, "monthly", new Date(planExpiresAt!))).toEqual({ success: false, error: "insufficient_balance" });
    expect((await seller()).planExpiresAt).toBe(planExpiresAt);
  });

  it("renews a half-yearly Pro by the job for EGP 5,995 and six more months", async () => {
    const { renewOnePlan } = await load();
    await setBalance("6000.00");
    await setPlan({ plan: "pro", planInterval: "half_yearly", planExpiresAt: "2026-12-01T09:00:00.000Z" });
    expect(await renewOnePlan(sellerId, new Date("2026-12-01T10:00:00.000Z"))).toBe("renewed");
    expect(new Date((await seller()).planExpiresAt!).toISOString()).toBe("2027-06-01T09:00:00.000Z");
    expect(await balance()).toBe(5);
  });

  it("insufficient balance returns insufficient_balance and changes nothing", async () => {
    const { startPaidPlan } = await load();
    await setBalance("5.00");
    expect(await startPaidPlan(sellerId, sellerId, "basic", "monthly")).toEqual({ success: false, error: "insufficient_balance" });
    expect(await balance()).toBe(5);
    expect(await seller()).toMatchObject({ plan: "free", planExpiresAt: null });
  });

  it("a renewal the wallet can't pay enters grace, then ends on Free", async () => {
    const { renewOnePlan } = await load();
    await setBalance("1.00");
    await setPlan({ plan: "pro", planInterval: "yearly", planExpiresAt: new Date(Date.now() - 3_600_000).toISOString() });
    const before = Date.now();
    expect(await renewOnePlan(sellerId)).toBe("grace");
    const grace = new Date((await seller()).planGraceUntil!).getTime();
    expect(grace - before).toBeGreaterThanOrEqual(3 * DAY - 5000);
    expect(grace - before).toBeLessThanOrEqual(3 * DAY + 5000);
    expect(await renewOnePlan(sellerId)).toBe("grace");

    await setPlan({ planGraceUntil: new Date(Date.now() - 1000).toISOString() });
    expect(await renewOnePlan(sellerId)).toBe("ended");
    expect(await seller()).toMatchObject({ plan: "free", planInterval: "monthly", planNext: null });
    expect(await balance()).toBe(1);
  });

  it("a renewal with a frozen wallet enters grace too, then ends on Free (never fails every day)", async () => {
    const { renewOnePlan, db, sellerWallet, eq } = await load();
    await setBalance("100.00");
    await db.update(sellerWallet).set({ status: "frozen" }).where(eq(sellerWallet.sellerId, sellerId));
    try {
      await setPlan({ plan: "basic", planInterval: "monthly", planExpiresAt: new Date(Date.now() - 3_600_000).toISOString() });
      expect(await renewOnePlan(sellerId)).toBe("grace");
      expect((await seller()).planGraceUntil).not.toBeNull();
      await setPlan({ planGraceUntil: new Date(Date.now() - 1000).toISOString() });
      expect(await renewOnePlan(sellerId)).toBe("ended");
      expect(await seller()).toMatchObject({ plan: "free" });
      expect(await balance()).toBe(100);
    } finally {
      await db.update(sellerWallet).set({ status: "active" }).where(eq(sellerWallet.sellerId, sellerId));
    }
  });
});
