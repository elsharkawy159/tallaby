import { randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createAuthUsers, createPartners } from "../../../db/src/testing/auth-users";

/**
 * A partner's money (F-202a) against a Postgres with 0242 applied: who brought a
 * merchant, commissions, withdrawals and the repair. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

type AppDb = typeof import("@workspace/db");
type Tx = Parameters<Parameters<AppDb["db"]["transaction"]>[0]>[0];
type MerchantOptions = { signedUpAt?: Date; excluded?: boolean };

describe.skipIf(!TEST_DATABASE_URL)("partner money (integration)", { timeout: 60_000 }, () => {
  const tag = randomUUID().slice(0, 6);
  const SECRET = "test-secret";
  const REPAIR = "partners_commission_repair";
  const SWITCHES = ["partners_open", REPAIR];
  const DESTINATION = { method: "vodafone_cash", holderName: "Omar Ali", phone: "01012345678" };
  const people: string[] = [];
  let d: AppDb;
  let money: typeof import("./money.server");
  let p: typeof import("./partners.server");
  let referrals: typeof import("../referrals/referrals.server");
  let topUps: typeof import("../store-wallet/top-up.server");
  let ensureSellerAccount: typeof import("../sellers/ensure-seller-account").ensureSellerAccount;
  let switchesBefore: AppDb["platformSwitches"]["$inferSelect"][] = [];

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    money = await import("./money.server");
    p = await import("./partners.server");
    referrals = await import("../referrals/referrals.server");
    topUps = await import("../store-wallet/top-up.server");
    // Loads the store templates, the slow part of this file.
    ({ ensureSellerAccount } = await import("../sellers/ensure-seller-account"));
    switchesBefore = await d.db.select().from(d.platformSwitches).where(inArray(d.platformSwitches.key, SWITCHES));
  }, 180_000);

  beforeEach(async () => {
    await clearSwitches();
    // A top-up an earlier test left without a commission would be the next repair's.
    if (people.length) await d.db.delete(d.sellerWalletTopUps).where(inArray(d.sellerWalletTopUps.sellerId, people));
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await clearSwitches();
    if (switchesBefore.length) await d.db.insert(d.platformSwitches).values(switchesBefore);
    if (people.length) {
      await d.db.delete(d.sellerSubdomainRedirects).where(inArray(d.sellerSubdomainRedirects.sellerId, people));
      await d.db.update(d.sellers).set({ referredBySellerId: null }).where(inArray(d.sellers.id, people));
      await d.db.delete(d.users).where(inArray(d.users.id, people));
    }
  }, 120_000);

  const clearSwitches = () => d.db.delete(d.platformSwitches).where(inArray(d.platformSwitches.key, SWITCHES));
  const openPartners = () => d.db.insert(d.platformSwitches).values({ key: "partners_open", enabled: true });
  const startRepairAt = (at: Date) => d.db.insert(d.platformSwitches).values({ key: REPAIR, enabled: true, changedAt: at.toISOString() });
  const ago = (ms: number) => new Date(Date.now() - ms);
  const DAY = 86_400_000;
  const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  async function makePerson() {
    const id = randomUUID();
    await createAuthUsers(id);
    await d.db.insert(d.users).values({ id, isGuest: false });
    people.push(id);
    return id;
  }

  /** A partner with no store. */
  async function makePartner() {
    const id = await makePerson();
    await createPartners(id);
    return id;
  }

  async function openStore(id: string, referrer: string | null = null, o: MerchantOptions = {}) {
    const sub = `pm-${tag}-${people.indexOf(id)}`;
    await d.db.execute(sql`
      INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, status, referred_by_seller_id, referred_at, referral_excluded_at)
      VALUES (${id}, ${sub}, ${sub}, ${sub}, ${sub}, ${`${sub}@example.com`}, 'approved', ${referrer},
        ${referrer ? (o.signedUpAt ?? new Date()).toISOString() : null}, ${o.excluded ? new Date().toISOString() : null})`);
    await d.db.execute(sql`INSERT INTO seller_wallet (seller_id, currency) VALUES (${id}, 'EGP') ON CONFLICT (seller_id) DO UPDATE SET currency = 'EGP'`);
  }

  async function makeMerchant(referrer: string, o: MerchantOptions = {}) {
    const id = await makePerson();
    await openStore(id, referrer, o);
    return id;
  }

  /** A real top-up: started, then the provider's signed event. */
  async function topUp(sellerId: string, amount: string) {
    const [row] = await d.db.insert(d.sellerWalletTopUps).values({ sellerId, amount, provider: "kashier", status: "pending" }).returning();
    const event = { topUpId: row!.id, status: "SUCCESS", amount, currency: "EGP", transactionId: row!.id };
    return { id: row!.id, pay: () => topUps.applyStoreTopUpWebhook(event) };
  }

  /** A top-up that was credited but has no commission row. */
  async function missed(sellerId: string, amount: string, o: { startedAt?: Date; creditedAt?: Date } = {}) {
    const [entry] = await d.db
      .insert(d.walletTransactions)
      .values({ sellerId, type: "top_up", amount, currency: "EGP", ...(o.creditedAt && { createdAt: o.creditedAt.toISOString() }) })
      .returning();
    const [row] = await d.db
      .insert(d.sellerWalletTopUps)
      .values({ sellerId, amount, provider: "kashier", status: "succeeded", transactionId: entry!.id, ...(o.startedAt && { createdAt: o.startedAt.toISOString() }) })
      .returning();
    return row!.id;
  }

  const earn = (partnerId: string, amount: string) =>
    d.db.insert(d.referralCommissions).values({ referrerSellerId: partnerId, topUpAmount: "9000.00", amount, kind: "percent" });
  const partnerRow = async (id: string) => (await d.db.select().from(d.partners).where(eq(d.partners.id, id)))[0]!;
  const setPartner = (id: string, set: Partial<typeof d.partners.$inferInsert>) => d.db.update(d.partners).set(set).where(eq(d.partners.id, id));
  const close = (id: string, q: Tx | AppDb["db"] = d.db) => q.execute(sql`SELECT close_partner_account(${id})`);
  const commissions = (partnerId: string) => d.db.select().from(d.referralCommissions).where(eq(d.referralCommissions.referrerSellerId, partnerId));
  const payouts = (partnerId: string) => d.db.select().from(d.referralPayouts).where(eq(d.referralPayouts.referrerSellerId, partnerId));
  const topUpStatus = async (id: string) =>
    (await d.db.select({ status: d.sellerWalletTopUps.status }).from(d.sellerWalletTopUps).where(eq(d.sellerWalletTopUps.id, id)))[0]!.status;
  const bells = (sellerId: string) => d.db.select().from(d.sellerNotifications).where(eq(d.sellerNotifications.sellerId, sellerId));

  /** Runs `during` while a table refuses writes: whoever wants to write to it stops there, holding its locks. */
  async function whileBlocked<T>(table: "referral_payouts" | "referral_commissions", during: () => Promise<T>): Promise<T> {
    return d.db.transaction(async (tx) => {
      await tx.execute(sql.raw(`LOCK TABLE ${table} IN SHARE MODE`));
      return during();
    });
  }

  async function rolledBack(run: (tx: Tx) => Promise<void>) {
    const done = new Error("roll back");
    await d.db
      .transaction(async (tx) => {
        await run(tx);
        throw done;
      })
      .catch((error) => {
        if (error !== done) throw error;
      });
  }

  describe("attribution", () => {
    const resolve = (code: string, input: { userId?: string; phone?: string; email?: string | null } = {}) =>
      referrals.resolveReferrerForSignup(d.db, { referralCode: code, userId: randomUUID(), phone: "01099998888", email: "new@example.test", ...input });

    it("ignores a partner's own phone or email", async () => {
      const id = await makePartner();
      await setPartner(id, { phone: "01012345678" });
      const { referralCode } = await partnerRow(id);
      expect(await resolve(referralCode.toLowerCase())).toBe(id);
      expect(await resolve(referralCode, { email: null })).toBe(id);
      expect(await resolve(referralCode, { userId: id })).toBeNull();
      expect(await resolve(referralCode, { phone: "+20 101 234 5678" })).toBeNull();
      expect(await resolve(referralCode, { email: ` QA-${id}@Example.test ` })).toBeNull();
      expect(await resolve("ZZZZZZZ")).toBeNull();
    });

    it("also ignores the phone of the partner's store", async () => {
      const id = await makePartner();
      await openStore(id);
      await d.db.update(d.sellers).set({ supportPhone: "01055554444" }).where(eq(d.sellers.id, id));
      const { referralCode } = await partnerRow(id);
      expect(await resolve(referralCode, { phone: "01055554444" })).toBeNull();
      expect(await resolve(referralCode)).toBe(id);
    });

    it("goes by the store's phone alone for a seller who never joined", async () => {
      const id = await makePartner();
      await openStore(id);
      await setPartner(id, { phone: "01011112222" });
      await d.db.update(d.sellers).set({ supportPhone: "01033334444" }).where(eq(d.sellers.id, id));
      const { referralCode } = await partnerRow(id);
      expect(await resolve(referralCode, { phone: "01011112222" })).toBe(id);
      expect(await resolve(referralCode, { phone: "01033334444" })).toBeNull();
      // Once they join, the phone they gave is theirs too.
      await setPartner(id, { termsAcceptedAt: new Date().toISOString() });
      expect(await resolve(referralCode, { phone: "01011112222" })).toBeNull();
      expect(await resolve(referralCode, { phone: "01033334444" })).toBeNull();
    });

    it("the sign-up passes the email on", async () => {
      const partner = await makePartner();
      const { referralCode } = await partnerRow(partner);
      const made: (string | null)[] = [];
      for (const email of [`qa-${partner}@example.test`, "somebody@example.test"]) {
        const userId = await makePerson();
        const result = await ensureSellerAccount({ userId, email, subdomain: `pm-${tag}-s${people.length}`, phone: "01099997777", referralCode });
        expect(result.success).toBe(true);
        made.push((await d.db.select({ by: d.sellers.referredBySellerId }).from(d.sellers).where(eq(d.sellers.id, userId)))[0]!.by);
      }
      expect(made).toEqual([null, partner]);
    });

    it("a closed partner earns nothing and brings no new merchant", async () => {
      const id = await makePartner();
      const merchant = await makeMerchant(id);
      const { referralCode } = await partnerRow(id);
      await setPartner(id, { status: "suspended" });
      expect(await resolve(referralCode)).toBe(id);
      expect(await (await topUp(merchant, "300.00")).pay()).toBe("credited");
      expect(await commissions(id)).toHaveLength(1);

      await close(id);
      expect(await resolve(referralCode)).toBeNull();
      expect(await (await topUp(merchant, "300.00")).pay()).toBe("credited");
      expect(await commissions(id)).toHaveLength(1);
    });
  });

  describe("earning", () => {
    it("a partner with no store earns, withdraws and is paid", async () => {
      const errors = vi.spyOn(console, "error");
      const id = await makePartner();
      const merchant = await makeMerchant(id);
      expect(await (await topUp(merchant, "2500.00")).pay()).toBe("credited");
      const [store] = await d.db.select().from(d.stores).where(eq(d.stores.sellerId, merchant));
      expect(await commissions(id)).toMatchObject([
        { amount: "500.00", topUpAmount: "2500.00", status: "earned", kind: "percent", merchantName: store!.name, merchantAccountId: merchant, referredSellerId: merchant },
      ]);
      expect(await money.getPartnerBalance(d.db, id)).toEqual({ earned: 50_000, paid: 0, requested: 0, forfeited: 0, available: 50_000 });

      expect(await money.requestPartnerPayout(id, DESTINATION)).toEqual({ success: true, amount: "500.00" });
      expect(await payouts(id)).toMatchObject([{ amount: "500.00", status: "requested", method: "vodafone_cash", destination: DESTINATION }]);
      expect((await partnerRow(id)).payoutDestination).toEqual(DESTINATION);
      expect(await money.getPartnerBalance(d.db, id)).toEqual({ earned: 50_000, paid: 0, requested: 50_000, forfeited: 0, available: 0 });

      await d.db
        .update(d.referralPayouts)
        .set({ status: "paid", reference: "TRX-1", reviewedAt: new Date().toISOString() })
        .where(eq(d.referralPayouts.referrerSellerId, id));
      expect(await money.getPartnerBalance(d.db, id)).toEqual({ earned: 50_000, paid: 50_000, requested: 0, forfeited: 0, available: 0 });
      // No seller row, no seller bell, and no failed try at one.
      expect(errors).not.toHaveBeenCalled();
    });

    it("a repeated top-up event posts one commission", async () => {
      const id = await makePartner();
      const { pay } = await topUp(await makeMerchant(id), "300.00");
      const outcomes = await Promise.all([pay(), pay(), pay()]);
      expect(outcomes.sort()).toEqual(["credited", "duplicate", "duplicate"]);
      expect(await commissions(id)).toHaveLength(1);
    });

    it("a bell that fails never costs the commission", async () => {
      const errors = vi.spyOn(console, "error").mockImplementation(() => {});
      const id = await makePartner();
      await openStore(id);
      const merchant = await makeMerchant(id);
      expect(await (await topUp(merchant, "300.00")).pay()).toBe("credited");
      expect(await bells(id)).toMatchObject([{ type: "referral_commission_earned", data: { count: 1, amount: "60.00" } }]);
      expect(errors).not.toHaveBeenCalled();

      await d.db.execute(sql.raw(`
        CREATE FUNCTION qa_refuse_bell() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'qa: bell refused'; END $$;
        CREATE TRIGGER qa_refuse_bell BEFORE INSERT OR UPDATE ON seller_notifications FOR EACH ROW WHEN (new.seller_id = '${id}') EXECUTE FUNCTION qa_refuse_bell();
      `));
      try {
        expect(await (await topUp(merchant, "500.00")).pay()).toBe("credited");
      } finally {
        await d.db.execute(sql.raw(`DROP TRIGGER qa_refuse_bell ON seller_notifications; DROP FUNCTION qa_refuse_bell();`));
      }
      expect((await commissions(id)).map((c) => c.amount).sort()).toEqual(["100.00", "60.00"]);
      expect(errors).toHaveBeenCalled();
    });

    it("keeps the commission of a referrer with no partner row yet, before 0243 links them", async () => {
      const ghost = randomUUID();
      const merchant = await makeMerchant(await makePartner());
      const id = await missed(merchant, "300.00");
      await rolledBack(async (tx) => {
        await tx.execute(sql`ALTER TABLE sellers DROP CONSTRAINT IF EXISTS sellers_referred_by_seller_id_partner_fkey`);
        await tx.execute(sql`ALTER TABLE referral_commissions DROP CONSTRAINT IF EXISTS referral_commissions_referrer_seller_id_partner_fkey`);
        await tx.update(d.sellers).set({ referredBySellerId: ghost }).where(eq(d.sellers.id, merchant));
        const posted = await referrals.postReferralCommission(tx, { id, sellerId: merchant, amount: "300.00", credit: { amount: "300.00", currency: "EGP" } });
        expect(posted).toEqual({ posted: true });
      });
      expect(await money.requestPartnerPayout(ghost, DESTINATION)).toEqual({ success: false, error: "not_found" });
    });
  });

  describe("a commission that failed", () => {
    const FK = "sellers_referred_by_seller_id_partner_fkey";

    /** A merchant whose referrer has no partner row, though the money rows already link to partners. */
    async function withGhostReferrer(run: (ghost: string, merchant: string) => Promise<void>) {
      const merchant = await makeMerchant(await makePartner());
      const ghost = await makePerson();
      await d.db.execute(sql.raw(`ALTER TABLE sellers DROP CONSTRAINT ${FK}`));
      try {
        await d.db.update(d.sellers).set({ referredBySellerId: ghost }).where(eq(d.sellers.id, merchant));
        await d.db.execute(sql.raw(`ALTER TABLE sellers ADD CONSTRAINT ${FK} FOREIGN KEY (referred_by_seller_id) REFERENCES partners(id) ON DELETE RESTRICT NOT VALID`));
        await run(ghost, merchant);
      } finally {
        await d.db.update(d.sellers).set({ referredBySellerId: null }).where(eq(d.sellers.id, merchant));
        await d.db.execute(sql.raw(`ALTER TABLE sellers VALIDATE CONSTRAINT ${FK}`));
      }
    }

    it("a commission that fails never stops the top-up, and the repair posts it once", async () => {
      const errors = vi.spyOn(console, "error").mockImplementation(() => {});
      await startRepairAt(new Date());
      await withGhostReferrer(async (ghost, merchant) => {
        const { id, pay } = await topUp(merchant, "300.00");
        expect(await pay()).toBe("credited");
        expect(await topUpStatus(id)).toBe("succeeded");
        expect(await commissions(ghost)).toHaveLength(0);
        expect(errors).toHaveBeenCalledWith("[referrals] commission failed", expect.objectContaining({ topUpId: id }));
        // Still nobody to pay it to.
        expect(await money.repairMissingCommissions()).toEqual({ posted: 0 });

        await createPartners(ghost);
        const runs = await Promise.all([money.repairMissingCommissions(), money.repairMissingCommissions()]);
        expect(runs.map((r) => r.posted).sort()).toEqual([0, 1]);
        expect(await money.repairMissingCommissions()).toEqual({ posted: 0 });
        expect(await commissions(ghost)).toMatchObject([{ amount: "60.00", topUpId: id, merchantAccountId: merchant }]);
      });
    });
  });

  describe("the order of a partner's money", () => {
    it("dates a close after the payment it waited for", async () => {
      const id = await makePartner();
      await d.db.transaction(async (tx) => {
        await tx.execute(sql`SELECT now()`);
        // Starts after the close did, and still comes first.
        await earn(id, "300.00");
        await close(id, tx);
      });
      expect(await partnerRow(id)).toMatchObject({ status: "closed", forfeited: "300.00" });
      const [row] = await d.db.execute<{ after: boolean }>(sql`
        SELECT p.closed_at > c.created_at AS after FROM partners p JOIN referral_commissions c ON c.referrer_seller_id = p.id WHERE p.id = ${id}`);
      expect(row).toEqual({ after: true });
    });

    it("dates a commission and a request by when they got the partner, not by when they began", async () => {
      const id = await makePartner();
      const merchant = await makeMerchant(id);
      const top = await missed(merchant, "5000.00");
      const credit = { amount: "5000.00", currency: "EGP" as const };
      let marker!: string;
      await d.db.transaction(async (tx) => {
        await tx.execute(sql`SELECT now()`);
        [{ marker }] = (await d.db.execute<{ marker: string }>(sql`SELECT clock_timestamp()::text AS marker`)) as unknown as [{ marker: string }];
        expect(await referrals.postReferralCommission(tx, { id: top, sellerId: merchant, amount: "5000.00", credit })).toEqual({ posted: true });
      });
      let asked!: ReturnType<typeof money.requestPartnerPayout>;
      let released!: string;
      await d.db.transaction(async (tx) => {
        await tx.select({ id: d.partners.id }).from(d.partners).where(eq(d.partners.id, id)).for("update");
        asked = money.requestPartnerPayout(id, DESTINATION);
        await pause(200);
        [{ released }] = (await tx.execute<{ released: string }>(sql`SELECT clock_timestamp()::text AS released`)) as unknown as [{ released: string }];
      });
      expect(await asked).toMatchObject({ success: true });
      const [row] = await d.db.execute(sql`
        SELECT c.created_at > ${marker}::timestamptz AS commission, o.created_at > ${released}::timestamptz AS payout
        FROM referral_commissions c JOIN referral_payouts o ON o.referrer_seller_id = c.referrer_seller_id WHERE c.referrer_seller_id = ${id}`);
      expect(row).toEqual({ commission: true, payout: true });
    });
  });

  describe("the repair", () => {
    it("ignores top-ups credited before the start time", async () => {
      const id = await makePartner();
      const merchant = await makeMerchant(id);
      const start = ago(60_000);
      await missed(merchant, "300.00", { creditedAt: new Date(start.getTime() - 1) });
      await startRepairAt(start);
      expect(await money.repairMissingCommissions()).toEqual({ posted: 0 });
      await missed(merchant, "500.00", { creditedAt: start });
      expect(await money.repairMissingCommissions()).toEqual({ posted: 1 });
      expect((await commissions(id)).map((c) => c.amount)).toEqual(["100.00"]);
    });

    it("goes on after a top-up that fails, and counts only what it posted", async () => {
      const errors = vi.spyOn(console, "error").mockImplementation(() => {});
      const id = await makePartner();
      const merchant = await makeMerchant(id);
      await startRepairAt(ago(60_000));
      const failing = await missed(merchant, "300.00", { creditedAt: ago(30_000) });
      await missed(merchant, "500.00");
      vi.spyOn(d.db, "transaction").mockRejectedValueOnce(new Error("qa: no transaction"));
      expect(await money.repairMissingCommissions()).toEqual({ posted: 1 });
      expect((await commissions(id)).map((c) => c.amount)).toEqual(["100.00"]);
      expect(errors).toHaveBeenCalledExactlyOnceWith("[referrals] commission repair failed", expect.objectContaining({ topUpId: failing }));
      expect(await money.repairMissingCommissions()).toEqual({ posted: 1 });
      expect(await commissions(id)).toHaveLength(2);
    });

    it("does nothing without the start row, or without its time", async () => {
      await missed(await makeMerchant(await makePartner()), "300.00");
      expect(await money.repairMissingCommissions()).toEqual({ posted: 0 });
      await d.db.insert(d.platformSwitches).values({ key: REPAIR, enabled: true });
      expect(await money.repairMissingCommissions()).toEqual({ posted: 0 });
    });

    it("a reversed commission is not posted again", async () => {
      const id = await makePartner();
      await startRepairAt(new Date());
      await (await topUp(await makeMerchant(id), "300.00")).pay();
      await d.db
        .update(d.referralCommissions)
        .set({ status: "reversed", reversedAt: new Date().toISOString() })
        .where(eq(d.referralCommissions.referrerSellerId, id));
      expect(await money.repairMissingCommissions()).toEqual({ posted: 0 });
      expect(await commissions(id)).toMatchObject([{ status: "reversed" }]);
    });

    it("pays nothing for the time an account was closed", async () => {
      const id = await makePartner();
      const merchant = await makeMerchant(id);
      await startRepairAt(new Date());
      await close(id);
      expect(await (await topUp(merchant, "300.00")).pay()).toBe("credited");
      expect(await money.repairMissingCommissions()).toEqual({ posted: 0 });
      await d.db.execute(sql`UPDATE partners SET status = 'active', reopened_at = now() WHERE id = ${id}`);
      expect(await money.repairMissingCommissions()).toEqual({ posted: 0 });
      // What a merchant pays after that earns again.
      await missed(merchant, "500.00");
      expect(await money.repairMissingCommissions()).toEqual({ posted: 1 });
      expect((await commissions(id)).map((c) => c.amount)).toEqual(["100.00"]);
    });

    it("still posts what was missed before a suspension was lifted", async () => {
      const { setPartnerStatus } = await import("../admin/referrals-admin.server");
      const admin = await makePerson();
      await d.db.update(d.users).set({ role: "admin", isVerified: true }).where(eq(d.users.id, admin));
      const id = await makePartner();
      await startRepairAt(ago(60_000));
      await missed(await makeMerchant(id), "500.00", { creditedAt: ago(30_000) });
      for (const status of ["suspended", "active"]) {
        expect(await setPartnerStatus(admin, { partnerId: id, status, reason: "Checked" })).toMatchObject({ success: true });
      }
      expect(await money.repairMissingCommissions()).toEqual({ posted: 1 });
      expect((await commissions(id)).map((c) => c.amount)).toEqual(["100.00"]);
    });

    it("judges the earning year by the day the payment was started", async () => {
      const id = await makePartner();
      const merchant = await makeMerchant(id, { signedUpAt: ago(400 * DAY) });
      await startRepairAt(ago(60 * DAY));
      await missed(merchant, "300.00", { startedAt: ago(50 * DAY), creditedAt: ago(1 * DAY) });
      await missed(merchant, "500.00", { startedAt: ago(20 * DAY), creditedAt: ago(20 * DAY) });
      expect(await money.repairMissingCommissions()).toEqual({ posted: 1 });
      expect((await commissions(id)).map((c) => c.amount)).toEqual(["60.00"]);
    });

    it("reaches a later top-up past any number that can never earn", async () => {
      const id = await makePartner();
      const excluded = await makeMerchant(id, { excluded: true });
      const late = await makeMerchant(id, { signedUpAt: ago(400 * DAY) });
      const start = ago(DAY);
      for (const merchant of [excluded, late]) {
        await d.db.execute(sql`
          WITH entry AS (
            INSERT INTO wallet_transactions (seller_id, type, amount, currency, created_at)
            SELECT ${merchant}, 'top_up', 300, 'EGP', ${start.toISOString()}::timestamptz + n * interval '1 second' FROM generate_series(1, 201) n
            RETURNING id
          )
          INSERT INTO seller_wallet_top_ups (seller_id, amount, provider, status, transaction_id)
          SELECT ${merchant}, 300, 'kashier', 'succeeded', id FROM entry`);
      }
      await missed(await makeMerchant(id), "300.00");
      await startRepairAt(start);
      expect(await money.repairMissingCommissions()).toEqual({ posted: 1 });
      expect(await commissions(id)).toHaveLength(1);
    });

    it("can't deadlock with a payment of the same merchant that also starts a plan", async () => {
      const errors = vi.spyOn(console, "error");
      const id = await makePartner();
      await openStore(id);
      const merchant = await makeMerchant(id);
      await missed(merchant, "300.00");
      await startRepairAt(ago(60_000));
      const live = await topUp(merchant, "500.00");
      let repair!: Promise<{ posted: number }>;
      await d.db.transaction(async (tx) => {
        // The payment's steps: the wallet entry writes the seller, the commission rings the bell, the plan locks the seller.
        await tx.update(d.sellers).set({ updatedAt: sql`now()` }).where(eq(d.sellers.id, merchant));
        const input = { id: live.id, sellerId: merchant, amount: "500.00", credit: { amount: "500.00", currency: "EGP" as const } };
        expect(await referrals.postReferralCommission(tx, input)).toEqual({ posted: true });
        repair = money.repairMissingCommissions();
        await pause(400);
        await tx.select({ id: d.sellers.id }).from(d.sellers).where(eq(d.sellers.id, merchant)).for("update");
      });
      expect(await repair).toEqual({ posted: 1 });
      expect(await commissions(id)).toHaveLength(2);
      // A deadlock in the bell is only logged.
      expect(errors).not.toHaveBeenCalled();
    });
  });

  describe("withdrawing", () => {
    it("two withdrawals at once give one request", async () => {
      const id = await makePartner();
      await earn(id, "700.00");
      const results = await Promise.all([money.requestPartnerPayout(id, DESTINATION), money.requestPartnerPayout(id, DESTINATION)]);
      expect(results).toContainEqual({ success: true, amount: "700.00" });
      expect(results).toContainEqual({ success: false, error: "open_request" });
      expect(await payouts(id)).toHaveLength(1);
    });

    it("refuses bad details, a small balance and a suspended partner or store", async () => {
      const id = await makePartner();
      expect(await money.requestPartnerPayout(id, { ...DESTINATION, phone: "123" })).toEqual({ success: false, error: "invalid_input" });
      await earn(id, "499.99");
      expect(await money.requestPartnerPayout(id, DESTINATION)).toEqual({ success: false, error: "below_minimum" });
      await earn(id, "0.01");
      await setPartner(id, { status: "suspended" });
      expect(await money.requestPartnerPayout(id, DESTINATION)).toEqual({ success: false, error: "suspended" });
      await setPartner(id, { status: "active" });
      await openStore(id);
      await d.db.update(d.sellers).set({ status: "suspended" }).where(eq(d.sellers.id, id));
      expect(await money.requestPartnerPayout(id, DESTINATION)).toEqual({ success: false, error: "suspended" });
      expect(await payouts(id)).toHaveLength(0);
      expect((await partnerRow(id)).payoutDestination).toBeNull();
      await d.db.update(d.sellers).set({ status: "approved" }).where(eq(d.sellers.id, id));
      expect(await money.requestPartnerPayout(id, DESTINATION)).toEqual({ success: true, amount: "500.00" });
    });

    it("saves an account typed in Arabic digits in Latin ones, and reads it back in full for the next request", async () => {
      const id = await makePartner();
      await earn(id, "500.00");
      expect(await money.requestPartnerPayout(id, { ...DESTINATION, phone: "٠١٠ ١٢٣٤ ٥٦٧٨" })).toEqual({ success: true, amount: "500.00" });
      expect((await payouts(id))[0]!.destination).toEqual(DESTINATION);
      expect(await money.getSavedDestination(id, SECRET, money.savedAccountKey(SECRET, id, DESTINATION)!)).toEqual(DESTINATION);
    });

    it("hands out the saved account only for the key of exactly that account", async () => {
      const id = await makePartner();
      const bank = { method: "bank" as const, holderName: "Mona Said", bankName: "CIB", accountNumber: "EG380019000500000000263180002" };
      const key = money.savedAccountKey(SECRET, id, bank)!;
      expect(key).toMatch(/^[0-9a-f]{64}$/);
      expect(await money.getSavedDestination(id, SECRET, key)).toBeNull();
      await setPartner(id, { payoutDestination: bank });
      expect(await money.getSavedDestination(id, SECRET, key)).toEqual(bank);
      // The same mask each time, except for the bank.
      for (const other of [{ ...bank, accountNumber: "EG990019000500000000263180002" }, { ...bank, holderName: "Mona Ali" }, { ...bank, bankName: "QNB" }]) {
        await setPartner(id, { payoutDestination: other });
        expect(await money.getSavedDestination(id, SECRET, key)).toBeNull();
      }
      // Nobody can work the number out from the key, or use another partner's.
      expect(money.savedAccountKey("another-secret", id, bank)).not.toBe(key);
      expect(money.savedAccountKey(SECRET, randomUUID(), bank)).not.toBe(key);
      expect(money.savedAccountKey("", id, bank)).toBeNull();
      await setPartner(id, { payoutDestination: bank });
      expect(await money.getSavedDestination(id, "", key)).toBeNull();
    });

    it("/earn shows the same balance, with what was given up taken out", async () => {
      const id = await makePartner();
      await openStore(id);
      await earn(id, "700.00");
      await close(id);
      await setPartner(id, { status: "active", reopenedAt: new Date().toISOString() });
      await earn(id, "600.00");
      expect(await money.getPartnerBalance(d.db, id)).toEqual({ earned: 130_000, paid: 0, requested: 0, forfeited: 70_000, available: 60_000 });
      expect(await referrals.getReferralOverview(id)).toMatchObject({ available: "600.00", blockReason: null });
      await setPartner(id, { status: "suspended" });
      expect(await referrals.getReferralOverview(id)).toMatchObject({ blockReason: "suspended" });
    });

    it("asks for the ID only when partners_open is on", async () => {
      const ask = async (o: { store?: "commercial_register" | "national_id"; own?: "submitted" | "rejected" | "verified"; name?: string } = {}) => {
        const id = await makePartner();
        await earn(id, "700.00");
        if (o.store) {
          await openStore(id);
          await d.db.insert(d.tallabyPayKyc).values({
            sellerId: id, legalName: o.name ?? "Omar Ali", idType: o.store, idNumber: "29801011234567", status: "verified", verifiedAt: new Date().toISOString(),
          });
        }
        if (o.own) {
          await d.db.insert(d.partnerIdentities).values({
            partnerId: id, legalName: o.name ?? "Omar Ali", idType: "passport", idNumber: "A1234567", status: o.own, rejectionReason: o.own === "rejected" ? "Blurry" : null,
          });
        }
        const result = await money.requestPartnerPayout(id, DESTINATION);
        return { id, answer: result.success ? "sent" : result.error };
      };
      expect(await ask()).toMatchObject({ answer: "sent" });
      expect(await ask({ own: "verified", name: "Mona Said" })).toMatchObject({ answer: "sent" });

      await openPartners();
      expect(await ask()).toMatchObject({ answer: "id_required" });
      expect(await ask({ own: "submitted" })).toMatchObject({ answer: "id_pending" });
      expect(await ask({ own: "rejected" })).toMatchObject({ answer: "id_rejected" });
      expect(await ask({ own: "verified" })).toMatchObject({ answer: "sent" });
      expect(await ask({ own: "verified", name: "Mona Said" })).toMatchObject({ answer: "name_mismatch" });
      expect(await ask({ store: "commercial_register" })).toMatchObject({ answer: "id_required" });
      expect(await ask({ store: "national_id" })).toMatchObject({ answer: "sent" });

      // Somebody already paid once isn't asked.
      const { id } = await ask();
      await d.db.insert(d.referralPayouts).values({
        referrerSellerId: id, amount: "500.00", method: "bank", destination: {}, status: "paid", reference: "TRX-2", reviewedAt: new Date().toISOString(),
      });
      await earn(id, "500.00");
      expect(await money.requestPartnerPayout(id, DESTINATION)).toEqual({ success: true, amount: "700.00" });
    });

    it("reads the identity from the partner's own check first, then Tallaby Pay's", async () => {
      const { getIdentityState } = await import("./identity.server");
      const id = await makePartner();
      const none = { legalName: null, idLast4: null, reason: null, from: null };
      expect(await getIdentityState(d.db, id)).toEqual({ state: "missing", ...none });
      await d.db.insert(d.partnerIdentities).values({
        partnerId: id, legalName: "Omar Ali", idType: "passport", idNumber: "A1234567", status: "rejected", rejectionReason: "Blurry",
      });
      const rejected = { state: "rejected", legalName: "Omar Ali", idLast4: "4567", reason: "Blurry", from: "partner" };
      expect(await getIdentityState(d.db, id)).toEqual(rejected);
      await openStore(id);
      await d.db.insert(d.tallabyPayKyc).values({
        sellerId: id, legalName: "Omar A. Ali", idType: "national_id", idNumber: "29801011239999", status: "verified", verifiedAt: new Date().toISOString(),
      });
      expect(await getIdentityState(d.db, id)).toEqual({ state: "verified", legalName: "Omar A. Ali", idLast4: "9999", reason: null, from: "tallaby_pay" });
      // Read live: a refusal there takes the pass away.
      await d.db.update(d.tallabyPayKyc).set({ status: "rejected", rejectionReason: "Expired" }).where(eq(d.tallabyPayKyc.sellerId, id));
      expect(await getIdentityState(d.db, id)).toEqual(rejected);
      await d.db.update(d.tallabyPayKyc).set({ status: "verified", rejectionReason: null }).where(eq(d.tallabyPayKyc.sellerId, id));
      await d.db.update(d.partnerIdentities).set({ status: "verified", rejectionReason: null }).where(eq(d.partnerIdentities.partnerId, id));
      expect(await getIdentityState(d.db, id)).toEqual({ state: "verified", legalName: "Omar Ali", idLast4: "4567", reason: null, from: "partner" });
    });
  });

  describe("closing at the same moment", () => {
    async function closeCode(id: string) {
      const made = await p.createCloseCode(id, SECRET);
      if (!made || made === "rate_limited") throw new Error("no code");
      return made.code;
    }

    /** Every pound is either asked for or given up, never both and never neither. */
    async function expectWhole(id: string, total: string) {
      const requested = (await payouts(id)).reduce((sum, row) => sum + Number(row.amount), 0);
      const { status, forfeited } = await partnerRow(id);
      expect(status).toBe("closed");
      expect((requested + Number(forfeited)).toFixed(2)).toBe(total);
    }

    it("a withdrawal and a close at once never lose or double the money", async () => {
      for (const order of ["withdraw first", "close first", "withdraw first", "close first"]) {
        const id = await makePartner();
        await earn(id, "700.00");
        const code = await closeCode(id);
        const withdraw = () => money.requestPartnerPayout(id, DESTINATION);
        const closing = () => p.closePartner(id, code, SECRET, { lost: 70_000, open: 0 });
        const results = await Promise.all(order === "withdraw first" ? [withdraw(), closing()] : [closing(), withdraw()]);
        // The withdrawal won: what they agreed to lose isn't what they would lose now.
        if (results.some((r) => !r.success && r.error === "amount_changed")) expect(await p.closePartner(id, code, SECRET, { lost: 0, open: 70_000 })).toEqual({ success: true });
        await expectWhole(id, "700.00");
      }
    });

    it("a close waits for the withdrawal in progress, and a withdrawal for the close", async () => {
      const first = await makePartner();
      await earn(first, "700.00");
      const code = await closeCode(first);
      let withdrawing!: ReturnType<typeof money.requestPartnerPayout>;
      let closing!: ReturnType<typeof p.closePartner>;
      await whileBlocked("referral_payouts", async () => {
        withdrawing = money.requestPartnerPayout(first, DESTINATION);
        await pause(300);
        closing = p.closePartner(first, code, SECRET, { lost: 70_000, open: 0 });
        await pause(300);
      });
      expect(await withdrawing).toEqual({ success: true, amount: "700.00" });
      expect(await closing).toEqual({ success: false, error: "amount_changed", lost: 0, open: 70_000 });
      expect(await p.closePartner(first, code, SECRET, { lost: 0, open: 70_000 })).toEqual({ success: true });
      expect(await partnerRow(first)).toMatchObject({ status: "closed", forfeited: "0.00" });

      const second = await makePartner();
      await earn(second, "700.00");
      await d.db.transaction(async (tx) => {
        await close(second, tx);
        withdrawing = money.requestPartnerPayout(second, DESTINATION);
        await pause(300);
      });
      expect(await withdrawing).toEqual({ success: false, error: "suspended" });
      expect(await partnerRow(second)).toMatchObject({ status: "closed", forfeited: "700.00", payoutDestination: null });
    });

    const codes = (id: string) => d.db.select().from(d.partnerCloseCodes).where(eq(d.partnerCloseCodes.partnerId, id));

    it("closes with the amounts that were shown, below zero too", async () => {
      const id = await makePartner();
      await earn(id, "700.00");
      expect(await money.requestPartnerPayout(id, DESTINATION)).toMatchObject({ success: true });
      await earn(id, "60.50");
      expect(await p.closePartner(id, await closeCode(id), SECRET, { lost: 6_050, open: 70_000 })).toEqual({ success: true });
      expect(await partnerRow(id)).toMatchObject({ status: "closed", forfeited: "60.50" });

      const below = await makePartner();
      await d.db.insert(d.referralPayouts).values({ referrerSellerId: below, amount: "600.00", method: "vodafone_cash", destination: {}, status: "paid", reference: "T-1", reviewedAt: new Date().toISOString() });
      expect(await p.closePartner(below, await closeCode(below), SECRET, { lost: 0, open: 0 })).toEqual({ success: true });
    });

    it("a commission that arrives after the amounts were shown must be agreed to, with the same code", async () => {
      const id = await makePartner();
      await earn(id, "700.00");
      const code = await closeCode(id);
      const shown = { lost: 70_000, open: 0 };
      // On the last try of the code: a changed amount doesn't use it up.
      for (let i = 0; i < 4; i++) expect(await p.closePartner(id, code === "000000" ? "000001" : "000000", SECRET, shown)).toEqual({ success: false, error: "wrong_code" });
      await earn(id, "60.00");
      for (let i = 0; i < 2; i++) expect(await p.closePartner(id, code, SECRET, shown)).toEqual({ success: false, error: "amount_changed", lost: 76_000, open: 0 });
      expect(await partnerRow(id)).toMatchObject({ status: "active", forfeited: "0.00" });
      expect(await codes(id)).toMatchObject([{ usedAt: null, attempts: 4 }]);
      expect(await p.closePartner(id, code, SECRET, { lost: 76_000, open: 0 })).toEqual({ success: true });
      expect(await partnerRow(id)).toMatchObject({ status: "closed", forfeited: "760.00" });
    });

    it("a refused request goes back to the balance, and that must be agreed to too", async () => {
      const id = await makePartner();
      await earn(id, "700.00");
      expect(await money.requestPartnerPayout(id, DESTINATION)).toMatchObject({ success: true });
      const code = await closeCode(id);
      await d.db.update(d.referralPayouts).set({ status: "rejected", rejectionReason: "Wrong number", reviewedAt: new Date().toISOString() }).where(eq(d.referralPayouts.referrerSellerId, id));
      expect(await p.closePartner(id, code, SECRET, { lost: 0, open: 70_000 })).toEqual({ success: false, error: "amount_changed", lost: 70_000, open: 0 });
      expect((await partnerRow(id)).status).toBe("active");
      expect(await p.closePartner(id, code, SECRET, { lost: 70_000, open: 0 })).toEqual({ success: true });
      expect(await partnerRow(id)).toMatchObject({ status: "closed", forfeited: "700.00" });
    });

    it("a commission posted while the account closes is given up or not posted", async () => {
      const id = await makePartner();
      const merchant = await makeMerchant(id);
      const during = await topUp(merchant, "300.00");
      let paying!: Promise<string>;
      let closing!: Promise<unknown>;
      await whileBlocked("referral_commissions", async () => {
        paying = during.pay();
        await pause(300);
        closing = close(id).then(() => undefined);
        await pause(300);
      });
      expect(await paying).toBe("credited");
      await closing;
      expect(await partnerRow(id)).toMatchObject({ status: "closed", forfeited: "60.00" });

      const other = await makePartner();
      const after = await topUp(await makeMerchant(other), "300.00");
      await d.db.transaction(async (tx) => {
        await close(other, tx);
        paying = after.pay();
        await pause(300);
      });
      expect(await paying).toBe("credited");
      expect(await commissions(other)).toHaveLength(0);
    });

    // The deletion locks the seller, then the partner: whoever locks the partner first must hold the seller already.
    it("a deleted login can't deadlock with a withdrawal", async () => {
      const id = await makePartner();
      await openStore(id);
      await earn(id, "700.00");
      // The withdrawal stops for a moment with its locks held. A table lock won't do: the deletion would wait for it too.
      await d.db.execute(sql.raw(`
        CREATE FUNCTION qa_slow_payout() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN PERFORM pg_sleep(0.7); RETURN new; END $$;
        CREATE TRIGGER qa_slow_payout BEFORE INSERT ON referral_payouts FOR EACH ROW WHEN (new.referrer_seller_id = '${id}') EXECUTE FUNCTION qa_slow_payout();
      `));
      try {
        const withdrawing = money.requestPartnerPayout(id, DESTINATION);
        await pause(300);
        await d.db.delete(d.users).where(eq(d.users.id, id));
        expect(await withdrawing).toEqual({ success: true, amount: "700.00" });
      } finally {
        await d.db.execute(sql.raw(`DROP TRIGGER qa_slow_payout ON referral_payouts; DROP FUNCTION qa_slow_payout();`));
      }
      await expectWhole(id, "700.00");
      expect((await payouts(id))[0]).toMatchObject({ status: "requested", destination: DESTINATION });
    });

    it("a deleted login can't deadlock with a payment that rings its bell", async () => {
      const id = await makePartner();
      await openStore(id);
      const during = await topUp(await makeMerchant(id), "300.00");
      let paying!: Promise<string>;
      let deleting!: Promise<unknown>;
      await whileBlocked("referral_commissions", async () => {
        paying = during.pay();
        await pause(300);
        deleting = d.db.delete(d.users).where(eq(d.users.id, id)).then(() => undefined);
        await pause(300);
      });
      expect(await paying).toBe("credited");
      await deleting;
      expect(await partnerRow(id)).toMatchObject({ status: "closed", forfeited: "60.00" });
    });
  });
});
