import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PART_TIME_RULES, FULL_TIME_RULES, cairoMonth, nextMonth } from "@workspace/lib/sales";
import { eq } from "@workspace/db";
import { addCalendarDays, cairoDate } from "../../../../../packages/lib/src/emails/seller-insights.lib";
import { salesFixtures } from "../../../../../packages/lib/src/sales/testing";

/**
 * Admin › Sales team against a real Postgres (F-202d): what the pages hand to the browser
 * and what every action answers, with and without pay access. Only the session and the Next
 * cache are stubbed. Skipped without TEST_DATABASE_URL.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const session = vi.hoisted(() => ({ id: "", role: "admin" }));
vi.mock("@/supabase/server", () => ({
  createClient: async () => {
    const profile = { select: () => profile, eq: () => profile, single: async () => ({ data: { ...session, isVerified: true }, error: null }) };
    return { auth: { getUser: async () => ({ data: { user: { id: session.id } }, error: null }) }, from: () => profile };
  },
}));
// The employees' pages are open or not, and no backend is asked to send anything.
const mail = vi.hoisted(() => ({ open: true, sent: [] as object[] }));
vi.mock("../../../../../packages/lib/src/stores/platform-switches.server", async (original) => ({ ...(await original<object>()), isSwitchOn: async () => mail.open }));
vi.mock("../../../../../packages/lib/src/orders/notify", async (original) => ({ ...(await original<object>()), sendSalesInvitationEmail: async (ids: object) => (mail.sent.push(ids), "sent") }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {}, updateTag: () => {}, unstable_cache: (fn: unknown) => fn }));

/** The salary that is stored, in every way it could show up, and the private words. */
const SALARY = 9_876_543;
const PRIVATE = /98[,.٬]?765|9876543|٩٨|quiet-word|salary|"notes"|"reason"|"pay"|payRevision|"last"/i;

const running = cairoMonth(new Date());
const next = nextMonth(running);

describe.skipIf(!TEST_DATABASE_URL)("Admin › Sales team (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let actions: typeof import("./sales.server");
  let pages: typeof import("./_lib/sales-pages.server");
  const { makeAdmin, track, cleanUp } = salesFixtures(() => d);
  let owner: string;
  let runner: string;
  let outsider: string;

  const as = (id: string, role = "admin") => Object.assign(session, { id, role });

  beforeAll(async () => {
    d = await import("@workspace/db");
    actions = await import("./sales.server");
    pages = await import("./_lib/sales-pages.server");
    owner = (await makeAdmin("sales.compensation")).id;
    runner = (await makeAdmin("sales.manage")).id;
    outsider = (await makeAdmin()).id;
  }, 120_000);
  beforeEach(() => as(owner));
  afterAll(async () => cleanUp(), 120_000);

  const person = (over: object = {}) => ({
    name: "Mona Ali", email: `a-${randomUUID()}@example.test`, phone: null, avatarUrl: null, employeeNumber: null, locale: "ar" as const,
    role: "specialist" as const, managerId: null, employmentType: "part_time" as const, hoursPerDay: 4, joinedOn: `${running}-01`, ...over,
  });
  const plan = { rules: PART_TIME_RULES, templateId: null };
  const template = (over: object = {}) => ({ name: `T ${randomUUID().slice(0, 8)}`, role: "specialist" as const, employmentType: "part_time" as const, hoursPerDay: 4, rules: FULL_TIME_RULES, ...over });

  async function addPaid(): Promise<string> {
    as(owner);
    const answer = await actions.addPersonAction({ person: person(), plan, pay: { salary: SALARY, notes: "quiet-word", reason: null } });
    if (!answer.ok) throw new Error(answer.error);
    return track.member(answer.memberId);
  }
  async function addTemplate(): Promise<string> {
    as(owner);
    const answer = await actions.saveTemplateAction({ ...template(), pay: { salary: SALARY } });
    if (!answer.ok) throw new Error(answer.error);
    return track.template(answer.templateId);
  }
  const personPage = async (actor: string, id: string) => {
    const page = await pages.loadPerson(actor, id);
    if (typeof page === "string") throw new Error(page);
    return page;
  };
  const filter = { q: null, role: null, status: null, manager: null, page: 1 };

  describe("what the browser gets", () => {
    it("holds no pay at all without pay access, not even an empty field", async () => {
      const memberId = await addPaid();
      const templateId = await addTemplate();
      const load = async (actor: string) => ({
        people: await pages.loadPeople(actor, filter),
        add: await pages.loadNewPerson(actor),
        person: await pages.loadPerson(actor, memberId),
        templates: await pages.loadTemplates(actor, true),
        template: await pages.loadTemplate(actor, templateId),
        newTemplate: await pages.loadTemplate(actor, null),
        access: await pages.loadAccess(actor),
      });
      // "sales.compensation" is the name of an access, not pay; ids are random digits.
      const text = (value: unknown) => JSON.stringify(value).replace(/sales\.compensation/g, "").replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "").replace(/"revision":"[^"]*"/g, "");
      for (const [name, props] of Object.entries(await load(runner))) {
        expect(typeof props, name).toBe("object");
        expect(text(props), name).not.toMatch(PRIVATE);
      }
      const seen = await load(owner);
      for (const name of ["person", "template", "templates"] as const) expect(text(seen[name]), name).toContain(String(SALARY));
      expect(seen.add).toMatchObject({ pay: {} });
      expect(seen.newTemplate).toMatchObject({ pay: {} });
    });

    it("is nothing for an admin without access, except who can give it", async () => {
      const memberId = await addPaid();
      for (const props of [
        await pages.loadPeople(outsider, filter),
        await pages.loadNewPerson(outsider),
        await pages.loadPerson(outsider, memberId),
        await pages.loadTemplates(outsider, false),
        await pages.loadTemplate(outsider, null),
        await pages.loadAccess(outsider),
      ]) expect(props).toBe("no_access");
      expect(await pages.loadPerson(owner, randomUUID())).toBe("not_found");
      expect(await pages.loadTemplate(owner, randomUUID())).toBe("not_found");
      const givers = await pages.loadGivers(outsider);
      expect(givers.length).toBeGreaterThan(0);
      expect(JSON.stringify(givers)).not.toMatch(PRIVATE);
    });
  });

  describe("actions", () => {
    type Call = (target: { memberId: string; templateId: string; revision: string; templateRevision: string }) => Promise<unknown>;
    /** Every action, as an admin without pay access would send it. A new action needs its line here. */
    const CALLS: Record<string, Call> = {
      addPersonAction: async () => {
        const answer = await actions.addPersonAction({ person: person(), plan });
        if (answer.ok) track.member(answer.memberId);
        return answer;
      },
      savePersonAction: (t) => actions.savePersonAction({ memberId: t.memberId, revision: t.revision, person: { hoursPerDay: 5 }, plan: { month: next, ...plan } }),
      personStepAction: (t) => actions.personStepAction({ memberId: t.memberId, revision: t.revision, step: "pause" }),
      previewDaysAction: (t) => actions.previewDaysAction({ memberId: t.memberId, revision: t.revision, step: "end", endedOn: `${running}-01` }),
      fillSalaryAction: (t) => actions.fillSalaryAction({ memberId: t.memberId, payRevision: "x", month: running, salary: 1, reason: null }),
      saveTemplateAction: (t) => actions.saveTemplateAction({ ...template(), id: t.templateId, revision: t.templateRevision }),
      previewTemplateAction: (t) => actions.previewTemplateAction({ templateId: t.templateId, memberIds: [t.memberId], month: next }),
      applyTemplateAction: async (t) => {
        const preview = await actions.previewTemplateAction({ templateId: t.templateId, memberIds: [t.memberId], month: next });
        return actions.applyTemplateAction({ templateId: t.templateId, memberIds: [t.memberId], month: next, revision: preview.ok ? preview.revision : "" });
      },
      sendInvitationAction: (t) => actions.sendInvitationAction({ memberId: t.memberId, revision: t.revision }),
      giveAccessAction: () => actions.giveAccessAction({ userId: outsider, permission: "sales.manage" }),
      removeAccessAction: () => actions.removeAccessAction({ userId: owner, permission: "sales.compensation" }),
    };
    const PAY_ONLY = ["fillSalaryAction", "giveAccessAction", "removeAccessAction"];

    const target = async () => {
      const memberId = await addPaid();
      const templateId = await addTemplate();
      const seen = await personPage(runner, memberId);
      const page = await pages.loadTemplate(runner, templateId);
      if (typeof page === "string") throw new Error(page);
      return { memberId, templateId, revision: seen.revision, templateRevision: page.template!.revision };
    };

    it("are all in the list above", () => expect(Object.keys(actions).sort()).toEqual(Object.keys(CALLS).sort()));

    it.each(Object.keys(CALLS))("%s answers without pay for an admin who may not see it", async (name) => {
      const at = await target();
      as(runner);
      const answer = (await CALLS[name]!(at)) as { ok: boolean };
      expect(answer.ok).toBe(!PAY_ONLY.includes(name));
      if (!answer.ok) expect(answer).toEqual({ ok: false, error: "not_allowed" });
      expect(JSON.stringify(answer).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "").replace(/"revision":"[^"]*"/g, "")).not.toMatch(PRIVATE);
      // And the salary is where it was.
      const { pay } = await personPage(owner, at.memberId);
      expect(pay!.months[0]).toMatchObject({ salary: SALARY, notes: "quiet-word" });
      expect(pay!.months.every((month) => month.salary === SALARY)).toBe(true);
    });

    it.each(Object.keys(CALLS))("%s refuses without access, and for a moderator", async (name) => {
      const at = await target();
      for (const [id, role] of [[outsider, "admin"], [owner, "moderator"]] as const) {
        as(id, role);
        expect(await CALLS[name]!(at)).toEqual({ ok: false, error: "not_allowed" });
      }
      expect((await personPage(owner, at.memberId)).revision).toBe(at.revision);
    });

    it("refuse a salary from an admin without pay access, and save nothing with it", async () => {
      const at = await target();
      as(runner);
      const pay = { salary: 1, notes: null, reason: null };
      const wanted = person();
      expect(await actions.addPersonAction({ person: wanted, plan, pay })).toEqual({ ok: false, error: "not_allowed" });
      expect(await actions.savePersonAction({ memberId: at.memberId, revision: at.revision, plan: { month: next, ...plan }, pay: { ...pay, revision: "x" } })).toEqual({ ok: false, error: "not_allowed" });
      expect(await actions.saveTemplateAction({ ...template(), pay: { salary: 1 } })).toEqual({ ok: false, error: "not_allowed" });
      const list = await pages.loadPeople(owner, { ...filter, q: wanted.email });
      expect(list).toMatchObject({ total: 0 });
    });

    it("weights of 30 and 60 don't save", async () => {
      const at = await target();
      const rules = { ...PART_TIME_RULES, kpis: [PART_TIME_RULES.kpis[0]!, { ...PART_TIME_RULES.kpis[1]!, weight: 60 }] };
      as(runner);
      expect(await actions.savePersonAction({ memberId: at.memberId, revision: at.revision, plan: { month: next, rules, templateId: null } })).toEqual({ ok: false, error: "invalid", fields: ["plan.rules.kpis"] });
      expect((await personPage(owner, at.memberId)).plans).toHaveLength(1);
    });

    it("tell the owner which months changed", async () => {
      const at = await target();
      const seen = await personPage(owner, at.memberId);
      const pay = { salary: 400_000, notes: null, reason: null, revision: seen.pay!.revision };
      as(owner);
      expect(await actions.savePersonAction({ memberId: at.memberId, revision: at.revision, plan: { month: next, ...plan }, pay })).toEqual({ ok: true, plan: { month: next, laterMonths: [] }, salaryMonths: [next] });
      expect(await actions.savePersonAction({ memberId: at.memberId, revision: at.revision, plan: { month: next, ...plan }, pay })).toEqual({ ok: false, error: "changed" });
      const now = await personPage(owner, at.memberId);
      expect(now.pay!.last).toMatchObject({ at: expect.any(String) });
      expect(await actions.savePersonAction({ memberId: at.memberId, revision: now.revision, plan: { month: running, ...plan }, pay: { ...pay, revision: now.pay!.revision } })).toEqual({ ok: false, error: "reason_missing" });
    });

    it("take a person through every step", async () => {
      const memberId = await addPaid();
      as(runner);
      const step = async (input: object) => actions.personStepAction({ memberId, revision: (await personPage(runner, memberId)).revision, ...input } as never);
      expect(await step({ step: "pause" })).toEqual({ ok: true });
      expect(await step({ step: "resume" })).toEqual({ ok: true });
      expect(await step({ step: "end", endedOn: "2020-01-01" })).toEqual({ ok: false, error: "before_joining" });
      expect(await step({ step: "end", endedOn: `${running}-01` })).toEqual({ ok: true });
      expect(await step({ step: "correct", neverStarted: true, reason: "Never came" })).toEqual({ ok: true });
      expect(await step({ step: "back", joinedOn: `${next}-01` })).toEqual({ ok: true });
      expect(await step({ step: "invite" })).toEqual({ ok: true });
      expect(await step({ step: "delete" })).toEqual({ ok: false, error: "invalid" });
      expect(await actions.personStepAction({ memberId, revision: "old", step: "pause" })).toEqual({ ok: false, error: "changed" });
    });

    it("send the invitation to somebody who hasn't signed in, and answer neither the address nor a link", async () => {
      const memberId = await addPaid();
      mail.sent = [];
      const seen = { memberId, revision: (await personPage(runner, memberId)).revision };
      as(outsider);
      expect(await actions.sendInvitationAction(seen)).toEqual({ ok: false, error: "not_allowed" });
      as(runner);
      mail.open = false;
      expect(await actions.sendInvitationAction(seen)).toEqual({ ok: false, error: "team_closed" });
      mail.open = true;
      expect(await actions.sendInvitationAction({ ...seen, revision: "old" })).toEqual({ ok: false, error: "changed" });
      expect(mail.sent).toEqual([]);
      expect(await actions.sendInvitationAction(seen)).toEqual({ ok: true });
      expect(mail.sent).toEqual([{ memberId, invitationId: expect.any(String) }]);
      expect(await actions.sendInvitationAction(seen)).toEqual({ ok: false, error: "sent_recently" });
    });

    it("preview the credits of other working days, and save nothing", async () => {
      const memberId = await addPaid();
      const today = cairoDate(new Date());
      const preview = async (input: object) => actions.previewDaysAction({ memberId, revision: (await personPage(runner, memberId)).revision, ...input } as never);
      const credit = { memberId, kind: "registered", merchantAccountId: randomUUID(), eventAt: new Date().toISOString(), month: running, state: "approved", approvedAt: new Date().toISOString() };
      await d.db.insert(d.salesCredits).values(credit);
      as(runner);
      const before = await personPage(runner, memberId);
      const never = addCalendarDays(today, 1);
      expect(await preview({ step: "joined", joinedOn: never })).toEqual({ ok: true, removed: 1, added: 0 });
      expect(await preview({ step: "end", endedOn: today })).toEqual({ ok: true, removed: 0, added: 0 });
      expect(await preview({ step: "end", endedOn: "2020-01-01" })).toEqual({ ok: false, error: "before_joining" });
      expect(await preview({ step: "back", joinedOn: today })).toEqual({ ok: false, error: "not_ended" });
      expect(await preview({ step: "delete" })).toEqual({ ok: false, error: "invalid" });
      expect(await actions.previewDaysAction({ memberId, revision: "old", step: "end" })).toEqual({ ok: false, error: "changed" });
      expect(await personPage(runner, memberId)).toEqual(before);
      await actions.personStepAction({ memberId, revision: before.revision, step: "end", endedOn: today });
      expect(await preview({ step: "correct", neverStarted: true })).toEqual({ ok: true, removed: 1, added: 0 });
      await d.db.delete(d.salesCredits).where(eq(d.salesCredits.memberId, memberId));
    });

    it("refuse an admin's own record", async () => {
      const both = await makeAdmin("sales.manage");
      as(runner);
      const made = await actions.addPersonAction({ person: person({ email: both.email }), plan });
      if (!made.ok) throw new Error(made.error);
      track.member(made.memberId);
      const page = await personPage(both.id, made.memberId);
      expect(page.isOwn).toBe(true);
      as(both.id);
      expect(await actions.personStepAction({ memberId: made.memberId, revision: page.revision, step: "pause" })).toEqual({ ok: false, error: "own_account" });
      expect(await actions.savePersonAction({ memberId: made.memberId, revision: page.revision, plan: { month: next, ...plan } })).toEqual({ ok: false, error: "own_account" });
    });
  });
});
