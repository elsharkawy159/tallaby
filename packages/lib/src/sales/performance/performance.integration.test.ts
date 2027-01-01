import { randomUUID } from "node:crypto";
import { inspect } from "node:util";
import { drizzle } from "drizzle-orm/postgres-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addCalendarDays, cairoDate } from "../../emails/seller-insights.lib";
import { cairoMonth, monthBounds, nextMonth } from "../month.lib";
import { FULL_TIME_RULES, PART_TIME_RULES, type PayRules } from "../rules.lib";
import { salesFixtures } from "../testing";

/** Months of an employee and a team (F-202d, phase 6) against a Postgres. Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

// The switch is one row that every suite shares.
const world = vi.hoisted(() => ({ open: true }));
vi.mock("../../stores/platform-switches.server", async (original) => ({ ...(await original<object>()), isSwitchOn: async () => world.open }));

describe.skipIf(!TEST_DATABASE_URL)("a month's numbers (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let s: typeof import("../server");
  let addCredit: typeof import("../origin.server").addCredit;
  const { makeLogin, makeAdmin, makeEmployee, loadSignUp, makeMerchant, track, cleanUp } = salesFixtures(() => d);
  const today = cairoDate(new Date());
  const now = cairoMonth(new Date());
  const before = (month: string) => cairoMonth(new Date(monthBounds(month).start.getTime() - 1));
  const last = before(now);
  let admin: string;

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    await loadSignUp();
    s = await import("../server");
    ({ addCredit } = await import("../origin.server"));
    admin = (await makeAdmin("sales.manage")).id;
  }, 120_000);
  beforeEach(() => void (world.open = true));
  afterAll(() => cleanUp(), 120_000);

  type Values = Parameters<typeof makeEmployee>[0];
  /** Somebody who signed in, with a plan from a month on. */
  async function person(values: Values = {}, rules: PayRules | null = PART_TIME_RULES, from = "2026-01") {
    const { id: userId } = await makeLogin();
    const row = await makeEmployee({ userId, linkedAt: new Date().toISOString(), ...values });
    if (rules) await d.db.insert(d.salesPlanVersions).values({ memberId: row.id, effectiveMonth: from, rules });
    return { ...row, userId };
  }
  const manager = (values: Values = {}) => person({ role: "manager", ...values }, null);

  type Credit = { kind: "registered" | "paying"; state?: "pending" | "approved" | "rejected"; month?: string; merchant?: string };
  /** Credits as the table keeps them. Answers their merchants. */
  async function credit(memberId: string, count: number, { kind, state = "approved", month = last, merchant }: Credit): Promise<string[]> {
    const rows = Array.from({ length: count }, () => ({
      memberId, kind, state, month,
      merchantAccountId: merchant ?? track.merchant(randomUUID()),
      eventAt: monthBounds(month).start.toISOString(),
      ...(state === "approved" && { approvedAt: new Date().toISOString() }),
      ...(state === "rejected" && { reason: "Fake account" }),
    }));
    await d.db.insert(d.salesCredits).values(rows);
    return rows.map((row) => row.merchantAccountId);
  }
  const own = async (userId: string, month = last) => {
    const answer = await s.getOwnMonth(userId, month);
    if (!answer.ok) throw new Error(answer.error);
    return answer.month;
  };
  const team = async (userId: string, month = now) => {
    const answer = await s.getTeamMonth(userId, month);
    if (!answer.ok) throw new Error(answer.error);
    return answer;
  };
  const notFound = { ok: false, error: "not_found" };

  describe("getOwnMonth", () => {
    it("the owner's example, with 12 of the 30 payments waiting", async () => {
      const p = await person();
      const registered = await credit(p.id, 60, { kind: "registered" });
      await credit(p.id, 17, { kind: "paying" });
      await credit(p.id, 1, { kind: "paying", merchant: registered[0] });
      await credit(p.id, 12, { kind: "paying", state: "pending" });
      expect(await own(p.userId)).toMatchObject({
        month: last,
        registered: { done: 60, pending: 0, target: 50 },
        paying: { done: 30, pending: 12, target: 20 },
        money: { bonus: { registered: 45_000, paying: 105_000 }, extra: 60_000, approved: 139_500, pending: 70_500 },
        cohort: { registered: 60, paidSince: 1 },
      });
    });

    it("rejected credits count nowhere", async () => {
      const p = await person();
      const [merchant] = await credit(p.id, 1, { kind: "registered" });
      await credit(p.id, 1, { kind: "paying", state: "rejected", merchant });
      await credit(p.id, 2, { kind: "registered", state: "rejected" });
      expect(await own(p.userId)).toMatchObject({ registered: { done: 1 }, paying: { done: 0 }, cohort: { registered: 1, paidSince: 0 } });
    });

    it("registered on 31 January at 23:59 in Cairo and paid on 2 February: one in each month", async () => {
      const p = await person();
      const merchantId = track.merchant(randomUUID());
      await d.db.transaction(async (tx) => {
        await addCredit(tx, { memberId: p.id, merchantId, kind: "registered", at: "2026-01-31T21:59:00Z", state: "approved" });
        await addCredit(tx, { memberId: p.id, merchantId, kind: "paying", at: "2026-02-02T10:00:00Z", state: "pending" });
      });
      expect(await own(p.userId, "2026-01")).toMatchObject({ registered: { done: 1 }, paying: { done: 0 }, cohort: { registered: 1, paidSince: 1 } });
      expect(await own(p.userId, "2026-02")).toMatchObject({ registered: { done: 0 }, paying: { done: 1, pending: 1 }, cohort: { registered: 0, paidSince: 0 } });
    });

    it("a credit that went to a later month counts there, not in the month of its event", async () => {
      const p = await person();
      const [merchant] = await credit(p.id, 1, { kind: "registered", month: "2026-03" });
      await d.db.update(d.salesCredits).set({ month: "2026-04", note: "March is closed" }).where(d.eq(d.salesCredits.merchantAccountId, merchant!));
      expect([(await own(p.userId, "2026-03")).registered.done, (await own(p.userId, "2026-04")).registered.done]).toEqual([0, 1]);
    });

    it("a merchant who moved leaves what was earned with the first person", async () => {
      const [first, second] = [await person(), await person()];
      const merchantAccountId = await makeMerchant({ emp: first.referralCode });
      await d.db.transaction((tx) => addCredit(tx, { memberId: first.id, merchantId: merchantAccountId, kind: "paying", at: new Date().toISOString(), state: "pending" }));
      expect(await s.moveMerchant(admin, { merchantAccountId, memberId: second.id, credit: { registered: false, paying: false }, reason: "Another city" })).toMatchObject({ ok: true });
      expect(await own(first.userId, now)).toMatchObject({ registered: { done: 1 }, paying: { done: 1 }, cohort: { registered: 1, paidSince: 1 } });
      expect(await own(second.userId, now)).toMatchObject({ registered: { done: 0 }, paying: { done: 0 } });
    });

    it("a payment credited to somebody else isn't in this person's cohort", async () => {
      const [first, second] = [await person(), await person()];
      const [merchant] = await credit(first.id, 1, { kind: "registered" });
      await credit(second.id, 1, { kind: "paying", merchant });
      expect((await own(first.userId)).cohort).toEqual({ registered: 1, paidSince: 0 });
    });

    it("the plan is the one in force in the month, as rulesFor says", async () => {
      const p = await person({}, PART_TIME_RULES, last);
      await d.db.insert(d.salesPlanVersions).values({ memberId: p.id, effectiveMonth: nextMonth(now), rules: FULL_TIME_RULES });
      expect(await own(p.userId, now)).toMatchObject({ registered: { target: 50 }, paying: { target: 20 } });
      expect(await s.rulesFor(p.id, now)).toEqual(PART_TIME_RULES);
      // And the month before the first plan has none.
      expect(await own(p.userId, before(last))).toMatchObject({ registered: { target: null }, money: null });
      expect(await s.rulesFor(p.id, before(last))).toBeNull();
    });

    it("joined on the 20th, and somebody who left and came back in one month", async () => {
      const late = await person({ joinedOn: "2026-01-20" });
      expect(await own(late.userId, "2026-01")).toMatchObject({ share: { days: 12, of: 31 }, registered: { target: 20 }, paying: { target: 8 } });
      await d.db.insert(d.salesMemberPeriods).values({ memberId: late.id, joinedOn: "2025-11-10", endedOn: "2026-01-05" });
      expect((await own(late.userId, "2026-01")).share).toEqual({ days: 17, of: 31, prorated: true });
      expect(await s.getOwnMonth(late.userId, "2025-10")).toEqual(notFound);
    });

    it("no month before joining, none that hasn't started, and nothing that is no month", async () => {
      const p = await person();
      expect(await s.getOwnMonth(p.userId, "2025-12")).toEqual(notFound);
      expect(await s.getOwnMonth(p.userId, nextMonth(now))).toEqual(notFound);
      const boss = await manager();
      for (const month of ["2026-13", "2026-1", "", "x' OR 1=1", "0000-01", "0001-01", "2019-12"])
        for (const answer of [await s.getOwnMonth(p.userId, month), await s.getTeamMonth(boss.userId, month)]) expect(answer).toEqual({ ok: false, error: "invalid", fields: ["month"] });
      for (const month of ["2020-01", "9999-12"]) expect(await s.getOwnMonth(p.userId, month)).toEqual(notFound);
    });

    it("nobody else, and nobody while the team is closed", async () => {
      const p = await person();
      expect(await s.getOwnMonth(randomUUID(), last)).toEqual(notFound);
      expect(await s.getOwnMonth("x", last)).toEqual(notFound);
      world.open = false;
      expect([await s.getOwnMonth(p.userId, last), await s.listOwnMonths(p.userId, {})]).toEqual([notFound, notFound]);
    });

    it("paused: past months only, as long as they are paused", async () => {
      const p = await person({ status: "paused" });
      expect(await s.getOwnMonth(p.userId, now)).toEqual(notFound);
      expect(await own(p.userId, last)).toMatchObject({ month: last });
    });

    it("ended: past months until day 90, and nothing on day 91", async () => {
      const [day90, day91] = [90, 91].map((days) => addCalendarDays(today, -days)) as [string, string];
      const [stays, gone] = [await person({ status: "ended", endedOn: day90 }), await person({ status: "ended", endedOn: day91 })];
      expect(await own(stays.userId, day90.slice(0, 7))).toMatchObject({ share: { days: Number(day90.slice(8)) } });
      expect(await s.getOwnMonth(stays.userId, now)).toEqual(notFound);
      expect(await s.getOwnMonth(gone.userId, day91.slice(0, 7))).toEqual(notFound);
      expect(await s.listOwnMonths(gone.userId, {})).toEqual(notFound);
    });

    it("who left today reads this month only once it is over", async () => {
      const p = await person({ status: "ended", endedOn: today });
      expect(await s.getOwnMonth(p.userId, now)).toEqual(notFound);
    });
  });

  describe("listOwnMonths", () => {
    const list = async (userId: string, year?: number) => {
      const answer = await s.listOwnMonths(userId, { year });
      if (!answer.ok) throw new Error(answer.error);
      return answer;
    };

    it("every month since they joined, the newest first, each as getOwnMonth says", async () => {
      const p = await person({ joinedOn: "2025-11-15" });
      await credit(p.id, 2, { kind: "paying", month: "2026-01" });
      const { months, years } = await list(p.userId);
      expect([months[0]!.month, months.at(-1)!.month]).toEqual([now, "2025-11"]);
      expect(months.map(({ month }) => month)).toEqual(months.map(({ month }) => month).sort().reverse());
      expect(years).toEqual([...new Set(months.map(({ month }) => Number(month.slice(0, 4))))]);
      for (const month of ["2025-11", "2026-01", now]) expect(months.find((row) => row.month === month)).toEqual(await own(p.userId, month));
    });

    it("one year, with the years there are to choose from", async () => {
      const p = await person({ joinedOn: "2025-11-15" });
      const { months, years } = await list(p.userId, 2025);
      expect(months.map(({ month }) => month)).toEqual(["2025-12", "2025-11"]);
      expect(years).toContain(2026);
      expect((await list(p.userId, 2020)).months).toEqual([]);
      expect(await s.listOwnMonths(p.userId, { year: 1.5 })).toEqual({ ok: false, error: "invalid", fields: ["year"] });
    });

    it("leaves out the months between leaving and coming back, and the running one of somebody who is paused", async () => {
      const p = await person({ joinedOn: "2026-05-01", status: "paused" });
      await d.db.insert(d.salesMemberPeriods).values({ memberId: p.id, joinedOn: "2026-01-10", endedOn: "2026-02-03" });
      const months = (await list(p.userId)).months.map(({ month }) => month);
      expect(months.slice(-3)).toEqual(["2026-05", "2026-02", "2026-01"]);
      expect(months[0]).toBe(last);
    });

    it("somebody who starts later has none yet", async () => {
      const p = await person({ joinedOn: addCalendarDays(today, 40) });
      expect(await list(p.userId)).toMatchObject({ months: [], years: [] });
    });

    it("asks as many questions for a year as for a month", async () => {
      const [long, short] = [await person(), await person({ joinedOn: today })];
      expect(await queriesOf((q) => s.listOwnMonths(long.userId, {}, q))).toBe(await queriesOf((q) => s.listOwnMonths(short.userId, {}, q)));
    });
  });

  async function queriesOf(run: (q: never) => Promise<{ ok: boolean }>): Promise<number> {
    let queries = 0;
    const q = drizzle((d.db as unknown as { $client: never }).$client, { logger: { logQuery: () => void queries++ } });
    expect(await run(q as never)).toMatchObject({ ok: true });
    return queries;
  }

  type Lead = Partial<typeof d.salesLeads.$inferInsert> & { givenTo?: string[]; givenAt?: string; stepsAt?: string; paidAt?: string; contactedBy?: string; invited?: boolean };
  /**
   * A lead somebody was given, with what happened to it at `stepsAt`: right after it was given, when
   * left out. A merchant who registered or paid has the records of that, as the real ones do.
   */
  async function lead(ownerMemberId: string | null, { givenTo = ownerMemberId ? [`member:${ownerMemberId}`] : [], givenAt = new Date().toISOString(), stepsAt = new Date(Date.parse(givenAt) + 1).toISOString(), paidAt = stepsAt, contactedBy, invited, ...values }: Lead = {}) {
    const registered = values.status === "registered" || values.status === "paid";
    const merchantAccountId = registered ? track.merchant(randomUUID()) : null;
    if (merchantAccountId) await d.db.insert(d.merchantAcquisitions).values({ merchantAccountId, merchantName: "Hoda Shop", registeredAt: stepsAt, source: "direct" });
    if (merchantAccountId && values.status === "paid") await d.db.insert(d.merchantFirstPayments).values({ merchantAccountId, merchantName: "Hoda Shop", amount: "300.00", kind: "top_up", creditedAt: paidAt, topUpId: randomUUID(), rewardable: true });
    const [row] = await d.db.insert(d.salesLeads).values({ businessName: "Hoda Shop", email: "x@example.test", emailKey: `${randomUUID()}@example.test`, ownerMemberId, createdBy: admin, merchantAccountId, ...(contactedBy && { lastContactedAt: stepsAt }), ...values }).returning();
    const rows: (typeof d.salesLeadActivities.$inferInsert)[] = givenTo.map((toValue) => ({ leadId: row!.id, kind: "assignment", toValue, createdAt: givenAt }));
    if (contactedBy) rows.push(...["call", "whatsapp"].map((kind) => ({ leadId: row!.id, kind, actorKind: "member", actorId: contactedBy, createdAt: stepsAt })));
    if (invited) rows.push({ leadId: row!.id, kind: "system", fromValue: "contacted", toValue: "invited", createdAt: stepsAt });
    if (rows.length) await d.db.insert(d.salesLeadActivities).values(rows);
    return row!.id;
  }

  describe("getTeamMonth", () => {
    it("each person's counts and the team's sum, without the manager's own", async () => {
      const boss = await manager();
      const [a, b] = [await person({ name: "Aya", managerId: boss.id, avatarUrl: "https://example.test/a.png" }), await person({ name: "Basma", managerId: boss.id }, null)];
      await person();
      await credit(a.id, 3, { kind: "registered", month: now });
      await credit(a.id, 2, { kind: "paying", state: "pending", month: now });
      await credit(b.id, 1, { kind: "registered", month: now });
      await credit(boss.id, 9, { kind: "registered", month: now });
      const answer = await team(boss.userId);
      expect(answer.people.map(({ memberId }) => memberId)).toEqual([a.id, b.id]);
      expect(answer.people[0]).toMatchObject({ name: "Aya", avatarUrl: "https://example.test/a.png", status: "active", month: { registered: { done: 3, pending: 0, target: 50 }, paying: { done: 2, pending: 2, target: 20 } } });
      expect(answer.people[1]!.month.registered).toEqual({ done: 1, pending: 0, target: null });
      expect(answer.total).toMatchObject({ month: now, registered: { done: 4, target: 50 }, paying: { done: 2, pending: 2, target: 20 }, ofTarget: { registered: 3, paying: 2 } });
    });

    it("names who starts later beside the running month, and counts them nowhere", async () => {
      const boss = await manager();
      const first = addCalendarDays(today, 40);
      const later = await person({ name: "Later", managerId: boss.id, joinedOn: first });
      const back = await person({ name: "Back", managerId: boss.id, joinedOn: first });
      await d.db.insert(d.salesMemberPeriods).values({ memberId: back.id, joinedOn: `${last}-01`, endedOn: `${last}-10` });
      await person({ name: "Gone", managerId: boss.id, joinedOn: first, status: "ended", endedOn: first });
      await person({ name: "Theirs", managerId: (await manager()).id, joinedOn: first });
      const answer = await team(boss.userId);
      expect(answer.later).toEqual([{ memberId: back.id, name: "Back", startsOn: first }, { memberId: later.id, name: "Later", startsOn: first }]);
      expect([answer.people, answer.total.registered]).toEqual([[], { done: 0, pending: 0, target: null }]);
      const before = await team(boss.userId, last);
      expect([before.later, before.people.map(({ name }) => name)]).toEqual([[], ["Back"]]);
    });

    it("what each has to do now, and the leads they contacted in the month", async () => {
      const boss = await manager();
      const a = await person({ managerId: boss.id });
      await lead(a.id, { nextFollowUp: today, contactedBy: a.id });
      await lead(a.id, { nextFollowUp: addCalendarDays(today, -1) });
      await lead(a.id, { nextFollowUp: addCalendarDays(today, 1), givenAt: monthBounds(last).start.toISOString(), contactedBy: a.id });
      await lead(a.id, { status: "not_interested", nextFollowUp: today, contactedBy: admin });
      expect((await team(boss.userId)).people[0]!.leads).toEqual({ open: 3, dueToday: 1, late: 1, contactedThisMonth: 1 });
      expect((await team(boss.userId, last)).people[0]!.leads).toEqual({ open: 3, dueToday: 1, late: 1, contactedThisMonth: 1 });
    });

    it("the funnel: each lead given to one of them in the month once, by how far it got", async () => {
      const boss = await manager();
      const [a, b] = [await person({ managerId: boss.id }), await person({ managerId: boss.id })];
      const stranger = await person();
      expect((await team(boss.userId)).funnel).toEqual({ given: 0, contacted: 0, invited: 0, registered: 0, paid: 0 });
      await lead(a.id, { givenTo: [`member:${a.id}`, `member:${b.id}`, `member:${a.id}`] });
      await lead(a.id, { contactedBy: a.id, status: "interested" });
      // Its invite ended, so the lead is back at contacted: it was invited all the same.
      await lead(b.id, { contactedBy: b.id, status: "contacted", invited: true });
      await lead(b.id, { status: "registered" });
      await lead(b.id, { status: "paid" });
      // Closed without ever being called: a status is no contact.
      await lead(b.id, { status: "not_interested" });
      // Made by themself, given in another month, given to the team but to nobody, and given to somebody else.
      await lead(a.id, { givenTo: [] });
      await lead(a.id, { givenAt: new Date(monthBounds(now).start.getTime() - 1).toISOString() });
      await lead(null, { teamManagerId: boss.id, givenTo: [`team:${boss.id}`] });
      await lead(stranger.id);
      expect((await team(boss.userId)).funnel).toEqual({ given: 6, contacted: 4, invited: 3, registered: 2, paid: 1 });
    });

    it("the funnel counts a step only from when the lead was given (ruling D-6)", async () => {
      const boss = await manager();
      const a = await person({ managerId: boss.id });
      const former = await person({ status: "ended", endedOn: today });
      const spring = "2026-04-10T10:00:00Z";
      const old = { contactedBy: former.id, stepsAt: spring };
      await lead(a.id, old);
      await lead(a.id, { ...old, status: "invited", invited: true });
      await lead(a.id, { ...old, status: "registered" });
      await lead(a.id, { ...old, status: "paid" });
      expect((await team(boss.userId)).funnel).toEqual({ given: 4, contacted: 0, invited: 0, registered: 0, paid: 0 });
      // Registered in spring and paid now: it got to the end after it was given.
      await lead(a.id, { ...old, status: "paid", paidAt: new Date(Date.now() + 1000).toISOString() });
      expect((await team(boss.userId)).funnel).toEqual({ given: 5, contacted: 1, invited: 1, registered: 1, paid: 1 });
    });

    it("the funnel: a lead that was invited already, and is invited again by who has it now", async () => {
      const boss = await manager();
      const a = await person({ managerId: boss.id });
      // The status was `invited` all along, so its history has no second row: the invite says when it went out.
      const invite = async (sentAt: string) => (await d.db.insert(d.merchantInvites).values({ senderKind: "employee", senderId: a.id, channel: "email", emailHash: "0".repeat(64), email: "x@example.test", state: "sent", sentAt, expiresAt: new Date(Date.parse(sentAt) + 30 * 86_400_000).toISOString() }).returning())[0]!.id;
      const old = { status: "invited", invited: true, stepsAt: "2026-04-10T10:00:00Z" };
      await lead(a.id, { ...old, inviteId: await invite(old.stepsAt) });
      await lead(a.id, { ...old, inviteId: await invite(new Date(Date.now() + 1000).toISOString()) });
      expect((await team(boss.userId)).funnel).toEqual({ given: 2, contacted: 1, invited: 1, registered: 0, paid: 0 });
    });

    it("the funnel: given, called and given again inside the team counts from the first time; from outside it, from the second", async () => {
      const [boss, other] = [await manager(), await manager()];
      const [a, b, outside] = [await person({ managerId: boss.id }), await person({ managerId: boss.id }), await person({ managerId: other.id })];
      const viewer = { kind: "admin", userId: admin } as const;
      const give = async (leadId: string, memberId: string) => expect(await s.assignLeads(viewer, { leadIds: [leadId], to: { memberId } })).toMatchObject({ ok: true, moved: 1 });
      const call = async (leadId: string, userId: string) => expect(await s.logContact({ kind: "member", userId }, { leadId, kind: "call" })).toMatchObject({ ok: true });
      const [inside, moved] = [await lead(null), await lead(null)];
      await give(inside, a.id);
      await call(inside, a.userId);
      await give(inside, b.id);
      await give(moved, outside.id);
      await call(moved, outside.userId);
      await give(moved, b.id);
      expect((await team(boss.userId)).funnel).toMatchObject({ given: 2, contacted: 1 });
      expect((await team(other.userId)).funnel).toMatchObject({ given: 1, contacted: 1 });
      await call(moved, b.userId);
      expect((await team(boss.userId)).funnel).toMatchObject({ given: 2, contacted: 2 });
    });

    it("the funnel: given on 28 January to somebody who starts on 1 February is January's, then and later", async () => {
      const boss = await manager();
      const a = await person({ managerId: boss.id, joinedOn: "2026-02-01" });
      await lead(a.id, { givenAt: "2026-01-28T10:00:00Z", stepsAt: "2026-02-03T10:00:00Z", contactedBy: a.id });
      const january = { people: [], funnel: { given: 1, contacted: 1 } };
      expect(await team(boss.userId, "2026-01")).toMatchObject(january);
      expect(await team(boss.userId, "2026-02")).toMatchObject({ people: [{ memberId: a.id }], funnel: { given: 0 } });
      vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-01-30T10:00:00Z") });
      try {
        expect(await team(boss.userId, "2026-01")).toMatchObject(january);
      } finally {
        vi.useRealTimers();
      }
    });

    it("a manager whose last day is today and who comes back tomorrow reads their team, and its leads", async () => {
      const boss = await manager({ joinedOn: addCalendarDays(today, 1) });
      const a = await person({ managerId: boss.id });
      const theirs = await lead(a.id);
      const viewer = { kind: "member", userId: boss.userId } as const;
      const periods = { memberId: boss.id, joinedOn: "2026-01-10" };
      await d.db.insert(d.salesMemberPeriods).values({ ...periods, endedOn: addCalendarDays(today, -1) });
      expect([await s.getTeamMonth(boss.userId, now), await s.getLead(viewer, theirs)]).toEqual([notFound, null]);
      await d.db.update(d.salesMemberPeriods).set({ endedOn: today }).where(d.eq(d.salesMemberPeriods.memberId, boss.id));
      expect(await s.getLead(viewer, theirs)).not.toBeNull();
      expect((await team(boss.userId)).people).toMatchObject([{ memberId: a.id }]);
      expect(await s.getTeamPerson(boss.userId, a.id)).toMatchObject({ ok: true });
      expect(await s.listSalesMerchants(boss.userId, { scope: "team", page: 1 })).toMatchObject({ ok: true });
    });

    it("somebody who changes team in the middle of a month: the whole month is the new manager's", async () => {
      const [old, next] = [await manager(), await manager()];
      const p = await person({ managerId: old.id });
      await credit(p.id, 2, { kind: "registered", month: now });
      expect(await s.updateMember(admin, { memberId: p.id, managerId: next.id })).toMatchObject({ ok: true });
      expect((await team(old.userId)).people).toEqual([]);
      expect(await s.getTeamPerson(old.userId, p.id)).toEqual(notFound);
      expect((await team(next.userId)).people).toMatchObject([{ memberId: p.id, month: { registered: { done: 2 } } }]);
      expect(await s.getTeamPerson(next.userId, p.id)).toMatchObject({ ok: true });
    });

    it("who left before the month, or starts after it, isn't in it", async () => {
      const boss = await manager();
      const ended = await person({ managerId: boss.id, status: "ended", endedOn: `${last}-01` });
      await person({ managerId: boss.id, joinedOn: addCalendarDays(today, 40) });
      expect((await team(boss.userId, now)).people).toEqual([]);
      expect((await team(boss.userId, last)).people).toMatchObject([{ memberId: ended.id, status: "ended", month: { share: { days: 1 } } }]);
    });

    it("not for a specialist, a manager who is paused or left, a stranger, or while the team is closed", async () => {
      const a = await person();
      for (const viewer of [a, await manager({ status: "paused" }), await manager({ status: "ended", endedOn: today }), await manager({ joinedOn: addCalendarDays(today, 1) }), { userId: randomUUID() }]) {
        expect(await s.getTeamMonth(viewer.userId, last)).toEqual(notFound);
        expect(await s.getTeamPerson(viewer.userId, a.id)).toEqual(notFound);
      }
      const boss = await manager();
      expect(await s.getTeamMonth(boss.userId, nextMonth(now))).toEqual(notFound);
      expect(await s.getTeamMonth(boss.userId, "2026-00")).toEqual({ ok: false, error: "invalid", fields: ["month"] });
      world.open = false;
      expect(await s.getTeamMonth(boss.userId, last)).toEqual(notFound);
    });

    it("two queries after knowing who asks, for two people as for twelve", async () => {
      const [small, large] = [await manager(), await manager()];
      for (let i = 0; i < 14; i++) await lead((await person({ managerId: i < 2 ? small.id : large.id })).id);
      const nobody = await manager();
      // One finds who asks.
      expect(await queriesOf((q) => s.getTeamMonth(small.userId, now, q))).toBe(3);
      expect(await queriesOf((q) => s.getTeamMonth(large.userId, now, q))).toBe(3);
      expect(await queriesOf((q) => s.getTeamMonth(nobody.userId, now, q))).toBeLessThanOrEqual(3);
    });
  });

  describe("listTeamMonths", () => {
    it("from the first month anybody of the team worked in to the running one, the newest first", async () => {
      const boss = await manager({ joinedOn: "2025-01-01" });
      const back = await person({ managerId: boss.id, joinedOn: `${now}-01` });
      await person({ managerId: boss.id, joinedOn: `${last}-20` });
      expect(await s.listTeamMonths(boss.userId)).toEqual({ ok: true, months: [now, last] });
      await d.db.insert(d.salesMemberPeriods).values({ memberId: back.id, joinedOn: `${before(last)}-10`, endedOn: `${before(last)}-12` });
      expect(await s.listTeamMonths(boss.userId)).toEqual({ ok: true, months: [now, last, before(last)] });
    });

    it("starts with the first leads given to one of today's people, and that month has its funnel", async () => {
      const [boss, other] = [await manager(), await manager()];
      // Their records are older than the leads they were given before their first day.
      const createdAt = monthBounds(before(last)).start.toISOString();
      const p = await person({ managerId: boss.id, joinedOn: `${now}-01`, createdAt });
      await lead(p.id, { givenAt: monthBounds(last).start.toISOString() });
      await lead((await person({ managerId: other.id, joinedOn: `${now}-01`, createdAt })).id, { givenAt: monthBounds(before(last)).start.toISOString() });
      expect(await s.listTeamMonths(boss.userId)).toEqual({ ok: true, months: [now, last] });
      expect(await team(boss.userId, last)).toMatchObject({ people: [], later: [], funnel: { given: 1 } });
    });

    it("is the running month alone without people, or before the first one starts", async () => {
      const boss = await manager();
      expect(await s.listTeamMonths(boss.userId)).toEqual({ ok: true, months: [now] });
      await person({ managerId: boss.id, joinedOn: addCalendarDays(today, 40) });
      expect(await s.listTeamMonths(boss.userId)).toEqual({ ok: true, months: [now] });
    });

    it("nobody else has them", async () => {
      for (const viewer of [await person(), await manager({ status: "paused" }), { userId: randomUUID() }]) expect(await s.listTeamMonths(viewer.userId)).toEqual(notFound);
    });
  });

  describe("getTeamPersonName", () => {
    it("the name alone, by a small read, for their present manager and nobody else", async () => {
      const [boss, other] = [await manager(), await manager()];
      const p = await person({ name: "Aya", managerId: boss.id });
      expect(await s.getTeamPersonName(boss.userId, p.id)).toBe("Aya");
      for (const [viewer, id] of [[other.userId, p.id], [p.userId, p.id], [boss.userId, boss.id], [boss.userId, randomUUID()], [boss.userId, "x"], [randomUUID(), p.id], [(await manager({ status: "paused" })).userId, p.id]] as const) expect(await s.getTeamPersonName(viewer, id)).toBeNull();
      const asked: string[] = [];
      const q = drizzle((d.db as unknown as { $client: never }).$client, { logger: { logQuery: (query) => void asked.push(query) } });
      await s.getTeamPersonName(boss.userId, p.id, q as never);
      expect(asked).toHaveLength(2);
      expect(asked.join()).not.toMatch(/sales_credits|sales_plan_versions|sales_leads/);
      await d.db.update(d.salesMembers).set({ managerId: other.id }).where(d.eq(d.salesMembers.id, p.id));
      expect([await s.getTeamPersonName(boss.userId, p.id), await s.getTeamPersonName(other.userId, p.id)]).toEqual([null, "Aya"]);
    });
  });

  describe("getTeamPerson", () => {
    it("one of their people, with every month", async () => {
      const boss = await manager();
      const p = await person({ name: "Aya", managerId: boss.id, joinedOn: "2026-06-10" });
      await credit(p.id, 2, { kind: "registered", month: "2026-07" });
      await lead(p.id, { contactedBy: p.id });
      const answer = await s.getTeamPerson(boss.userId, p.id);
      if (!answer.ok) throw new Error(answer.error);
      expect(answer.person).toEqual((await team(boss.userId)).people[0]);
      expect([answer.months[0]!.month, answer.months.at(-1)!.month]).toEqual([now, "2026-06"]);
      expect(answer.months.find(({ month }) => month === "2026-07")!.registered).toEqual({ done: 2, pending: 0, target: 50 });
    });

    it("somebody who hasn't started has no months yet, and their leads already", async () => {
      const boss = await manager();
      const p = await person({ managerId: boss.id, joinedOn: addCalendarDays(today, 40) });
      await lead(p.id);
      expect(await s.getTeamPerson(boss.userId, p.id)).toMatchObject({ ok: true, person: { month: { month: now, share: { days: 0 } }, leads: { open: 1 } }, months: [] });
    });

    it("doesn't read the funnel, which it has no place for", async () => {
      const boss = await manager();
      const p = await person({ managerId: boss.id });
      const asked: string[] = [];
      const q = drizzle((d.db as unknown as { $client: never }).$client, { logger: { logQuery: (query) => void asked.push(query) } });
      expect(await s.getTeamPerson(boss.userId, p.id, q as never)).toMatchObject({ ok: true });
      expect(asked).toHaveLength(3);
      expect(asked.filter((query) => query.includes("'assignment'"))).toEqual([]);
    });

    it("nobody else's, not themself, and no id at all", async () => {
      const [boss, other] = [await manager(), await manager()];
      const theirs = await person({ managerId: other.id });
      for (const id of [theirs.id, boss.id, randomUUID(), "x"]) expect(await s.getTeamPerson(boss.userId, id)).toEqual(notFound);
    });
  });

  it("nothing a manager gets holds a colleague's money, by name or by value", async () => {
    const boss = await manager();
    // Amounts no count, target or day can be by chance.
    const plans = [811_357, 923_771, 746_903].map((maxBonus, at): PayRules => ({
      ...PART_TIME_RULES,
      maxBonus,
      kpis: [{ key: "registered", target: 4, weight: 61 + at, unlock: { key: "paying", min: 2 } }, { key: "paying", target: 2, weight: 39 - at }],
      extra: { key: "paying", groupSize: 1, amount: 51_713 + at * 1_001, cap: 97_127 + at },
    }));
    const secrets = new Set<number>();
    const colleagues = [];
    for (const rules of plans) {
      const p = await person({ managerId: boss.id }, rules);
      colleagues.push(p);
      await credit(p.id, 3, { kind: "registered", month: now });
      await credit(p.id, 3, { kind: "paying", month: now });
      await credit(p.id, 1, { kind: "paying", state: "pending", month: now });
      const { money } = await own(p.userId, now);
      const amounts = [rules.maxBonus, rules.extra!.amount, rules.extra!.cap!, ...rules.kpis.map(({ weight }) => weight), ...Object.values(money!.bonus), ...Object.values(money!.maxBonus), money!.extra, money!.approved, money!.pending];
      // In piastres and in pounds. A count or a day can be as small as 31.
      for (const amount of amounts.flatMap((amount) => [amount, Math.floor(amount / 100)])) if (amount > 31) secrets.add(amount);
    }
    expect(secrets.size).toBeGreaterThan(30);
    const walk = (value: unknown, found: { keys: Set<string>; values: unknown[] }) => {
      if (value !== null && typeof value === "object") for (const [key, inner] of Object.entries(value)) (Array.isArray(value) || found.keys.add(key), walk(inner, found));
      else found.values.push(value);
      return found;
    };
    const answers = [await team(boss.userId), ...(await Promise.all(colleagues.map(({ id }) => s.getTeamPerson(boss.userId, id))))];
    expect(answers[0]).toMatchObject({ people: [{}, {}, {}] });
    for (const answer of answers) {
      const { keys, values } = walk(answer, { keys: new Set(), values: [] });
      expect([...keys].filter((key) => /bonus|money|extra|weight|unlock|amount|approved|cap|rules|plan|cohort|incentive|max/i.test(key))).toEqual([]);
      expect(values.filter((value) => typeof value === "number" && secrets.has(value))).toEqual([]);
      const text = inspect(answer, { depth: 20, showHidden: true }).replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g, "<id>");
      expect([...secrets].filter((amount) => amount > 999 && text.includes(String(amount)))).toEqual([]);
    }
  });
});
