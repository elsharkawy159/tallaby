import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Pro renewal and AI credits against staging (ROADMAP.md F-55d, F-57). Uses its
 * own throwaway seller on an EGP wallet (0217); billing_live itself stays off, so only the
 * entry points that don't read the switch run here. Runs only when
 * TEST_DATABASE_URL is set; never point it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

// The real switch stays off; this flag makes only getBillingState answer "live", for the lock tests.
// `fail` makes the state read throw, so getOrderLock fails open.
const billing = vi.hoisted(() => ({ billingLive: false, fail: false }));
vi.mock("./billing.server", async (original) => {
  const actual = await original<typeof import("./billing.server")>();
  return {
    ...actual,
    getBillingState: async () => {
      if (billing.fail) throw new Error("boom");
      return { ...(await actual.getBillingState()), billingLive: billing.billingLive };
    },
  };
});

describe.skipIf(!TEST_DATABASE_URL)("plans and credits (integration)", { timeout: 120_000 }, () => {
  const sellerId = randomUUID();

  const load = async () => ({
    ...(await import("@workspace/db")),
    ...(await import("./plan-billing.server")),
    ...(await import("./ai-credits.server")),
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
  const plan = async () => {
    const { db, sellers, eq } = await load();
    const [row] = await db.select().from(sellers).where(eq(sellers.id, sellerId));
    return row!;
  };
  const setPro = async (expires: string, extra: Record<string, unknown> = {}) => {
    const { db, sellers, eq } = await load();
    await db.update(sellers).set({ plan: "pro", planExpiresAt: expires, planGraceUntil: null, planCancelAtPeriodEnd: false, planAdminGranted: false, ...extra }).where(eq(sellers.id, sellerId));
  };

  const made: string[] = [];
  const createSeller = async (id: string) => {
    const { db, sql, sellerWallet } = await load();
    const email = `qa-${id.slice(0, 8)}@example.test`;
    made.push(id);
    // users.id points at auth.users, whose delete cascades everything this test creates (0134).
    await db.execute(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${id}, ${email}, 'authenticated', 'authenticated')`);
    await db.execute(sql`INSERT INTO users (id, email, is_guest) VALUES (${id}, ${email}, false) ON CONFLICT DO NOTHING`);
    // Copied from an existing seller, so the fixture keeps up with required columns.
    await db.execute(sql`
      INSERT INTO sellers (id, business_name, display_name, slug, support_email, status)
      SELECT ${id}, 'QA credits', 'QA credits', ${`qa-${id.slice(0, 8)}`}, ${email}, 'approved'
      FROM sellers LIMIT 1`);
    await db.insert(sellerWallet).values({ sellerId: id, balance: "0", currency: "EGP" }).onConflictDoUpdate({ target: sellerWallet.sellerId, set: { currency: "EGP", balance: "0" } });
  };

  beforeAll(() => createSeller(sellerId), 120_000);

  afterAll(async () => {
    const { db, sql } = await load();
    for (const id of made) await db.execute(sql`DELETE FROM auth.users WHERE id = ${id}`);
  }, 120_000);

  it("renews from the wallet, once per period", async () => {
    const { renewOnePlan } = await load();
    await setBalance("2000.00");
    const end = new Date(Date.now() - 3_600_000).toISOString();
    await setPro(end);
    expect(await renewOnePlan(sellerId)).toBe("renewed");
    expect(await balance()).toBe(501); // Pro is EGP 1,499 a month
    expect(new Date((await plan()).planExpiresAt!).getTime()).toBeGreaterThan(Date.now());
    expect(await renewOnePlan(sellerId)).toBe("skipped");
    expect(await balance()).toBe(501);
  });

  it("gives 3 days' grace, recovers when topped up, and ends after grace", async () => {
    const { renewOnePlan } = await load();
    await setBalance("1.00");
    const end = new Date(Date.now() - 3_600_000).toISOString();
    await setPro(end);
    expect(await renewOnePlan(sellerId)).toBe("grace");
    expect((await plan()).plan).toBe("pro");
    expect((await plan()).planGraceUntil).not.toBeNull();
    expect(await balance()).toBe(1);

    await setBalance("2000.00");
    expect(await renewOnePlan(sellerId)).toBe("renewed");
    expect((await plan()).planGraceUntil).toBeNull();
    expect(await balance()).toBe(501);

    await setBalance("1.00");
    await setPro(end, { planGraceUntil: new Date(Date.now() - 1000).toISOString() });
    expect(await renewOnePlan(sellerId)).toBe("ended");
    expect((await plan()).plan).toBe("free");
    expect(await balance()).toBe(1);
  });

  it("ends a cancelled plan and an admin grant without charging", async () => {
    const { renewOnePlan } = await load();
    await setBalance("100.00");
    const end = new Date(Date.now() - 1000).toISOString();
    await setPro(end, { planCancelAtPeriodEnd: true });
    expect(await renewOnePlan(sellerId)).toBe("ended");
    await setPro(end, { planAdminGranted: true });
    expect(await renewOnePlan(sellerId)).toBe("ended");
    expect(await balance()).toBe(100);
  });

  it("loads the weekly allowance, spends it first, and shares it across parallel calls", async () => {
    const { claimAiCredit, getAiCreditStatus, db, sellerAiCredits, eq } = await load();
    const status = await getAiCreditStatus(sellerId);
    expect(status).toMatchObject({ plan: "free", monthlyAllowance: 30, monthlyRemaining: 30, purchasedRemaining: 0 });
    await db.update(sellerAiCredits).set({ monthlyRemaining: 3, purchasedRemaining: 2 }).where(eq(sellerAiCredits.sellerId, sellerId));

    const claims = await Promise.all(Array.from({ length: 8 }, () => claimAiCredit(sellerId, "qa")));
    expect(claims.filter((c) => c.ok)).toHaveLength(5);
    expect(claims.filter((c) => !c.ok)).toHaveLength(3);
    const after = await getAiCreditStatus(sellerId);
    expect(after.total).toBe(0);
  });

  it("gives a credit back once", async () => {
    const { claimAiCredit, refundAiCredit, getAiCreditStatus, db, sellerAiCredits, eq } = await load();
    await db.update(sellerAiCredits).set({ monthlyRemaining: 1, purchasedRemaining: 0 }).where(eq(sellerAiCredits.sellerId, sellerId));
    const claim = await claimAiCredit(sellerId, "qa");
    expect(claim.ok).toBe(true);
    if (!claim.ok) return;
    await refundAiCredit(sellerId, claim.reference);
    await refundAiCredit(sellerId, claim.reference);
    expect((await getAiCreditStatus(sellerId)).monthlyRemaining).toBe(1);
  });

  describe("several credits in one claim (F-136)", () => {
    const setCredits = async (monthly: number, purchased: number) => {
      const { db, sellerAiCredits, eq } = await load();
      await db.update(sellerAiCredits).set({ monthlyRemaining: monthly, purchasedRemaining: purchased }).where(eq(sellerAiCredits.sellerId, sellerId));
    };
    const credits = async () => {
      const { db, sellerAiCredits, eq } = await load();
      const [row] = await db
        .select({ monthly: sellerAiCredits.monthlyRemaining, purchased: sellerAiCredits.purchasedRemaining })
        .from(sellerAiCredits)
        .where(eq(sellerAiCredits.sellerId, sellerId));
      return row!;
    };
    const ledgerOf = async (reference: string) => {
      const { db, aiCreditLedger, sql } = await load();
      return db
        .select({ kind: aiCreditLedger.kind, monthly: aiCreditLedger.monthlyDelta, purchased: aiCreditLedger.purchasedDelta, feature: aiCreditLedger.feature })
        .from(aiCreditLedger)
        .where(sql`${aiCreditLedger.sellerId} = ${sellerId} AND ${aiCreditLedger.reference} = ${reference}`)
        .orderBy(aiCreditLedger.createdAt);
    };

    it("takes monthly first, then bought, in one ledger row, and refunds both once", async () => {
      const { claimAiCredits, refundAiCredit, getAiCreditStatus } = await load();
      await getAiCreditStatus(sellerId);
      await setCredits(2, 5);
      const claim = await claimAiCredits(sellerId, "qa_multi", 3);
      expect(claim).toMatchObject({ ok: true, credits: 3 });
      if (!claim.ok) return;
      expect(await credits()).toEqual({ monthly: 0, purchased: 4 });
      expect(await ledgerOf(claim.reference)).toEqual([{ kind: "use", monthly: -2, purchased: -1, feature: "qa_multi" }]);

      await refundAiCredit(sellerId, claim.reference);
      await refundAiCredit(sellerId, claim.reference);
      expect(await credits()).toEqual({ monthly: 2, purchased: 5 });
      expect((await ledgerOf(claim.reference)).map((r) => r.kind)).toEqual(["use", "refund"]);
    });

    it("takes nothing when the total is short", async () => {
      const { claimAiCredits } = await load();
      await setCredits(2, 1);
      expect(await claimAiCredits(sellerId, "qa_multi", 4)).toEqual({ ok: false, error: "no_credits" });
      expect(await credits()).toEqual({ monthly: 2, purchased: 1 });
    });

    it("never overspends under parallel claims", async () => {
      const { claimAiCredits } = await load();
      await setCredits(3, 4);
      const claims = await Promise.all(Array.from({ length: 4 }, () => claimAiCredits(sellerId, "qa_multi", 3)));
      expect(claims.filter((c) => c.ok)).toHaveLength(2);
      expect(await credits()).toEqual({ monthly: 0, purchased: 1 });
    });

    it("rejects a count outside 1..100", async () => {
      const { claimAiCredits } = await load();
      for (const bad of [0, -1, 1.5, 101, Number.NaN]) await expect(claimAiCredits(sellerId, "qa_multi", bad)).rejects.toThrow(RangeError);
    });

    it("claimAiCredit still takes 1, monthly first", async () => {
      const { claimAiCredit } = await load();
      await setCredits(1, 2);
      const first = await claimAiCredit(sellerId, "qa");
      expect(first).toMatchObject({ ok: true, credits: 1 });
      expect(await credits()).toEqual({ monthly: 0, purchased: 2 });
      expect((await claimAiCredit(sellerId, "qa")).ok).toBe(true);
      expect(await credits()).toEqual({ monthly: 0, purchased: 1 });
    });
  });

  it("buys packs from the wallet, and refuses to go below zero", async () => {
    const { buyAiCreditPacks, getAiCreditStatus } = await load();
    await setBalance("125.00"); // a pack is EGP 50
    const start = (await getAiCreditStatus(sellerId)).purchasedRemaining;
    expect(await buyAiCreditPacks(sellerId, sellerId, 2)).toEqual({ success: true, credits: 200 });
    expect(await balance()).toBe(25);
    expect((await getAiCreditStatus(sellerId)).purchasedRemaining).toBe(start + 200);
    expect(await buyAiCreditPacks(sellerId, sellerId, 1)).toEqual({ success: false, error: "insufficient_balance" });
    expect(await balance()).toBe(25);
    expect(await buyAiCreditPacks(sellerId, sellerId, 0)).toEqual({ success: false, error: "invalid" });
  });

  it("keeps the normal Free allowance while billing is off, even with no top-up", async () => {
    const { getAiCreditStatus } = await load();
    await setBalance("0");
    billing.billingLive = false;
    expect(await getAiCreditStatus(sellerId)).toMatchObject({ monthlyAllowance: 30, notActivated: false });
  });

  describe("locked and activated in one week", () => {
    // Their own sellers: the renewals above already left this file's seller activated for good.
    const grantsOf = async (id: string, key: string) => {
      const { db, aiCreditLedger, sql } = await load();
      return db
        .select({ delta: aiCreditLedger.monthlyDelta })
        .from(aiCreditLedger)
        .where(sql`${aiCreditLedger.sellerId} = ${id} AND ${aiCreditLedger.kind} = 'monthly_grant' AND ${aiCreditLedger.reference} LIKE ${`${key}%`}`);
    };
    const deltasOf = async (id: string, key: string) => (await grantsOf(id, key)).map((g) => g.delta).sort((a, b) => a - b);
    const claim = async (id: string, times: number) => {
      const { claimAiCredit } = await load();
      for (let i = 0; i < times; i++) expect((await claimAiCredit(id, "qa")).ok).toBe(true);
    };
    const adjust = async (id: string, amount: string) => {
      const { db } = await load();
      const { postStoreWalletEntry, STORE_WALLET_REFERENCE_TYPES } = await import("@workspace/db/wallet");
      await db.transaction((tx) =>
        postStoreWalletEntry(tx, { sellerId: id, type: "adjustment", amount, referenceType: STORE_WALLET_REFERENCE_TYPES.admin, referenceId: randomUUID(), description: "QA" }),
      );
    };

    afterEach(() => {
      billing.billingLive = false;
      billing.fail = false;
    });

    it("a gift loads the normal allowance and keeps it after the gift runs out", async () => {
      const { getAiCreditStatus } = await load();
      const { cairoWeekKey } = await import("./billing.lib");
      const week = cairoWeekKey();
      const id = randomUUID();
      await createSeller(id);
      billing.billingLive = true;

      // Locked: 3 a week, under its own key.
      expect(await getAiCreditStatus(id)).toMatchObject({ plan: "free", monthlyAllowance: 3, monthlyRemaining: 3, notActivated: true });
      expect(await deltasOf(id, `free-locked:${week}`)).toEqual([3]);
      await claim(id, 1);

      // A gift activates: the normal allowance loads straight away, and the ledger has the real change.
      await adjust(id, "2.00");
      expect(await getAiCreditStatus(id)).toMatchObject({ monthlyAllowance: 30, monthlyRemaining: 30, notActivated: false });
      expect(await deltasOf(id, `free:${week}`)).toEqual([28]);
      await claim(id, 3);

      // It runs out, even below zero: no move back to locked and nothing else in the ledger.
      await adjust(id, "-2.00");
      await adjust(id, "-0.03");
      expect(await getAiCreditStatus(id)).toMatchObject({ monthlyAllowance: 30, monthlyRemaining: 27, notActivated: false });
      expect(await deltasOf(id, `free-locked:${week}`)).toEqual([3]);
    });

    it("brings a week loaded with the older, larger allowance down to the current one, once", async () => {
      const { getAiCreditStatus, db, sellerAiCredits, eq } = await load();
      const { cairoWeekKey } = await import("./billing.lib");
      const id = randomUUID();
      await createSeller(id);
      billing.billingLive = true;
      await getAiCreditStatus(id);
      await db.update(sellerAiCredits).set({ monthlyRemaining: 17 }).where(eq(sellerAiCredits.sellerId, id));

      const parallel = await Promise.all(Array.from({ length: 3 }, () => getAiCreditStatus(id)));
      expect(new Set(parallel.map((status) => status.monthlyRemaining))).toEqual(new Set([3]));
      expect(await deltasOf(id, `free-locked:${cairoWeekKey()}`)).toEqual([-14, 3]);
    });

    it("a lock check that fails open and recovers moves the period back and forth without anyone gaining credits", async () => {
      const { getAiCreditStatus, db, sellerAiCredits, eq } = await load();
      const { cairoWeekKey } = await import("./billing.lib");
      const week = cairoWeekKey();
      const id = randomUUID();
      await createSeller(id);
      billing.billingLive = true;

      expect(await getAiCreditStatus(id)).toMatchObject({ monthlyAllowance: 3, monthlyRemaining: 3, notActivated: true });
      await claim(id, 1);

      // The check fails: the seller reads as activated, so the Free allowance loads.
      billing.fail = true;
      expect(await getAiCreditStatus(id)).toMatchObject({ monthlyAllowance: 30, monthlyRemaining: 30, notActivated: false });
      expect(await deltasOf(id, `free:${week}`)).toEqual([28]);
      await claim(id, 3);

      // It works again: capped to 3, not reset, and the repeated key doesn't throw.
      billing.fail = false;
      expect(await getAiCreditStatus(id)).toMatchObject({ monthlyAllowance: 3, monthlyRemaining: 3, notActivated: true });
      expect(await deltasOf(id, `free-locked:${week}`)).toEqual([-24, 3]);
      await claim(id, 2);

      // Fails again: no refill, 30 minus the 5 used since Free first loaded.
      billing.fail = true;
      expect((await getAiCreditStatus(id)).monthlyRemaining).toBe(25);
      expect(await deltasOf(id, `free:${week}`)).toEqual([24, 28]);

      // Under 3 when it recovers: stays as it is, not raised to 3.
      await db.update(sellerAiCredits).set({ monthlyRemaining: 2 }).where(eq(sellerAiCredits.sellerId, id));
      billing.fail = false;
      expect((await getAiCreditStatus(id)).monthlyRemaining).toBe(2);

      // Parallel reads make one move and one ledger entry.
      const before = (await grantsOf(id, `free:${week}`)).length;
      billing.fail = true;
      const parallel = await Promise.all(Array.from({ length: 5 }, () => getAiCreditStatus(id)));
      expect(new Set(parallel.map((status) => status.monthlyRemaining))).toEqual(new Set([25]));
      expect((await grantsOf(id, `free:${week}`)).length).toBe(before + 1);

      // Bought credits weren't touched.
      expect(parallel[0]!.purchasedRemaining).toBe(0);
    });
  });

  describe("switch from monthly to weekly credits (2026-12-19)", () => {
    const grantRows = async (id: string, reference: string) => {
      const { db, aiCreditLedger, sql } = await load();
      return db
        .select({ delta: aiCreditLedger.monthlyDelta })
        .from(aiCreditLedger)
        .where(sql`${aiCreditLedger.sellerId} = ${id} AND ${aiCreditLedger.kind} = 'monthly_grant' AND ${aiCreditLedger.reference} = ${reference}`);
    };

    it("grants the week's allowance once, never on top of leftover month credits, and leaves bought credits alone", async () => {
      const { getAiCreditStatus, db, sellerAiCredits, eq } = await load();
      const { cairoWeekKey, nextWeekResetAt } = await import("./billing.lib");
      const week = cairoWeekKey();
      const id = randomUUID();
      await createSeller(id);
      billing.billingLive = false; // While billing is off the seller reads as activated: plain Free.
      // The deploy day: 20 of the old 120 monthly credits left, and 7 bought.
      await db.insert(sellerAiCredits).values({ sellerId: id, monthlyRemaining: 20, monthlyPeriod: "free:2026-12", purchasedRemaining: 7 });

      const first = await getAiCreditStatus(id);
      expect(first).toMatchObject({ plan: "free", monthlyAllowance: 30, monthlyRemaining: 30, purchasedRemaining: 7, total: 37 });
      expect(first.resetsAt).toBe(nextWeekResetAt().toISOString());
      expect(await grantRows(id, `free:${week}`)).toEqual([{ delta: 10 }]);

      // A second call (and parallel ones) in the same week writes nothing.
      const again = await Promise.all(Array.from({ length: 3 }, () => getAiCreditStatus(id)));
      expect(new Set(again.map((status) => status.monthlyRemaining))).toEqual(new Set([30]));
      expect(again[0]!.purchasedRemaining).toBe(7);
      expect(await grantRows(id, `free:${week}`)).toHaveLength(1);
    });

    it("caps a large monthly leftover down to the week's allowance", async () => {
      const { getAiCreditStatus, db, sellerAiCredits } = await load();
      const { cairoWeekKey } = await import("./billing.lib");
      const id = randomUUID();
      await createSeller(id);
      billing.billingLive = false;
      await db.insert(sellerAiCredits).values({ sellerId: id, monthlyRemaining: 95, monthlyPeriod: "free:2026-12", purchasedRemaining: 0 });
      expect(await getAiCreditStatus(id)).toMatchObject({ monthlyRemaining: 30 });
      expect(await grantRows(id, `free:${cairoWeekKey()}`)).toEqual([{ delta: -65 }]);
    });

    it("Free to Basic mid-week loads Basic's 150 once, in place of the Free leftover", async () => {
      const { getAiCreditStatus, claimAiCredit, db, sellers, eq } = await load();
      const { cairoWeekKey } = await import("./billing.lib");
      const week = cairoWeekKey();
      const id = randomUUID();
      await createSeller(id);
      billing.billingLive = false;
      expect((await getAiCreditStatus(id)).monthlyRemaining).toBe(30);
      for (let i = 0; i < 20; i++) expect((await claimAiCredit(id, "qa")).ok).toBe(true);

      await db.update(sellers).set({ plan: "basic", planExpiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(), planGraceUntil: null }).where(eq(sellers.id, id));
      expect(await getAiCreditStatus(id)).toMatchObject({ plan: "basic", monthlyAllowance: 150, monthlyRemaining: 150 });
      expect(await grantRows(id, `basic:${week}`)).toEqual([{ delta: 140 }]);
      expect((await getAiCreditStatus(id)).monthlyRemaining).toBe(150);
      expect(await grantRows(id, `basic:${week}`)).toHaveLength(1);
    });
  });

  it("moves to the Pro allowance on upgrade, without carry-over", async () => {
    const { getAiCreditStatus } = await load();
    await setPro(new Date(Date.now() + 86_400_000).toISOString());
    const status = await getAiCreditStatus(sellerId);
    expect(status).toMatchObject({ plan: "pro", monthlyAllowance: 500, monthlyRemaining: 500 });
    expect(status.purchasedRemaining).toBeGreaterThan(0);
  });

});
