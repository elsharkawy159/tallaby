import { randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createAuthUsers } from "../../../db/src/testing/auth-users";
import { PARTNER_TERMS_VERSION } from "./partners.lib";
import { REFERRAL_CODE_RE } from "../referrals/referrals.lib";

/**
 * Partner accounts (F-202a) against a Postgres with 0242 applied: joining, the
 * code a seller shares, settings and closing. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

// The next codes to hand out, for the collision tests; then random ones as usual.
const nextCodes = vi.hoisted((): string[] => []);
vi.mock("../referrals/referrals.lib", async (original) => {
  const actual = await original<typeof import("../referrals/referrals.lib")>();
  return { ...actual, generateReferralCode: () => nextCodes.shift() ?? actual.generateReferralCode() };
});

type AppDb = typeof import("@workspace/db");
type Tx = Parameters<Parameters<AppDb["db"]["transaction"]>[0]>[0];

describe.skipIf(!TEST_DATABASE_URL)("partner accounts (integration)", { timeout: 60_000 }, () => {
  const tag = randomUUID().slice(0, 6);
  const SECRET = "test-secret";
  const INPUT = { name: "Mona Ali", phone: "01012345678", acceptTerms: true };
  const people: string[] = [];
  let d: AppDb;
  let p: typeof import("./partners.server");
  let referrals: typeof import("../referrals/referrals.server");
  let ensureSellerAccount: typeof import("../sellers/ensure-seller-account").ensureSellerAccount;
  let switchBefore: boolean | null = null;

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    p = await import("./partners.server");
    referrals = await import("../referrals/referrals.server");
    ({ ensureSellerAccount } = await import("../sellers/ensure-seller-account"));
    const [row] = await d.db.select().from(d.platformSwitches).where(eq(d.platformSwitches.key, "partners_open"));
    switchBefore = row?.enabled ?? null;
  }, 120_000);

  beforeEach(() => openJoining(true));
  afterEach(() => {
    nextCodes.length = 0;
  });

  afterAll(async () => {
    if (switchBefore === null) await d.db.delete(d.platformSwitches).where(eq(d.platformSwitches.key, "partners_open"));
    else await openJoining(switchBefore);
    if (people.length) {
      await d.db.delete(d.sellerSubdomainRedirects).where(inArray(d.sellerSubdomainRedirects.sellerId, people));
      await d.db.delete(d.users).where(inArray(d.users.id, people));
      // Both outlive the login (0242).
      await d.db.delete(d.referralCommissions).where(inArray(d.referralCommissions.referrerSellerId, people));
      await d.db.delete(d.partners).where(inArray(d.partners.id, people));
    }
  }, 120_000);

  const openJoining = (enabled: boolean) =>
    d.db.insert(d.platformSwitches).values({ key: "partners_open", enabled }).onConflictDoUpdate({ target: d.platformSwitches.key, set: { enabled } });

  async function makePerson() {
    const id = randomUUID();
    await createAuthUsers(id);
    await d.db.insert(d.users).values({ id, isGuest: false });
    people.push(id);
    return id;
  }

  /** A seller with a store, and no code or partner row. */
  async function makeSeller() {
    const id = await makePerson();
    const made = await ensureSellerAccount({ userId: id, email: null, subdomain: `pa-${tag}-${people.length}`, phone: `0101${String(people.length).padStart(7, "0")}` });
    expect(made.success).toBe(true);
    expect(await partnerRow(id)).toBeUndefined();
    return id;
  }

  const partnerRow = async (id: string) => (await d.db.select().from(d.partners).where(eq(d.partners.id, id)))[0];
  const sellerRow = async (id: string) => (await d.db.select().from(d.sellers).where(eq(d.sellers.id, id)))[0];
  const codeRow = async (id: string) => (await d.db.select().from(d.partnerCloseCodes).where(eq(d.partnerCloseCodes.id, id)))[0];
  const setPartner = (id: string, set: Partial<typeof d.partners.$inferInsert>) => d.db.update(d.partners).set(set).where(eq(d.partners.id, id));

  async function joined() {
    const id = await makePerson();
    expect(await p.joinPartners(id, INPUT)).toMatchObject({ success: true });
    return id;
  }

  async function closeCode(id: string) {
    const made = await p.createCloseCode(id, SECRET);
    if (!made || made === "rate_limited") throw new Error("no code");
    return made;
  }
  /** What the page showed: no balance and no open request. In piastres. */
  const NOTHING = { lost: 0, open: 0 };
  const wrong = (code: string) => (code === "000000" ? "000001" : "000000");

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

  describe("joining", () => {
    it("joins a person with no store", async () => {
      const id = await makePerson();
      const result = await p.joinPartners(id, { ...INPUT, phone: "+20 101 234 5678" });
      expect(result).toEqual({
        success: true,
        partner: {
          id,
          name: "Mona Ali",
          phone: "01012345678",
          locale: "ar",
          status: "active",
          statusReason: null,
          code: expect.stringMatching(REFERRAL_CODE_RE),
          terms: { percent: 20, months: 12 },
          termsAccepted: true,
          needsDetails: false,
          emailMerchants: true,
          emailPayouts: true,
          whatsappPromptSeen: false,
        },
      });
      expect((await partnerRow(id))!.termsVersion).toBe(PARTNER_TERMS_VERSION);
      expect(await sellerRow(id)).toBeUndefined();
      expect(await d.db.select().from(d.stores).where(eq(d.stores.sellerId, id))).toHaveLength(0);
      expect(await d.db.select().from(d.sellerWallet).where(eq(d.sellerWallet.sellerId, id))).toHaveLength(0);
    });

    it("refuses a new person while joining is closed", async () => {
      await openJoining(false);
      const id = await makePerson();
      expect(await p.joinPartners(id, INPUT)).toEqual({ success: false, error: "not_open" });
      expect(await partnerRow(id)).toBeUndefined();
    });

    it("says who may join: a seller always, anyone else once joining is open", async () => {
      const [person, seller] = [await makePerson(), await makeSeller()];
      expect([await p.canJoinPartners(person), await p.canJoinPartners(seller)]).toEqual([true, true]);
      await openJoining(false);
      expect([await p.canJoinPartners(person), await p.canJoinPartners(seller)]).toEqual([false, true]);
    });

    it("refuses a missing name, a bad phone and terms that weren't accepted", async () => {
      const id = await makePerson();
      for (const input of [null, { ...INPUT, name: " " }, { ...INPUT, phone: "123" }, { ...INPUT, acceptTerms: false }]) {
        expect(await p.joinPartners(id, input)).toEqual({ success: false, error: "invalid_input" });
      }
      expect(await partnerRow(id)).toBeUndefined();
    });

    it("lets a seller accept the terms while joining is closed, keeping the code", async () => {
      await openJoining(false);
      const id = await makeSeller();
      const code = await referrals.getOrCreateReferralCode(id);
      const before = await partnerRow(id);
      expect(await p.getPartner(id)).toMatchObject({ termsAccepted: false, needsDetails: false });
      // The page shows them only the terms.
      expect(await p.joinPartners(id, { acceptTerms: true })).toMatchObject({
        success: true,
        partner: { code, termsAccepted: true, name: before!.name, phone: before!.phone },
      });
    });

    it("lets a seller with no partner row join while joining is closed", async () => {
      await openJoining(false);
      const id = await makeSeller();
      expect(await p.joinPartners(id, { ...INPUT, phone: "nope" })).toEqual({ success: false, error: "invalid_input" });
      expect(await partnerRow(id)).toBeUndefined();
      const result = await p.joinPartners(id, INPUT);
      expect(result).toMatchObject({ success: true, partner: { name: "Mona Ali", phone: "01012345678", termsAccepted: true } });
      expect((await sellerRow(id))!.referralCode).toBe((await partnerRow(id))!.referralCode);
    });

    it("joining twice makes one row and one code", async () => {
      const id = await makePerson();
      const results = await Promise.all([p.joinPartners(id, INPUT), p.joinPartners(id, INPUT)]);
      const { referralCode, termsAcceptedAt } = (await partnerRow(id))!;
      for (const result of results) expect(result).toMatchObject({ success: true, partner: { code: referralCode } });
      // A third time keeps the day the terms were accepted.
      await p.joinPartners(id, INPUT);
      expect((await partnerRow(id))!.termsAcceptedAt).toBe(termsAcceptedAt);
    });

    it("tries another code when one is taken", async () => {
      const { referralCode: taken } = (await partnerRow(await joined()))!;
      const id = await makePerson();
      nextCodes.push(taken, taken);
      expect(await p.joinPartners(id, INPUT)).toMatchObject({ success: true });
      expect(nextCodes).toHaveLength(0);
      expect((await partnerRow(id))!.referralCode).not.toBe(taken);
    });

    it("saves nothing when a step fails, so a second try keeps the name and phone", async () => {
      const id = await makeSeller();
      // Refuses only the second step, for this person: accepting the terms.
      await d.db.execute(sql.raw(`
        CREATE FUNCTION qa_refuse_terms() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'qa: terms refused'; END $$;
        CREATE TRIGGER qa_refuse_terms BEFORE UPDATE ON partners FOR EACH ROW WHEN (new.id = '${id}') EXECUTE FUNCTION qa_refuse_terms();
      `));
      try {
        await expect(p.joinPartners(id, INPUT)).rejects.toThrow();
      } finally {
        await d.db.execute(sql.raw(`DROP TRIGGER qa_refuse_terms ON partners; DROP FUNCTION qa_refuse_terms();`));
      }
      expect(await partnerRow(id)).toBeUndefined();
      expect(await p.joinPartners(id, INPUT)).toMatchObject({ success: true, partner: { name: INPUT.name, phone: INPUT.phone, termsAccepted: true } });
    });

    it("never opens a closed account again", async () => {
      const id = await joined();
      await d.db.execute(sql`SELECT close_partner_account(${id})`);
      const before = await partnerRow(id);
      expect(await p.joinPartners(id, INPUT)).toEqual({ success: false, error: "closed" });
      expect(await partnerRow(id)).toEqual(before);
    });

    it("a suspended partner accepts the terms and stays suspended", async () => {
      const id = await makeSeller();
      await p.ensureSellerPartner(id);
      await setPartner(id, { status: "suspended", statusReason: "Fake shops" });
      expect(await p.joinPartners(id, INPUT)).toMatchObject({
        success: true,
        partner: { status: "suspended", statusReason: "Fake shops", termsAccepted: true },
      });
    });

    it("asks a reopened partner for the name that closing removed", async () => {
      const id = await joined();
      await d.db.execute(sql`SELECT close_partner_account(${id})`);
      await setPartner(id, { status: "active", reopenedAt: new Date().toISOString() });
      expect(await p.getPartner(id)).toMatchObject({ needsDetails: true, phone: null });
      expect(await p.joinPartners(id, { acceptTerms: true })).toEqual({ success: false, error: "invalid_input" });
      expect(await p.joinPartners(id, INPUT)).toMatchObject({ success: true, partner: { name: "Mona Ali", phone: "01012345678", needsDetails: false } });
    });
  });

  describe("a seller's code", () => {
    it("a seller's first visit writes the same code in both places", async () => {
      const id = await makeSeller();
      const codes = await Promise.all([p.ensureSellerPartner(id), p.ensureSellerPartner(id)]);
      const seller = (await sellerRow(id))!;
      expect(seller.referralCode).toMatch(REFERRAL_CODE_RE);
      expect(codes).toEqual([{ code: seller.referralCode }, { code: seller.referralCode }]);
      expect(await partnerRow(id)).toMatchObject({ referralCode: seller.referralCode, name: seller.displayName, phone: seller.supportPhone, termsAcceptedAt: null });
    });

    it("does the same without the trigger of 0242", async () => {
      const [fresh, withCode] = [await makeSeller(), await makeSeller()];
      await rolledBack(async (tx) => {
        await tx.execute(sql`DROP TRIGGER IF EXISTS sellers_mirror_partner ON sellers`);
        await tx.update(d.sellers).set({ referralCode: "QQQQQQ2" }).where(eq(d.sellers.id, withCode));
        expect(await p.ensureSellerPartner(withCode, tx)).toEqual({ code: "QQQQQQ2" });
        const made = await p.ensureSellerPartner(fresh, tx);
        const rows = await tx
          .select({ id: d.partners.id, partner: d.partners.referralCode, seller: d.sellers.referralCode })
          .from(d.partners)
          .innerJoin(d.sellers, eq(d.sellers.id, d.partners.id))
          .where(inArray(d.partners.id, [fresh, withCode]));
        expect(rows).toHaveLength(2);
        expect(rows).toContainEqual({ id: fresh, partner: made!.code, seller: made!.code });
        expect(rows).toContainEqual({ id: withCode, partner: "QQQQQQ2", seller: "QQQQQQ2" });
      });
    });

    it("a partner who opens a store later keeps their code", async () => {
      const id = await joined();
      const { referralCode } = (await partnerRow(id))!;
      await ensureSellerAccount({ userId: id, email: null, subdomain: `pa-${tag}-later`, phone: "01099998888" });
      expect(await referrals.getOrCreateReferralCode(id)).toBe(referralCode);
      expect((await sellerRow(id))!.referralCode).toBe(referralCode);
      expect((await partnerRow(id))!.name).toBe("Mona Ali");
    });

    it("tries another code when one is taken, also inside a transaction", async () => {
      const { referralCode: taken } = (await partnerRow(await joined()))!;
      const id = await makeSeller();
      nextCodes.push(taken);
      const code = await d.db.transaction((tx) => referrals.getOrCreateReferralCode(id, tx));
      expect(code).toMatch(REFERRAL_CODE_RE);
      expect(code).not.toBe(taken);
      expect((await sellerRow(id))!.referralCode).toBe(code);
    });

    it("gives a suspended partner the code, and a closed one or a person with no store nothing", async () => {
      const id = await makeSeller();
      const { code } = (await p.ensureSellerPartner(id))!;
      await setPartner(id, { status: "suspended" });
      expect(await p.ensureSellerPartner(id)).toEqual({ code });
      await d.db.execute(sql`SELECT close_partner_account(${id})`);
      expect(await p.ensureSellerPartner(id)).toBeNull();
      expect(await referrals.getReferralOverview(id)).toBeNull();
      expect(await p.ensureSellerPartner(await makePerson())).toBeNull();
    });
  });

  describe("settings", () => {
    it("saves the partner's own settings and nothing else", async () => {
      const [id, other] = [await joined(), await joined()];
      const before = await partnerRow(id);
      const otherBefore = await partnerRow(other);
      const input = { name: " Mona  Said ", phone: "٠١١١٢٣٤٥٦٧٨", locale: "en", emailMerchants: false, emailPayouts: false, id: other, status: "suspended", referralCode: "AAAAAAA" };
      expect(await p.updatePartnerSettings(id, input)).toEqual({ success: true });
      expect(await partnerRow(id)).toEqual({ ...before, name: "Mona Said", phone: "01112345678", locale: "en", emailMerchants: false, emailPayouts: false, updatedAt: expect.any(String) });
      expect(await partnerRow(other)).toEqual(otherBefore);
      // One field alone leaves the rest.
      expect(await p.updatePartnerSettings(id, { emailPayouts: true })).toEqual({ success: true });
      expect(await p.getPartner(id)).toMatchObject({ name: "Mona Said", locale: "en", emailMerchants: false, emailPayouts: true });
    });

    it("refuses bad input and a closed account", async () => {
      const id = await joined();
      for (const input of [null, { name: "" }, { phone: "12" }, { locale: "fr" }, { emailPayouts: "yes" }]) {
        expect(await p.updatePartnerSettings(id, input)).toEqual({ success: false });
      }
      await d.db.execute(sql`SELECT close_partner_account(${id})`);
      expect(await p.updatePartnerSettings(id, { name: "Mona" })).toEqual({ success: false });
      expect((await partnerRow(id))!.name).toBe("Closed partner");
    });

    it("remembers the first time the WhatsApp prompt was answered", async () => {
      const id = await joined();
      await p.markWhatsappPromptSeen(id);
      const { whatsappPromptSeenAt } = (await partnerRow(id))!;
      expect((await p.getPartner(id))!.whatsappPromptSeen).toBe(true);
      await p.markWhatsappPromptSeen(id);
      expect((await partnerRow(id))!.whatsappPromptSeenAt).toBe(whatsappPromptSeenAt);
    });
  });

  describe("closing", () => {
    it("closing gives up the balance and nothing else", async () => {
      const id = await makeSeller();
      await p.joinPartners(id, INPUT);
      await d.db.insert(d.referralCommissions).values({ referrerSellerId: id, topUpAmount: "3500.00", amount: "700.00", kind: "percent" });
      const seller = await sellerRow(id);
      const stores = await d.db.select().from(d.stores).where(eq(d.stores.sellerId, id));
      expect(stores).toHaveLength(1);

      const { code } = await closeCode(id);
      expect(await p.closePartner(id, code, SECRET, { lost: 70_000, open: 0 })).toEqual({ success: true });

      expect(await partnerRow(id)).toMatchObject({ status: "closed", forfeited: "700.00", name: "Closed partner", phone: null, termsAcceptedAt: null });
      expect(await d.db.select().from(d.referralCommissions).where(eq(d.referralCommissions.referrerSellerId, id))).toMatchObject([{ amount: "700.00", status: "earned" }]);
      expect(await sellerRow(id)).toEqual(seller);
      expect(await d.db.select().from(d.stores).where(eq(d.stores.sellerId, id))).toEqual(stores);
      // The code is gone with the account.
      expect(await p.closePartner(id, code, SECRET, NOTHING)).toEqual({ success: false, error: "no_code" });
      expect(await p.createCloseCode(id, SECRET)).toBeNull();
    });

    it("keeps only the code's HMAC", async () => {
      const id = await joined();
      const made = await closeCode(id);
      expect(made.code).toMatch(/^\d{6}$/);
      const row = (await codeRow(made.id))!;
      expect(row.codeHash).toMatch(/^[0-9a-f]{64}$/);
      expect(Date.parse(row.expiresAt) - Date.parse(row.createdAt)).toBe(10 * 60_000);
      expect(await p.closePartner(id, made.code, "another-secret", NOTHING)).toEqual({ success: false, error: "wrong_code" });
    });

    it("dates a code when it is made, not when its request started waiting", async () => {
      const id = await joined();
      let request!: ReturnType<typeof closeCode>;
      const released = await d.db.transaction(async (tx) => {
        await tx.select().from(d.partners).where(eq(d.partners.id, id)).for("update");
        request = closeCode(id);
        await new Promise((resolve) => setTimeout(resolve, 500));
        const [row] = await tx.execute<{ at: string }>(sql`SELECT clock_timestamp()::text AS at`);
        return Date.parse(row!.at);
      });
      const row = (await codeRow((await request).id))!;
      expect(Date.parse(row.createdAt)).toBeGreaterThanOrEqual(released);
      expect(Date.parse(row.expiresAt) - Date.parse(row.createdAt)).toBe(10 * 60_000);
    });

    it("a wrong code five times ends the code", async () => {
      const id = await joined();
      const { code } = await closeCode(id);
      for (let i = 0; i < 5; i++) expect(await p.closePartner(id, wrong(code), SECRET, NOTHING)).toEqual({ success: false, error: "wrong_code" });
      expect(await p.closePartner(id, code, SECRET, NOTHING)).toEqual({ success: false, error: "no_code" });
      expect((await partnerRow(id))!.status).toBe("active");
    });

    it("counts tries sent together one by one", async () => {
      const id = await joined();
      const made = await closeCode(id);
      const results = await Promise.all(Array.from({ length: 9 }, () => p.closePartner(id, wrong(made.code), SECRET, NOTHING)));
      expect(results.filter((r) => !r.success && r.error === "wrong_code")).toHaveLength(5);
      expect(results.filter((r) => !r.success && r.error === "no_code")).toHaveLength(4);
      expect((await codeRow(made.id))!.attempts).toBe(5);
    });

    it("the right code sent twice at once closes once", async () => {
      const id = await joined();
      const { code } = await closeCode(id);
      const results = await Promise.all([p.closePartner(id, code, SECRET, NOTHING), p.closePartner(id, code, SECRET, NOTHING)]);
      expect(results.filter((r) => r.success)).toHaveLength(1);
      expect((await partnerRow(id))!.status).toBe("closed");
    });

    it("takes a code typed with Arabic digits, never an expired, older or somebody else's one", async () => {
      const id = await joined();
      const other = await closeCode(await joined());
      expect(await p.closePartner(id, other.code, SECRET, NOTHING)).toEqual({ success: false, error: "no_code" });
      const old = await closeCode(id);
      const made = await closeCode(id);
      if (old.code !== made.code) expect(await p.closePartner(id, old.code, SECRET, NOTHING)).toEqual({ success: false, error: "wrong_code" });
      const live = (await codeRow(made.id))!.expiresAt;
      await d.db.update(d.partnerCloseCodes).set({ expiresAt: new Date(Date.now() - 1000).toISOString() }).where(eq(d.partnerCloseCodes.id, made.id));
      expect(await p.closePartner(id, made.code, SECRET, NOTHING)).toEqual({ success: false, error: "no_code" });
      await d.db.update(d.partnerCloseCodes).set({ expiresAt: live }).where(eq(d.partnerCloseCodes.id, made.id));
      const arabic = made.code.replace(/\d/g, (digit) => "٠١٢٣٤٥٦٧٨٩"[Number(digit)]!);
      expect(await p.closePartner(id, ` ${arabic} `, SECRET, NOTHING)).toEqual({ success: true });
    });

    it("sends three codes an hour, also when asked at once", async () => {
      const id = await joined();
      const made = await Promise.all(Array.from({ length: 5 }, () => p.createCloseCode(id, SECRET)));
      expect(made.filter((r) => r === "rate_limited")).toHaveLength(2);
      await d.db.update(d.partnerCloseCodes).set({ createdAt: new Date(Date.now() - 61 * 60_000).toISOString() }).where(eq(d.partnerCloseCodes.partnerId, id));
      expect(await p.createCloseCode(id, SECRET)).toMatchObject({ code: expect.any(String) });
    });

    it("makes no code for a person who isn't a partner", async () => {
      expect(await p.createCloseCode(randomUUID(), SECRET)).toBeNull();
    });
  });
});
