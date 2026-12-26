import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createAuthUsers } from "../../../db/src/testing/auth-users";

/**
 * Paying for a plan on the payment page (ROADMAP.md F-161): the signed event credits
 * the wallet and starts the plan in one transaction. Only Kashier's HTTP call and the
 * billing switch are mocked. Runs only when TEST_DATABASE_URL is set.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

vi.mock("../billing/billing.server", async (original) => {
  const actual = await original<typeof import("../billing/billing.server")>();
  return { ...actual, getBillingState: async () => ({ ...(await actual.getBillingState()), billingLive: true }) };
});
const createKashierSession = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => ({ sessionId: "sess", sessionUrl: "https://pay.test/s" })));
vi.mock("../kashier", async (original) => ({
  ...(await original<typeof import("../kashier")>()),
  getKashierConfig: () => ({}),
  createKashierSession,
}));

describe.skipIf(!TEST_DATABASE_URL)("plan checkout (integration)", { timeout: 120_000 }, () => {
  const sellerId = randomUUID();
  const load = async () => ({
    ...(await import("@workspace/db")),
    ...(await import("./top-up.server")),
    ...(await import("../billing/plan-billing.server")),
  });

  const checkout = async (plan: "basic" | "pro", interval: "monthly" | "yearly" = "monthly") => {
    const { startPlanCheckout } = await load();
    return startPlanCheckout({ sellerId, actorId: sellerId, plan, interval, returnUrl: "https://dash.test/wallet/top-up" });
  };
  const open = async (plan: "basic" | "pro", interval: "monthly" | "yearly" = "monthly") => {
    const result = await checkout(plan, interval);
    if (!result.success) throw new Error(result.error);
    return result.topUpId;
  };
  const pay = async (topUpId: string, amount: number, status = "SUCCESS") => {
    const { applyStoreTopUpWebhook } = await load();
    return applyStoreTopUpWebhook({ topUpId, status, amount, currency: "EGP", transactionId: `tx-${topUpId}` });
  };
  const topUp = async (id: string) => (await (await load()).getStoreTopUp(sellerId, id))!;
  const state = async () => {
    const { db, sellers, sellerWallet, eq } = await load();
    const [seller] = await db.select().from(sellers).where(eq(sellers.id, sellerId));
    const [wallet] = await db.select().from(sellerWallet).where(eq(sellerWallet.sellerId, sellerId));
    return { plan: seller!.plan, interval: seller!.planInterval, cancel: seller!.planCancelAtPeriodEnd, balance: Number(wallet!.balance) };
  };
  const setWallet = async (values: { balance?: string; status?: "active" | "frozen" }) => {
    const { db, sellerWallet, eq } = await load();
    await db.update(sellerWallet).set(values).where(eq(sellerWallet.sellerId, sellerId));
  };

  beforeAll(async () => {
    delete process.env.TOP_UP_PROVIDER;
    const { db, users, sellers, sellerWallet } = await load();
    const slug = `pc-${sellerId.slice(0, 8)}`;
    await createAuthUsers(sellerId);
    await db.insert(users).values({ id: sellerId, isGuest: false, role: "seller" }).onConflictDoNothing();
    await db.insert(sellers).values({ id: sellerId, businessName: slug, displayName: slug, slug, subdomain: slug, supportEmail: "pc@example.com", status: "approved" });
    await db.insert(sellerWallet).values({ sellerId, balance: "0", currency: "EGP" }).onConflictDoNothing();
  });
  afterAll(async () => {
    const { db, sql } = await load();
    await db.execute(sql`DELETE FROM seller_subdomain_redirects WHERE seller_id = ${sellerId}`);
    await db.execute(sql`DELETE FROM users WHERE id = ${sellerId}`);
  });
  beforeEach(async () => {
    await (await load()).endProPlan(sellerId);
    await setWallet({ balance: "0", status: "active" });
    createKashierSession.mockClear();
  });

  it("asks for the server's price, and starts the plan once however often the event repeats", async () => {
    const id = await open("basic");
    expect(createKashierSession.mock.calls[0]![1]).toMatchObject({ amount: "499.00", description: "Tallaby Basic plan" });
    expect((await state()).plan).toBe("free");
    const outcomes = await Promise.all([pay(id, 499), pay(id, 499), pay(id, 499)]);
    expect(outcomes.sort()).toEqual(["credited", "duplicate", "duplicate"]);
    expect(await state()).toMatchObject({ plan: "basic", interval: "monthly", balance: 0 });
    expect((await topUp(id)).plan).toEqual({ plan: "basic", interval: "monthly", result: "started" });
  });

  it("leaves a balance alone, and adds a debt to the price", async () => {
    await setWallet({ balance: "300" });
    const id = await open("basic", "yearly");
    expect((await topUp(id)).amount).toBe("4990.00");
    await pay(id, 4990);
    expect(await state()).toMatchObject({ plan: "basic", interval: "yearly", balance: 300 });

    await (await load()).endProPlan(sellerId);
    await setWallet({ balance: "-50" });
    const owed = await open("pro");
    expect((await topUp(owed)).amount).toBe("1549.00");
    await pay(owed, 1549);
    expect(await state()).toMatchObject({ plan: "pro", balance: 0 });
  });

  it("starts the plan when order fees took the wallet below zero during the payment", async () => {
    const id = await open("basic");
    await setWallet({ balance: "-6" });
    await pay(id, 499);
    expect(await state()).toMatchObject({ plan: "basic", balance: -6 });
  });

  it("keeps the money in the wallet when the same plan was already paid in another tab", async () => {
    const [first, second] = [await open("basic"), await open("basic")];
    await pay(first, 499);
    expect(await pay(second, 499)).toBe("credited");
    expect(await state()).toMatchObject({ plan: "basic", balance: 499 });
    expect((await topUp(second)).plan?.result).toBe("already_on_plan");
  });

  it("does not undo a scheduled cancel with an old payment page", async () => {
    const [first, second] = [await open("basic"), await open("basic")];
    await pay(first, 499);
    await (await load()).scheduleDowngrade(sellerId, { plan: "free" });
    await pay(second, 499);
    expect(await state()).toMatchObject({ plan: "basic", cancel: true, balance: 499 });
  });

  it("starts nothing on a declined payment or a wrong amount", async () => {
    const declined = await open("basic");
    expect(await pay(declined, 499, "FAILURE")).toBe("failed");
    const wrong = await open("pro");
    expect(await pay(wrong, 499)).toBe("failed");
    expect(await state()).toMatchObject({ plan: "free", balance: 0 });
  });

  it("refuses a move down, the current plan and a frozen wallet before any payment page", async () => {
    await pay(await open("pro"), 1499);
    expect(await checkout("basic")).toEqual({ success: false, error: "not_upgrade" });
    expect(await checkout("pro")).toEqual({ success: false, error: "already_on_plan" });
    await (await load()).endProPlan(sellerId);
    await setWallet({ status: "frozen" });
    expect(await checkout("basic")).toEqual({ success: false, error: "wallet_inactive" });
  });

  it("a plain top-up still only fills the wallet", async () => {
    const { startStoreTopUp } = await load();
    const result = await startStoreTopUp({ sellerId, actorId: sellerId, amount: "499", returnUrl: "https://dash.test/wallet/top-up" });
    if (!result.success) throw new Error(result.error);
    await pay(result.topUpId, 499);
    expect(await state()).toMatchObject({ plan: "free", balance: 499 });
    expect((await topUp(result.topUpId)).plan).toBeNull();
  });
});
