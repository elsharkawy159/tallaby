import { randomUUID } from "node:crypto";
import { desc, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { addCalendarDays, cairoDate } from "../emails/seller-insights.lib";
import { generateReferralCode, REFERRAL_CODE_RE } from "../referrals/referrals.lib";
import { generateSalesCode, SALES_CODE_RE } from "./code.lib";
import { cairoMonth, monthShare, nextMonth } from "./month.lib";
import { FULL_TIME_RULES, PART_TIME_RULES, type PayRules } from "./rules.lib";
import { salesFixtures } from "./testing";

/**
 * People, plans, access and pay of the sales team (F-202d) against a Postgres with 0247
 * applied. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const PART_TIME = "5a1e5000-0000-4000-8000-000000000001";

// The next codes to hand out, for the collision test; then random ones as usual.
const nextCodes = vi.hoisted((): string[] => []);
vi.mock("./code.lib", async (original) => {
  const actual = await original<typeof import("./code.lib")>();
  return { ...actual, generateSalesCode: (random?: () => number) => nextCodes.shift() ?? actual.generateSalesCode(random) };
});

// Months whose pay is final: none exist before the month close, so the tests make them.
const closed = vi.hoisted(() => new Set<string>());
vi.mock("./closed-months.server", () => ({ closedMonths: async () => closed }));

type AppDb = typeof import("@workspace/db");
type Tx = import("./access.server").Tx;

it("an employee code never matches a partner code", () => {
  for (let i = 0; i < 10_000; i++) {
    const code = generateSalesCode();
    expect(code).toMatch(/^E[0-9]{6}$/);
    if (!SALES_CODE_RE.test(code) || REFERRAL_CODE_RE.test(code)) throw new Error(`${code} could be a partner's`);
    if (SALES_CODE_RE.test(generateReferralCode())) throw new Error("a partner's code could be an employee's");
  }
  expect(SALES_CODE_RE.test("E234567")).toBe(false);
});

describe.skipIf(!TEST_DATABASE_URL)("the sales team (integration)", { timeout: 60_000 }, () => {
  let d: AppDb;
  let s: typeof import("./server");
  let pay: typeof import("./private");
  const { makeLogin, makeAdmin, changeEmail, track, cleanUp } = salesFixtures(() => d);
  let owner: string;
  let runner: string;

  const today = cairoDate(new Date());
  const thisMonth = cairoMonth(new Date());
  const next = nextMonth(thisMonth);
  const lastMonth = addCalendarDays(`${thisMonth}-01`, -1).slice(0, 7);
  const RULES: PayRules = { ...PART_TIME_RULES, maxBonus: 123_456 };
  const refused = (error: string) => ({ ok: false, error });

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    s = await import("./server");
    pay = await import("./private");
    owner = (await makeAdmin("sales.compensation")).id;
    runner = (await makeAdmin("sales.manage")).id;
  }, 120_000);
  afterAll(() => cleanUp(), 120_000);

  const person = (over: Record<string, unknown> = {}) => ({
    email: `m-${randomUUID()}@example.test`,
    name: "Mona Ali",
    role: "specialist" as const,
    employmentType: "part_time" as const,
    hoursPerDay: 4,
    joinedOn: `${lastMonth}-01`,
    plan: { rules: PART_TIME_RULES, templateId: PART_TIME },
    ...over,
  });
  async function add(over: Record<string, unknown> = {}, actor = runner) {
    const made = await s.createMember(actor, person(over));
    if (!made.ok) throw new Error(`${made.error} ${made.fields?.join()}`);
    track.member(made.memberId);
    return { id: made.memberId, versionId: made.versionId! };
  }
  /** A person who has signed in. */
  async function addLinked(over: Record<string, unknown> = {}) {
    const login = await makeLogin();
    const member = await add({ email: login.email, ...over });
    await s.linkSalesMember(login.id, login.email);
    return { ...member, userId: login.id, email: login.email };
  }
  const row = async (id: string) => (await d.db.select().from(d.salesMembers).where(eq(d.salesMembers.id, id)))[0]!;
  const versions = (id: string) => d.db.select().from(d.salesPlanVersions).where(eq(d.salesPlanVersions.memberId, id)).orderBy(d.salesPlanVersions.effectiveMonth);
  const audits = (id: string) => d.db.select().from(d.adminAuditLog).where(eq(d.adminAuditLog.targetId, id)).orderBy(desc(d.adminAuditLog.createdAt));
  const payRow = async (versionId: string) => (await d.db.select().from(d.salesPlanPrivate).where(eq(d.salesPlanPrivate.versionId, versionId)))[0]!;
  const setPay = (actor: string, versionId: string, salary: number | null, more: { notes?: string | null; reason?: string | null } = {}) =>
    d.db.transaction((tx) => pay.setPay(tx, actor, versionId, { salary, notes: null, reason: null, ...more }));
  /** A plan that started in an earlier month, as time makes them. */
  const startedEarlier = async (versionId: string) => void (await d.db.update(d.salesPlanVersions).set({ effectiveMonth: lastMonth }).where(eq(d.salesPlanVersions.id, versionId)));
  async function newTemplate(rules: PayRules, over: Record<string, unknown> = {}) {
    const made = await s.saveTemplate(runner, { name: "Evenings", role: "specialist", employmentType: "custom", hoursPerDay: 5.5, rules, ...over });
    if (!made.ok) throw new Error(made.error);
    return track.template(made.templateId);
  }

  describe("access", () => {
    it("only pay access can grant pay access, never to oneself", async () => {
      const other = await makeAdmin();
      expect(await pay.grantAccess(runner, other.id, "sales.compensation")).toEqual(refused("not_allowed"));
      expect(await pay.grantAccess(runner, other.id, "sales.manage")).toEqual(refused("not_allowed"));
      expect(await pay.grantAccess(runner, runner, "sales.compensation")).toEqual(refused("not_allowed"));
      expect(await pay.grantAccess(owner, owner, "sales.manage")).toEqual(refused("own_account"));
      expect(await pay.grantAccess(owner, (await makeLogin()).id, "sales.manage")).toEqual(refused("not_admin"));

      expect(await pay.grantAccess(owner, other.id, "sales.compensation")).toEqual({ ok: true });
      expect(await pay.grantAccess(owner, other.id, "sales.compensation")).toEqual({ ok: true });
      expect(await s.hasGrant(d.db, other.id, "sales.compensation")).toBe(true);
      expect(await audits(other.id)).toMatchObject([{ action: "sales_access_granted", actorId: owner, targetType: "admin_user", after: { permission: "sales.compensation" } }]);

      expect(await pay.revokeAccess(owner, other.id, "sales.compensation")).toEqual({ ok: true });
      expect(await s.hasGrant(d.db, other.id, "sales.compensation")).toBe(false);
    });

    it("pay access includes running the team, and not the other way round", async () => {
      expect(await s.hasGrant(d.db, owner, "sales.manage")).toBe(true);
      expect(await s.hasGrant(d.db, runner, "sales.compensation")).toBe(false);
      await expect(s.assertSalesAdmin(d.db, owner, "sales.manage")).resolves.toBeUndefined();
      await expect(s.assertSalesAdmin(d.db, runner, "sales.compensation")).rejects.toBeInstanceOf(s.SalesAccessError);
    });

    it("counts for nothing once the person is no admin or suspended", async () => {
      const admin = await makeAdmin("sales.compensation");
      const member = await add();
      await d.db.update(d.users).set({ role: "customer" }).where(eq(d.users.id, admin.id));
      expect(await s.hasGrant(d.db, admin.id, "sales.manage")).toBe(false);
      expect(await pay.getPay(admin.id, member.id)).toBeNull();
      await d.db.update(d.users).set({ role: "admin", isSuspended: true }).where(eq(d.users.id, admin.id));
      await expect(s.assertSalesAdmin(d.db, admin.id, "sales.manage")).rejects.toBeInstanceOf(s.SalesAccessError);
      for (const id of [(await makeLogin()).id, randomUUID(), "no-id"]) await expect(s.assertSalesAdmin(d.db, id, "sales.manage")).rejects.toBeInstanceOf(s.SalesAccessError);
    });

    it("the last one who sees pay can't remove their own access", async () => {
      const last = new Error("roll back");
      await d.db
        .transaction(async (tx) => {
          await tx.delete(d.adminGrants).where(sql`${d.adminGrants.userId} <> ${owner}`);
          expect(await pay.revokeAccess(owner, owner, "sales.compensation", tx)).toEqual(refused("last_holder"));
          // A holder who is no longer an admin is nobody's rescue.
          const former = await makeLogin();
          await tx.insert(d.adminGrants).values({ userId: former.id, permission: "sales.compensation" });
          expect(await pay.revokeAccess(owner, owner, "sales.compensation", tx)).toEqual(refused("last_holder"));
          throw last;
        })
        .catch((error) => {
          if (error !== last) throw error;
        });
      expect(await s.hasGrant(d.db, owner, "sales.compensation")).toBe(true);
    });

    it("the owner's first access is one line of SQL", async () => {
      const first = await makeAdmin();
      const grant = () => d.db.execute(sql`INSERT INTO admin_grants (user_id, permission) SELECT id, 'sales.compensation' FROM users WHERE lower(email) = lower(${first.email}) AND role::text IN ('admin', 'super_admin') AND is_verified AND is_suspended IS NOT TRUE ON CONFLICT DO NOTHING`);
      expect((await grant()).count).toBe(1);
      expect((await grant()).count).toBe(0);
      expect(await s.hasGrant(d.db, first.id, "sales.compensation")).toBe(true);
      expect(await s.hasGrant(d.db, first.id, "sales.manage")).toBe(true);
    });
  });

  describe("people", () => {
    it("adds a person with the first plan and no salary", async () => {
      const { id, versionId } = await add({ phone: "+20 101 234 5678", employeeNumber: `N-${randomUUID().slice(0, 8)}`, hoursPerDay: 4.5 });
      expect(await row(id)).toMatchObject({ status: "invited", userId: null, phone: "01012345678", hoursPerDay: "4.5", currency: "EGP", referralCode: expect.stringMatching(SALES_CODE_RE) });
      expect(await versions(id)).toMatchObject([{ id: versionId, effectiveMonth: thisMonth, templateId: PART_TIME, createdBy: runner }]);
      expect(await s.rulesFor(id, thisMonth)).toEqual(PART_TIME_RULES);
      expect(await s.rulesFor(id, "2100-01")).toEqual(PART_TIME_RULES);
      expect(await s.rulesFor(id, lastMonth)).toBeNull();
      await expect(s.rulesFor(id, "2026-13")).rejects.toThrow(RangeError);
      expect(await pay.getPay(owner, id)).toEqual({ salary: null, notes: null });
    });

    it("starts the plan of somebody who joins later in the month they join", async () => {
      const { id } = await add({ joinedOn: `${nextMonth(next)}-10` });
      expect(await versions(id)).toMatchObject([{ effectiveMonth: nextMonth(next) }]);
    });

    it("refuses a wrong or private field by its place, never its value", async () => {
      expect(await s.createMember(runner, person({ email: "no", hoursPerDay: 25 }))).toEqual({ ok: false, error: "invalid", fields: expect.arrayContaining(["email", "hoursPerDay"]) });
      expect(await s.createMember(runner, person({ salary: 9_876_543 }) as never)).toEqual({ ok: false, error: "invalid", fields: [""] });
      expect(await s.createMember(runner, person({ joinedOn: "2027-02-30" }))).toEqual({ ok: false, error: "invalid", fields: ["joinedOn"] });
      const weights = { ...PART_TIME_RULES, kpis: PART_TIME_RULES.kpis.map((kpi) => ({ ...kpi, weight: 30 })) };
      expect(await s.createMember(runner, person({ plan: { rules: weights } }))).toEqual({ ok: false, error: "invalid", fields: ["plan.rules.kpis"] });
      expect(await s.createMember(runner, person({ plan: { rules: RULES, templateId: randomUUID() } }))).toEqual(refused("not_found"));
      expect(await s.createMember((await makeAdmin()).id, person())).toEqual(refused("not_allowed"));
    });

    it("keeps one row per email and employee number, whatever the case", async () => {
      const [email, number] = [`Twice-${randomUUID()}@example.test`, `N-${randomUUID().slice(0, 8)}`];
      await add({ email, employeeNumber: number });
      expect(await s.createMember(runner, person({ email: email.toUpperCase() }))).toEqual(refused("email_taken"));
      expect(await s.createMember(runner, person({ employeeNumber: number }))).toEqual(refused("employee_number_taken"));
      const other = await add();
      expect(await s.updateMember(runner, { memberId: other.id, email })).toEqual(refused("email_taken"));
    });

    it("tries another code when one is taken", async () => {
      const first = await add();
      const { referralCode } = await row(first.id);
      nextCodes.push(referralCode, referralCode);
      expect((await row((await add()).id)).referralCode).not.toBe(referralCode);
      expect(nextCodes).toHaveLength(0);
    });

    it("a person is linked only by a confirmed email, once", async () => {
      const login = await makeLogin({ confirmed: false });
      const { id } = await add({ email: login.email.toLowerCase() });
      expect(await s.linkSalesMember(login.id, login.email)).toBeNull();
      // Somebody else's session with this email in its hand.
      expect(await s.linkSalesMember((await makeLogin()).id, login.email)).toBeNull();
      expect((await row(id)).userId).toBeNull();

      await d.db.execute(sql`UPDATE auth.users SET email_confirmed_at = now() WHERE id = ${login.id}`);
      const [linked, again] = await Promise.all([s.linkSalesMember(login.id, login.email.toUpperCase()), s.linkSalesMember(login.id, login.email)]);
      expect(linked).toMatchObject({ id, userId: login.id, status: "active" });
      expect(again).toEqual(linked);

      // The login moves to a new email, and another person confirms the old one.
      await changeEmail(login.id, `new-${login.id}@example.test`);
      const other = await makeLogin({ email: login.email });
      expect(await s.linkSalesMember(other.id, login.email)).toBeNull();
      expect(await s.getSalesMember(other.id)).toBeNull();
      expect(await s.getSalesMember(login.id)).toMatchObject({ id });
      // Nor does a second record for the new email replace the first.
      const second = await add({ email: `new-${login.id}@example.test` });
      expect(await s.linkSalesMember(login.id, `new-${login.id}@example.test`)).toMatchObject({ id });
      expect((await row(second.id)).userId).toBeNull();
    });

    it("works with the email of a partner, a seller or an admin", async () => {
      const partner = await makeLogin();
      await d.db.insert(d.partners).values({ id: partner.id, name: "P", referralCode: generateReferralCode() });
      const seller = await makeLogin();
      const slug = `sm-${seller.id.slice(0, 13)}`;
      await d.db.insert(d.sellers).values({ id: seller.id, businessName: slug, displayName: slug, slug, subdomain: slug, supportEmail: seller.email, status: "approved" });
      const admin = await makeLogin({ admin: true });
      for (const login of [partner, seller, admin]) {
        const { id } = await add({ email: login.email });
        expect(await s.linkSalesMember(login.id, login.email)).toMatchObject({ id, status: "active" });
      }
      expect((await d.db.select().from(d.partners).where(eq(d.partners.id, partner.id)))[0]).toMatchObject({ status: "active" });
    });

    it("a paused person is linked and stays paused; one who left is not", async () => {
      const [paused, gone] = [await makeLogin(), await makeLogin()];
      const a = await add({ email: paused.email });
      const b = await add({ email: gone.email });
      await s.setMemberStatus(runner, { memberId: a.id, status: "paused" });
      await s.setMemberStatus(runner, { memberId: b.id, status: "ended" });
      expect(await s.linkSalesMember(paused.id, paused.email)).toMatchObject({ status: "paused" });
      expect(await s.linkSalesMember(gone.id, gone.email)).toBeNull();
    });

    it("a manager must be an active manager and never the person themselves", async () => {
      const manager = await addLinked({ role: "manager" });
      const waiting = await add({ role: "manager" });
      const specialist = await addLinked();
      for (const managerId of [waiting.id, specialist.id, randomUUID()]) {
        expect(await s.createMember(runner, person({ managerId }))).toEqual(refused("manager_invalid"));
        expect(await s.updateMember(runner, { memberId: specialist.id, managerId })).toEqual(refused("manager_invalid"));
      }
      expect(await s.updateMember(runner, { memberId: manager.id, managerId: manager.id })).toEqual(refused("manager_invalid"));
      expect(await s.updateMember(runner, { memberId: specialist.id, managerId: manager.id })).toEqual({ ok: true });

      // A pause keeps the team, also through an edit of a member; leaving or a new role gives it back.
      await s.setMemberStatus(runner, { memberId: manager.id, status: "paused" });
      expect(await s.updateMember(runner, { memberId: specialist.id, managerId: manager.id, name: "Mona A" })).toEqual({ ok: true });
      expect((await row(specialist.id)).managerId).toBe(manager.id);
      await s.setMemberStatus(runner, { memberId: manager.id, status: "active" });
      await s.updateMember(runner, { memberId: manager.id, role: "specialist" });
      expect((await row(specialist.id)).managerId).toBeNull();
      expect((await audits(manager.id))[0]).toMatchObject({ after: { role: "specialist", teamReleased: 1 } });
    });

    it("refuses a manager who leaves in the same moment", async () => {
      const manager = await addLinked({ role: "manager" });
      const { id } = await addLinked({ managerId: manager.id });
      let change: Promise<unknown> | undefined;
      await d.db.transaction(async (tx) => {
        await s.setMemberStatus(runner, { memberId: manager.id, status: "ended" }, tx);
        // Their page still shows the old manager, and is saved before the other change is.
        change = s.updateMember(runner, { memberId: id, managerId: manager.id });
        await new Promise((resolve) => setTimeout(resolve, 400));
      });
      expect(await change).toEqual(refused("manager_invalid"));
      expect((await row(id)).managerId).toBeNull();
    });

    it("two admins who change the same people in another order wait, and don't fail", async () => {
      const [low, high] = [await add(), await add()].map(({ id }) => id).sort() as [string, string];
      const templateId = await newTemplate(RULES);
      let other: Promise<unknown> | undefined;
      await d.db.transaction(async (tx) => {
        expect(await s.savePlan(runner, { memberId: high, rules: RULES }, tx)).toMatchObject({ ok: true });
        other = s.applyTemplate(owner, templateId, [low, high], next).catch((error: unknown) => error);
        await new Promise((resolve) => setTimeout(resolve, 400));
        expect(await s.savePlan(runner, { memberId: low, rules: RULES }, tx)).toMatchObject({ ok: true });
      });
      expect(await other).toMatchObject({ ok: true });
    });

    it("changes only what was given, and audits no personal detail", async () => {
      const { id } = await add({ phone: "01012345678" });
      expect(await s.updateMember(runner, { memberId: id, name: "Hoda Samir", hoursPerDay: 6, employmentType: "custom" })).toEqual({ ok: true });
      expect(await row(id)).toMatchObject({ name: "Hoda Samir", phone: "01012345678", hoursPerDay: "6.0", role: "specialist" });
      const [last] = await audits(id);
      expect(last).toMatchObject({ actorId: runner, targetType: "sales_member", before: { hoursPerDay: 4, employmentType: "part_time" } });
      expect((last!.after as { fields: string[] }).fields.sort()).toEqual(["employmentType", "hoursPerDay", "name"]);
      expect(JSON.stringify(await audits(id))).not.toMatch(/Hoda|Mona|01012345678|@example/);
      expect(await s.updateMember(runner, { memberId: id, name: "Hoda Samir" })).toEqual({ ok: true });
      expect(await audits(id)).toHaveLength(3);
    });

    it("ends on a day between the first one and today, for good", async () => {
      const { id } = await addLinked();
      const end = (endedOn?: string) => s.setMemberStatus(runner, { memberId: id, status: "ended", endedOn });
      expect(await end(addCalendarDays(`${lastMonth}-01`, -1))).toEqual(refused("before_joining"));
      expect(await end(addCalendarDays(today, 1))).toEqual(refused("future_date"));
      expect(await s.setMemberStatus(runner, { memberId: id, status: "paused", endedOn: today })).toMatchObject({ error: "invalid", fields: ["endedOn"] });
      expect(await end()).toMatchObject({ ok: true, status: "ended" });
      expect(await row(id)).toMatchObject({ status: "ended", endedOn: today });
      expect(await s.setMemberStatus(runner, { memberId: id, status: "active" })).toEqual(refused("ended"));
      expect(await s.updateMember(runner, { memberId: id, name: "X" })).toEqual(refused("ended"));
      expect(await s.savePlan(runner, { memberId: id, rules: RULES })).toEqual(refused("ended"));

      // Somebody who never started.
      const later = await add({ joinedOn: addCalendarDays(today, 9) });
      expect(await s.setMemberStatus(runner, { memberId: later.id, status: "ended" })).toMatchObject({ ok: true, status: "ended" });
      expect((await row(later.id)).endedOn).toBe(addCalendarDays(today, 8));
    });

    it("counts no day for somebody who left before the first one, and lets them start on any day", async () => {
      const joinedOn = addCalendarDays(today, 9);
      const { id } = await add({ joinedOn });
      await s.setMemberStatus(runner, { memberId: id, status: "ended" });
      const { endedOn } = await row(id);
      for (const month of [thisMonth, next, nextMonth(next)]) expect(monthShare(month, joinedOn, endedOn).days).toBe(0);
      // Nothing was worked: no earlier time to keep, and no last day to start after.
      expect(await s.bringBackMember(runner, { memberId: id, joinedOn: today })).toMatchObject({ ok: true, status: "invited" });
      expect(await row(id)).toMatchObject({ joinedOn: today, endedOn: null });
      expect(await d.db.select().from(d.salesMemberPeriods).where(eq(d.salesMemberPeriods.memberId, id))).toEqual([]);
    });

    it("somebody who came back and left again before starting still can't start inside their earlier time", async () => {
      const { id } = await addLinked();
      const lastDay = `${lastMonth}-20`;
      await s.setMemberStatus(runner, { memberId: id, status: "ended", endedOn: lastDay });
      await s.bringBackMember(runner, { memberId: id, joinedOn: addCalendarDays(today, 9) });
      await s.setMemberStatus(runner, { memberId: id, status: "ended" });
      expect(await s.bringBackMember(runner, { memberId: id, joinedOn: lastDay })).toMatchObject(refused("before_last_day"));
      expect(await s.bringBackMember(runner, { memberId: id, joinedOn: today })).toMatchObject({ ok: true });
      expect(await d.db.select().from(d.salesMemberPeriods).where(eq(d.salesMemberPeriods.memberId, id))).toHaveLength(1);
    });

    it("corrects a wrong last day, with a reason", async () => {
      const { id } = await addLinked();
      const fix = (endedOn: string, actor = runner, reason = "Typed the wrong day") => s.correctLastDay(actor, { memberId: id, endedOn, reason });
      expect(await fix(today)).toEqual(refused("not_ended"));
      await s.setMemberStatus(runner, { memberId: id, status: "ended", endedOn: `${lastMonth}-20` });

      expect(await fix(addCalendarDays(`${lastMonth}-01`, -1))).toEqual(refused("before_joining"));
      expect(await fix(addCalendarDays(today, 1))).toEqual(refused("future_date"));
      expect(await fix(`${lastMonth}-22`, runner, " ")).toEqual({ ok: false, error: "invalid", fields: ["reason"] });
      expect(await fix(`${lastMonth}-22`, (await makeAdmin()).id)).toEqual(refused("not_allowed"));
      expect((await row(id)).endedOn).toBe(`${lastMonth}-20`);

      expect(await fix(`${lastMonth}-22`)).toMatchObject({ ok: true });
      expect(await row(id)).toMatchObject({ status: "ended", endedOn: `${lastMonth}-22` });
      expect((await audits(id))[0]).toMatchObject({
        action: "sales_member_last_day_set",
        actorId: runner,
        before: { endedOn: `${lastMonth}-20` },
        after: { endedOn: `${lastMonth}-22` },
        reason: "Typed the wrong day",
      });

      // A final month keeps its days, whichever way the last day moves.
      closed.add(lastMonth);
      try {
        expect(await fix(`${lastMonth}-21`)).toEqual(refused("month_closed"));
        expect(await fix(today)).toEqual(refused("month_closed"));
      } finally {
        closed.clear();
      }
      closed.add(thisMonth);
      try {
        expect(await fix(today)).toEqual(refused("month_closed"));
        expect(await fix(`${lastMonth}-25`)).toMatchObject({ ok: true });
      } finally {
        closed.clear();
      }
    });

    it("brings back somebody who left, with the same record and their earlier time", async () => {
      const { id, userId } = await addLinked();
      const before = await row(id);
      expect(await s.bringBackMember(runner, { memberId: id, joinedOn: today })).toMatchObject(refused("not_ended"));
      const lastDay = `${lastMonth}-20`;
      await s.setMemberStatus(runner, { memberId: id, status: "ended", endedOn: lastDay });
      expect(await s.bringBackMember(runner, { memberId: id, joinedOn: lastDay })).toMatchObject(refused("before_last_day"));
      expect(await s.bringBackMember(runner, { memberId: id, joinedOn: today })).toMatchObject({ ok: true, status: "active" });

      expect(await row(id)).toMatchObject({ userId, status: "active", joinedOn: today, endedOn: null, referralCode: before.referralCode });
      expect(await d.db.select().from(d.salesMemberPeriods).where(eq(d.salesMemberPeriods.memberId, id))).toMatchObject([{ joinedOn: before.joinedOn, endedOn: lastDay }]);
      expect(await versions(id)).toHaveLength(1);
      expect(await s.updateMember(runner, { memberId: id, joinedOn: lastDay })).toEqual(refused("before_last_day"));
    });

    it("keeps the record when the login is deleted", async () => {
      const { id, userId } = await addLinked();
      await d.db.execute(sql`DELETE FROM auth.users WHERE id = ${userId}`);
      expect(await row(id)).toMatchObject({ userId: null, status: "active" });
      expect(await versions(id)).toHaveLength(1);
    });

    it("corrects an ended person to never started: a wrong correction, or somebody who never came", async () => {
      const { id } = await addLinked();
      const never = (actor = runner, reason = "Never came to work") => s.correctLastDay(actor, { memberId: id, neverStarted: true, reason });
      const joinedOn = `${lastMonth}-01`;
      expect(await never()).toEqual(refused("not_ended"));
      await s.setMemberStatus(runner, { memberId: id, status: "ended", endedOn: `${lastMonth}-20` });
      expect(await never((await makeAdmin()).id)).toEqual(refused("not_allowed"));
      expect(await never(runner, "")).toEqual({ ok: false, error: "invalid", fields: ["reason"] });
      // One of the two, said plainly.
      for (const both of [{ endedOn: `${lastMonth}-10`, neverStarted: true as const }, {}]) {
        expect(await s.correctLastDay(runner, { memberId: id, reason: "Unclear", ...both })).toEqual({ ok: false, error: "invalid", fields: ["endedOn"] });
      }
      closed.add(lastMonth);
      try {
        expect(await never()).toEqual(refused("month_closed"));
      } finally {
        closed.clear();
      }

      expect(await never()).toMatchObject({ ok: true });
      const { endedOn } = await row(id);
      expect(endedOn).toBe(addCalendarDays(joinedOn, -1));
      expect(monthShare(lastMonth, joinedOn, endedOn).days).toBe(0);
      expect((await audits(id))[0]).toMatchObject({
        action: "sales_member_last_day_set",
        before: { endedOn: `${lastMonth}-20` },
        after: { endedOn, neverStarted: true },
        reason: "Never came to work",
      });
      // To a worked day and back again.
      expect(await s.correctLastDay(runner, { memberId: id, endedOn: `${lastMonth}-05`, reason: "By mistake" })).toMatchObject({ ok: true });
      expect(await never()).toMatchObject({ ok: true });
      expect((await row(id)).endedOn).toBe(endedOn);
    });

    it("a deleted login frees the record for nobody until an admin invites again", async () => {
      const { id, userId, email } = await addLinked();
      await d.db.execute(sql`DELETE FROM auth.users WHERE id = ${userId}`);
      // Whoever has the address now.
      const heir = await makeLogin({ email });
      expect(await s.linkSalesMember(heir.id, email)).toBeNull();
      expect(await s.inviteMemberAgain(runner, { memberId: (await addLinked()).id })).toEqual(refused("has_login"));
      // Neither a pause nor a return opens it.
      await s.setMemberStatus(runner, { memberId: id, status: "paused" });
      expect(await s.setMemberStatus(runner, { memberId: id, status: "active" })).toEqual({ ok: true, status: "active" });
      await s.setMemberStatus(runner, { memberId: id, status: "ended" });
      expect(await s.inviteMemberAgain(runner, { memberId: id })).toEqual(refused("ended"));
      expect(await s.bringBackMember(runner, { memberId: id, joinedOn: addCalendarDays(today, 1) })).toMatchObject({ ok: true, status: "active" });
      expect(await s.linkSalesMember(heir.id, email)).toBeNull();

      expect(await s.inviteMemberAgain((await makeAdmin()).id, { memberId: id })).toEqual(refused("not_allowed"));
      expect(await s.inviteMemberAgain(runner, { memberId: id })).toEqual({ ok: true });
      expect((await audits(id))[0]).toMatchObject({ action: "sales_member_invited_again", actorId: runner });
      expect(await row(id)).toMatchObject({ status: "invited" });
      expect(await s.linkSalesMember(heir.id, email)).toMatchObject({ id, status: "active" });
    });
  });

  describe("plans and templates", () => {
    it("keeps a template's name out of the audit log", async () => {
      const templateId = await newTemplate(RULES, { name: "Mona 5,000" });
      const rows = await audits(templateId);
      expect(rows).toMatchObject([{ action: "sales_template_saved", targetId: templateId }]);
      expect(JSON.stringify(rows)).not.toContain("Mona");
    });

    it("a template change leaves existing people as they are", async () => {
      const templateId = await newTemplate(PART_TIME_RULES);
      const { id } = await add({ plan: { rules: PART_TIME_RULES, templateId } });
      const before = await versions(id);
      expect(await s.saveTemplate(runner, { id: templateId, name: "Nights", role: "specialist", employmentType: "custom", hoursPerDay: 5, rules: FULL_TIME_RULES })).toEqual({ ok: true, templateId });
      expect(await versions(id)).toEqual(before);
      expect(await s.saveTemplate(runner, { id: randomUUID(), name: "X", role: "specialist", employmentType: "custom", hoursPerDay: 5, rules: RULES })).toEqual(refused("not_found"));
    });

    it("applying a template makes a version for next month", async () => {
      const templateId = await newTemplate(RULES);
      const { id } = await add();
      const [preview] = await unwrap(s.applyTemplate(runner, templateId, [id], next, { preview: true }));
      expect(preview).toEqual({ memberId: id, name: "Mona Ali", refused: null, before: PART_TIME_RULES, after: RULES, replaces: false, laterMonths: [], versionId: null });
      expect(await versions(id)).toHaveLength(1);

      const [applied] = await unwrap(s.applyTemplate(runner, templateId, [id, id], next));
      expect(applied).toEqual({ ...preview, versionId: expect.any(String) });
      expect(await versions(id)).toMatchObject([{ effectiveMonth: thisMonth }, { id: applied!.versionId, effectiveMonth: next, templateId }]);
      expect(await s.rulesFor(id, thisMonth)).toEqual(PART_TIME_RULES);
      expect(await s.rulesFor(id, next)).toEqual(RULES);
    });

    it("says which plan a template would replace, and who is left out", async () => {
      const templateId = await newTemplate(RULES);
      const [saved, gone, nobody] = [await add(), await add(), randomUUID()];
      await s.savePlan(runner, { memberId: saved.id, month: next, rules: FULL_TIME_RULES });
      await s.setMemberStatus(runner, { memberId: gone.id, status: "ended" });
      const people = await unwrap(s.applyTemplate(runner, templateId, [saved.id, gone.id, nobody], next, { preview: true }));
      expect(people).toMatchObject([
        { memberId: saved.id, refused: null, before: FULL_TIME_RULES, after: RULES, replaces: true },
        { memberId: gone.id, refused: "ended", replaces: false, versionId: null },
        { memberId: nobody, refused: "not_found", name: null },
      ]);
      expect(await unwrap(s.applyTemplate(runner, templateId, [saved.id], thisMonth))).toMatchObject([{ refused: "needs_pay_access", versionId: null }]);
      await s.saveTemplate(runner, { id: templateId, name: "Old", role: "specialist", employmentType: "custom", hoursPerDay: 5, rules: RULES, archived: true });
      expect(await s.applyTemplate(runner, templateId, [saved.id], next)).toEqual(refused("not_found"));
    });

    it("a version for a past month is refused", async () => {
      const { id } = await add();
      expect(await s.savePlan(runner, { memberId: id, month: lastMonth, rules: RULES })).toEqual(refused("past_month"));
      expect(await pay.savePlanWithPay(owner, { memberId: id, month: lastMonth, rules: RULES, salary: 1, notes: null, reason: "why" })).toEqual(refused("past_month"));
      expect(await s.applyTemplate(runner, PART_TIME, [id], lastMonth)).toEqual(refused("past_month"));
      expect(await versions(id)).toHaveLength(1);
    });

    it("changes the running month only with pay access and a reason", async () => {
      const { id } = await add();
      expect(await s.savePlan(runner, { memberId: id, month: thisMonth, rules: RULES })).toEqual(refused("needs_pay_access"));
      const change = { memberId: id, month: thisMonth, rules: RULES, salary: 350_000, notes: null };
      expect(await pay.savePlanWithPay(runner, { ...change, reason: "why" })).toEqual(refused("not_allowed"));
      expect(await pay.savePlanWithPay(owner, { ...change, reason: "  " })).toEqual(refused("reason_missing"));
      expect(await s.rulesFor(id, thisMonth), "a refusal saves nothing").toEqual(PART_TIME_RULES);
      const made = await pay.savePlanWithPay(owner, { ...change, reason: "agreed 3,500" });
      expect(made).toMatchObject({ ok: true, month: thisMonth });
      expect(await s.rulesFor(id, thisMonth)).toEqual(RULES);
      expect(await payRow((made as { versionId: string }).versionId)).toMatchObject({ monthlySalary: "3500.00", changeReason: "agreed 3,500" });
      expect(JSON.stringify(await audits(id))).not.toMatch(/agreed|3,?500/);

      // Somebody with no plan yet can get their first one now.
      const manager = await add({ role: "manager", plan: null });
      expect(await s.savePlan(runner, { memberId: manager.id, month: thisMonth, rules: RULES })).toMatchObject({ ok: true });
    });
  });

  describe("what a plan was before", () => {
    const history = async (id: string) => (await d.db.select().from(d.salesPlanHistory).where(eq(d.salesPlanHistory.memberId, id))).sort((a, b) => a.replacedAt.localeCompare(b.replacedAt));
    const other: PayRules = { ...RULES, maxBonus: 200_000 };

    it("keeps the rules and the pay of every plan that is saved again, with who and when", async () => {
      const { id, versionId } = await add();
      expect(await pay.savePlanWithPay(owner, { memberId: id, month: next, rules: RULES, salary: 350_000, notes: "First note", reason: "First reason" })).toMatchObject({ ok: true });
      expect(await history(id), "a new month replaces nothing").toEqual([]);
      const version = (await versions(id)).find((row) => row.effectiveMonth === next)!;

      // Without pay access: only the rules change, and the pay is kept all the same.
      expect(await s.savePlan(runner, { memberId: id, month: next, rules: other })).toMatchObject({ ok: true });
      const first = { versionId: version.id, effectiveMonth: next, rules: RULES, monthlySalary: "3500.00", notes: "First note", changeReason: "First reason", savedBy: owner, savedAt: version.updatedAt };
      expect(await history(id)).toEqual([expect.objectContaining({ ...first, replacedBy: runner, replacedAt: expect.any(String) })]);

      // Rules and pay in one save: one record, of what was there before both.
      expect(await pay.savePlanWithPay(owner, { memberId: id, month: next, rules: RULES, salary: 400_000, notes: null, reason: "Raise" })).toMatchObject({ ok: true });
      const second = { rules: other, monthlySalary: "3500.00", notes: "First note", changeReason: "First reason", savedBy: runner, replacedBy: owner };
      expect((await history(id)).slice(1)).toEqual([expect.objectContaining(second)]);

      // The pay alone.
      await d.db.transaction((tx) => pay.setPay(tx, owner, version.id, { salary: 400_000, notes: "Second note", reason: null }));
      expect((await history(id)).slice(2)).toEqual([expect.objectContaining({ rules: RULES, monthlySalary: "4000.00", notes: null, changeReason: "Raise", replacedBy: owner })]);

      // The same once more replaces nothing.
      expect(await s.savePlan(runner, { memberId: id, month: next, rules: RULES })).toMatchObject({ ok: true });
      await d.db.transaction((tx) => pay.setPay(tx, owner, version.id, { salary: 400_000, notes: "Second note", reason: null }));
      expect(await history(id)).toHaveLength(3);
      expect((await history(id)).some((row) => row.versionId === versionId)).toBe(false);
    });

    it("keeps the later months a new salary reaches, and a template's changes", async () => {
      const { id } = await add();
      const after = nextMonth(next);
      for (const month of [next, after]) expect(await s.savePlan(runner, { memberId: id, month, rules: RULES })).toMatchObject({ ok: true });
      expect(await pay.savePlanWithPay(owner, { memberId: id, month: next, rules: RULES, salary: 500_000, notes: null, reason: null })).toMatchObject({ salaryMonths: [next, after] });
      expect((await history(id)).map((row) => [row.effectiveMonth, row.monthlySalary, row.replacedBy]).sort()).toEqual([[next, null, owner], [after, null, owner]]);
      expect(await pay.applyTemplateWithPay(owner, PART_TIME, [id], next)).toMatchObject({ ok: true });
      expect((await history(id)).slice(2).map((row) => [row.effectiveMonth, row.monthlySalary]).sort()).toEqual([[next, "5000.00"], [after, "5000.00"]]);
    });

    it("keeps a plan made after the change that replaces it had started and waited", async () => {
      const { id } = await add();
      await d.db.transaction(async (tx) => {
        await tx.execute(sql`SELECT now()`);
        expect(await s.savePlan(runner, { memberId: id, month: next, rules: RULES })).toMatchObject({ ok: true });
        expect(await s.savePlan(owner, { memberId: id, month: next, rules: other }, tx)).toMatchObject({ ok: true });
      });
      expect(await history(id)).toEqual([expect.objectContaining({ rules: RULES, savedBy: runner, replacedBy: owner })]);
    });

    it("saves nothing of a change that is undone, and is never changed itself", async () => {
      const { id } = await add();
      await s.savePlan(runner, { memberId: id, month: next, rules: RULES });
      expect(await pay.applyTemplateWithPay(owner, PART_TIME, [id], next, { preview: true })).toMatchObject({ ok: true });
      expect(await history(id)).toEqual([]);
      await s.savePlan(runner, { memberId: id, month: next, rules: other });
      const [kept] = await history(id);
      const where = eq(d.salesPlanHistory.id, kept!.id);
      await expect(d.db.update(d.salesPlanHistory).set({ notes: "x" }).where(where)).rejects.toThrow();
      await expect(d.db.delete(d.salesPlanHistory).where(where)).rejects.toThrow();
      expect(await history(id)).toEqual([kept]);
    });

    it("adds a person with pay without a record: nothing was replaced", async () => {
      const made = await pay.createMemberWithPay(owner, person(), { salary: 350_000, notes: null });
      if (!made.ok) throw new Error(made.error);
      track.member(made.memberId);
      expect(await history(made.memberId)).toEqual([]);
    });
  });

  describe("pay", () => {
    it("an admin with only sales.manage can't read or write pay, and saving keeps the old salary", async () => {
      const { id, versionId } = await add();
      await setPay(owner, versionId, 9_876_543, { notes: "quiet" });
      expect(await pay.getPay(owner, id)).toEqual({ salary: 9_876_543, notes: "quiet" });

      expect(await pay.getPay(runner, id)).toBeNull();
      await expect(setPay(runner, versionId, 1)).rejects.toBeInstanceOf(s.SalesAccessError);
      expect(await pay.getTemplatePay(runner, PART_TIME)).toBeNull();
      await expect(d.db.transaction((tx) => pay.setTemplatePay(tx, runner, PART_TIME, 1))).rejects.toBeInstanceOf(s.SalesAccessError);
      await expect(d.db.transaction((tx) => pay.applyTemplatePay(tx, runner, PART_TIME, [versionId]))).rejects.toBeInstanceOf(s.SalesAccessError);

      // A new version, the same version again, a template: the salary goes along, and nobody is told.
      const saved = await s.savePlan(runner, { memberId: id, rules: RULES });
      expect(saved).toEqual({ ok: true, versionId: expect.any(String), month: next, laterMonths: [] });
      expect(await s.savePlan(runner, { memberId: id, rules: FULL_TIME_RULES })).toEqual(saved);
      await s.applyTemplate(runner, PART_TIME, [id], nextMonth(next));
      await s.updateMember(runner, { memberId: id, name: "Hoda" });
      for (const month of [thisMonth, next, nextMonth(next)]) expect(await pay.getPay(owner, id, month)).toEqual({ salary: 9_876_543, notes: "quiet" });
    });

    it("tells a salary that isn't set from one the admin may not see", async () => {
      const { id, versionId } = await add();
      expect(await pay.getPay(owner, id)).toEqual({ salary: null, notes: null });
      expect(await pay.getPay(runner, id)).toBeNull();
      await expect(pay.getPay(owner, randomUUID())).rejects.toMatchObject({ code: "not_found" });
      await expect(pay.getTemplatePay(owner, randomUUID())).rejects.toMatchObject({ code: "not_found" });
      expect(await pay.getPay(owner, id, lastMonth)).toEqual({ salary: null, notes: null });
      await setPay(owner, versionId, 0);
      expect(await pay.getPay(owner, id)).toEqual({ salary: 0, notes: null });
      const { templateId } = (await s.saveTemplate(runner, { name: "New", role: "manager", employmentType: "custom", hoursPerDay: 5, rules: RULES })) as { templateId: string };
      track.template(templateId);
      expect(await pay.getTemplatePay(owner, templateId)).toEqual({ salary: null });
    });

    it("an admin can't change their own pay", async () => {
      const admin = await makeAdmin("sales.compensation");
      const { id, versionId } = await add({ email: admin.email });
      const own = async () => {
        await expect(setPay(admin.id, versionId, 1)).rejects.toMatchObject({ code: "own_account" });
        expect(await pay.savePlanWithPay(admin.id, { memberId: id, rules: RULES, salary: 1, notes: null, reason: "r" })).toEqual(refused("own_account"));
        expect(await s.savePlan(admin.id, { memberId: id, rules: RULES })).toEqual(refused("own_account"));
        expect(await unwrap(s.applyTemplate(admin.id, PART_TIME, [id], next))).toMatchObject([{ refused: "own_account", versionId: null }]);
        for (const change of [{ role: "manager" as const }, { managerId: null, hoursPerDay: 8 }, { joinedOn: today }]) {
          expect(await s.updateMember(admin.id, { memberId: id, ...change })).toEqual(refused("own_account"));
        }
        expect(await s.setMemberStatus(admin.id, { memberId: id, status: "paused" })).toEqual(refused("own_account"));
        expect(await s.inviteMemberAgain(admin.id, { memberId: id })).toEqual(refused("own_account"));
      };
      // Before the first sign-in the record only waits for their email: still theirs.
      await own();
      await s.linkSalesMember(admin.id, admin.email);
      await own();
      expect(await s.updateMember(admin.id, { memberId: id, name: "Me", role: "specialist" })).toEqual({ ok: true });
      await s.setMemberStatus(runner, { memberId: id, status: "ended" });
      expect(await s.bringBackMember(admin.id, { memberId: id, joinedOn: addCalendarDays(today, 1) })).toMatchObject(refused("own_account"));
      expect(await s.correctLastDay(admin.id, { memberId: id, endedOn: `${lastMonth}-20`, reason: "My own day" })).toEqual(refused("own_account"));
      expect(await s.correctLastDay(admin.id, { memberId: id, neverStarted: true, reason: "My own day" })).toEqual(refused("own_account"));

      // Nor add themselves, or take over somebody's waiting record.
      const other = await makeAdmin("sales.manage");
      expect(await s.createMember(other.id, person({ email: other.email }))).toEqual(refused("own_account"));
      // Also under the login's email while their profile still has another one.
      await d.db.update(d.users).set({ email: `old-${other.id}@example.test` }).where(eq(d.users.id, other.id));
      expect(await s.createMember(other.id, person({ email: other.email }))).toEqual(refused("own_account"));
      const waiting = await add();
      expect(await s.updateMember(other.id, { memberId: waiting.id, email: other.email })).toEqual(refused("own_account"));
    });

    it("fills in a missing salary for any month, and changes a set one only from now on", async () => {
      const { versionId } = await add();
      await startedEarlier(versionId);
      await setPay(owner, versionId, 100_000);
      await expect(setPay(owner, versionId, 200_000, { reason: "late" })).rejects.toMatchObject({ code: "past_month" });
      await setPay(owner, versionId, 100_000, { notes: "a note" });
      expect(await payRow(versionId)).toMatchObject({ monthlySalary: "1000.00", notes: "a note" });

      const running = await add();
      await setPay(owner, running.versionId, 100_000);
      await expect(setPay(owner, running.versionId, 200_000)).rejects.toMatchObject({ code: "reason_missing" });
      await setPay(owner, running.versionId, 200_000, { reason: "raise" });
      expect(await payRow(running.versionId)).toMatchObject({ monthlySalary: "2000.00", changeReason: "raise" });
      for (const salary of [-1, 1.5, 100_000_001]) await expect(setPay(owner, running.versionId, salary)).rejects.toMatchObject({ code: "invalid", fields: ["salary"] });
      await expect(setPay(owner, randomUUID(), 1)).rejects.toMatchObject({ code: "not_found" });
    });

    describe("a salary that changes while later months have their own rules", () => {
      const [m0, m1, m2, m3] = [thisMonth, next, nextMonth(next), nextMonth(nextMonth(next))];
      const salaries = async (id: string, months: string[]) => Promise.all(months.map(async (month) => (await pay.getPay(owner, id, month))!.salary));
      const later = async (id: string, month: string, rules: PayRules = FULL_TIME_RULES) => {
        const saved = await s.savePlan(runner, { memberId: id, month, rules });
        if (!saved.ok) throw new Error(saved.error);
        return saved;
      };

      it("savePlanWithPay: a raise reaches the later months", async () => {
        const { id, versionId } = await add();
        await setPay(owner, versionId, 500_000, { notes: "first" });
        await later(id, m2);
        const raise = await pay.savePlanWithPay(owner, { memberId: id, month: m1, rules: RULES, salary: 700_000, notes: "second", reason: null });
        expect(await salaries(id, [m0, m1, m2, m3])).toEqual([500_000, 700_000, 700_000, 700_000]);
        expect(raise).toEqual({ ok: true, versionId: expect.any(String), month: m1, laterMonths: [m2], salaryMonths: [m1, m2] });
        // Only the salary moves: not the notes, nor the rules.
        expect(await pay.getPay(owner, id, m2)).toEqual({ salary: 700_000, notes: "first" });
        expect(await s.rulesFor(id, m2)).toEqual(FULL_TIME_RULES);
        // Saved in one transaction with the plan, so at the same time.
        expect(await audits(id)).toContainEqual(expect.objectContaining({ action: "sales_pay_changed", after: { month: m1 } }));
      });

      it("setPay: a salary set on purpose stays, and so does everything after it", async () => {
        const { id, versionId } = await add();
        await setPay(owner, versionId, 500_000);
        await later(id, m1);
        const own = await later(id, m2);
        await setPay(owner, own.versionId, 600_000);
        const last = await later(id, m3);
        await setPay(owner, last.versionId, 500_000);
        const raise = await setPay(owner, versionId, 700_000, { reason: "raise" });
        expect(await salaries(id, [m0, m1, m2, m3])).toEqual([700_000, 700_000, 600_000, 500_000]);
        expect(raise).toEqual({ salaryMonths: [m0, m1] });
      });

      it("the audit log is the same whether a later month has the old salary or another one", async () => {
        const rows = [];
        for (const laterSalary of [500_000, 600_000]) {
          const { id, versionId } = await add();
          await setPay(owner, versionId, 500_000);
          const saved = await later(id, m1);
          await setPay(owner, saved.versionId, laterSalary, { notes: "a note" });
          const known = new Set((await audits(id)).map((row) => row.id));
          await setPay(owner, versionId, 700_000, { reason: "raise" });
          rows.push((await audits(id)).filter((row) => !known.has(row.id)).map(({ action, before, after, reason }) => ({ action, before, after, reason })));
        }
        expect(rows[0]).toEqual([{ action: "sales_pay_changed", before: {}, after: { month: m0 }, reason: "Salary changed" }]);
        expect(rows[1]).toEqual(rows[0]);
      });

      it("the audit log doesn't show who already had the template's salary", async () => {
        const templateId = await newTemplate(RULES);
        await d.db.transaction((tx) => pay.setTemplatePay(tx, owner, templateId, 700_000));
        const rows = [];
        for (const salary of [null, 500_000, 700_000]) {
          const { id, versionId } = await add();
          if (salary !== null) await setPay(owner, versionId, salary);
          const known = new Set((await audits(id)).map((row) => row.id));
          await d.db.transaction(async (tx) => {
            const [effect] = await unwrap(s.applyTemplate(owner, templateId, [id], m1, {}, tx));
            await pay.applyTemplatePay(tx, owner, templateId, [effect!.versionId!]);
          });
          rows.push((await audits(id)).filter((row) => !known.has(row.id)).map(({ action, after, reason }) => ({ action, after, reason })).sort((a, b) => a.action.localeCompare(b.action)));
        }
        expect(rows[2]).toEqual(rows[1]);
        expect(rows[0]).toEqual(rows[1]);
        expect(rows[1]![0]).toEqual({ action: "sales_pay_changed", after: { month: m1 }, reason: "Template salary applied" });
      });

      it("setPay: a missing salary also fills the empty ones copied from it", async () => {
        const { id, versionId } = await add();
        await startedEarlier(versionId);
        await later(id, m1);
        await later(id, m2);
        const filled = await setPay(owner, versionId, 500_000);
        expect(await salaries(id, [lastMonth, m1, m2])).toEqual([500_000, 500_000, 500_000]);
        expect(filled).toEqual({ salaryMonths: [lastMonth, m1, m2] });
        expect(await setPay(owner, versionId, 500_000, { notes: "only a note" })).toEqual({ salaryMonths: [] });
      });

      it("applyTemplatePay: reaches the later months too", async () => {
        const { id, versionId } = await add();
        await setPay(owner, versionId, 500_000);
        await later(id, m2);
        const templateId = await newTemplate(RULES);
        const [effect, changed] = await d.db.transaction(async (tx) => {
          await pay.setTemplatePay(tx, owner, templateId, 700_000);
          const [effect] = await unwrap(s.applyTemplate(owner, templateId, [id], m1, {}, tx));
          return [effect!, await pay.applyTemplatePay(tx, owner, templateId, [effect!.versionId!])] as const;
        });
        expect(await salaries(id, [m0, m1, m2])).toEqual([500_000, 700_000, 700_000]);
        expect(effect.laterMonths).toEqual([m2]);
        expect(changed).toEqual([{ versionId: effect.versionId, salaryMonths: [m1, m2] }]);
      });

      it("never moves the salary of a final month", async () => {
        const { id, versionId } = await add();
        await later(id, m1);
        closed.add(m1);
        try {
          expect(await setPay(owner, versionId, 500_000)).toEqual({ salaryMonths: [m0] });
          expect(await salaries(id, [m0, m1])).toEqual([500_000, null]);
          const [, final] = await versions(id);
          await expect(setPay(owner, final!.id, 500_000)).rejects.toMatchObject({ code: "month_closed" });
        } finally {
          closed.clear();
        }
      });

      it("tells an admin without pay access where the change ends, and nothing of the salary", async () => {
        const templateId = await newTemplate(RULES);
        const answers = [];
        for (const salary of [null, 500_000]) {
          const { id, versionId } = await add();
          if (salary !== null) await setPay(owner, versionId, salary);
          await later(id, m2);
          await later(id, m3);
          const saved = await later(id, m1);
          const [preview] = await unwrap(s.applyTemplate(runner, templateId, [id], m1, { preview: true }));
          const [applied] = await unwrap(s.applyTemplate(runner, templateId, [id], m1));
          answers.push([saved, preview, applied].map((answer) => ({ ...answer, versionId: null, memberId: null })));
          expect([saved.laterMonths, preview!.laterMonths, applied!.laterMonths]).toEqual([[m2, m3], [m2, m3], [m2, m3]]);
          expect(await s.savePlan(runner, { memberId: id, month: m3, rules: RULES })).toMatchObject({ laterMonths: [] });
        }
        expect(answers[0]).toEqual(answers[1]);
      });
    });

    it("adds a person, applies a template and sets the pay in one transaction", async () => {
      const templateId = await newTemplate(RULES);
      await d.db.transaction((tx) => pay.setTemplatePay(tx, owner, templateId, 450_000));
      expect(await pay.getTemplatePay(owner, templateId)).toEqual({ salary: 450_000 });

      const id = await d.db.transaction(async (tx: Tx) => {
        const made = await s.createMember(owner, person(), tx);
        if (!made.ok) throw new Error(made.error);
        await pay.setPay(tx, owner, made.versionId!, { salary: 350_000, notes: "keeps", reason: null });
        return track.member(made.memberId);
      });
      await d.db.transaction(async (tx: Tx) => {
        const people = await unwrap(s.applyTemplate(owner, templateId, [id], next, {}, tx));
        await pay.applyTemplatePay(tx, owner, templateId, people.map((effect) => effect.versionId!));
      });
      expect(await pay.getPay(owner, id, thisMonth)).toEqual({ salary: 350_000, notes: "keeps" });
      expect(await pay.getPay(owner, id)).toEqual({ salary: 450_000, notes: "keeps" });
    });
  });

  async function unwrap(result: ReturnType<typeof s.applyTemplate>) {
    const done = await result;
    if (!done.ok) throw new Error(done.error);
    return done.people;
  }
});
