import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createAuthUsers, createPartners } from "../../../db/src/testing/auth-users";
import { salesFixtures } from "../sales/testing";

/**
 * Admin › Partners, the card "Commission" (F-202d) against a Postgres with 0264 applied:
 * who may set a partner's percentage and months, and what is saved and told. Skipped when
 * TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

type AppDb = typeof import("@workspace/db");

describe.skipIf(!TEST_DATABASE_URL)("Admin sets a partner's terms (integration)", { timeout: 60_000 }, () => {
  const tag = randomUUID().slice(0, 6);
  const NOTE = "PRIVATE-NOTE for admins";
  const DAY = 86_400_000;
  const people: string[] = [];
  let d: AppDb;
  let lib: typeof import("./referrals-admin.server");
  let partners: typeof import("../partners/server");
  let admin: string;
  const sales = salesFixtures(() => d);

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    lib = await import("./referrals-admin.server");
    partners = await import("../partners/server");
    admin = await makePerson("admin");
  }, 180_000);
  afterAll(async () => {
    await sales.cleanUp();
    if (people.length) await d.db.update(d.sellers).set({ referredBySellerId: null }).where(inArray(d.sellers.id, people));
  });

  async function makePerson(role: "customer" | "admin" = "customer") {
    const id = randomUUID();
    await createAuthUsers(id);
    await d.db.insert(d.users).values({ id, isGuest: false, role, isVerified: true, fullName: role === "admin" ? "Sara Admin" : "Omar Ali" });
    people.push(id);
    return id;
  }
  async function makePartner() {
    const id = await makePerson();
    await createPartners(id);
    await d.db.update(d.partners).set({ termsAcceptedAt: new Date().toISOString() }).where(eq(d.partners.id, id));
    return id;
  }
  async function makeMerchant(partnerId: string, daysAgo: number, excluded = false) {
    const id = await makePerson();
    const sub = `ta-${tag}-${people.length}`;
    const at = new Date(Date.now() - daysAgo * DAY).toISOString();
    await d.db.insert(d.sellers).values({
      id, businessName: sub, displayName: sub, slug: sub, subdomain: sub, supportEmail: `${sub}@example.com`, status: "approved",
      referredBySellerId: partnerId, referredAt: at, referralExcludedAt: excluded ? at : null,
    });
    return id;
  }
  const form = (partnerId: string, over: Record<string, unknown> = {}) => ({ id: randomUUID(), partnerId, percent: 25, months: 12, appliesTo: "new", note: NOTE, ...over });
  const rows = (partnerId: string) => d.db.select().from(d.partnerTerms).where(eq(d.partnerTerms.partnerId, partnerId)).orderBy(asc(d.partnerTerms.effectiveFrom));
  const audit = (partnerId: string) =>
    d.db.select().from(d.adminAuditLog).where(and(eq(d.adminAuditLog.targetId, partnerId), eq(d.adminAuditLog.action, "partner_terms_changed")));
  const listed = async (partnerId: string) => (await lib.listPartnersForAdmin(d.db, 100_000)).rows.find((row) => row.partnerId === partnerId)!;

  it("saves a row, logs it, and tells the partner without the note or the admin", async () => {
    const id = await makePartner();
    expect((await listed(id)).terms).toEqual({ percent: 20, months: 12 });
    const input = form(id, { percent: 50, months: 24, appliesTo: "all" });
    expect(await lib.setPartnerTerms(admin, input)).toEqual({ success: true, data: { partnerId: id } });
    expect(await rows(id)).toEqual([expect.objectContaining({ id: input.id, percent: 50, months: 24, appliesTo: "all", adminId: admin, note: NOTE })]);
    expect(await audit(id)).toEqual([
      expect.objectContaining({ actorId: admin, sellerId: null, targetType: "partner", before: { percent: 20, months: 12 }, after: { termsId: input.id, percent: 50, months: 24, appliesTo: "all" }, reason: NOTE }),
    ]);
    const bells = await partners.listPartnerBells(id);
    expect(bells).toEqual([expect.objectContaining({ type: "terms_changed", data: { percent: 50, months: 24, appliesTo: "all" } })]);
    expect((await listed(id)).terms).toEqual({ percent: 50, months: 24 });
    expect((await lib.getPartnerDetailForAdmin(id))!).toMatchObject({
      terms: { percent: 50, months: 24 },
      termsHistory: [{ id: input.id, percent: 50, months: 24, appliesTo: "all", adminName: "Sara Admin", note: NOTE }],
    });
  });

  it("lists only partners whose own terms differ from the default", async () => {
    const [plain, own, back] = [await makePartner(), await makePartner(), await makePartner()];
    await lib.setPartnerTerms(admin, form(own, { percent: 20, months: 24 }));
    await lib.setPartnerTerms(admin, form(back, { percent: 50 }));
    await lib.setPartnerTerms(admin, form(back, { percent: 20 }));
    const { rows: found, total } = await lib.listPartnersForAdmin(d.db, 100_000, true);
    expect(total).toBe(found.length);
    const ids = found.map((row) => row.partnerId);
    expect([plain, own, back].map((id) => ids.includes(id))).toEqual([false, true, false]);
  });

  it("refuses everybody who may not", async () => {
    const id = await makePartner();
    const merchant = await makeMerchant(id, 3);
    const unverified = await makePerson("admin");
    await d.db.update(d.users).set({ isVerified: false }).where(eq(d.users.id, unverified));
    // The partner, a merchant, somebody with no role (an employee's login is one too), and an admin who isn't verified.
    for (const actor of [id, merchant, await makePerson(), unverified, "nobody"]) {
      expect(await lib.setPartnerTerms(actor, form(id))).toEqual({ success: false, error: "not_admin" });
      expect(await lib.previewPartnerTerms(actor, form(id))).toEqual({ success: false, error: "not_admin" });
    }
    const self = await makePerson("admin");
    await createPartners(self);
    for (const partnerId of [self, self.toUpperCase()]) {
      expect(await lib.setPartnerTerms(self, form(partnerId))).toEqual({ success: false, error: "own_account" });
      expect(await lib.previewPartnerTerms(self, form(partnerId))).toEqual({ success: false, error: "own_account" });
    }
    expect(await lib.setPartnerTerms(admin, form(self))).toMatchObject({ success: true });
    expect(await lib.setPartnerTerms(admin, form(randomUUID()))).toEqual({ success: false, error: "not_found" });
    expect([await rows(id), await audit(id), await partners.listPartnerBells(id)]).toEqual([[], [], []]);
  });

  it("refuses a closed partner, and takes a suspended one", async () => {
    const [closed, suspended] = [await makePartner(), await makePartner()];
    await d.db.execute(sql`SELECT close_partner_account(${closed})`);
    await d.db.update(d.partners).set({ status: "suspended" }).where(eq(d.partners.id, suspended));
    expect(await lib.setPartnerTerms(admin, form(closed))).toEqual({ success: false, error: "closed" });
    expect(await rows(closed)).toEqual([]);
    expect(await lib.setPartnerTerms(admin, form(suspended))).toMatchObject({ success: true });
  });

  it("refuses wrong numbers and a missing note", async () => {
    const id = await makePartner();
    const wrong = [
      { percent: 0 }, { percent: 101 }, { percent: 20.5 }, { percent: "25" }, { percent: Number.NaN }, { percent: null },
      { months: 0 }, { months: 121 }, { months: 1.5 }, { appliesTo: "some" }, { appliesTo: undefined },
      { note: "" }, { note: "  a  " }, { note: "a".repeat(501) }, { id: "1" }, { id: undefined }, { partnerId: "x" },
    ];
    for (const over of wrong) expect(await lib.setPartnerTerms(admin, form(id, over)), JSON.stringify(over)).toEqual({ success: false, error: "invalid_terms" });
    expect(await rows(id)).toEqual([]);
  });

  it("the same form sent twice saves once, also at the same moment", async () => {
    const id = await makePartner();
    const input = form(id);
    expect(await Promise.all([lib.setPartnerTerms(admin, input), lib.setPartnerTerms(admin, input)])).toEqual([
      { success: true, data: { partnerId: id } },
      { success: true, data: { partnerId: id } },
    ]);
    expect(await lib.setPartnerTerms(admin, { ...input, percent: 30 })).toEqual({ success: false, error: "already_saved" });
    expect(await lib.setPartnerTerms(admin, { ...form(await makePartner()), id: input.id })).toEqual({ success: false, error: "already_saved" });
    expect([(await rows(id)).length, (await audit(id)).length, (await partners.listPartnerBells(id)).length]).toEqual([1, 1, 1]);
  });

  it("two admins at once: two rows, and the later one counts", async () => {
    const id = await makePartner();
    const other = await makePerson("admin");
    const answers = await Promise.all([lib.setPartnerTerms(admin, form(id, { percent: 30 })), lib.setPartnerTerms(other, form(id, { percent: 40 }))]);
    expect(answers.every((answer) => answer.success)).toBe(true);
    const saved = await rows(id);
    expect(saved.map((row) => row.percent).sort()).toEqual([30, 40]);
    expect((await listed(id)).terms.percent).toBe(saved[1]!.percent);
    // Each log says what it replaced.
    expect((await audit(id)).map((row) => (row.before as { percent: number }).percent).sort()).toEqual([20, saved[0]!.percent]);
  });

  it("saves and tells nothing when nothing would change for anybody", async () => {
    const id = await makePartner();
    const save = (percent: number, appliesTo: string) => lib.setPartnerTerms(admin, form(id, { percent, appliesTo }));
    const same = { success: false, error: "no_change" };
    expect([await save(20, "new"), await save(20, "all")]).toEqual([same, same]);
    expect(await save(50, "new")).toMatchObject({ success: true });
    expect(await save(50, "new")).toEqual(same);
    // The merchants from before still have 20%.
    expect(await save(50, "all")).toMatchObject({ success: true });
    expect([await save(50, "new"), await save(50, "all")]).toEqual([same, same]);
    // Back to the default is a row as well.
    expect(await save(20, "new")).toMatchObject({ success: true });
    expect((await rows(id)).map(({ percent, appliesTo }) => [percent, appliesTo])).toEqual([[50, "new"], [50, "all"], [20, "new"]]);
  });

  it("counts whom a change touches, and who would stop or start earning again", async () => {
    const id = await makePartner();
    for (const days of [5, 100, 200, 400, 900]) await makeMerchant(id, days);
    await makeMerchant(id, 5, true);
    await makeMerchant(await makePartner(), 5);
    const count = async (percent: number, months: number, appliesTo = "all") => {
      const answer = await lib.previewPartnerTerms(admin, { partnerId: id, percent, months, appliesTo });
      return answer.success ? [answer.data.touched, answer.data.stops, answer.data.starts] : answer.error;
    };
    expect(await count(50, 24, "new")).toEqual([0, 0, 0]);
    expect(await count(20, 12)).toEqual([0, 0, 0]);
    expect(await count(50, 12)).toEqual([3, 0, 0]);
    expect(await count(20, 24)).toEqual([4, 0, 1]);
    expect(await count(20, 6)).toEqual([3, 1, 0]);
    expect(await count(20, 0)).toBe("invalid_terms");
    // After it is saved, the same change touches nobody.
    expect(await lib.setPartnerTerms(admin, form(id, { percent: 20, months: 24, appliesTo: "all" }))).toMatchObject({ success: true });
    expect(await count(20, 24)).toEqual([0, 0, 0]);
    expect(await count(20, 12)).toEqual([4, 1, 0]);
    expect(await rows(id)).toHaveLength(1);
  });

  it("shows which current merchants have other terms than the newest, and finds their partner", async () => {
    const id = await makePartner();
    const [running, ended] = [await makeMerchant(id, 30), await makeMerchant(id, 800)];
    await makeMerchant(id, 30, true);
    const other = async () => {
      const detail = (await lib.getPartnerDetailForAdmin(id))!;
      return { count: detail.othersEarning, of: (merchant: string) => detail.merchants.find((row) => row.merchantAccountId === merchant)!.otherTerms };
    };
    const found = async () => (await lib.listPartnersForAdmin(d.db, 100_000, true)).rows.some((row) => row.partnerId === id);
    expect([(await other()).count, (await listed(id)).othersEarning, await found()]).toEqual([0, 0, false]);

    await lib.setPartnerTerms(admin, form(id, { percent: 50, months: 24, appliesTo: "all" }));
    expect([(await other()).count, (await listed(id)).othersEarning, await found()]).toEqual([0, 0, true]);

    // Back to the default, for new merchants only: the current ones keep 50%.
    await lib.setPartnerTerms(admin, form(id, { percent: 20, months: 12 }));
    const fresh = await makeMerchant(id, -1);
    const now = await other();
    expect(now.count).toBe(1);
    expect([now.of(running), now.of(ended), now.of(fresh)]).toEqual([{ percent: 50, months: 24, earning: true }, { percent: 50, months: 24, earning: false }, null]);
    expect(await listed(id)).toMatchObject({ terms: { percent: 20, months: 12 }, othersEarning: 1 });
    expect(await found()).toBe(true);

    // A closed account earns from nobody.
    await d.db.execute(sql`SELECT close_partner_account(${id})`);
    expect([(await other()).count, (await listed(id)).othersEarning, await found()]).toEqual([0, 0, false]);
  });

  describe("one merchant, one reward", () => {
    async function makeCredit(merchant: string, state: "pending" | "approved" | "rejected" = "approved") {
      const employee = await sales.makeEmployee();
      sales.track.merchant(merchant);
      const [row] = await d.db
        .insert(d.salesCredits)
        .values({ memberId: employee.id, kind: "registered", merchantAccountId: merchant, eventAt: new Date().toISOString(), month: "2026-12", state, reason: "Test", approvedAt: state === "approved" ? new Date().toISOString() : null })
        .returning();
      return row!.id;
    }
    const twoYears = { percent: 20, months: 24, appliesTo: "all" };
    const needsYes = { success: false, error: "reward_both" };
    /** An employee gets the merchant, with these credits. */
    async function give(merchant: string, memberId: string, registered = false) {
      const { moveMerchant } = await import("../sales/origin.server");
      sales.track.merchant(merchant);
      const boss = (await sales.makeAdmin("sales.manage")).id;
      expect(await moveMerchant(boss, { merchantAccountId: merchant, memberId, credit: { registered, paying: false }, reason: "Their work" })).toMatchObject({ ok: true });
    }
    const close = (id: string) => d.db.execute(sql`SELECT close_partner_account(${id})`);
    const reopen = (partnerId: string, over: Record<string, unknown> = {}, actor = admin) => lib.setPartnerStatus(actor, { partnerId, status: "active", reason: "They asked", ...over });
    /** What an admin sees before they approve: how many, and the key of exactly those. */
    async function asked(partnerId: string, how: "terms" | "reopen") {
      const answer = how === "terms" ? await lib.previewPartnerTerms(admin, { partnerId, ...twoYears }) : await lib.previewPartnerReopening(admin, { partnerId });
      if (!answer.success) throw new Error(answer.error);
      return { count: answer.data.rewardsBoth, rewardBoth: answer.data.rewardKey };
    }
    /** Both doors through which a partner earns again: a longer time, and a closed account that opens. */
    const DOORS = [
      { how: "terms" as const, age: 400, before: async () => {}, save: (id: string, rewardBoth?: unknown, actor = admin) => lib.setPartnerTerms(actor, form(id, { ...twoYears, rewardBoth })) },
      { how: "reopen" as const, age: 30, before: close, save: (id: string, rewardBoth?: unknown, actor = admin) => reopen(id, { rewardBoth }, actor) },
    ];
    const statusOf = async (id: string) => (await d.db.select().from(d.partners).where(eq(d.partners.id, id)))[0]!.status;
    const eventsOf = (merchant: string) => d.db.select().from(d.merchantAcquisitionEvents).where(eq(d.merchantAcquisitionEvents.merchantAccountId, merchant)).orderBy(asc(d.merchantAcquisitionEvents.createdAt));
    const reopenings = (partnerId: string) => d.db.select().from(d.adminAuditLog).where(and(eq(d.adminAuditLog.targetId, partnerId), eq(d.adminAuditLog.action, "partner_reopened")));

    it("asks before a closed partner opens again and earns from a merchant an employee has", async () => {
      const id = await makePartner();
      const [merchant, , , excluded] = [await makeMerchant(id, 30), await makeMerchant(id, 30), await makeMerchant(id, 400), await makeMerchant(id, 30, true)];
      await close(id);
      const employee = await sales.makeEmployee();
      // No partner earns now, so nothing was asked when they got the merchant and its credit.
      await give(merchant, employee.id, true);
      await give(excluded, employee.id);
      const { count, rewardBoth } = await asked(id, "reopen");
      expect(count).toBe(1);
      for (const wrong of [undefined, null, "", "1", rewardBoth!.slice(1)]) expect(await reopen(id, { rewardBoth: wrong }), String(wrong)).toEqual(needsYes);
      expect(await reopen(id, { rewardBoth: 1 })).toEqual({ success: false, error: "invalid_input" });
      expect([await statusOf(id), await reopenings(id)]).toEqual(["closed", []]);

      expect(await reopen(id, { rewardBoth })).toEqual({ success: true, data: { partnerId: id } });
      expect(await statusOf(id)).toBe("active");
      expect(await reopenings(id)).toMatchObject([{ actorId: admin, before: { status: "closed" }, after: { status: "active", reopenedAt: expect.any(String), alsoRewardsEmployees: 1 }, reason: "They asked" }]);
    });

    it("asks nothing when no merchant of an employee would earn for the partner again", async () => {
      const [alone, over, suspended] = [await makePartner(), await makePartner(), await makePartner()];
      await makeMerchant(alone, 30);
      const employee = await sales.makeEmployee();
      const old = await makeMerchant(over, 400);
      for (const id of [alone, over]) await close(id);
      await give(old, employee.id);
      // A suspended partner earned all along.
      await makeCredit(await makeMerchant(suspended, 30));
      expect(await lib.setPartnerStatus(admin, { partnerId: suspended, status: "suspended", reason: "Checking" })).toMatchObject({ success: true });
      for (const id of [alone, over, suspended]) {
        expect(await asked(id, "reopen")).toEqual({ count: 0, rewardBoth: null });
        expect(await reopen(id)).toMatchObject({ success: true });
        expect((await reopenings(id)).some((row) => "alsoRewardsEmployees" in (row.after as object))).toBe(false);
      }
    });

    it.each(DOORS)("an approval counts for the first payment still to come: the partner and the employee both get theirs ($how)", async ({ how, age, before, save }) => {
      const { recordFirstPayment } = await import("../sales/first-payment.server");
      const { moveMerchant } = await import("../sales/origin.server");
      const id = await makePartner();
      const [merchant, without] = [await makeMerchant(id, age), await makeMerchant(id, age)];
      await before(id);
      const employee = await sales.makeEmployee();
      // Theirs, and nothing credited yet.
      await give(merchant, employee.id);
      const { count, rewardBoth } = await asked(id, how);
      expect(count).toBe(1);
      expect(await save(id)).toEqual(needsYes);
      expect(await save(id, rewardBoth)).toMatchObject({ success: true });
      const why = how === "terms" ? NOTE : "They asked";
      const events = await eventsOf(merchant);
      expect(events).toHaveLength(2);
      expect(events[1]).toMatchObject({ fromKind: "employee", fromMemberId: employee.id, toKind: "employee", toMemberId: employee.id, credited: [], madeBy: "admin", actorId: admin, reason: why, doubleRewardReason: why });
      const [origin] = await d.db.select().from(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, merchant));
      expect(origin).toMatchObject({ ownerMemberId: employee.id, doubleRewardBy: admin, doubleRewardReason: why, doubleRewardAt: expect.any(String) });
      expect(await eventsOf(without)).toEqual([]);

      await sales.makePayment(merchant);
      await d.db.transaction((tx) => recordFirstPayment(tx, merchant));
      const credits = async () => (await d.db.select().from(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, merchant))).map((credit) => [credit.kind, credit.memberId]);
      expect(await credits()).toEqual([["paying", employee.id]]);
      // Approved once: nobody is asked again for the same employee.
      const boss = (await sales.makeAdmin("sales.manage")).id;
      expect(await moveMerchant(boss, { merchantAccountId: merchant, memberId: employee.id, credit: { registered: true, paying: false }, reason: "Their work" })).toMatchObject({ ok: true });
    });

    it("asks also while the first payment waits for an admin: that one credits the employee, the next one pays the partner", async () => {
      const { recordFirstPayment } = await import("../sales/first-payment.server");
      const { postReferralCommission } = await import("../referrals/referrals.server");
      const id = await makePartner();
      const merchant = await makeMerchant(id, 400);
      const employee = await sales.makeEmployee();
      await give(merchant, employee.id);
      // A transfer sent before the change. The admin approves it after.
      const startedAt = new Date(Date.now() - 60_000).toISOString();
      const [waiting] = await d.db.insert(d.sellerWalletTopUps).values({ sellerId: merchant, amount: "300.00", provider: "manual", status: "pending", createdAt: startedAt }).returning();
      const { count, rewardBoth } = await asked(id, "terms");
      expect(count).toBe(1);
      expect(await lib.setPartnerTerms(admin, form(id, twoYears))).toEqual(needsYes);
      expect(await lib.setPartnerTerms(admin, form(id, { ...twoYears, rewardBoth }))).toMatchObject({ success: true });

      await d.db.delete(d.sellerWalletTopUps).where(eq(d.sellerWalletTopUps.id, waiting!.id));
      const paid = async (topUp: { startedAt?: string }) => {
        const topUpId = await sales.makePayment(merchant, topUp);
        return d.db.transaction(async (tx) => {
          const { posted } = await postReferralCommission(tx, { id: topUpId, sellerId: merchant, amount: "300.00", credit: { amount: "300.00", currency: "EGP" } });
          await recordFirstPayment(tx, merchant);
          return posted;
        });
      };
      const credits = async () => (await d.db.select().from(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, merchant))).map((credit) => [credit.kind, credit.memberId]);
      try {
        expect(await paid({ startedAt }), "started under the old terms").toBe(false);
        expect(await credits()).toEqual([["paying", employee.id]]);
        expect(await paid({})).toBe(true);
        expect(await credits()).toHaveLength(1);
      } finally {
        await d.db.delete(d.referralCommissions).where(eq(d.referralCommissions.merchantAccountId, merchant));
      }
    });

    it.each(DOORS)("the yes is for the merchants the admin saw, not for their number ($how)", async ({ how, age, before, save }) => {
      const id = await makePartner();
      const [first, second] = [await makeMerchant(id, age), await makeMerchant(id, age)];
      await before(id);
      const [mona, ali] = [await sales.makeEmployee(), await sales.makeEmployee()];
      await give(first, mona.id);
      const seen = await asked(id, how);
      // Another merchant in its place: still one.
      await d.db.update(d.merchantAcquisitions).set({ ownerKind: "none", ownerMemberId: null }).where(eq(d.merchantAcquisitions.merchantAccountId, first));
      await give(second, mona.id);
      expect((await asked(id, how)).count).toBe(1);
      expect(await save(id, seen.rewardBoth)).toEqual(needsYes);
      // The same merchant with another employee, whom nobody approved.
      const now = await asked(id, how);
      await give(second, ali.id);
      expect(await save(id, now.rewardBoth)).toEqual(needsYes);
      expect(await save(id, (await asked(id, how)).rewardBoth)).toMatchObject({ success: true });
      expect((await eventsOf(second)).at(-1)).toMatchObject({ toMemberId: ali.id, doubleRewardReason: expect.any(String) });
    });

    it.each(DOORS)("no admin approves it for themself or somebody in their team ($how)", async ({ how, age, before, save }) => {
      const boss = await makePerson("admin");
      const own = await sales.makeEmployee({ userId: boss, linkedAt: "2026-01-01", role: "manager" });
      for (const employee of [own, await sales.makeEmployee({ managerId: own.id })]) {
        const id = await makePartner();
        const merchant = await makeMerchant(id, age);
        await before(id);
        await give(merchant, employee.id);
        const { rewardBoth } = await asked(id, how);
        expect(await save(id, rewardBoth, boss)).toEqual({ success: false, error: "own_team" });
        expect(await eventsOf(merchant)).toHaveLength(1);
        expect(await save(id, rewardBoth)).toMatchObject({ success: true });
      }
    });

    it("a reopening asks also for a merchant whose top-up waits and was started in time", async () => {
      const id = await makePartner();
      const merchant = await makeMerchant(id, 30);
      const employee = await sales.makeEmployee();
      await give(merchant, employee.id);
      await d.db.execute(sql`UPDATE sellers SET referred_at = now() - interval '12 months 2 days' WHERE id = ${merchant}`);
      await d.db.execute(sql`INSERT INTO seller_wallet_top_ups (seller_id, amount, created_at) VALUES (${merchant}, 300, now() - interval '5 days')`);
      await close(id);
      expect(await reopen(id)).toEqual(needsYes);
    });

    it("a reopening and a merchant given to an employee wait for each other", async () => {
      const { lockTeam } = await import("../sales/access.server");
      const id = await makePartner();
      const merchant = sales.track.merchant(await makeMerchant(id, 30));
      await close(id);
      await d.db.insert(d.merchantAcquisitions).values({ merchantAccountId: merchant, merchantName: "Shop", registeredAt: new Date().toISOString(), source: "unknown", ownerKind: "none" });
      const employee = await sales.makeEmployee();
      let saving!: ReturnType<typeof reopen>;
      await d.db.transaction(async (tx) => {
        await lockTeam(tx);
        saving = reopen(id);
        await new Promise((resolve) => setTimeout(resolve, 400));
        await tx.update(d.merchantAcquisitions).set({ ownerKind: "employee", ownerMemberId: employee.id }).where(eq(d.merchantAcquisitions.merchantAccountId, merchant));
      });
      expect(await saving).toEqual(needsYes);
    });

    it("only an admin who may decide about the partner sees what a reopening does", async () => {
      const id = await makePartner();
      const self = await makePerson("admin");
      await createPartners(self);
      expect(await lib.previewPartnerReopening(id, { partnerId: id })).toEqual({ success: false, error: "not_admin" });
      expect(await lib.previewPartnerReopening(self, { partnerId: self })).toEqual({ success: false, error: "own_account" });
      expect(await lib.previewPartnerReopening(admin, { partnerId: randomUUID() })).toEqual({ success: false, error: "not_found" });
      expect(await lib.previewPartnerReopening(admin, {})).toEqual({ success: false, error: "invalid_input" });
    });

    it("asks before a partner earns again from a merchant an employee was credited for", async () => {
      const id = await makePartner();
      // Starts again with a credit, with a rejected one, with none, and one who earns already.
      const [again, rejected, , earning] = [await makeMerchant(id, 400), await makeMerchant(id, 400), await makeMerchant(id, 400), await makeMerchant(id, 30)];
      await makeCredit(again);
      await makeCredit(rejected, "rejected");
      await makeCredit(earning);
      const ask = async (over: Record<string, unknown> = {}) => {
        const answer = await lib.previewPartnerTerms(admin, { partnerId: id, ...twoYears, ...over });
        return answer.success && [answer.data.starts, answer.data.rewardsBoth];
      };
      expect(await ask()).toEqual([3, 1]);
      expect(await ask({ appliesTo: "new" })).toEqual([0, 0]);
      expect(await ask({ months: 12, percent: 50 })).toEqual([0, 0]);

      const input = form(id, twoYears);
      const { rewardBoth } = await asked(id, "terms");
      expect(await lib.setPartnerTerms(admin, input)).toEqual(needsYes);
      // An employee got another one since the admin looked.
      const credit = await makeCredit(rejected, "pending");
      expect(await lib.setPartnerTerms(admin, { ...input, rewardBoth })).toEqual(needsYes);
      await d.db.delete(d.salesCredits).where(eq(d.salesCredits.id, credit));
      expect(await lib.setPartnerTerms(admin, { ...input, rewardBoth: "something else" })).toEqual(needsYes);
      expect([await rows(id), await audit(id), await partners.listPartnerBells(id)]).toEqual([[], [], []]);

      const saved = { success: true, data: { partnerId: id } };
      expect(await lib.setPartnerTerms(admin, { ...input, rewardBoth })).toEqual(saved);
      expect((await audit(id)).map((row) => row.after)).toEqual([{ termsId: input.id, ...twoYears, alsoRewardsEmployees: 1 }]);
      // The same form again, when nobody would start any more.
      expect(await lib.setPartnerTerms(admin, { ...input, rewardBoth })).toEqual(saved);
      expect(await rows(id)).toHaveLength(1);
    });

    it("needs no yes when nobody starts again", async () => {
      const id = await makePartner();
      await makeCredit(await makeMerchant(id, 30));
      await makeCredit(await makeMerchant(id, 400));
      expect(await lib.setPartnerTerms(admin, form(id, { percent: 50, appliesTo: "all" }))).toMatchObject({ success: true });
      expect(await lib.setPartnerTerms(admin, form(id, { percent: 50, months: 24 }))).toMatchObject({ success: true });
      for (const rewardBoth of [1, {}, "a".repeat(101)]) expect(await lib.setPartnerTerms(admin, form(id, { rewardBoth }))).toEqual({ success: false, error: "invalid_terms" });
      expect((await audit(id)).every((row) => !("alsoRewardsEmployees" in (row.after as object)))).toBe(true);
    });

    it("counts after the lock, so a change saved meanwhile counts", async () => {
      const id = await makePartner();
      await makeCredit(await makeMerchant(id, 400));
      let saving!: ReturnType<typeof lib.setPartnerTerms>;
      await d.db.transaction(async (tx) => {
        await partners.lockPartner(tx, id, "update");
        saving = lib.setPartnerTerms(admin, form(id, { ...twoYears, percent: 30 }));
        await new Promise((resolve) => setTimeout(resolve, 400));
        await tx.insert(d.partnerTerms).values({ partnerId: id, percent: 20, months: 24, appliesTo: "all", adminId: admin, note: "Agreed", effectiveFrom: sql`clock_timestamp()` });
      });
      // They earn already by then, so nobody starts again.
      expect(await saving).toMatchObject({ success: true });
    });

    it("a change and a merchant given to an employee wait for each other", async () => {
      const { lockTeam } = await import("../sales/access.server");
      const { moveMerchant } = await import("../sales/origin.server");
      const boss = (await sales.makeAdmin("sales.manage")).id;
      const id = await makePartner();
      const merchant = sales.track.merchant(await makeMerchant(id, 400));
      const employee = await sales.makeEmployee();
      const move = () => moveMerchant(boss, { merchantAccountId: merchant, memberId: employee.id, credit: { registered: true, paying: false }, reason: "Their work" });

      let moving!: ReturnType<typeof move>;
      let saving!: ReturnType<typeof lib.setPartnerTerms>;
      let done = false;
      await d.db.transaction(async (tx) => {
        await lockTeam(tx);
        // Begins before the change is saved, and must still see it.
        moving = move();
        saving = lib.setPartnerTerms(admin, form(await makePartner(), twoYears));
        void saving.then(() => (done = true));
        await new Promise((resolve) => setTimeout(resolve, 400));
        expect(done).toBe(false);
        await tx.insert(d.partnerTerms).values({ partnerId: id, percent: 20, months: 24, appliesTo: "all", adminId: admin, note: "Agreed", effectiveFrom: sql`clock_timestamp()` });
      });
      expect(await saving).toMatchObject({ success: true });
      expect(await moving).toEqual({ ok: false, error: "partner_earns" });
    });
  });
});
