import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createAuthUsers, createPartners } from "../../../db/src/testing/auth-users";

/**
 * Admin › Partners (F-202a) against a Postgres with 0242 applied: ID checks,
 * withdrawals, suspending and reopening, and cancelled commissions. Skipped when
 * TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

type AppDb = typeof import("@workspace/db");

describe.skipIf(!TEST_DATABASE_URL)("Admin partners (integration)", { timeout: 60_000 }, () => {
  const tag = randomUUID().slice(0, 6);
  const DESTINATION = { method: "vodafone_cash", holderName: "Omar Ali", phone: "01012345678" };
  const REASON = "Looks fake";
  const people: string[] = [];
  let d: AppDb;
  let lib: typeof import("./referrals-admin.server") & typeof import("./partner-traffic.server");
  let todo: typeof import("./todo.server");
  let partners: typeof import("../partners/server");
  let referrals: typeof import("../referrals/referrals.server");
  let admin: string;

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    lib = { ...(await import("./referrals-admin.server")), ...(await import("./partner-traffic.server")) };
    todo = await import("./todo.server");
    partners = await import("../partners/server");
    referrals = await import("../referrals/referrals.server");
    admin = await makeAdmin();
  }, 180_000);

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    if (!people.length) return;
    // The audit rows stay: the log is append-only.
    await d.db.delete(d.adminNotifications).where(inArray(sql`${d.adminNotifications.data}->>'partnerId'`, people));
    await d.db.update(d.sellers).set({ referredBySellerId: null }).where(inArray(d.sellers.id, people));
  }, 120_000);

  async function makePerson(role: "customer" | "admin" = "customer") {
    const id = randomUUID();
    await createAuthUsers(id);
    await d.db.insert(d.users).values({ id, isGuest: false, role, isVerified: true });
    people.push(id);
    return id;
  }
  const makeAdmin = () => makePerson("admin");

  /** A partner who joined and has no store. */
  async function makePartner(name = "Omar Ali") {
    const id = await makePerson();
    await createPartners(id);
    await setPartner(id, { name, phone: "01012345678", termsAcceptedAt: new Date().toISOString() });
    return id;
  }

  async function openStore(id: string, referrer: string | null = null, phone: string | null = null) {
    const sub = `pa-${tag}-${people.indexOf(id)}`;
    await d.db.insert(d.sellers).values({
      id,
      businessName: sub,
      displayName: sub,
      slug: sub,
      subdomain: sub,
      supportEmail: `${sub}@example.com`,
      supportPhone: phone,
      status: "approved",
      referredBySellerId: referrer,
      referredAt: referrer ? new Date().toISOString() : null,
    });
    return sub;
  }

  async function makeMerchant(referrer: string, phone: string | null = null) {
    const id = await makePerson();
    return { id, name: await openStore(id, referrer, phone) };
  }

  const setPartner = (id: string, set: Partial<typeof d.partners.$inferInsert>) => d.db.update(d.partners).set(set).where(eq(d.partners.id, id));
  const partnerRow = async (id: string) => (await d.db.select().from(d.partners).where(eq(d.partners.id, id)))[0]!;
  const close = (id: string) => d.db.execute(sql`SELECT close_partner_account(${id})`);
  /** Deletes a login the way Supabase does: the user, the store and their rows go with it. */
  const deleteLogin = (id: string) => d.db.execute(sql`DELETE FROM auth.users WHERE id = ${id}`);

  async function earn(partnerId: string, amount: string, merchant?: { id: string; name: string }) {
    const [row] = await d.db
      .insert(d.referralCommissions)
      .values({
        referrerSellerId: partnerId,
        referredSellerId: merchant?.id,
        merchantAccountId: merchant?.id,
        merchantName: merchant?.name,
        topUpAmount: "9000.00",
        amount,
        kind: "percent",
      })
      .returning();
    return row!.id;
  }
  const commission = async (id: string) => (await d.db.select().from(d.referralCommissions).where(eq(d.referralCommissions.id, id)))[0]!;

  async function requestPayout(partnerId: string, amount = "600.00") {
    const [row] = await d.db
      .insert(d.referralPayouts)
      .values({ referrerSellerId: partnerId, amount, method: DESTINATION.method, destination: DESTINATION })
      .returning();
    return row!.id;
  }
  const payout = async (id: string) => (await d.db.select().from(d.referralPayouts).where(eq(d.referralPayouts.id, id)))[0]!;
  const openPayout = async (partnerId: string) => (await lib.listReferralPayoutsForAdmin("open")).find((row) => row.partnerId === partnerId);

  const newIdNumber = () => `2${String(Math.floor(Math.random() * 1e13)).padStart(13, "0")}`;
  async function sendIdentity(partnerId: string, idNumber = newIdNumber(), legalName = "Omar Ali") {
    expect(await partners.submitIdentity(partnerId, { legalName, idType: "national_id", idNumber })).toEqual({ success: true });
    return waitingIdentity(partnerId);
  }
  const waitingIdentity = async (partnerId: string) => (await lib.listPartnerIdentitiesForAdmin()).find((row) => row.partnerId === partnerId)!;
  const identity = async (partnerId: string) =>
    (await d.db.select().from(d.partnerIdentities).where(eq(d.partnerIdentities.partnerId, partnerId)))[0];

  const audit = (partnerId: string) =>
    d.db
      .select()
      .from(d.adminAuditLog)
      .where(and(eq(d.adminAuditLog.targetType, "partner"), eq(d.adminAuditLog.targetId, partnerId)))
      .orderBy(desc(d.adminAuditLog.createdAt));
  const bells = (partnerId: string) => partners.listPartnerBells(partnerId);
  const sellerBells = (id: string) => d.db.select().from(d.sellerNotifications).where(eq(d.sellerNotifications.sellerId, id));
  const available = async (partnerId: string) => ((await partners.getPartnerBalance(d.db, partnerId)).available / 100).toFixed(2);
  const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  /** Both decisions reach the locked partner before either goes on. */
  async function atOnce<T>(partnerId: string, a: () => Promise<T>, b: () => Promise<T>): Promise<T[]> {
    let both!: Promise<T[]>;
    await d.db.transaction(async (tx) => {
      await tx.select({ id: d.partners.id }).from(d.partners).where(eq(d.partners.id, partnerId)).for("update");
      both = Promise.all([a(), b()]);
      await pause(400);
    });
    return both;
  }

  it("refuses someone who isn't an admin", async () => {
    const id = await makePartner();
    const merchant = await makeMerchant(id);
    const commissionId = await earn(id, "100.00", merchant);
    const payoutId = await requestPayout(id);
    const { submittedAt } = await sendIdentity(id);
    const writes = [
      (actor: string) => lib.markReferralPayoutPaid(actor, { payoutId, reference: "TRX-1" }),
      (actor: string) => lib.rejectReferralPayout(actor, { payoutId, reason: REASON }),
      (actor: string) => lib.verifyPartnerIdentity(actor, { partnerId: id, submittedAt }),
      (actor: string) => lib.rejectPartnerIdentity(actor, { partnerId: id, submittedAt, reason: REASON }),
      (actor: string) => lib.setPartnerStatus(actor, { partnerId: id, status: "suspended", reason: REASON }),
      (actor: string) => lib.reverseReferralCommissions(actor, { merchantAccountId: merchant.id, reason: REASON }),
      (actor: string) => lib.reverseReferralCommission(actor, { commissionId, reason: REASON }),
    ];
    for (const actor of [id, merchant.id, "nobody"]) {
      for (const write of writes) expect(await write(actor)).toEqual({ success: false, error: "not_admin" });
    }
    expect(await audit(id)).toEqual([]);
    expect(await commission(commissionId)).toMatchObject({ status: "earned" });
    expect(await payout(payoutId)).toMatchObject({ status: "requested" });
    expect(await identity(id)).toMatchObject({ status: "submitted" });
    expect(await partnerRow(id)).toMatchObject({ status: "active" });
  });

  it("an admin can't decide on their own partner account; another admin can", async () => {
    const own = { success: false, error: "own_account" };
    const self = await makeAdmin();
    await createPartners(self);
    await openStore(self);
    // Opening a store made the login an unverified seller.
    await d.db.update(d.users).set({ role: "admin", isVerified: true }).where(eq(d.users.id, self));
    await earn(self, "600.00");
    const payoutId = await requestPayout(self);
    const { submittedAt } = await sendIdentity(self);
    // The id as a browser could send it: the row's own id is what counts.
    const decisions = (partnerId: string) => ({
      pay: (actor: string) => lib.markReferralPayoutPaid(actor, { payoutId, reference: "TRX-1" }),
      refuse: (actor: string) => lib.rejectReferralPayout(actor, { payoutId, reason: REASON }),
      verify: (actor: string) => lib.verifyPartnerIdentity(actor, { partnerId, submittedAt }),
      reject: (actor: string) => lib.rejectPartnerIdentity(actor, { partnerId, submittedAt, reason: REASON }),
      suspend: (actor: string) => lib.setPartnerStatus(actor, { partnerId, status: "suspended", reason: REASON }),
      reopen: (actor: string) => lib.setPartnerStatus(actor, { partnerId, status: "active", reason: REASON }),
    });
    const state = async () => ({
      partner: await partnerRow(self),
      payout: await payout(payoutId),
      identity: await identity(self),
      balance: await partners.getPartnerBalance(d.db, self),
      audit: await audit(self),
      bells: [await bells(self), await sellerBells(self)],
    });

    const before = await state();
    expect(before.audit).toEqual([]);
    for (const id of [self, self.toUpperCase()]) {
      const { reopen, ...rest } = decisions(id);
      for (const decide of Object.values(rest)) expect(await decide(self)).toEqual(own);
      expect(await state()).toEqual(before);
      await setPartner(self, { status: "suspended" });
      expect(await reopen(self)).toEqual(own);
      expect(await partnerRow(self)).toMatchObject({ status: "suspended" });
      await setPartner(self, { status: "active" });
    }
    expect(await state()).toEqual(before);

    const { pay, refuse, verify, reject, suspend, reopen } = decisions(self);
    for (const decide of [reject, refuse, suspend, reopen]) expect(await decide(admin)).toMatchObject({ success: true });
    const again = await requestPayout(self);
    const sent = await sendIdentity(self);
    expect(await lib.verifyPartnerIdentity(admin, { partnerId: self, submittedAt: sent.submittedAt })).toMatchObject({ success: true });
    expect(await lib.markReferralPayoutPaid(admin, { payoutId: again, reference: "TRX-2" })).toMatchObject({ success: true });
    // Those of before are decided already.
    expect(await pay(admin)).toEqual({ success: false, error: "already_reviewed" });
    expect(await verify(admin)).toEqual({ success: false, error: "changed" });
    expect(await audit(self)).toHaveLength(6);
  });

  it("an admin may cancel a commission of their own", async () => {
    const self = await makeAdmin();
    await createPartners(self);
    const merchant = await makeMerchant(self);
    const [one] = [await earn(self, "100.00", merchant), await earn(self, "40.00", merchant)];
    expect(await lib.reverseReferralCommission(self, { commissionId: one, reason: REASON })).toMatchObject({ success: true });
    expect(await lib.reverseReferralCommissions(self, { merchantAccountId: merchant.id, reason: REASON })).toMatchObject({ success: true });
    expect(await available(self)).toBe("0.00");
  });

  it("logs the partner by the id of the row, however it was sent", async () => {
    const id = await makePartner();
    expect(await lib.setPartnerStatus(admin, { partnerId: id.toUpperCase(), status: "suspended", reason: REASON })).toMatchObject({ success: true });
    expect(await audit(id)).toHaveLength(1);
  });

  describe("withdrawals", () => {
    it("pays a partner with no store and keeps the record after their login is deleted", async () => {
      const id = await makePartner();
      await earn(id, "600.00");
      const payoutId = await requestPayout(id);
      const seller = vi.spyOn(console, "error");
      expect(await lib.markReferralPayoutPaid(admin, { payoutId, reference: "TRX-7788" })).toEqual({ success: true, data: { payoutId } });
      // No seller bell is tried for a person with no store.
      expect(seller).not.toHaveBeenCalled();
      expect(await payout(payoutId)).toMatchObject({ status: "paid", reference: "TRX-7788", reviewedBy: admin, destination: DESTINATION });
      expect(await bells(id)).toMatchObject([{ type: "payout_paid", data: { amount: "600.00", payoutId, reference: "TRX-7788" } }]);

      await deleteLogin(id);
      expect(await audit(id)).toMatchObject([
        { action: "referral_payout_paid", actorId: admin, sellerId: null, targetType: "partner", targetId: id, after: { status: "paid", payoutId } },
      ]);
      expect(await payout(payoutId)).toMatchObject({ status: "paid", amount: "600.00", destination: {} });
    });

    it("lists a partner with no store in the withdrawal requests", async () => {
      const id = await makePartner("Mona Saad");
      const payoutId = await requestPayout(id);
      expect(await openPayout(id)).toMatchObject({
        id: payoutId,
        partnerName: "Mona Saad",
        partnerPhone: "01012345678",
        partnerStatus: "active",
        destination: DESTINATION,
        destinationRemoved: false,
        checkedName: null,
        nameMatches: null,
      });
      const [waiting] = (await todo.listTodoForAdmin("referral_payout", 1000)).filter((row) => row.id === payoutId);
      expect(waiting).toMatchObject({ sellerId: null, data: { amount: "600.00", partner: "Mona Saad" } });
    });

    it("says how much is missing when commissions were cancelled after the request", async () => {
      const id = await makePartner();
      await earn(id, "500.00");
      const commissionId = await earn(id, "200.00");
      const payoutId = await requestPayout(id, "700.00");
      expect(await openPayout(id)).toMatchObject({ missing: null });
      await lib.reverseReferralCommission(admin, { commissionId, reason: REASON });
      expect(await openPayout(id)).toMatchObject({ missing: "200.00" });
      await lib.markReferralPayoutPaid(admin, { payoutId, reference: "TRX-1" });
      const done = (await lib.listReferralPayoutsForAdmin("done")).find((row) => row.id === payoutId);
      expect(done).toMatchObject({ missing: null });
    });

    it("shows the checked name beside the holder", async () => {
      const id = await makePartner();
      await requestPayout(id);
      const { submittedAt } = await sendIdentity(id, undefined, "أحمد علي");
      expect(await openPayout(id)).toMatchObject({ checkedName: null });
      await lib.verifyPartnerIdentity(admin, { partnerId: id, submittedAt });
      expect(await openPayout(id)).toMatchObject({ checkedName: "أحمد علي", nameMatches: false });

      const seller = await makePartner();
      await openStore(seller);
      await requestPayout(seller);
      await d.db.insert(d.tallabyPayKyc).values({ sellerId: seller, legalName: "omar  ali", idType: "national_id", idNumber: newIdNumber(), status: "verified", verifiedAt: new Date().toISOString() });
      expect(await openPayout(seller)).toMatchObject({ checkedName: "omar  ali", nameMatches: true });
    });

    it("a refusal gives the amount back and rings both bells of a seller", async () => {
      const id = await makePartner();
      await openStore(id);
      await earn(id, "600.00");
      const payoutId = await requestPayout(id);
      expect(await available(id)).toBe("0.00");
      expect(await lib.rejectReferralPayout(admin, { payoutId, reason: "Wrong number" })).toMatchObject({ success: true });
      expect(await available(id)).toBe("600.00");
      expect(await payout(payoutId)).toMatchObject({ status: "rejected", rejectionReason: "Wrong number", destination: DESTINATION });
      expect(await bells(id)).toMatchObject([{ type: "payout_rejected", data: { amount: "600.00", payoutId, reason: "Wrong number" } }]);
      expect((await sellerBells(id)).map((bell) => bell.type)).toContain("referral_payout_rejected");
      expect(await audit(id)).toMatchObject([{ action: "referral_payout_rejected", sellerId: null, reason: "Wrong number" }]);
      expect(JSON.stringify(await audit(id))).not.toContain(DESTINATION.phone);
    });

    it("refusing a closed partner's request gives the money up and removes the account", async () => {
      const id = await makePartner();
      await openStore(id);
      await earn(id, "650.00");
      const payoutId = await requestPayout(id);
      await close(id);
      expect(await partnerRow(id)).toMatchObject({ forfeited: "50.00" });
      expect(await payout(payoutId)).toMatchObject({ destination: DESTINATION });
      expect(await lib.rejectReferralPayout(admin, { payoutId, reason: REASON })).toMatchObject({ success: true });
      expect(await payout(payoutId)).toMatchObject({ status: "rejected", destination: {} });
      expect(await partnerRow(id)).toMatchObject({ forfeited: "650.00" });
      expect(await available(id)).toBe("0.00");
      expect(await bells(id)).toEqual([]);
      expect(await sellerBells(id)).toEqual([]);
      const done = (await lib.listReferralPayoutsForAdmin("done")).find((row) => row.id === payoutId);
      expect(done).toMatchObject({ destination: null, destinationRemoved: true, partnerStatus: "closed" });
    });

    it("paying a closed partner's request only removes the account", async () => {
      const id = await makePartner();
      await openStore(id);
      await earn(id, "650.00");
      const payoutId = await requestPayout(id);
      await close(id);
      expect(await lib.markReferralPayoutPaid(admin, { payoutId, reference: "TRX-1" })).toMatchObject({ success: true });
      expect(await payout(payoutId)).toMatchObject({ status: "paid", destination: {} });
      expect(await sellerBells(id)).toEqual([]);
      expect(await partnerRow(id)).toMatchObject({ forfeited: "50.00" });
      expect(await available(id)).toBe("0.00");
    });

    it("a commission cancelled while a closed partner's request waits isn't given up twice", async () => {
      const id = await makePartner();
      const commissionId = await earn(id, "700.00");
      const payoutId = await requestPayout(id, "700.00");
      await close(id);
      expect(await lib.reverseReferralCommission(admin, { commissionId, reason: REASON })).toMatchObject({ success: true });
      expect(await lib.rejectReferralPayout(admin, { payoutId, reason: REASON })).toMatchObject({ success: true });
      expect(await partnerRow(id)).toMatchObject({ forfeited: "0.00" });
      expect(await available(id)).toBe("0.00");
    });

    it("two admins at once: one decides, the other is told", async () => {
      const id = await makePartner();
      await earn(id, "600.00");
      const payoutId = await requestPayout(id);
      const other = await makeAdmin();
      const results = await atOnce<{ success: boolean }>(
        id,
        () => lib.markReferralPayoutPaid(admin, { payoutId, reference: "TRX-1" }),
        () => lib.rejectReferralPayout(other, { payoutId, reason: REASON }),
      );
      expect(results.filter((result) => result.success)).toHaveLength(1);
      expect(results).toContainEqual({ success: false, error: "already_reviewed" });
      expect(await audit(id)).toHaveLength(1);
      expect(await bells(id)).toHaveLength(1);
    });

    it("a close at the same moment leaves no account behind", async () => {
      const id = await makePartner();
      await earn(id, "600.00");
      const payoutId = await requestPayout(id);
      let decision!: ReturnType<typeof lib.rejectReferralPayout>;
      await d.db.transaction(async (tx) => {
        await tx.execute(sql`SELECT close_partner_account(${id})`);
        decision = lib.rejectReferralPayout(admin, { payoutId, reason: REASON });
        await pause(300);
      });
      expect(await decision).toMatchObject({ success: true });
      expect(await payout(payoutId)).toMatchObject({ status: "rejected", destination: {} });
      expect(await partnerRow(id)).toMatchObject({ status: "closed", forfeited: "600.00" });
    });

    it("says when a request is gone or was handled", async () => {
      expect(await lib.markReferralPayoutPaid(admin, { payoutId: randomUUID(), reference: "TRX-1" })).toEqual({ success: false, error: "not_found" });
      const id = await makePartner();
      const payoutId = await requestPayout(id);
      await lib.markReferralPayoutPaid(admin, { payoutId, reference: "TRX-1" });
      expect(await lib.rejectReferralPayout(admin, { payoutId, reason: REASON })).toEqual({ success: false, error: "already_reviewed" });
      expect(await lib.rejectReferralPayout(admin, { payoutId, reason: " " })).toEqual({ success: false, error: "invalid_input" });
    });
  });

  describe("ID checks", () => {
    it("warns when two partners use one ID number", async () => {
      const idNumber = newIdNumber();
      const [first, second, alone] = [await makePartner(), await makePartner(), await makePartner()];
      await sendIdentity(first, idNumber);
      expect(await waitingIdentity(first)).toMatchObject({ sameIdPartners: 0 });
      expect(await sendIdentity(second, idNumber)).toMatchObject({ idNumber, sameIdPartners: 1 });
      expect(await waitingIdentity(first)).toMatchObject({ sameIdPartners: 1 });
      expect(await sendIdentity(alone)).toMatchObject({ sameIdPartners: 0 });

      const { rows } = await lib.listPartnersForAdmin();
      expect(rows.find((row) => row.partnerId === first)).toMatchObject({ sameId: 1 });
      expect(rows.find((row) => row.partnerId === alone)).toMatchObject({ sameId: 0 });
      expect(await lib.getPartnerDetailForAdmin(second)).toMatchObject({ sameId: 1, identity: "submitted" });
      // The full number belongs to the ID checks tab only.
      expect(JSON.stringify([rows, await lib.getPartnerDetailForAdmin(second)])).not.toContain(idNumber);
    });

    it("counts an ID checked in Tallaby Pay too", async () => {
      const idNumber = newIdNumber();
      const seller = await makePartner();
      await openStore(seller);
      await d.db.insert(d.tallabyPayKyc).values({ sellerId: seller, legalName: "Omar Ali", idType: "national_id", idNumber });
      expect(await sendIdentity(await makePartner(), idNumber)).toMatchObject({ sameIdPartners: 1 });
    });

    it("verify opens withdrawals, tells the partner and keeps the number out of the log", async () => {
      const id = await makePartner();
      const { submittedAt, idNumber } = await sendIdentity(id);
      expect(submittedAt).toMatch(/\.\d{6}Z$/);
      expect((await todo.listTodoForAdmin("partner_identity", 1000)).find((row) => row.id === id)).toMatchObject({ data: { partner: "Omar Ali" } });
      expect(await lib.verifyPartnerIdentity(admin, { partnerId: id, submittedAt })).toEqual({ success: true, data: { partnerId: id } });
      expect(await identity(id)).toMatchObject({ status: "verified", reviewedBy: admin, rejectionReason: null });
      expect(await partners.getIdentityState(d.db, id)).toMatchObject({ state: "verified" });
      expect(await bells(id)).toMatchObject([{ type: "identity_verified", data: {} }]);
      const log = await audit(id);
      expect(log).toMatchObject([{ action: "partner_identity_verified", actorId: admin, sellerId: null }]);
      expect(JSON.stringify([log, await bells(id)])).not.toContain(idNumber);
      expect(await waitingIdentity(id)).toBeUndefined();
      expect((await todo.listTodoForAdmin("partner_identity", 1000)).map((row) => row.id)).not.toContain(id);
      expect(await lib.rejectPartnerIdentity(admin, { partnerId: id, submittedAt, reason: REASON })).toEqual({ success: false, error: "changed" });
    });

    it("a refused partner reads the reason, sends again and gets a new bell each time", async () => {
      const id = await makePartner();
      for (const reason of ["The name is cut off", "The number is wrong"]) {
        const { submittedAt } = await sendIdentity(id);
        expect(await lib.rejectPartnerIdentity(admin, { partnerId: id, submittedAt, reason })).toMatchObject({ success: true });
        expect(await partners.getIdentityState(d.db, id)).toMatchObject({ state: "rejected", reason });
      }
      expect((await bells(id)).map((bell) => bell.data)).toEqual([{ reason: "The number is wrong" }, { reason: "The name is cut off" }]);
      expect((await audit(id)).map((row) => row.action)).toEqual(["partner_identity_rejected", "partner_identity_rejected"]);
    });

    it("refuses to decide on an ID the admin didn't see", async () => {
      const id = await makePartner();
      const old = await sendIdentity(id);
      // Another admin refuses it, and the partner sends a new one while the old page is still open.
      await lib.rejectPartnerIdentity(await makeAdmin(), { partnerId: id, submittedAt: old.submittedAt, reason: REASON });
      const fresh = await sendIdentity(id);
      expect(fresh.submittedAt).not.toBe(old.submittedAt);
      expect(await lib.verifyPartnerIdentity(admin, { partnerId: id, submittedAt: old.submittedAt })).toEqual({ success: false, error: "changed" });
      expect(await lib.rejectPartnerIdentity(admin, { partnerId: id, submittedAt: old.submittedAt, reason: REASON })).toEqual({ success: false, error: "changed" });
      expect(await identity(id)).toMatchObject({ status: "submitted", idNumber: fresh.idNumber });
      expect(await audit(id)).toHaveLength(1);

      // One microsecond is a different ID.
      await d.db.execute(sql`UPDATE partner_identities SET submitted_at = submitted_at + interval '1 microsecond' WHERE partner_id = ${id}`);
      expect(await lib.verifyPartnerIdentity(admin, { partnerId: id, submittedAt: fresh.submittedAt })).toEqual({ success: false, error: "changed" });
      expect(await lib.verifyPartnerIdentity(admin, { partnerId: id })).toEqual({ success: false, error: "invalid_input" });
    });

    it("two admins at once: one decides, the other is told", async () => {
      const id = await makePartner();
      const { submittedAt } = await sendIdentity(id);
      const other = await makeAdmin();
      const results = await atOnce<{ success: boolean }>(
        id,
        () => lib.verifyPartnerIdentity(admin, { partnerId: id, submittedAt }),
        () => lib.rejectPartnerIdentity(other, { partnerId: id, submittedAt, reason: REASON }),
      );
      expect(results.filter((result) => result.success)).toHaveLength(1);
      expect(results).toContainEqual({ success: false, error: "changed" });
      expect(await audit(id)).toHaveLength(1);
      expect(await bells(id)).toHaveLength(1);
    });
  });

  describe("status", () => {
    it("a suspended partner can't withdraw and still earns", async () => {
      const id = await makePartner();
      const merchant = await makeMerchant(id);
      await earn(id, "600.00", merchant);
      expect(await lib.setPartnerStatus(admin, { partnerId: id, status: "suspended", reason: "Fake stores" })).toEqual({ success: true, data: { partnerId: id } });
      expect(await partners.getPartner(id)).toMatchObject({ status: "suspended", statusReason: "Fake stores" });
      expect(await partners.requestPartnerPayout(id, DESTINATION)).toEqual({ success: false, error: "suspended" });

      const [topUp] = await d.db.insert(d.sellerWalletTopUps).values({ sellerId: merchant.id, amount: "500.00", provider: "kashier", status: "succeeded" }).returning();
      const credit = { amount: "500.00", currency: "EGP" as const };
      expect(await d.db.transaction((tx) => referrals.postReferralCommission(tx, { id: topUp!.id, sellerId: merchant.id, amount: "500.00", credit }))).toEqual({ posted: true });
      expect(await available(id)).toBe("700.00");

      expect(await lib.setPartnerStatus(admin, { partnerId: id, status: "suspended", reason: "Again" })).toEqual({ success: false, error: "already_reviewed" });
      expect(await lib.setPartnerStatus(admin, { partnerId: id, status: "active", reason: "Checked" })).toMatchObject({ success: true });
      const row = await partnerRow(id);
      expect(row).toMatchObject({ status: "active", statusReason: null });
      // Only a closed account starts over.
      expect(row.reopenedAt).toBeNull();
      expect(await partners.requestPartnerPayout(id, DESTINATION)).toMatchObject({ success: true, amount: "700.00" });
      expect(await audit(id)).toMatchObject([
        { action: "partner_reopened", reason: "Checked", before: { status: "suspended" }, after: { status: "active" } },
        { action: "partner_suspended", reason: "Fake stores", before: { status: "active" }, after: { status: "suspended" } },
      ]);
    });

    it("a seller who never joined isn't asked for a name after a lifted suspension", async () => {
      const id = await makePartner("Nour Shop");
      await openStore(id);
      await setPartner(id, { termsAcceptedAt: null });
      for (const status of ["suspended", "active"]) {
        expect(await lib.setPartnerStatus(admin, { partnerId: id, status, reason: REASON })).toMatchObject({ success: true });
      }
      expect(await partners.joinPartners(id, { acceptTerms: true })).toMatchObject({ success: true });
      expect(await partnerRow(id)).toMatchObject({ name: "Nour Shop", phone: "01012345678" });
    });

    it("reopening a closed partner starts them again, without the money they gave up", async () => {
      const id = await makePartner();
      await earn(id, "300.00");
      await close(id);
      expect(await lib.setPartnerStatus(admin, { partnerId: id, status: "suspended", reason: REASON })).toEqual({ success: false, error: "already_reviewed" });
      expect(await lib.setPartnerStatus(admin, { partnerId: id, status: "active", reason: "They asked" })).toMatchObject({ success: true });
      const row = await partnerRow(id);
      expect(row).toMatchObject({ status: "active", termsAcceptedAt: null, forfeited: "300.00" });
      expect(row.reopenedAt).not.toBeNull();
      expect(await available(id)).toBe("0.00");
      expect(await partners.joinPartners(id, { acceptTerms: true })).toEqual({ success: false, error: "invalid_input" });
      expect(await partners.joinPartners(id, { name: "Omar", phone: "01012345678", acceptTerms: true })).toMatchObject({ success: true });
    });

    it("doesn't reopen a partner whose login is gone", async () => {
      const id = await makePartner();
      await earn(id, "300.00");
      await deleteLogin(id);
      expect(await lib.getPartnerDetailForAdmin(id)).toMatchObject({ status: "closed", hasLogin: false });
      expect(await lib.setPartnerStatus(admin, { partnerId: id, status: "active", reason: REASON })).toEqual({ success: false, error: "no_login" });
      expect(await partnerRow(id)).toMatchObject({ status: "closed" });
      expect(await lib.setPartnerStatus(admin, { partnerId: randomUUID(), status: "active", reason: REASON })).toEqual({ success: false, error: "not_found" });
    });
  });

  describe("cancelling commissions", () => {
    it("cancels the commissions of a merchant who deleted their account", async () => {
      const id = await makePartner();
      const merchant = await makeMerchant(id);
      const commissionId = await earn(id, "100.00", merchant);
      await deleteLogin(merchant.id);
      expect((await lib.getPartnerDetailForAdmin(id))!.merchants).toMatchObject([
        { merchantAccountId: merchant.id, name: merchant.name, deleted: true, commission: "100.00", reversed: "0.00" },
      ]);
      expect(await lib.reverseReferralCommissions(admin, { merchantAccountId: merchant.id, reason: REASON })).toEqual({
        success: true,
        data: { reversedCount: 1, reversedAmount: "100.00" },
      });
      expect(await commission(commissionId)).toMatchObject({ status: "reversed", reversedBy: admin, reversalReason: REASON });
      expect((await lib.getPartnerDetailForAdmin(id))!.merchants).toMatchObject([{ commission: "0.00", reversed: "100.00" }]);
      expect(await audit(id)).toMatchObject([{ action: "referral_commissions_reversed", sellerId: null, after: { reversedAmount: "100.00" } }]);
      expect(await lib.reverseReferralCommissions(admin, { merchantAccountId: merchant.id, reason: REASON })).toEqual({ success: false, error: "already_reviewed" });
      expect(await lib.reverseReferralCommissions(admin, { merchantAccountId: randomUUID(), reason: REASON })).toEqual({ success: false, error: "not_found" });
    });

    it("excludes a merchant who still has a store, also with nothing earned yet", async () => {
      const id = await makePartner();
      const merchant = await makeMerchant(id);
      expect(await lib.reverseReferralCommissions(admin, { merchantAccountId: merchant.id, reason: REASON })).toMatchObject({
        success: true,
        data: { reversedCount: 0, reversedAmount: "0.00" },
      });
      const [row] = await d.db.select({ at: d.sellers.referralExcludedAt }).from(d.sellers).where(eq(d.sellers.id, merchant.id));
      expect(row!.at).not.toBeNull();
      expect(await lib.reverseReferralCommissions(admin, { merchantAccountId: merchant.id, reason: REASON })).toEqual({ success: false, error: "already_reviewed" });
    });

    it("cancels one row and leaves the others", async () => {
      const id = await makePartner();
      const merchant = await makeMerchant(id);
      const [one, two] = [await earn(id, "100.00", merchant), await earn(id, "40.00", merchant)];
      expect(await lib.reverseReferralCommission(admin, { commissionId: one, reason: REASON })).toEqual({ success: true, data: { reversedAmount: "100.00" } });
      expect(await commission(one)).toMatchObject({ status: "reversed" });
      expect(await commission(two)).toMatchObject({ status: "earned" });
      expect((await lib.getPartnerDetailForAdmin(id))!.commissions).toMatchObject([
        { id: two, status: "earned", merchantName: merchant.name },
        { id: one, status: "reversed", reversalReason: REASON },
      ]);
      expect(await audit(id)).toMatchObject([{ action: "referral_commission_reversed", after: { commissionId: one, reversedAmount: "100.00" } }]);
      expect(await lib.reverseReferralCommission(admin, { commissionId: one, reason: REASON })).toEqual({ success: false, error: "already_reviewed" });
      expect(await lib.reverseReferralCommission(admin, { commissionId: randomUUID(), reason: REASON })).toEqual({ success: false, error: "not_found" });
    });

    it("a commission given up at a close isn't charged again when it is cancelled", async () => {
      for (const cancel of ["row", "merchant"] as const) {
        const id = await makePartner();
        const merchant = await makeMerchant(id);
        const commissionId = await earn(id, "700.00", merchant);
        await close(id);
        expect(await partnerRow(id)).toMatchObject({ forfeited: "700.00" });
        await lib.setPartnerStatus(admin, { partnerId: id, status: "active", reason: "They asked" });
        const result =
          cancel === "row"
            ? await lib.reverseReferralCommission(admin, { commissionId, reason: REASON })
            : await lib.reverseReferralCommissions(admin, { merchantAccountId: merchant.id, reason: REASON });
        expect(result).toMatchObject({ success: true, data: { reversedAmount: "700.00" } });
        expect(await partnerRow(id)).toMatchObject({ forfeited: "0.00" });
        const later = await earn(id, "600.00");
        expect(await available(id)).toBe("600.00");
        // Earned after the close, so nothing of it was given up.
        await lib.reverseReferralCommission(admin, { commissionId: later, reason: REASON });
        expect(await available(id)).toBe("0.00");
      }
    });

    describe("what a close gave up", () => {
      const reopen = async (id: string) =>
        expect(await lib.setPartnerStatus(admin, { partnerId: id, status: "active", reason: "They asked" })).toMatchObject({ success: true });
      const withdraw = async (id: string, amount: string) => {
        const payoutId = await requestPayout(id, amount);
        expect(await lib.markReferralPayoutPaid(admin, { payoutId, reference: "TRX-1" })).toMatchObject({ success: true });
      };
      const refuse = async (payoutId: string) =>
        expect(await lib.rejectReferralPayout(admin, { payoutId, reason: REASON })).toMatchObject({ success: true });
      const reverse = async (commissionId: string) =>
        expect(await lib.reverseReferralCommission(admin, { commissionId, reason: REASON })).toMatchObject({ success: true });
      const money = async (id: string) => ({ available: await available(id), forfeited: (await partnerRow(id)).forfeited });

      it("stays given up when a withdrawn commission is cancelled", async () => {
        const id = await makePartner();
        const a = await earn(id, "600.00");
        await withdraw(id, "600.00");
        await earn(id, "400.00");
        await close(id);
        await reopen(id);
        await earn(id, "1000.00");
        await reverse(a);
        expect(await money(id)).toEqual({ available: "400.00", forfeited: "400.00" });
      });

      it("leaves out a request that was refused after the reopening", async () => {
        const id = await makePartner();
        const a = await earn(id, "600.00");
        const payoutId = await requestPayout(id);
        await earn(id, "400.00");
        await close(id);
        await reopen(id);
        await refuse(payoutId);
        await reverse(a);
        expect(await money(id)).toEqual({ available: "0.00", forfeited: "400.00" });
      });

      it("leaves out a request that is still open", async () => {
        const id = await makePartner();
        const a = await earn(id, "600.00");
        await requestPayout(id);
        await earn(id, "400.00");
        await close(id);
        await reverse(a);
        expect(await money(id)).toEqual({ available: "-600.00", forfeited: "400.00" });
      });

      it("counts a request that was refused while the account was closed", async () => {
        const id = await makePartner();
        const a = await earn(id, "600.00");
        const payoutId = await requestPayout(id);
        await close(id);
        await refuse(payoutId);
        await reopen(id);
        await reverse(a);
        expect(await money(id)).toEqual({ available: "0.00", forfeited: "0.00" });
      });

      it("counts a request that was refused before the close", async () => {
        const id = await makePartner();
        const a = await earn(id, "600.00");
        await refuse(await requestPayout(id));
        await close(id);
        await reopen(id);
        await reverse(a);
        expect(await money(id)).toEqual({ available: "0.00", forfeited: "0.00" });
      });

      it("tells two closes apart", async () => {
        const id = await makePartner();
        const a = await earn(id, "300.00");
        await close(id);
        await reopen(id);
        const b = await earn(id, "500.00");
        await withdraw(id, "500.00");
        await close(id);
        await reopen(id);
        await reverse(b);
        expect(await money(id)).toEqual({ available: "-500.00", forfeited: "300.00" });
        // Given up at the first close: the later withdrawal never held it.
        await reverse(a);
        expect(await money(id)).toEqual({ available: "-500.00", forfeited: "0.00" });
      });

      it("gives up at the second close what a request held at the first", async () => {
        const id = await makePartner();
        const a = await earn(id, "600.00");
        const payoutId = await requestPayout(id);
        await close(id);
        await reopen(id);
        await refuse(payoutId);
        await close(id);
        expect(await money(id)).toEqual({ available: "0.00", forfeited: "600.00" });
        await reverse(a);
        expect(await money(id)).toEqual({ available: "0.00", forfeited: "0.00" });
      });

      it("never goes below zero", async () => {
        const id = await makePartner();
        const a = await earn(id, "700.00");
        await withdraw(id, "700.00");
        await reverse(a);
        // 700 of these pay back the cancelled one, so the close gives up 100.
        const b = await earn(id, "800.00");
        await close(id);
        expect(await money(id)).toEqual({ available: "0.00", forfeited: "100.00" });
        await reverse(b);
        expect(await money(id)).toEqual({ available: "-700.00", forfeited: "0.00" });
      });
    });
  });

  describe("the partners list", () => {
    it("shows who joined and who brought merchants, not every seller with a code", async () => {
      const joined = await makePartner("Joined");
      const quiet = await makePartner();
      await setPartner(quiet, { termsAcceptedAt: null });
      const referrer = await makePartner("Referrer");
      await setPartner(referrer, { termsAcceptedAt: null });
      const merchant = await makeMerchant(referrer, "+201012345678");
      await makeMerchant(referrer, "01099990000");
      await earn(referrer, "600.00", merchant);
      await requestPayout(referrer);
      const closed = await makePartner();
      await close(closed);

      const { rows, total } = await lib.listPartnersForAdmin();
      expect(total).toBe(rows.length);
      const cut = await lib.listPartnersForAdmin(d.db, 1);
      expect(cut).toEqual({ rows: [rows[0]], total });
      const row = (id: string) => rows.find((entry) => entry.partnerId === id);
      expect(row(joined)).toMatchObject({ name: "Joined", status: "active", joinedAt: expect.any(String), merchants: 0, samePhone: 0, balance: "0.00" });
      expect(row(quiet)).toBeUndefined();
      // The merchant with the partner's own phone is the suspicious one.
      expect(row(referrer)).toMatchObject({ joinedAt: null, merchants: 2, paying: 0, samePhone: 1, earned: "600.00", paid: "0.00", balance: "0.00" });
      expect(row(closed)).toMatchObject({ status: "closed" });

      const detail = await lib.getPartnerDetailForAdmin(referrer);
      expect(detail).toMatchObject({ name: "Referrer", hasStore: false, hasLogin: true, identity: "missing", balance: { earned: "600.00", requested: "600.00", available: "0.00" } });
      expect(detail!.merchants.find((entry) => entry.merchantAccountId === merchant.id)).toMatchObject({ samePhone: true, deleted: false, commission: "600.00" });
      expect(detail!.merchants.filter((entry) => entry.samePhone)).toHaveLength(1);
      expect(await lib.getPartnerDetailForAdmin(randomUUID())).toBeNull();
    });

    it("shows a partner's visits, sign-ups and withdrawals, and nobody else's (F-215)", async () => {
      const id = await makePartner("Visited");
      const other = await makePartner("Other");
      await d.db.execute(d.sql`
        INSERT INTO partner_link_clicks (partner_id, day, source, clicks)
        VALUES (${id}, (now() AT TIME ZONE 'Africa/Cairo')::date, 'facebook', 3),
          (${id}, (now() AT TIME ZONE 'Africa/Cairo')::date - 1, '', 2),
          (${id}, (now() AT TIME ZONE 'Africa/Cairo')::date - 60, '', 10),
          (${other}, (now() AT TIME ZONE 'Africa/Cairo')::date, '', 99)`);
      await makeMerchant(id, "01088880000");
      await earn(id, "600.00");
      const payoutId = await requestPayout(id);

      const traffic = await lib.getPartnerTrafficForAdmin(id);
      expect(traffic).toMatchObject({ visits: 5, signUps: 1, visitsAllTime: 15, sources: [{ source: "facebook", visits: 3 }, { source: "", visits: 2 }] });
      expect(traffic.days).toHaveLength(lib.TRAFFIC_DAYS);
      expect(traffic.days.at(-1)).toMatchObject({ visits: 3, signUps: 1 });
      expect(traffic.lastVisit).toBe(traffic.days.at(-1)!.day);
      expect(await lib.getPartnerTrafficForAdmin(randomUUID())).toMatchObject({ visits: 0, visitsAllTime: 0, lastVisit: null });

      expect((await lib.listReferralPayoutsForAdmin({ partnerId: id })).map((row) => row.id)).toEqual([payoutId]);
      expect(await lib.listReferralPayoutsForAdmin({ partnerId: other })).toEqual([]);

      const { rows } = await lib.listPartnersForAdmin(d.db, 500, false, "visit");
      expect(rows.find((row) => row.partnerId === id)).toMatchObject({ visits: 15 });
      expect(rows.some((row) => row.partnerId === other)).toBe(false);
      expect((await lib.listPartnersForAdmin(d.db, 500, false, "100%_")).rows).toEqual([]);
    });
  });
});
