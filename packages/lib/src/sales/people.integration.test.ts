import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cairoDate } from "../emails/seller-insights.lib";
import { cairoMonth, nextMonth } from "./month.lib";
import { FULL_TIME_RULES, PART_TIME_RULES } from "./rules.lib";
import { salesFixtures } from "./testing";

/**
 * What the Admin pages of the sales team read and save (F-202d), against a Postgres with
 * 0247 applied. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const running = cairoMonth(new Date());
const next = nextMonth(running);
const afterNext = nextMonth(next);

describe.skipIf(!TEST_DATABASE_URL)("the sales pages of Admin (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let s: typeof import("./server");
  let pay: typeof import("./private");
  const { makeLogin, makeAdmin, track, cleanUp } = salesFixtures(() => d);
  let owner: string;
  let runner: string;
  const tag = randomUUID().slice(0, 8);

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    s = await import("./server");
    pay = await import("./private");
    owner = (await makeAdmin("sales.compensation")).id;
    runner = (await makeAdmin("sales.manage")).id;
  }, 120_000);
  afterAll(async () => cleanUp(), 120_000);

  const ok = <T extends object>(result: ({ ok: true } & T) | { ok: false; error: string }): T => {
    if (!result.ok) throw new Error(result.error);
    return result;
  };
  type Input = Parameters<typeof s.createMember>[1];
  const input = (over: Partial<Input> = {}): Input => ({
    email: `p-${randomUUID()}@example.test`,
    name: `Mona ${tag}`,
    role: "specialist",
    employmentType: "part_time",
    hoursPerDay: 4,
    joinedOn: cairoDate(new Date()),
    ...over,
  });
  const plan = { rules: PART_TIME_RULES };
  const add = async (over: Partial<Input> = {}) => track.member(ok(await s.createMember(runner, input(over))).memberId);
  const person = async (memberId: string) => ok(await s.getPerson(runner, memberId));
  const payOf = async (memberId: string) => (await pay.getPersonPay(owner, memberId))!;
  const list = async (filter: Partial<Parameters<typeof s.listPeople>[1]> = {}) => ok(await s.listPeople(runner, { q: tag, role: null, status: null, manager: null, page: 1, ...filter }));

  describe("the list", () => {
    it("joins search, role, status and manager, and says who has no manager", async () => {
      const manager = await add({ name: `Boss ${tag}list`, role: "manager" });
      await d.db.update(d.salesMembers).set({ status: "active", linkedAt: new Date().toISOString() }).where(eq(d.salesMembers.id, manager));
      const inTeam = await add({ name: `Aya ${tag}list`, managerId: manager, plan });
      const paused = await add({ name: `Badr ${tag}list`, managerId: manager });
      const alone = await add({ name: `Carim ${tag}list`, employeeNumber: `N-${tag}` });
      ok(await s.setMemberStatus(runner, { memberId: paused, status: "paused" }));

      const ids = async (filter: Partial<Parameters<typeof s.listPeople>[1]>) => (await list({ q: `${tag}LIST`, ...filter })).people.map((row) => row.id);
      expect(await ids({})).toEqual([inTeam, paused, manager, alone]);
      expect(await ids({ manager })).toEqual([inTeam, paused]);
      expect(await ids({ manager, status: "paused" })).toEqual([paused]);
      expect(await ids({ manager, status: "paused", q: "Aya" })).toEqual([]);
      expect(await ids({ manager: "none", role: "specialist" })).toEqual([alone]);
      expect(await ids({ q: `n-${tag}` })).toEqual([alone]);
      // A percent sign is a character, not "anything".
      expect(await ids({ q: "%" })).toEqual([]);
      expect((await list({ q: `${tag}list` })).people[0]).toMatchObject({ name: `Aya ${tag}list`, managerName: `Boss ${tag}list`, hasPlan: true, isOwn: false, loginDeleted: false });
    });

    it("counts a plan that starts later: somebody who joins next month has one", async () => {
      const name = `Dina ${tag}later`;
      await add({ name, plan, joinedOn: `${nextMonth(cairoMonth(new Date()))}-01` });
      await add({ name: `Ezz ${tag}later` });
      expect((await list({ q: `${tag}later` })).people.map((row) => row.hasPlan)).toEqual([true, false]);
    });

    it("gives one page at a time, and the last one for a page past the end", async () => {
      const many = `${tag}page`;
      const rows = Array.from({ length: 27 }, (_, i) => ({
        ...input(),
        hoursPerDay: "4",
        name: `${many} ${String(i).padStart(2, "0")}`,
        referralCode: `E0${String(Math.floor(Math.random() * 1e5)).padStart(5, "0")}`,
      }));
      const made = await d.db.insert(d.salesMembers).values(rows).onConflictDoNothing().returning({ id: d.salesMembers.id });
      made.forEach((row) => track.member(row.id));
      const first = await list({ q: many });
      const last = await list({ q: many, page: 99 });
      expect(first.total).toBe(made.length);
      expect(first.pages).toBe(2);
      expect(last.page).toBe(2);
      expect(new Set([...first.people, ...last.people].map((row) => row.id)).size).toBe(made.length);
    });

    it("offers everybody who still works here for a template, except the admin's own record", async () => {
      const both = await makeAdmin("sales.manage");
      const own = await add({ email: both.email });
      const here = await add({ name: `Here ${tag}`, plan });
      const left = await add({ name: `Left ${tag}` });
      ok(await s.setMemberStatus(runner, { memberId: left, status: "ended" }));
      const { people } = ok(await s.listPickable(both.id));
      expect(people.find((row) => row.id === here)).toEqual({ id: here, name: `Here ${tag}`, role: "specialist", status: "invited" });
      expect(people.map((row) => row.id)).not.toContain(left);
      expect(people.map((row) => row.id)).not.toContain(own);
    });

    it("is only for admins with access", async () => {
      const outsider = (await makeAdmin()).id;
      const filter = { q: null, role: null, status: null, manager: null, page: 1 };
      expect(await s.listPeople(outsider, filter)).toEqual({ ok: false, error: "not_allowed" });
      expect(await s.getPerson(outsider, randomUUID())).toEqual({ ok: false, error: "not_allowed" });
      expect(await s.listPickable(outsider)).toEqual({ ok: false, error: "not_allowed" });
      expect(await s.listManagers(outsider)).toEqual({ ok: false, error: "not_allowed" });
      expect(await s.listTemplates(outsider)).toEqual({ ok: false, error: "not_allowed" });
      expect(await s.listAccess(outsider)).toEqual({ ok: false, error: "not_allowed" });
      expect(await s.getPerson(runner, randomUUID())).toEqual({ ok: false, error: "not_found" });
      expect(await s.getPerson(runner, "no-id")).toEqual({ ok: false, error: "not_found" });
    });
  });

  describe("one person", () => {
    it("shows every plan with its month, template and author", async () => {
      const memberId = await add({ plan });
      ok(await s.savePlan(owner, { memberId, month: next, rules: FULL_TIME_RULES, templateId: "5a1e5000-0000-4000-8000-000000000002" }));
      const { plans } = await person(memberId);
      expect(plans.map((row) => [row.month, row.rules])).toEqual([[running, PART_TIME_RULES], [next, FULL_TIME_RULES]]);
      expect(plans[0]!.templateName).toBeNull();
      expect(plans[1]!.templateName).toEqual(expect.any(String));
    });

    it("marks the admin's own record and a deleted login", async () => {
      const both = await makeAdmin("sales.manage");
      const own = await add({ email: both.email });
      expect(ok(await s.getPerson(both.id, own)).isOwn).toBe(true);
      expect((await person(own)).isOwn).toBe(false);

      const login = await makeLogin();
      const gone = await add({ email: login.email });
      await s.linkSalesMember(login.id, login.email);
      expect((await person(gone)).loginDeleted).toBe(false);
      await d.db.execute(d.sql`DELETE FROM auth.users WHERE id = ${login.id}`);
      expect((await person(gone)).loginDeleted).toBe(true);
    });
  });

  describe("saving", () => {
    it("refuses the second of two admins who opened the same person, and keeps the first one's change", async () => {
      const memberId = await add({ plan });
      const { revision } = await person(memberId);
      const answers = await Promise.all([
        s.savePerson(runner, { memberId, revision, person: { hoursPerDay: 5 } }),
        s.savePerson(owner, { memberId, revision, plan: { month: next, rules: FULL_TIME_RULES } }),
      ]);
      expect(answers.filter((answer) => answer.ok)).toHaveLength(1);
      expect(answers.find((answer) => !answer.ok)).toEqual({ ok: false, error: "changed" });
      const after = await person(memberId);
      expect(after.revision).not.toBe(revision);
      expect([after.person.hoursPerDay === 5, after.plans.length === 2].filter(Boolean)).toHaveLength(1);
    });

    it("saves the person and the plan together or not at all", async () => {
      const memberId = await add({ plan });
      const taken = input();
      track.member(ok(await s.createMember(runner, taken)).memberId);
      const { revision } = await person(memberId);
      expect(await s.savePerson(runner, { memberId, revision, person: { email: taken.email }, plan: { month: next, rules: FULL_TIME_RULES } })).toEqual({ ok: false, error: "email_taken" });
      expect(await s.savePerson(runner, { memberId, revision, person: { hoursPerDay: 8 }, plan: { month: running, rules: FULL_TIME_RULES } })).toEqual({ ok: false, error: "needs_pay_access" });
      const after = await person(memberId);
      expect(after.person.hoursPerDay).toBe(4);
      expect(after.plans).toHaveLength(1);
      expect(after.revision).toBe(revision);
    });

    it("runs a change of status only on what the admin saw", async () => {
      const memberId = await add();
      const { revision } = await person(memberId);
      const pause = () => s.ifUnchanged(runner, { memberId, revision }, (tx) => s.setMemberStatus(runner, { memberId, status: "paused" }, tx));
      expect(await pause()).toEqual({ ok: true, status: "paused" });
      expect(await pause()).toEqual({ ok: false, error: "changed" });
      const again = (await person(memberId)).revision;
      expect(await s.ifUnchanged(runner, { memberId, revision: again }, (tx) => s.correctLastDay(runner, { memberId, endedOn: "2026-12-01", reason: "Wrong" }, tx))).toEqual({ ok: false, error: "not_ended" });
    });
  });

  describe("saving with pay", () => {
    it("adds one person for a double click, with the salary", async () => {
      const twice = { ...input(), plan };
      const answers = await Promise.all([1, 2].map(() => pay.createMemberWithPay(owner, twice, { salary: 350_000, notes: "Evenings" })));
      const made = answers.filter((answer) => answer.ok);
      expect(made).toHaveLength(1);
      expect(answers.find((answer) => !answer.ok)).toEqual({ ok: false, error: "email_taken" });
      const memberId = track.member(ok(made[0]!).memberId);
      expect(await pay.getPay(owner, memberId)).toEqual({ salary: 350_000, notes: "Evenings" });
    });

    it("adds nobody when the salary can't be saved", async () => {
      const wanted = { ...input(), plan };
      expect(await pay.createMemberWithPay(owner, wanted, { salary: -1, notes: null })).toMatchObject({ ok: false, error: "invalid", fields: ["salary"] });
      expect(await pay.createMemberWithPay(runner, wanted, { salary: 1, notes: null })).toEqual({ ok: false, error: "not_allowed" });
      // A salary hangs on a plan.
      expect(await pay.createMemberWithPay(owner, { ...wanted, plan: null }, { salary: 1, notes: null })).toMatchObject({ ok: false, error: "invalid" });
      expect(await d.db.select().from(d.salesMembers).where(eq(d.salesMembers.email, wanted.email))).toEqual([]);
    });

    it("saves person, plan and pay at once, and a stale pay is refused", async () => {
      const memberId = await add({ plan });
      const { revision } = await person(memberId);
      const { revision: payRevision } = await payOf(memberId);
      const change = { memberId, revision, payRevision, person: { hoursPerDay: 6 }, plan: { month: next, rules: FULL_TIME_RULES, salary: 700_000, notes: null, reason: null } };
      expect(await pay.savePersonWithPay(runner, change)).toEqual({ ok: false, error: "not_allowed" });
      expect(await pay.savePersonWithPay(owner, { ...change, person: { managerId: randomUUID() } })).toEqual({ ok: false, error: "manager_invalid" });
      expect((await person(memberId)).plans).toHaveLength(1);
      expect(await pay.savePersonWithPay(owner, change)).toMatchObject({ ok: true, month: next, laterMonths: [], salaryMonths: [next] });
      expect(await pay.savePersonWithPay(owner, change)).toEqual({ ok: false, error: "changed" });

      // Only the pay changed meanwhile: the public revision is the same, the pay's isn't.
      const now = await person(memberId);
      const seen = await payOf(memberId);
      ok(await pay.setPersonPay(owner, { memberId, payRevision: seen.revision, month: next, salary: 710_000, reason: null }));
      expect((await person(memberId)).revision).toBe(now.revision);
      expect(await pay.savePersonWithPay(owner, { ...change, revision: now.revision, payRevision: seen.revision })).toEqual({ ok: false, error: "changed" });
      expect(await pay.getPay(owner, memberId, next)).toEqual({ salary: 710_000, notes: null });
    });

    it("keeps the salary when an admin without pay access saves", async () => {
      const memberId = await add({ plan });
      const seen = await payOf(memberId);
      ok(await pay.setPersonPay(owner, { memberId, payRevision: seen.revision, month: running, salary: 9_876_543, reason: null }));
      const { revision } = await person(memberId);
      ok(await s.savePerson(runner, { memberId, revision, person: { hoursPerDay: 8 }, plan: { month: next, rules: FULL_TIME_RULES } }));
      expect((await payOf(memberId)).months.map((row) => [row.month, row.salary])).toEqual([[running, 9_876_543], [next, 9_876_543]]);
    });

    it("fills in a past salary that was never set, and names who set the pay last", async () => {
      const memberId = await add();
      await d.db.insert(d.salesPlanVersions).values({ memberId, effectiveMonth: "2026-10", rules: PART_TIME_RULES });
      const seen = await payOf(memberId);
      expect(seen).toMatchObject({ months: [{ month: "2026-10", salary: null, notes: null }], last: null });
      expect(await pay.setPersonPay(owner, { memberId, payRevision: seen.revision, month: "2026-09", salary: 1, reason: null })).toEqual({ ok: false, error: "not_found" });
      expect(await pay.setPersonPay(owner, { memberId, payRevision: seen.revision, month: "2026-10", salary: 350_000, reason: null })).toEqual({ ok: true, salaryMonths: ["2026-10"] });
      const after = await payOf(memberId);
      expect(after.last).toMatchObject({ at: expect.any(String), by: expect.any(String) });
      expect(await pay.setPersonPay(owner, { memberId, payRevision: after.revision, month: "2026-10", salary: 360_000, reason: null })).toEqual({ ok: false, error: "past_month" });
      expect(await pay.getPersonPay(runner, memberId)).toBeNull();
    });
  });

  describe("templates", () => {
    const template = { name: `Evenings ${tag}`, role: "specialist" as const, employmentType: "custom" as const, hoursPerDay: 5, rules: PART_TIME_RULES };

    it("lists them, without the ones put away unless asked, and refuses a stale save", async () => {
      const templateId = track.template(ok(await s.saveTemplate(runner, template)).templateId);
      const find = async (archived: boolean) => ok(await s.listTemplates(runner, { archived })).templates.find((row) => row.id === templateId);
      const seen = (await find(false))!;
      expect(seen).toMatchObject({ ...template, archived: false });
      ok(await s.saveTemplate(runner, { ...template, id: templateId, revision: seen.revision, archived: true }));
      expect(await find(false)).toBeUndefined();
      expect(await find(true)).toMatchObject({ archived: true });
      expect(await s.saveTemplate(runner, { ...template, id: templateId, revision: seen.revision })).toEqual({ ok: false, error: "changed" });
    });

    it("saves its salary with it, or nothing", async () => {
      const made = ok(await pay.saveTemplateWithPay(owner, template, { salary: 400_000 }));
      const templateId = track.template(made.templateId);
      const seen = (await pay.listTemplatePay(owner))![templateId]!;
      expect(seen.salary).toBe(400_000);
      const revision = ok(await s.listTemplates(runner)).templates.find((row) => row.id === templateId)!.revision;
      ok(await pay.saveTemplateWithPay(owner, { ...template, id: templateId, revision }, { salary: 450_000, revision: seen.revision }));
      const now = ok(await s.listTemplates(runner)).templates.find((row) => row.id === templateId)!.revision;
      expect(await pay.saveTemplateWithPay(owner, { ...template, name: "Other", id: templateId, revision: now }, { salary: 1, revision: seen.revision })).toEqual({ ok: false, error: "changed" });
      expect(ok(await s.listTemplates(runner)).templates.find((row) => row.id === templateId)!.name).toBe(template.name);
      expect(await pay.saveTemplateWithPay(runner, template, { salary: 1 })).toEqual({ ok: false, error: "not_allowed" });
      expect(await pay.listTemplatePay(runner)).toBeNull();
    });

    it("previews exactly what applying does, and saves nothing", async () => {
      const templateId = track.template(ok(await pay.saveTemplateWithPay(owner, { ...template, rules: FULL_TIME_RULES }, { salary: 500_000 })).templateId);
      const [one, two] = [await add({ name: `One ${tag}`, plan }), await add({ name: `Two ${tag}`, plan })];
      for (const memberId of [one, two]) ok(await pay.setPersonPay(owner, { memberId, payRevision: (await payOf(memberId)).revision, month: running, salary: 350_000, reason: null }));
      ok(await s.savePlan(runner, { memberId: two, month: afterNext, rules: PART_TIME_RULES }));

      const logged = () => d.db.$count(d.adminAuditLog, inArray(d.adminAuditLog.targetId, [one, two]));
      const before = await logged();
      const preview = ok(await pay.applyTemplateWithPay(owner, templateId, [one, two], next, { preview: true }));
      expect(preview.people.map(({ name, refused, salaryBefore, salaryAfter, salaryMonths, laterMonths, versionId }) => ({ name, refused, salaryBefore, salaryAfter, salaryMonths, laterMonths, versionId }))).toEqual([
        { name: `One ${tag}`, refused: null, salaryBefore: 350_000, salaryAfter: 500_000, salaryMonths: [next], laterMonths: [], versionId: null },
        { name: `Two ${tag}`, refused: null, salaryBefore: 350_000, salaryAfter: 500_000, salaryMonths: [next, afterNext], laterMonths: [afterNext], versionId: null },
      ]);
      expect(await logged()).toBe(before);
      expect((await person(one)).plans).toHaveLength(1);

      const plain = ok(await s.applyTemplate(runner, templateId, [one, two], next, { preview: true }));
      expect(JSON.stringify(plain)).not.toMatch(/salary/i);

      const applied = ok(await pay.applyTemplateWithPay(owner, templateId, [one, two], next, { revision: preview.revision }));
      expect(applied.people.map((row) => row.salaryMonths)).toEqual(preview.people.map((row) => row.salaryMonths));
      expect((await payOf(two)).months.map((row) => row.salary)).toEqual([350_000, 500_000, 500_000]);
      // Both previews are old now.
      expect(await pay.applyTemplateWithPay(owner, templateId, [one, two], next, { revision: preview.revision })).toEqual({ ok: false, error: "changed" });
      expect(await s.applyTemplate(runner, templateId, [one, two], next, { revision: plain.revision })).toEqual({ ok: false, error: "changed" });
      expect(await pay.applyTemplateWithPay(runner, templateId, [one], next, { preview: true })).toEqual({ ok: false, error: "not_allowed" });
    });

    it("takes at most 50 people at once, with pay and without", async () => {
      const templateId = track.template(ok(await s.saveTemplate(runner, template)).templateId);
      const people = Array.from({ length: 51 }, () => randomUUID());
      for (const apply of [() => pay.applyTemplateWithPay(owner, templateId, people, next, { preview: true }), () => s.applyTemplate(runner, templateId, people, next, { preview: true })])
        expect(await apply()).toMatchObject({ ok: false, error: "invalid" });
      expect(ok(await pay.applyTemplateWithPay(owner, templateId, people.slice(1), next, { preview: true })).people).toHaveLength(50);
    });

    it("keeps the template of a plan after it was put away", async () => {
      const templateId = track.template(ok(await s.saveTemplate(runner, template)).templateId);
      const memberId = await add({ plan: { rules: PART_TIME_RULES, templateId } });
      const { revision } = ok(await s.listTemplates(runner)).templates.find((row) => row.id === templateId)!;
      ok(await s.saveTemplate(runner, { ...template, id: templateId, revision, archived: true }));
      ok(await s.savePlan(runner, { memberId, month: next, rules: PART_TIME_RULES, templateId }));
      expect((await person(memberId)).plans.map((row) => row.templateId)).toEqual([templateId, templateId]);
    });
  });

  describe("access", () => {
    it("lists who has what, from whom, and who no longer counts", async () => {
      const helper = await makeAdmin();
      const former = await makeAdmin("sales.manage");
      const free = await makeAdmin();
      ok(await pay.grantAccess(owner, helper.id, "sales.manage"));
      await d.db.update(d.users).set({ role: "customer" }).where(eq(d.users.id, former.id));

      const access = ok(await s.listAccess(owner));
      const of = (userId: string) => access.holders.find((row) => row.userId === userId);
      expect(of(helper.id)).toMatchObject({ permission: "sales.manage", active: true, givenByEmail: expect.stringContaining("@"), givenAt: expect.any(String), isLast: false });
      expect(of(former.id)).toMatchObject({ active: false });
      expect(access.mayGive).toBe(true);
      expect(access.admins.map((row) => row.userId)).toEqual(expect.arrayContaining([helper.id, free.id]));
      // Nobody gives access to themselves, or to somebody who is no admin.
      expect(access.admins.map((row) => row.userId)).not.toContain(owner);
      expect(access.admins.map((row) => row.userId)).not.toContain(former.id);
      expect(ok(await s.listAccess(runner)).mayGive).toBe(false);
    });

    it("marks the last person with pay access, and tells any admin who can give access", async () => {
      const others = await d.db.select().from(d.adminGrants).where(and(eq(d.adminGrants.permission, "sales.compensation"), d.ne(d.adminGrants.userId, owner)));
      if (others.length) await d.db.delete(d.adminGrants).where(and(eq(d.adminGrants.permission, "sales.compensation"), d.ne(d.adminGrants.userId, owner)));
      try {
        expect(ok(await s.listAccess(owner)).holders.find((row) => row.userId === owner)).toMatchObject({ isLast: true });
        const outsider = (await makeAdmin()).id;
        expect(ok(await s.whoGivesAccess(outsider)).people).toHaveLength(1);
        expect(await s.whoGivesAccess((await makeLogin()).id)).toEqual({ ok: false, error: "not_allowed" });
        await d.db.delete(d.adminGrants).where(and(eq(d.adminGrants.permission, "sales.compensation"), eq(d.adminGrants.userId, owner)));
        expect(ok(await s.whoGivesAccess(outsider)).people).toEqual([]);
      } finally {
        await d.db.insert(d.adminGrants).values([...others, { userId: owner, permission: "sales.compensation" }]).onConflictDoNothing();
      }
    });
  });
});
