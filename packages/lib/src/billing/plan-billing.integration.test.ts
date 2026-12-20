import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Growth and yearly plans, scheduled downgrades (Growth plan design, "Plan
 * change charging"). Uses its own throwaway seller on a USD wallet. The real
 * usd_live switch is never touched: only getBillingState is mocked to answer
 * "live". Runs only when TEST_DATABASE_URL is set; never point it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

vi.mock("./billing.server", async (original) => {
  const actual = await original<typeof import("./billing.server")>();
  return { ...actual, getBillingState: async () => ({ ...(await actual.getBillingState()), usdLive: true }) };
});

const DAY = 86_400_000;

describe.skipIf(!TEST_DATABASE_URL)("plan billing (integration)", { timeout: 120_000 }, () => {
  const sellerId = randomUUID();

  const load = async () => ({
    ...(await import("@workspace/db")),
    ...(await import("./plan-billing.server")),
  });

  const setBalance = async (usd: string) => {
    const { db, sellerWallet, eq } = await load();
    await db.update(sellerWallet).set({ balance: usd }).where(eq(sellerWallet.sellerId, sellerId));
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
    await db.insert(sellerWallet).values({ sellerId: id, balance: "0", currency: "USD" }).onConflictDoUpdate({ target: sellerWallet.sellerId, set: { currency: "USD", balance: "0" } });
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

  it("charges Growth monthly 1000 cents once", async () => {
    const { startPaidPlan } = await load();
    await setBalance("50.00");
    expect(await startPaidPlan(sellerId, sellerId, "growth", "monthly")).toEqual({ success: true });
    expect(await balance()).toBe(40);
    expect(await startPaidPlan(sellerId, sellerId, "growth", "monthly")).toEqual({ success: false, error: "already_on_plan" });
    expect(await balance()).toBe(40);
    const row = await seller();
    expect(row).toMatchObject({ plan: "growth", planInterval: "monthly", planNext: null });
    expect((await planCharges()).at(-1)).toMatchObject({ amount: -10, plan: "growth", interval: "monthly" });
  });

  it("upgrades Growth to Pro with the full 2900 now and a new period, no credit", async () => {
    const { startPaidPlan } = await load();
    await setBalance("50.00");
    await startPaidPlan(sellerId, sellerId, "growth", "monthly");
    const before = Date.now();
    expect(await startPaidPlan(sellerId, sellerId, "pro", "monthly")).toEqual({ success: true });
    expect(await balance()).toBe(11);
    const row = await seller();
    expect(row.plan).toBe("pro");
    expect(new Date(row.planStartedAt!).getTime()).toBeGreaterThanOrEqual(before - 1000);
  });

  it("renewing twice in a row charges once", async () => {
    const { renewOnePlan } = await load();
    await setBalance("100.00");
    await setPlan({ plan: "growth", planInterval: "monthly", planExpiresAt: new Date(Date.now() - 3_600_000).toISOString() });
    const [a, b] = await Promise.all([renewOnePlan(sellerId), renewOnePlan(sellerId)]);
    expect([a, b].sort()).toEqual(["renewed", "skipped"]);
    expect(await renewOnePlan(sellerId)).toBe("skipped");
    expect(await balance()).toBe(90);
  });

  it("renews a yearly Pro for 29000 cents and one more year", async () => {
    const { renewOnePlan } = await load();
    await setBalance("300.00");
    const end = new Date(Date.now() - 3_600_000);
    await setPlan({ plan: "pro", planInterval: "yearly", planExpiresAt: end.toISOString() });
    expect(await renewOnePlan(sellerId)).toBe("renewed");
    expect(await balance()).toBe(10);
    const next = new Date((await seller()).planExpiresAt!);
    expect(next.getUTCFullYear()).toBe(end.getUTCFullYear() + 1);
    expect(next.getUTCMonth()).toBe(end.getUTCMonth());
  });

  it("scheduleDowngrade Pro to Growth keeps Pro until expiry, then renews as Growth at 1000", async () => {
    const { startPaidPlan, scheduleDowngrade, renewOnePlan } = await load();
    await setBalance("50.00");
    await startPaidPlan(sellerId, sellerId, "pro", "monthly");
    expect(await scheduleDowngrade(sellerId, { plan: "growth" })).toEqual({ success: true });
    expect(await seller()).toMatchObject({ plan: "pro", planNext: "growth", planNextInterval: "monthly" });
    expect(await renewOnePlan(sellerId)).toBe("skipped");

    await setPlan({ planExpiresAt: new Date(Date.now() - 1000).toISOString() });
    expect(await renewOnePlan(sellerId)).toBe("renewed");
    expect(await seller()).toMatchObject({ plan: "growth", planInterval: "monthly", planNext: null });
    expect(await balance()).toBe(11);
  });

  it("upgrading back before expiry clears planNext, with no double charge", async () => {
    const { startPaidPlan, scheduleDowngrade } = await load();
    await setBalance("100.00");
    await startPaidPlan(sellerId, sellerId, "growth", "monthly");
    await scheduleDowngrade(sellerId, { plan: "free" });
    expect(await seller()).toMatchObject({ planNext: "free", planCancelAtPeriodEnd: true });
    expect(await startPaidPlan(sellerId, sellerId, "pro", "monthly")).toEqual({ success: true });
    expect(await seller()).toMatchObject({ plan: "pro", planNext: null, planNextInterval: null, planCancelAtPeriodEnd: false });
    expect(await balance()).toBe(61);
  });

  it("keeping Pro after scheduling Growth clears planNext and charges nothing", async () => {
    const { startPaidPlan, scheduleDowngrade } = await load();
    await setBalance("50.00");
    await startPaidPlan(sellerId, sellerId, "pro", "monthly");
    const expires = (await seller()).planExpiresAt;
    const charges = (await planCharges()).length;
    await scheduleDowngrade(sellerId, { plan: "growth" });
    expect(await startPaidPlan(sellerId, sellerId, "pro", "monthly")).toEqual({ success: true });
    expect(await seller()).toMatchObject({ plan: "pro", planNext: null, planNextInterval: null, planCancelAtPeriodEnd: false, planExpiresAt: expires });
    expect(await balance()).toBe(21);
    expect((await planCharges()).length).toBe(charges);
    expect(await startPaidPlan(sellerId, sellerId, "pro", "monthly")).toEqual({ success: false, error: "already_on_plan" });
  });

  it("refuses Growth yearly to Pro monthly as an immediate upgrade", async () => {
    const { startPaidPlan } = await load();
    await setBalance("150.00");
    await startPaidPlan(sellerId, sellerId, "growth", "yearly");
    expect(await startPaidPlan(sellerId, sellerId, "pro", "monthly")).toEqual({ success: false, error: "not_upgrade" });
    expect(await balance()).toBe(50);
  });

  it("insufficient balance returns insufficient_balance and changes nothing", async () => {
    const { startPaidPlan } = await load();
    await setBalance("5.00");
    expect(await startPaidPlan(sellerId, sellerId, "growth", "monthly")).toEqual({ success: false, error: "insufficient_balance" });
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
      await setPlan({ plan: "growth", planInterval: "monthly", planExpiresAt: new Date(Date.now() - 3_600_000).toISOString() });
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
