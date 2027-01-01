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
      expect(await lib.setPartnerTerms(admin, input)).toEqual(needsYes);
      // An employee got another one since the admin looked.
      const credit = await makeCredit(rejected, "pending");
      expect(await lib.setPartnerTerms(admin, { ...input, rewardBoth: 1 })).toEqual(needsYes);
      await d.db.delete(d.salesCredits).where(eq(d.salesCredits.id, credit));
      expect(await lib.setPartnerTerms(admin, { ...input, rewardBoth: 2 })).toEqual(needsYes);
      expect([await rows(id), await audit(id), await partners.listPartnerBells(id)]).toEqual([[], [], []]);

      const saved = { success: true, data: { partnerId: id } };
      expect(await lib.setPartnerTerms(admin, { ...input, rewardBoth: 1 })).toEqual(saved);
      expect((await audit(id)).map((row) => row.after)).toEqual([{ termsId: input.id, ...twoYears, alsoRewardsEmployees: 1 }]);
      // The same form again, when nobody would start any more.
      expect(await lib.setPartnerTerms(admin, { ...input, rewardBoth: 1 })).toEqual(saved);
      expect(await rows(id)).toHaveLength(1);
    });

    it("needs no yes when nobody starts again", async () => {
      const id = await makePartner();
      await makeCredit(await makeMerchant(id, 30));
      await makeCredit(await makeMerchant(id, 400));
      expect(await lib.setPartnerTerms(admin, form(id, { percent: 50, appliesTo: "all" }))).toMatchObject({ success: true });
      expect(await lib.setPartnerTerms(admin, form(id, { percent: 50, months: 24 }))).toMatchObject({ success: true });
      for (const rewardBoth of [-1, 1.5, "1"]) expect(await lib.setPartnerTerms(admin, form(id, { rewardBoth }))).toEqual({ success: false, error: "invalid_terms" });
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
