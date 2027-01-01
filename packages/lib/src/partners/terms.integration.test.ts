import { randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createAuthUsers, createPartners } from "../../../db/src/testing/auth-users";

/**
 * Each partner's own percentage and months (F-202d) against a Postgres with 0264 applied:
 * which terms a payment earns with, and what the partner reads. Skipped when
 * TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

type AppDb = typeof import("@workspace/db");
type Terms = { percent: number; months: number; appliesTo: "new" | "all"; from: Date };

describe.skipIf(!TEST_DATABASE_URL)("a partner's own terms (integration)", { timeout: 120_000 }, () => {
  const tag = randomUUID().slice(0, 6);
  const REPAIR = "partners_commission_repair";
  const people: string[] = [];
  let d: AppDb;
  let partners: typeof import("./server");
  let referrals: typeof import("../referrals/referrals.server");
  let topUps: typeof import("../store-wallet/top-up.server");
  let origin: typeof import("../sales/origin.server");
  let admins: typeof import("../admin/referrals-admin.server");
  let switchesBefore: AppDb["platformSwitches"]["$inferSelect"][] = [];

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    partners = await import("./server");
    referrals = await import("../referrals/referrals.server");
    topUps = await import("../store-wallet/top-up.server");
    origin = await import("../sales/origin.server");
    admins = await import("../admin/referrals-admin.server");
    switchesBefore = await d.db.select().from(d.platformSwitches).where(eq(d.platformSwitches.key, REPAIR));
  }, 180_000);

  const clearSwitch = () => d.db.delete(d.platformSwitches).where(eq(d.platformSwitches.key, REPAIR));
  beforeEach(async () => {
    await clearSwitch();
    // A top-up an earlier test left without a commission would be the next repair's.
    if (people.length) await d.db.delete(d.sellerWalletTopUps).where(inArray(d.sellerWalletTopUps.sellerId, people));
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });
  afterAll(async () => {
    await clearSwitch();
    if (switchesBefore.length) await d.db.insert(d.platformSwitches).values(switchesBefore);
    if (people.length) {
      await d.db.update(d.sellers).set({ referredBySellerId: null }).where(inArray(d.sellers.id, people));
      await d.db.delete(d.users).where(inArray(d.users.id, people));
    }
  }, 120_000);

  const DAY = 86_400_000;
  const ago = (days: number) => new Date(Date.now() - days * DAY);
  /** Calendar months in UTC, the month's last day when there is no such day: written apart from the code it checks. */
  const plusMonths = (from: Date, months: number) => {
    const month = from.getUTCMonth() + months;
    const last = new Date(Date.UTC(from.getUTCFullYear(), month + 1, 0)).getUTCDate();
    const end = new Date(from);
    end.setUTCFullYear(from.getUTCFullYear(), month, Math.min(from.getUTCDate(), last));
    return end;
  };

  async function makePerson() {
    const id = randomUUID();
    await createAuthUsers(id);
    await d.db.insert(d.users).values({ id, isGuest: false });
    people.push(id);
    return id;
  }
  async function makePartner() {
    const id = await makePerson();
    await createPartners(id);
    return id;
  }
  async function makeMerchant(partnerId: string | null, signedUpAt = new Date()) {
    const id = await makePerson();
    const sub = `pt-${tag}-${people.length}`;
    await d.db.insert(d.sellers).values({
      id, businessName: sub, displayName: sub, slug: sub, subdomain: sub, supportEmail: `${sub}@example.com`, status: "approved",
      referredBySellerId: partnerId, referredAt: partnerId ? signedUpAt.toISOString() : null, createdAt: signedUpAt.toISOString(),
    });
    await d.db.execute(sql`INSERT INTO seller_wallet (seller_id, currency) VALUES (${id}, 'EGP') ON CONFLICT (seller_id) DO UPDATE SET currency = 'EGP'`);
    return id;
  }
  const setTerms = (partnerId: string, percent: number, months: number, appliesTo: "new" | "all" = "all", from = new Date()) =>
    d.db.insert(d.partnerTerms).values({ partnerId, percent, months, appliesTo, effectiveFrom: from.toISOString(), adminId: randomUUID(), note: "PRIVATE-NOTE" });

  /** A top-up started at `startedAt`. `pay` is the provider's event, or the admin's yes, now. */
  async function topUp(sellerId: string, amount: string, startedAt = new Date()) {
    const [row] = await d.db.insert(d.sellerWalletTopUps).values({ sellerId, amount, provider: "kashier", status: "pending", createdAt: startedAt.toISOString() }).returning();
    return { id: row!.id, pay: () => topUps.applyStoreTopUpWebhook({ topUpId: row!.id, status: "SUCCESS", amount, currency: "EGP", transactionId: row!.id }) };
  }
  /** Credited, and its commission was missed. */
  async function missed(sellerId: string, amount: string, startedAt: Date) {
    const [entry] = await d.db.insert(d.walletTransactions).values({ sellerId, type: "top_up", amount, currency: "EGP", createdAt: startedAt.toISOString() }).returning();
    const [row] = await d.db.insert(d.sellerWalletTopUps).values({ sellerId, amount, provider: "kashier", status: "succeeded", transactionId: entry!.id, createdAt: startedAt.toISOString() }).returning();
    return row!.id;
  }
  const commissionOf = async (topUpId: string) =>
    (await d.db.select({ amount: d.referralCommissions.amount }).from(d.referralCommissions).where(eq(d.referralCommissions.topUpId, topUpId)))[0]?.amount ?? null;
  async function paid(sellerId: string, amount: string, startedAt?: Date) {
    const t = await topUp(sellerId, amount, startedAt);
    await t.pay();
    return commissionOf(t.id);
  }

  it("earns 20% for 12 months without terms of their own", async () => {
    const id = await makePartner();
    expect(await paid(await makeMerchant(id), "500.00")).toBe("100.00");
    expect(await paid(await makeMerchant(id, ago(370)), "500.00")).toBeNull();
    expect(await partners.getPartner(id)).toMatchObject({ terms: { percent: 20, months: 12 } });
  });

  it("pays each percentage, rounded down to the piastre, once per top-up", async () => {
    for (const [percent, amount, commission] of [[25, "500.00", "125.00"], [50, "333.33", "166.66"], [1, "300.00", "3.00"], [1, "399.99", "3.99"], [33, "301.01", "99.33"], [100, "300.01", "300.01"]] as const) {
      const id = await makePartner();
      await setTerms(id, percent, 12);
      const t = await topUp(await makeMerchant(id), amount);
      await t.pay();
      await t.pay();
      expect(await commissionOf(t.id), `${percent}% of ${amount}`).toBe(commission);
      expect(await d.db.select().from(d.referralCommissions).where(eq(d.referralCommissions.referrerSellerId, id))).toHaveLength(1);
    }
  });

  it("counts 1 and 24 months from the sign-up, also from the 31st", async () => {
    const earns = async (months: number, signedUp: string, at: string) => {
      const id = await makePartner();
      await setTerms(id, 20, months, "new", new Date("2020-01-01T00:00Z"));
      return (await paid(await makeMerchant(id, new Date(signedUp)), "500.00", new Date(at))) !== null;
    };
    expect(await earns(1, "2026-01-31T12:00Z", "2026-02-28T11:59Z")).toBe(true);
    expect(await earns(1, "2026-01-31T12:00Z", "2026-02-28T12:00Z")).toBe(false);
    expect(await earns(24, "2024-02-29T12:00Z", "2026-02-28T11:59Z")).toBe(true);
    expect(await earns(24, "2024-02-29T12:00Z", "2026-02-28T12:00Z")).toBe(false);
  });

  it("new merchants only: who signed up before keeps the old terms", async () => {
    const id = await makePartner();
    const change = ago(10);
    await setTerms(id, 50, 24, "new", change);
    expect(await paid(await makeMerchant(id, ago(11)), "500.00")).toBe("100.00");
    expect(await paid(await makeMerchant(id, ago(9)), "500.00")).toBe("250.00");
    // At the very same moment: the new terms, and nothing in between.
    expect(await paid(await makeMerchant(id, change), "500.00")).toBe("250.00");
    // Their time is 12 months still.
    const old = await makePartner();
    await setTerms(old, 50, 24, "new", ago(5));
    expect(await paid(await makeMerchant(old, ago(370)), "500.00")).toBeNull();
  });

  it("current merchants too: from now on, and not for a payment started before", async () => {
    const id = await makePartner();
    const merchant = await makeMerchant(id, ago(100));
    const started = await topUp(merchant, "500.00", ago(2));
    const earnedBefore = await paid(merchant, "500.00", ago(3));
    await setTerms(id, 50, 12, "all", ago(1));
    await started.pay();
    expect([earnedBefore, await commissionOf(started.id)]).toEqual(["100.00", "100.00"]);
    expect(await paid(merchant, "500.00")).toBe("250.00");
  });

  it("a longer time brings a merchant back for later payments only", async () => {
    const id = await makePartner();
    const merchant = await makeMerchant(id, ago(400));
    const before = await topUp(merchant, "500.00", ago(2));
    await setTerms(id, 20, 24, "all", ago(1));
    await before.pay();
    expect(await commissionOf(before.id)).toBeNull();
    expect(await paid(merchant, "500.00")).toBe("100.00");
  });

  it("a shorter time stops later payments and touches nothing earned", async () => {
    const id = await makePartner();
    const merchant = await makeMerchant(id, ago(100));
    await paid(merchant, "5000.00", ago(3));
    await d.db.insert(d.referralPayouts).values({ referrerSellerId: id, amount: "600.00", method: "vodafone_cash", destination: {} });
    const before = await partners.getPartnerBalance(d.db, id);
    await setTerms(id, 20, 1, "all", ago(1));
    expect(await paid(merchant, "5000.00")).toBeNull();
    expect(await partners.getPartnerBalance(d.db, id)).toEqual(before);
    expect(before).toMatchObject({ earned: 100_000, requested: 60_000, available: 40_000 });
  });

  it("a partner's terms are nobody else's", async () => {
    const [a, b] = [await makePartner(), await makePartner()];
    await setTerms(a, 100, 120);
    expect(await paid(await makeMerchant(b), "500.00")).toBe("100.00");
    expect(await partners.getPartner(b)).toMatchObject({ terms: { percent: 20, months: 12 } });
  });

  it("answers as a plain calculation does, over random histories", async () => {
    let seed = 20270101;
    const random = (below: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return Math.floor((seed / 2147483648) * below);
    };
    const START = Date.UTC(2024, 0, 1);
    const moment = () => new Date(START + random(1000) * DAY + random(DAY));
    const wrong: unknown[] = [];
    let earned = 0;
    for (let run = 0; run < 12; run++) {
      const id = await makePartner();
      const history: Terms[] = Array.from({ length: random(6) }, () => ({ percent: 1 + random(100), months: 1 + random(30), appliesTo: random(2) ? "all" : "new", from: moment() }));
      for (const t of history) await setTerms(id, t.percent, t.months, t.appliesTo, t.from);
      for (let m = 0; m < 3; m++) {
        // Now and then at the same moment as a change.
        const signedUp = history.length && random(3) === 0 ? history[random(history.length)]!.from : moment();
        const merchant = await makeMerchant(id, signedUp);
        for (let n = 0; n < 5; n++) {
          const at = history.length && random(3) === 0 ? history[random(history.length)]!.from : moment();
          const piastres = 30_000 + random(200_000);
          let terms = { percent: 20, months: 12 };
          for (const t of [...history].sort((x, y) => x.from.getTime() - y.from.getTime())) {
            if (t.from <= at && (t.appliesTo === "all" || t.from <= signedUp)) terms = t;
          }
          const expected = at < plusMonths(signedUp, terms.months) ? (Math.floor((piastres * terms.percent) / 100) / 100).toFixed(2) : null;
          const got = await paid(merchant, (piastres / 100).toFixed(2), at);
          if (got !== expected) wrong.push({ history, signedUp, at, piastres, expected, got });
          if (expected) earned++;
        }
      }
    }
    expect(wrong).toEqual([]);
    expect(earned).toBeGreaterThan(30);
  });

  it("the daily repair pays what was missed by the terms of that day, and nothing older", async () => {
    await d.db.insert(d.platformSwitches).values({ key: REPAIR, enabled: true, changedAt: ago(200).toISOString() });
    const id = await makePartner();
    const [late, current] = [await makeMerchant(id, ago(400)), await makeMerchant(id, ago(100))];
    const beyond = await missed(late, "500.00", ago(5));
    const forgotten = await missed(current, "500.00", ago(5));
    await setTerms(id, 50, 24, "all", ago(1));
    const after = await missed(late, "500.00", new Date(Date.now() - 60_000));
    await partners.repairMissingCommissions();
    expect(await commissionOf(beyond)).toBeNull();
    expect(await commissionOf(forgotten)).toBe("100.00");
    expect(await commissionOf(after)).toBe("250.00");
    expect(await partners.repairMissingCommissions()).toEqual({ posted: 0 });
  });

  it("a partner still earns from a merchant while the longer time runs", async () => {
    const id = await makePartner();
    const merchant = await makeMerchant(id, ago(400));
    expect(await origin.earningFrom(d.db, [merchant])).toEqual([]);
    await setTerms(id, 20, 24, "new", ago(1));
    expect(await origin.earningFrom(d.db, [merchant])).toEqual([]);
    await setTerms(id, 20, 24, "all", ago(0.5));
    expect(await origin.earningFrom(d.db, [merchant])).toEqual([merchant]);
    await setTerms(id, 20, 6, "all", ago(0.1));
    expect(await origin.earningFrom(d.db, [merchant])).toEqual([]);
  });

  it("a commission waits for a change being saved", async () => {
    const id = await makePartner();
    const merchant = await makeMerchant(id, ago(30));
    let paying!: Promise<unknown>;
    let payment!: Awaited<ReturnType<typeof topUp>>;
    await d.db.transaction(async (tx) => {
      await partners.lockPartner(tx, id, "update");
      await tx.insert(d.partnerTerms).values({ partnerId: id, percent: 50, months: 12, appliesTo: "all", adminId: randomUUID(), note: "Agreed" });
      // Started after the change, which isn't saved yet.
      payment = await topUp(merchant, "500.00", new Date(Date.now() + 1000));
      paying = payment.pay();
      await new Promise((resolve) => setTimeout(resolve, 400));
    });
    await paying;
    expect(await commissionOf(payment.id)).toBe("250.00");
  });

  it("a change waits for a commission being written, and takes its time after it", async () => {
    const id = await makePartner();
    const admin = await makePerson();
    await d.db.update(d.users).set({ role: "admin", isVerified: true }).where(eq(d.users.id, admin));
    let saving!: ReturnType<typeof admins.setPartnerTerms>;
    let done = false;
    let written!: string;
    await d.db.transaction(async (tx) => {
      // As `postReferralCommission` holds it while it writes.
      await partners.lockPartner(tx, id, "share");
      saving = admins.setPartnerTerms(admin, { id: randomUUID(), partnerId: id, percent: 50, months: 12, appliesTo: "all", note: "Agreed" });
      void saving.then(() => (done = true));
      await new Promise((resolve) => setTimeout(resolve, 400));
      expect(done).toBe(false);
      written = (await tx.execute<{ at: string }>(sql`SELECT clock_timestamp()::text AS at`))[0]!.at;
    });
    expect(await saving).toMatchObject({ success: true });
    const [row] = await d.db.select({ later: sql<boolean>`${d.partnerTerms.effectiveFrom} > ${written}::timestamptz` }).from(d.partnerTerms).where(eq(d.partnerTerms.partnerId, id));
    expect(row).toEqual({ later: true });
  });

  it("the seller is told of a change for 30 days", async () => {
    const id = await makePartner();
    expect(await partners.getRecentTermsChanges(id)).toEqual([]);
    await setTerms(id, 30, 12, "all", ago(40));
    expect(await partners.getRecentTermsChanges(id)).toEqual([]);
    await setTerms(id, 35, 24, "new", ago(29));
    const changes = await partners.getRecentTermsChanges(id);
    expect(changes, "the one for all is older than 30 days").toEqual([{ percent: 35, months: 24, who: "new", effectiveFrom: expect.any(String) }]);
    expect(JSON.stringify(changes)).not.toContain("PRIVATE-NOTE");
    await setTerms(id, 20, 12, "all", ago(2));
    expect(await partners.getRecentTermsChanges(id), "it holds for new ones too").toMatchObject([{ percent: 20, months: 12, who: "all" }]);
    expect(await partners.getPartnerTerms(id)).toEqual({ percent: 20, months: 12 });
  });

  it("of two changes in 30 days the seller is told what holds for current merchants, and what for new ones", async () => {
    const id = await makePartner();
    await setTerms(id, 50, 12, "all", ago(20));
    await setTerms(id, 30, 6, "all", ago(10));
    await setTerms(id, 40, 24, "new", ago(5));
    await setTerms(id, 35, 24, "new", ago(1));
    expect(await partners.getRecentTermsChanges(id)).toMatchObject([{ percent: 30, months: 6, who: "current" }, { percent: 35, months: 24, who: "new" }]);
  });

  it("the partner reads each merchant's terms, and never the note or the admin", async () => {
    const id = await makePartner();
    const [old, fresh] = [await makeMerchant(id, ago(300)), await makeMerchant(id, ago(2))];
    await setTerms(id, 35, 24, "new", ago(10));
    const [terms] = await d.db.select().from(d.partnerTerms).where(eq(d.partnerTerms.partnerId, id));
    const partner = await partners.getPartner(id);
    expect(partner!.terms).toEqual({ percent: 35, months: 24 });
    const { rows } = await partners.listPartnerMerchants(id, { page: 1 });
    const of = (merchantId: string) => rows.find((row) => row.id === merchantId)!;
    expect(of(old).percent).toBe(20);
    expect(of(old).earningDaysLeft).toBeLessThan(70);
    expect(of(fresh).percent).toBe(35);
    expect(of(fresh).earningDaysLeft).toBeGreaterThan(700);
    const seen = JSON.stringify([partner, rows, await partners.getPartnerOverview(id, 30)]);
    expect(seen).not.toContain("PRIVATE-NOTE");
    expect(seen).not.toContain(terms!.adminId);
  });
});
