import { randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createAuthUsers, createPartners } from "../../../db/src/testing/auth-users";
import type { PartnerBell } from "./bell.server";

/**
 * A partner's bells and the emails waiting to go (F-202a),
 * against a Postgres with 0242 applied. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

type AppDb = typeof import("@workspace/db");
type Tx = Parameters<Parameters<AppDb["db"]["transaction"]>[0]>[0];

describe.skipIf(!TEST_DATABASE_URL)("partner bells (integration)", { timeout: 60_000 }, () => {
  const tag = randomUUID().slice(0, 6);
  const people: string[] = [];
  let d: AppDb;
  let bell: typeof import("./bell.server");
  let money: typeof import("./money.server");
  let accounts: typeof import("./partners.server");
  let referrals: typeof import("../referrals/referrals.server");
  let ensureSellerAccount: typeof import("../sellers/ensure-seller-account").ensureSellerAccount;

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    bell = await import("./bell.server");
    money = await import("./money.server");
    accounts = await import("./partners.server");
    referrals = await import("../referrals/referrals.server");
    // Loads the store templates, the slow part of this file.
    ({ ensureSellerAccount } = await import("../sellers/ensure-seller-account"));
  }, 180_000);

  // Every email waiting in the database is taken: none may be left by an earlier test.
  beforeEach(async () => {
    if (people.length) await d.db.delete(d.partnerNotifications).where(inArray(d.partnerNotifications.partnerId, people));
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });
  afterAll(async () => {
    if (!people.length) return;
    await d.db.delete(d.adminNotifications).where(inArray(sql`${d.adminNotifications.data}->>'partnerId'`, people));
    await d.db.delete(d.sellerSubdomainRedirects).where(inArray(d.sellerSubdomainRedirects.sellerId, people));
    await d.db.update(d.sellers).set({ referredBySellerId: null }).where(inArray(d.sellers.id, people));
    await d.db.delete(d.users).where(inArray(d.users.id, people));
  }, 120_000);

  async function makePerson() {
    const id = randomUUID();
    await createAuthUsers(id);
    await d.db.insert(d.users).values({ id, isGuest: false });
    people.push(id);
    return id;
  }

  /** A partner with no store, who accepted the terms. */
  async function makePartner() {
    const id = await makePerson();
    await createPartners(id);
    await setPartner(id, { termsAcceptedAt: new Date().toISOString() });
    return id;
  }

  async function openStore(id: string, referrer: string | null = null) {
    const sub = `pi-${tag}-${people.indexOf(id)}`;
    await d.db.execute(sql`
      INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, status, referred_by_seller_id, referred_at)
      VALUES (${id}, ${sub}, ${sub}, ${sub}, ${sub}, ${`${sub}@example.com`}, 'approved', ${referrer}, ${referrer ? new Date().toISOString() : null})`);
    return sub;
  }

  async function makeMerchant(referrer: string) {
    const id = await makePerson();
    return { id, name: await openStore(id, referrer) };
  }

  /** What a payment does once its top-up is marked succeeded. */
  async function pay(sellerId: string, amount: string) {
    const [row] = await d.db.insert(d.sellerWalletTopUps).values({ sellerId, amount, provider: "kashier", status: "succeeded" }).returning();
    return d.db.transaction((tx) => referrals.postReferralCommission(tx, { id: row!.id, sellerId, amount, credit: { amount, currency: "EGP" } }));
  }

  const signUp = (userId: string, referralCode: string, displayName = "Noon") =>
    ensureSellerAccount({ userId, email: "merchant@example.test", subdomain: `pi-${tag}-s${people.length}`, phone: "01099997777", displayName, referralCode });

  const partnerRow = async (id: string) => (await d.db.select().from(d.partners).where(eq(d.partners.id, id)))[0]!;
  const setPartner = (id: string, set: Partial<typeof d.partners.$inferInsert>) => d.db.update(d.partners).set(set).where(eq(d.partners.id, id));
  const rows = (id: string) =>
    d.db.select().from(d.partnerNotifications).where(eq(d.partnerNotifications.partnerId, id)).orderBy(d.partnerNotifications.type);
  const ring = (partnerId: string, type: PartnerBell, key = randomUUID(), data: Record<string, unknown> = {}) =>
    d.db.transaction((tx) => bell.ringPartner(tx, { partnerId, type, data, dedupeKey: `${type}:${key}` }));

  const taken = async (limit?: number) => (await bell.takePartnerMail(limit)).filter((mail) => people.includes(mail.partnerId));

  /** While it runs, the database refuses a write for one partner, with their data in its answer. */
  async function whileRefused(table: "partner_notifications", partnerId: string, run: () => Promise<void>) {
    await d.db.execute(sql.raw(`
      CREATE FUNCTION qa_refuse() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'qa: refused %', to_jsonb(new); END $$;
      CREATE TRIGGER qa_refuse BEFORE INSERT OR UPDATE ON ${table} FOR EACH ROW WHEN (new.partner_id = '${partnerId}') EXECUTE FUNCTION qa_refuse();
    `));
    try {
      await run();
    } finally {
      await d.db.execute(sql.raw(`DROP TRIGGER qa_refuse ON ${table}; DROP FUNCTION qa_refuse();`));
    }
  }

  describe("the bells", () => {
    it("rings once for a sign-up and once for the first payment", async () => {
      const id = await makePartner();
      const { referralCode } = await partnerRow(id);
      const merchant = await makePerson();
      expect(await signUp(merchant, referralCode)).toMatchObject({ success: true, data: { created: true } });
      expect(await signUp(merchant, referralCode)).toMatchObject({ success: true, data: { created: false } });
      // Never the merchant's login id: the partner reads this.
      const about = { merchantName: "Noon" };
      expect(await rows(id)).toMatchObject([{ type: "merchant_signed_up", dedupeKey: `merchant_signed_up:${merchant}`, data: about }]);
      expect((await rows(id))[0]!.data).toEqual(about);

      expect(await pay(merchant, "300.00")).toEqual({ posted: true });
      expect(await pay(merchant, "500.00")).toEqual({ posted: true });
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      expect((await rows(id)).map((r) => [r.dedupeKey, r.data])).toEqual([
        [`commission_earned:${today}`, { count: 2, amount: "160.00" }],
        [`first_payment:${merchant}`, about],
        [`merchant_signed_up:${merchant}`, about],
      ]);
      // A partner with no store has no seller bell.
      expect(await d.db.select().from(d.sellerNotifications).where(eq(d.sellerNotifications.sellerId, id))).toHaveLength(0);
    });

    it("a merchant who earned something before has no first payment left", async () => {
      const id = await makePartner();
      const merchant = await makeMerchant(id);
      await d.db.insert(d.referralCommissions).values({
        referrerSellerId: id, referredSellerId: merchant.id, topUpAmount: "300.00", amount: "60.00", kind: "percent", status: "reversed", reversedAt: new Date().toISOString(),
      });
      expect(await pay(merchant.id, "500.00")).toEqual({ posted: true });
      expect((await rows(id)).map((r) => r.type)).toEqual(["commission_earned"]);
    });

    it("payments of two merchants at once add up", async () => {
      const id = await makePartner();
      const merchants = [await makeMerchant(id), await makeMerchant(id)];
      await Promise.all(merchants.map((m) => pay(m.id, "300.00")));
      expect((await rows(id)).map((r) => [r.type, r.data])).toMatchObject([
        ["commission_earned", { count: 2, amount: "120.00" }],
        ["first_payment", {}],
        ["first_payment", {}],
      ]);
    });

    it("a commission the repair finds rings too", async () => {
      const key = "partners_commission_repair";
      const before = await d.db.select().from(d.platformSwitches).where(eq(d.platformSwitches.key, key));
      await d.db.delete(d.platformSwitches).where(eq(d.platformSwitches.key, key));
      await d.db.insert(d.platformSwitches).values({ key, enabled: true, changedAt: new Date().toISOString() });
      try {
        const id = await makePartner();
        const merchant = await makeMerchant(id);
        const [entry] = await d.db.insert(d.walletTransactions).values({ sellerId: merchant.id, type: "top_up", amount: "300.00", currency: "EGP" }).returning();
        await d.db.insert(d.sellerWalletTopUps).values({ sellerId: merchant.id, amount: "300.00", provider: "kashier", status: "succeeded", transactionId: entry!.id });
        expect(await money.repairMissingCommissions()).toEqual({ posted: 1 });
        expect((await rows(id)).map((r) => r.type)).toEqual(["commission_earned", "first_payment"]);
      } finally {
        await d.db.delete(d.platformSwitches).where(eq(d.platformSwitches.key, key));
        if (before.length) await d.db.insert(d.platformSwitches).values(before);
      }
    });

    it("a partner who is also a seller keeps the seller bell", async () => {
      const id = await makePartner();
      await openStore(id);
      await pay((await makeMerchant(id)).id, "300.00");
      expect(await d.db.select().from(d.sellerNotifications).where(eq(d.sellerNotifications.sellerId, id))).toMatchObject([
        { type: "referral_commission_earned", data: { count: 1, amount: "60.00" } },
      ]);
      expect((await rows(id)).map((r) => r.type)).toEqual(["commission_earned", "first_payment"]);
    });

    it("a failing bell never stops a sign-up", async () => {
      const errors = vi.spyOn(console, "error").mockImplementation(() => {});
      const id = await makePartner();
      const { referralCode } = await partnerRow(id);
      const merchant = await makePerson();
      await whileRefused("partner_notifications", id, async () => {
        expect(await signUp(merchant, referralCode, "Secret Name")).toMatchObject({ success: true, data: { created: true } });
        expect(await pay(merchant, "300.00")).toEqual({ posted: true });
      });
      const [seller] = await d.db.select().from(d.sellers).where(eq(d.sellers.id, merchant));
      expect(seller).toMatchObject({ referredBySellerId: id, displayName: "Secret Name" });
      expect(await d.db.select().from(d.stores).where(eq(d.stores.sellerId, merchant))).toHaveLength(1);
      expect(await d.db.select().from(d.referralCommissions).where(eq(d.referralCommissions.referrerSellerId, id))).toHaveLength(1);
      expect(await rows(id)).toHaveLength(0);
      // Logged with ids only.
      expect(errors).toHaveBeenCalledWith("[referrals] partner bell failed", expect.objectContaining({ type: "merchant_signed_up", partnerId: id }));
      expect(JSON.stringify(errors.mock.calls)).not.toContain("Secret Name");
    });

    it("a suspended partner still gets bells, a closed one gets none", async () => {
      const id = await makePartner();
      await setPartner(id, { status: "suspended" });
      await ring(id, "payout_rejected");
      expect(await rows(id)).toHaveLength(1);
      await d.db.execute(sql`SELECT close_partner_account(${id})`);
      await ring(id, "payout_rejected");
      expect(await rows(id)).toHaveLength(0);
      const nobody = randomUUID();
      const errors = vi.spyOn(console, "error");
      await ring(nobody, "payout_paid");
      expect(await rows(nobody)).toHaveLength(0);
      expect(errors).not.toHaveBeenCalled();
    });

    it("a bell that waits for a close is not left behind", async () => {
      const id = await makePartner();
      let waiting!: Promise<void>;
      await d.db.transaction(async (tx: Tx) => {
        await tx.execute(sql`SELECT close_partner_account(${id})`);
        waiting = ring(id, "payout_paid");
        await new Promise((resolve) => setTimeout(resolve, 300));
      });
      await waiting;
      expect(await rows(id)).toHaveLength(0);
    });

    it("lists the newest 50 of one partner, and marks only theirs as read", async () => {
      const [id, other] = [await makePartner(), await makePartner()];
      await d.db.execute(sql`
        INSERT INTO partner_notifications (partner_id, type, data, dedupe_key, created_at)
        SELECT ${id}::uuid, 'payout_paid', jsonb_build_object('n', n), 'k' || n, now() - n * interval '1 minute' FROM generate_series(1, 55) n`);
      await ring(other, "payout_paid");
      const list = await bell.listPartnerBells(id);
      expect(list.map((b) => b.data.n)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
      expect(list[0]).toEqual({ id: expect.any(String), type: "payout_paid", data: { n: 1 }, read: false, createdAt: expect.any(String) });
      await bell.markPartnerBellsRead(id);
      expect((await bell.listPartnerBells(id)).every((b) => b.read)).toBe(true);
      expect((await rows(id)).every((r) => r.readAt)).toBe(true);
      expect((await bell.listPartnerBells(other)).map((b) => b.read)).toEqual([false]);
    });

    it("a new commission makes the day's bell unread again", async () => {
      const id = await makePartner();
      const merchant = await makeMerchant(id);
      await pay(merchant.id, "300.00");
      await bell.markPartnerBellsRead(id);
      await pay(merchant.id, "300.00");
      expect((await bell.listPartnerBells(id)).map((b) => [b.type, b.read])).toEqual([["commission_earned", false], ["first_payment", true]]);
    });
  });

  describe("the emails", () => {
    const age = (id: string, minutes: number) =>
      d.db.execute(sql`UPDATE partner_notifications SET emailed_at = emailed_at - make_interval(mins => ${minutes}) WHERE partner_id = ${id}`);

    it("hands over what the email needs, and never a commission", async () => {
      const id = await makePartner();
      await setPartner(id, { locale: "en", name: "Mona" });
      await ring(id, "commission_earned", "day", { count: 1, amount: "60.00" });
      await ring(id, "payout_paid", "p1", { amount: "500.00" });
      expect(await taken()).toEqual([
        { id: expect.any(String), partnerId: id, type: "payout_paid", data: { amount: "500.00" }, name: "Mona", locale: "en", email: `qa-${id}@example.test` },
      ]);
    });

    it("two workers never take the same email", async () => {
      const id = await makePartner();
      for (let i = 0; i < 12; i++) await ring(id, "payout_paid", String(i));
      const batches = await Promise.all([taken(5), taken(5), taken(5), taken(5)]);
      const ids = batches.flat().map((mail) => mail.id);
      expect(new Set(ids).size).toBe(ids.length);
      ids.push(...(await taken(50)).map((mail) => mail.id));
      expect(new Set(ids).size).toBe(12);
      expect(ids).toHaveLength(12);
      expect(await taken()).toEqual([]);
    });

    it("finds the waiting ones through their index", async () => {
      const id = await makePartner();
      const execute = vi.spyOn(d.db, "execute");
      await taken();
      const query = execute.mock.calls[0]![0] as ReturnType<typeof sql>;
      const done = new Error("roll back");
      let plan = "";
      await d.db
        .transaction(async (tx: Tx) => {
          // Commissions have no email, so they pile up as rows that look like they wait.
          await tx.execute(sql`
            INSERT INTO partner_notifications (partner_id, type, dedupe_key)
            SELECT ${id}::uuid, 'commission_earned', 'k' || n FROM generate_series(1, 3000) n`);
          await tx.execute(sql`ANALYZE partner_notifications`);
          const lines = await tx.execute<{ "QUERY PLAN": string }>(sql`EXPLAIN ${query}`);
          plan = lines.map((line) => line["QUERY PLAN"]).join("\n");
          throw done;
        })
        .catch((error) => {
          if (error !== done) throw error;
        });
      expect(plan).toContain("partner_notifications_mail_idx");
    });

    it("skips a row another worker is taking, without waiting", async () => {
      const id = await makePartner();
      await ring(id, "payout_paid", "a");
      await ring(id, "payout_paid", "b");
      const [locked] = await rows(id);
      await d.db.transaction(async (tx: Tx) => {
        await tx.execute(sql`SELECT 1 FROM partner_notifications WHERE id = ${locked!.id} FOR UPDATE`);
        const mails = await taken();
        expect(mails).toHaveLength(1);
        expect(mails[0]!.id).not.toBe(locked!.id);
      });
    });

    it("a sent email never goes again", async () => {
      const id = await makePartner();
      await ring(id, "payout_paid");
      const [mail] = await taken();
      await bell.finishPartnerMail(mail!.id, true);
      await age(id, 600);
      expect(await taken()).toEqual([]);
      expect((await rows(id))[0]!.emailedAt).not.toBeNull();
    });

    it("a failed send, or a worker that stopped, is tried again later, three times in all", async () => {
      const id = await makePartner();
      await ring(id, "payout_paid");
      const [first] = await taken();
      await bell.finishPartnerMail(first!.id, false);
      expect(await taken()).toEqual([]);
      await age(id, 16);
      // This one stops before it says how it went.
      expect(await taken()).toHaveLength(1);
      await age(id, 16);
      expect(await taken()).toHaveLength(1);
      await age(id, 16);
      expect(await taken()).toEqual([]);
    });

    it("leaves what is older than 24 hours", async () => {
      const id = await makePartner();
      await ring(id, "payout_paid", "old");
      await ring(id, "payout_paid", "new");
      await d.db.execute(sql`UPDATE partner_notifications SET created_at = now() - interval '24 hours 1 minute' WHERE partner_id = ${id} AND dedupe_key = 'payout_paid:old'`);
      expect(await taken()).toHaveLength(1);
      expect(await taken()).toEqual([]);
    });

    it("an email switched off is never taken", async () => {
      const id = await makePartner();
      const all: PartnerBell[] = ["merchant_signed_up", "first_payment", "identity_verified", "identity_rejected", "payout_paid", "payout_rejected"];
      await setPartner(id, { emailMerchants: false });
      for (const type of all) await ring(id, type, "1");
      expect((await taken()).map((mail) => mail.type).sort()).toEqual(all.slice(2).sort());
      await setPartner(id, { emailMerchants: true, emailPayouts: false });
      for (const type of all) await ring(id, type, "2");
      expect((await taken()).map((mail) => mail.type).sort()).toEqual(all.slice(0, 2).sort());
      expect(await rows(id)).toHaveLength(12);
    });

    it("a seller who never joined gets the bell and no email, also not after joining", async () => {
      const id = await makePartner();
      const joined = (yes: boolean) => setPartner(id, { termsAcceptedAt: yes ? new Date().toISOString() : null });
      // Not joined when it rang, joined before a worker came.
      await joined(false);
      await ring(id, "merchant_signed_up", "a");
      await ring(id, "payout_paid", "a");
      await joined(true);
      expect(await taken()).toEqual([]);
      // Joined when it rang, not any more when the worker came.
      await ring(id, "payout_paid", "b");
      await joined(false);
      expect(await taken()).toEqual([]);
      await joined(true);
      expect(await taken()).toEqual([]);
      expect(await bell.listPartnerBells(id)).toHaveLength(3);
    });

    it("switching it on again sends nothing late", async () => {
      const id = await makePartner();
      const settings = (emailPayouts: boolean) => accounts.updatePartnerSettings(id, { emailPayouts });
      // Off when it rang, and no worker ran before it was on again.
      await settings(false);
      await ring(id, "payout_paid", "a");
      await settings(true);
      expect(await taken()).toEqual([]);
      // On when it rang, off when the worker came.
      await ring(id, "payout_paid", "b");
      await settings(false);
      expect(await taken()).toEqual([]);
      await settings(true);
      expect(await taken()).toEqual([]);
      // Switched off between two tries.
      await ring(id, "payout_paid", "c");
      expect(await taken()).toHaveLength(1);
      await settings(false);
      await age(id, 16);
      expect(await taken()).toEqual([]);
      await settings(true);
      await age(id, 16);
      expect(await taken()).toEqual([]);
      // A new one goes.
      await ring(id, "payout_paid", "d");
      expect(await taken()).toHaveLength(1);
    });
  });
});
