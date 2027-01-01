import { randomUUID } from "node:crypto";
import { inspect } from "node:util";
import { inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { cairoDate } from "../emails/seller-insights.lib";
import { cairoMonth, nextMonth } from "./month.lib";
import { PART_TIME_RULES } from "./rules.lib";
import { salesFixtures } from "./testing";

/**
 * Nothing `./sales/server` answers, throws, prints or audits tells a salary (F-202d,
 * spec section 5). Every function exported there needs a case below: one without fails.
 * Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const SALARY = 9_876_543;
const BONUS = 150_000;
const NOTE = "quiet-word";
const REASON = "moved to 98,765.43";

/** Ids and times are random digits, and could spell the amount by chance. */
const withoutIds = (text: string) =>
  text.replace(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi, "<id>").replace(/\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(?:\.\d+)?/g, "<time>").replace(/\bE\d{6}\b/g, "<code>");
const latinDigits = (text: string) => text.replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660));
const PRIVATE_NAMES = /salary|notes|change_?reason|plan_?private|plan_?history|template_?private/i;

/** Everything in a value, as text: also the hidden parts of an error (cause, detail, stack). */
const everything = (value: unknown) => (typeof value === "string" ? value : inspect(value, { depth: 20, showHidden: true, maxArrayLength: null, maxStringLength: null, breakLength: Infinity }));

/** The amounts found in a text, however they are written: piastres, pounds, separators, Arabic digits. */
function amountsIn(value: unknown): string[] {
  const text = latinDigits(withoutIds(everything(value))).replace(/(?<=\d)[.,٫٬'_\u00a0\u202f ](?=\d)/g, "");
  return [SALARY, SALARY + BONUS].flatMap((amount) => [String(amount), String(Math.floor(amount / 100))]).filter((amount) => text.includes(amount));
}

function expectPrivate(value: unknown, what: string) {
  expect(amountsIn(value), `${what} tells an amount`).toEqual([]);
  expect(everything(value), what).not.toContain(NOTE);
  expect(everything(value), what).not.toContain(REASON);
}

describe("the search itself", () => {
  it.each([["piastres", 9876543], ["plain", "98765.43"], ["separators", "EGP 98,765.43"], ["Arabic digits", "٩٨٬٧٦٥٫٤٣ ج.م"], ["whole pounds", "98,765"], ["salary plus bonus", { total: 10026543 }], ["the same in Arabic", "١٠٠٬٢٦٥٫٤٣"], ["a hidden cause", new Error("x", { cause: { detail: "(98765.43)" } })]])(
    "finds the amount as %s",
    (_, value) => expect(amountsIn(value)).not.toEqual([]),
  );
});

// The employees' pages are open, and no backend is asked to send anything.
vi.mock("../stores/platform-switches.server", async (original) => ({ ...(await original<object>()), isSwitchOn: async () => true }));
vi.mock("../orders/notify", async (original) => ({ ...(await original<object>()), sendSalesInvitationEmail: async () => "not_sent" }));

describe.skipIf(!TEST_DATABASE_URL)("private pay (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let s: typeof import("./server");
  let pay: typeof import("./private");
  const { makeLogin, makeAdmin, makeEmployee, makePayment, track, cleanUp } = salesFixtures(() => d);
  const printed: unknown[][] = [];
  let owner: string;
  let runner: string;
  const next = nextMonth(cairoMonth(new Date()));

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    s = await import("./server");
    pay = await import("./private");
    owner = (await makeAdmin("sales.compensation")).id;
    runner = (await makeAdmin("sales.manage")).id;
    for (const method of ["log", "info", "warn", "error", "debug"] as const) vi.spyOn(console, method).mockImplementation((...args) => void printed.push(args));
  }, 120_000);
  afterAll(async () => {
    vi.restoreAllMocks();
    await d.db.delete(d.salesLeads).where(d.eq(d.salesLeads.createdBy, owner));
    await d.db.delete(d.salesLeadImports).where(d.eq(d.salesLeadImports.createdBy, owner));
    await cleanUp();
  }, 120_000);

  /** A signed-in person whose salary, note and reason are set, and a template with the same salary. */
  async function paid() {
    const login = await makeLogin();
    const made = await s.createMember(runner, {
      email: login.email,
      name: "Mona Ali",
      role: "specialist",
      employmentType: "part_time",
      hoursPerDay: 4,
      joinedOn: cairoDate(new Date()),
      plan: { rules: { ...PART_TIME_RULES, maxBonus: BONUS } },
    });
    if (!made.ok) throw new Error(made.error);
    track.member(made.memberId);
    const template = await s.saveTemplate(runner, templateInput());
    if (!template.ok) throw new Error(template.error);
    track.template(template.templateId);
    await d.db.transaction(async (tx) => {
      await pay.setPay(tx, owner, made.versionId!, { salary: SALARY, notes: NOTE, reason: REASON });
      await pay.setTemplatePay(tx, owner, template.templateId, SALARY);
    });
    return { memberId: made.memberId, versionId: made.versionId!, templateId: template.templateId, userId: login.id, email: login.email };
  }
  const templateInput = () => ({ name: "Evenings", role: "specialist" as const, employmentType: "custom" as const, hoursPerDay: 5, rules: PART_TIME_RULES });
  type Paid = Awaited<ReturnType<typeof paid>>;

  /** Somebody else's shop, opened from the person's link. */
  async function merchantOf(p: Paid): Promise<string> {
    const login = await makeLogin();
    track.merchant(login.id);
    const [member] = await d.db.select().from(d.salesMembers).where(inArray(d.salesMembers.id, [p.memberId]));
    const slug = `sp-${login.id.slice(0, 13)}`;
    await d.db.insert(d.sellers).values({ id: login.id, businessName: slug, displayName: slug, slug, subdomain: slug, supportEmail: login.email, supportPhone: "01012345678", signupOrigin: { emp: member!.referralCode } });
    return login.id;
  }

  /** An invite the person sent to a merchant. */
  async function invite(p: Paid): Promise<string> {
    await d.db.update(d.salesMembers).set({ status: "active" }).where(inArray(d.salesMembers.id, [p.memberId]));
    const made = await s.createInvite({ kind: "employee", id: p.memberId }, { email: `shop-${randomUUID()}@example.test`, locale: "ar", note: "Calls back", industry: "fashion", website: "shop.test", socialLinks: ["instagram.com/hoda"] });
    if (!made.ok) throw new Error(made.error);
    return made.inviteId;
  }

  /** The same, taken by the backend to be sent. */
  async function mailOf(p: Paid) {
    const id = await invite(p);
    return (await s.takeInviteMail(100)).find((mail) => mail.inviteId === id)!;
  }

  /** A lead of this person's own. */
  async function leadOf(p: Paid) {
    await s.linkSalesMember(p.userId, p.email);
    const viewer = { kind: "member", userId: p.userId } as const;
    const made = await s.createLead(viewer, { businessName: "Hoda Shop", email: `lead-${randomUUID()}@example.test` });
    if (!made.ok) throw new Error(made.error);
    return { ...made, viewer };
  }

  /** A request of this person for a merchant nobody knows, and its case in Admin. */
  async function askOf(p: Paid) {
    await s.linkSalesMember(p.userId, p.email);
    const asked = await s.askForMerchant(p.userId, { merchant: `ask-${randomUUID()}@example.test`, reason: "I visited them" });
    const list = await s.listCases(runner, { kind: "request", page: 10_000 });
    const found = list.ok ? list.rows.find((row) => row.employee?.id === p.memberId) : undefined;
    if (!found) throw new Error("no case");
    return { asked, found };
  }

  /** Signs the person in and gives them a manager. Answers the manager's login. */
  async function bossOf(p: Paid): Promise<string> {
    await s.linkSalesMember(p.userId, p.email);
    const login = await makeLogin();
    const boss = await makeEmployee({ role: "manager", userId: login.id, linkedAt: new Date().toISOString() });
    await d.db.update(d.salesMembers).set({ managerId: boss.id }).where(inArray(d.salesMembers.id, [p.memberId]));
    return login.id;
  }

  // Each case returns everything the function can answer about a person with a salary.
  const CASES: Record<string, (p: Paid) => Promise<unknown>> = {
    SalesError: async () => new s.SalesError("invalid", ["name"]),
    SalesAccessError: async () => new s.SalesAccessError(),
    undone: (p) => s.undone(d.db, (tx) => s.setMemberStatus(owner, { memberId: p.memberId, status: "paused" }, tx)),
    hasGrant: async () => [await s.hasGrant(d.db, runner, "sales.compensation"), await s.hasGrant(d.db, owner, "sales.compensation")],
    assertSalesAdmin: async () => [await s.assertSalesAdmin(d.db, owner, "sales.compensation"), await s.assertSalesAdmin(d.db, runner, "sales.compensation").catch((error) => error)],
    getSalesMember: (p) => s.getSalesMember(p.userId),
    linkSalesMember: async (p) => [await s.linkSalesMember(p.userId, p.email), await s.linkSalesMember(p.userId, p.email)],
    rulesFor: async (p) => [await s.rulesFor(p.memberId, next), await s.rulesFor("no-id", next).catch((error) => error)],
    createMember: async (p) => {
      const input = { email: p.email, name: "Mona", role: "specialist" as const, employmentType: "part_time" as const, hoursPerDay: 4, joinedOn: "2026-12-01" };
      const made = await s.createMember(owner, { ...input, email: `m-${randomUUID()}@example.test` });
      if (made.ok) track.member(made.memberId);
      return [made, await s.createMember(owner, input), await s.createMember(owner, { ...input, salary: SALARY } as never)];
    },
    updateMember: async (p) => [
      await s.updateMember(owner, { memberId: p.memberId, name: "Hoda", hoursPerDay: 6 }),
      await s.updateMember(runner, { memberId: p.memberId, salary: SALARY } as never),
    ],
    setMemberStatus: async (p) => [await s.setMemberStatus(owner, { memberId: p.memberId, status: "paused" }), await s.setMemberStatus(owner, { memberId: p.memberId, status: "ended" })],
    bringBackMember: async (p) => {
      await s.setMemberStatus(owner, { memberId: p.memberId, status: "ended" });
      return s.bringBackMember(owner, { memberId: p.memberId, joinedOn: "2100-01-01" });
    },
    correctLastDay: async (p) => {
      await s.setMemberStatus(owner, { memberId: p.memberId, status: "ended" });
      await d.db.update(d.salesMembers).set({ joinedOn: "2026-11-01" }).where(inArray(d.salesMembers.id, [p.memberId]));
      return [
        await s.correctLastDay(runner, { memberId: p.memberId, endedOn: "2026-11-20", reason: "Wrong day" }),
        await s.correctLastDay(runner, { memberId: p.memberId, endedOn: "2026-10-20", reason: "Wrong day" }),
        await s.correctLastDay(runner, { memberId: p.memberId, neverStarted: true, reason: "Never came" }),
      ];
    },
    inviteMemberAgain: async (p) => {
      const refused = await s.inviteMemberAgain(runner, { memberId: p.memberId });
      await d.db.execute(sql`DELETE FROM auth.users WHERE id = ${p.userId}`);
      return [refused, await s.inviteMemberAgain(runner, { memberId: p.memberId })];
    },
    getTeamMember: async (p) => {
      await s.linkSalesMember(p.userId, p.email);
      const seen = await s.getTeamMember(p.userId);
      expect(seen).not.toBeNull();
      return seen;
    },
    getOwnMonth: async (p) => {
      await s.linkSalesMember(p.userId, p.email);
      const seen = await s.getOwnMonth(p.userId, cairoMonth(new Date()));
      expect(seen, "their own bonus is no secret from them").toMatchObject({ ok: true, month: { money: { maxBonus: {} } } });
      return [seen, await s.getOwnMonth(p.userId, "98765.43"), await s.getOwnMonth(randomUUID(), next)];
    },
    listOwnMonths: async (p) => {
      await s.linkSalesMember(p.userId, p.email);
      const seen = await s.listOwnMonths(p.userId, {});
      expect(seen).toMatchObject({ ok: true, months: [{}] });
      return [seen, await s.listOwnMonths(p.userId, { year: 98765.43 })];
    },
    getTeamMonth: async (p) => {
      const boss = await bossOf(p);
      const seen = await s.getTeamMonth(boss, cairoMonth(new Date()));
      expect(seen).toMatchObject({ ok: true, people: [{ memberId: p.memberId }] });
      return [seen, await s.getTeamMonth(p.userId, next), await s.getTeamMonth(boss, "98765.43")];
    },
    listTeamMonths: async (p) => {
      const boss = await bossOf(p);
      const seen = await s.listTeamMonths(boss);
      expect(seen).toMatchObject({ ok: true });
      return [seen, await s.listTeamMonths(p.userId)];
    },
    getTeamPerson: async (p) => {
      const boss = await bossOf(p);
      const seen = await s.getTeamPerson(boss, p.memberId);
      expect(seen).toMatchObject({ ok: true, months: [{}] });
      return [seen, await s.getTeamPerson(boss, "98765.43"), await s.getTeamPerson(p.userId, p.memberId)];
    },
    getTeamPersonName: async (p) => {
      const boss = await bossOf(p);
      const seen = await s.getTeamPersonName(boss, p.memberId);
      expect(seen).toBeTypeOf("string");
      return [seen, await s.getTeamPersonName(boss, "98765.43"), await s.getTeamPersonName(p.userId, p.memberId)];
    },
    listSalesMerchants: async (p) => {
      const boss = await bossOf(p);
      const merchantId = await merchantOf(p);
      await d.db.transaction((tx) => s.recordAcquisition(tx, merchantId));
      const [own, team] = [await s.listSalesMerchants(p.userId, { scope: "own", page: 1 }), await s.listSalesMerchants(boss, { scope: "team", page: 1 })];
      expect([own, team]).toMatchObject([{ ok: true, rows: [{ merchantId }] }, { ok: true, rows: [{ merchantId, contact: null }] }]);
      return [own, team, await s.listSalesMerchants(p.userId, { scope: "own", search: "98765.43", page: 1 }), await s.listSalesMerchants(p.userId, { scope: "team", page: 1 })];
    },
    worksHereToday: async (p) => {
      await s.linkSalesMember(p.userId, p.email);
      const answers = [await s.worksHereToday(p.userId), await s.worksHereToday(randomUUID())];
      expect(answers, "a yes or a no, and nothing of the record").toEqual([true, false]);
      return answers;
    },
    askForMerchant: async (p) => [(await askOf(p)).asked, await s.askForMerchant(p.userId, { merchant: "", reason: "" }), await s.askForMerchant(randomUUID(), { merchant: "shop.example.test", reason: "I visited" })],
    listMyRequests: async (p) => {
      await askOf(p);
      const mine = await s.listMyRequests(p.userId, {});
      expect(mine?.rows).toHaveLength(1);
      return [mine, await s.listMyRequests(randomUUID(), {})];
    },
    listCases: async (p) => {
      const { found } = await askOf(p);
      return [await s.listCases(runner, {}), found];
    },
    previewCase: async (p) => {
      const { found } = await askOf(p);
      return [await s.previewCase(runner, { caseId: found.caseId }), await s.previewCase(runner, { caseId: "x" })];
    },
    decideCase: async (p) => {
      const { found } = await askOf(p);
      const decision = { caseId: found.caseId, revision: found.revision, reason: "We looked at it" };
      const answers = [await s.decideCase(runner, { ...decision, give: true }), await s.decideCase(runner, { ...decision, give: false }), await s.decideCase(runner, { ...decision, give: false })];
      expect(answers).toMatchObject([{ error: "no_merchant" }, { ok: true }, { error: "case_decided" }]);
      return answers;
    },
    createLead: async (p) => {
      await s.linkSalesMember(p.userId, p.email);
      return [await leadOf(p), await s.createLead({ kind: "admin", userId: runner }, { businessName: "" })];
    },
    updateLead: async (p) => {
      const lead = await leadOf(p);
      return [await s.updateLead(lead.viewer, { leadId: lead.leadId, seenAt: lead.updatedAt, city: "Giza" }), await s.updateLead(lead.viewer, { leadId: lead.leadId, seenAt: "", city: "Giza" })];
    },
    setLeadStatus: async (p) => {
      const { viewer, leadId } = await leadOf(p);
      return [await s.setLeadStatus(viewer, { leadId, status: "interested" }), await s.setLeadStatus(viewer, { leadId, status: "paid" })];
    },
    logContact: async (p) => {
      const { viewer, leadId } = await leadOf(p);
      return [await s.logContact(viewer, { leadId, kind: "call", text: "Spoke" }), await s.logContact(viewer, { leadId, kind: "note" })];
    },
    assignLeads: async (p) => {
      const { viewer, leadId } = await leadOf(p);
      return [await s.assignLeads(viewer, { leadIds: [leadId], to: null }), await s.assignLeads({ kind: "admin", userId: runner }, { leadIds: [leadId], to: null })];
    },
    changeLeads: async (p) => {
      const { viewer, leadId } = await leadOf(p);
      return [await s.changeLeads(viewer, { leadIds: [leadId, randomUUID()], status: "interested", nextFollowUp: null }), await s.changeLeads(viewer, { leadIds: [leadId], status: "paid" })];
    },
    leadColumns: async (p) => {
      const { viewer } = await leadOf(p);
      const seen = [await s.leadColumns(viewer, {}), await s.leadColumns({ kind: "admin", userId: runner }, { ownerId: p.memberId, status: "new" })];
      expect(seen.map((board) => board.new!.total)).toEqual([1, 1]);
      return seen;
    },
    leadCounts: async (p) => {
      const { viewer } = await leadOf(p);
      const seen = [await s.leadCounts(viewer), await s.leadCounts({ kind: "admin", userId: runner }, { ownerId: p.memberId })];
      expect(seen).toEqual([{ all: 1, today: 0, overdue: 0 }, { all: 1, today: 0, overdue: 0 }]);
      return seen;
    },
    leadReceivers: async (p) => {
      await leadOf(p);
      const specialist = await s.leadReceivers({ kind: "member", userId: p.userId });
      await d.db.update(d.salesMembers).set({ role: "manager" }).where(inArray(d.salesMembers.id, [p.memberId]));
      const people = await s.leadReceivers({ kind: "member", userId: p.userId });
      expect([specialist, people?.length]).toEqual([null, 1]);
      return people;
    },
    checkImport: async (p) => {
      const rows = [{ row: 2, cells: { businessName: "Shop", email: p.email } }];
      return [await s.checkImport(owner, { rows }), await s.checkImport(runner, { rows }), await s.checkImport(p.userId, { rows })];
    },
    startImport: async () => s.startImport(owner, { fileName: "a.csv", rows: 1, mapping: {} }),
    importBatch: async (p) => {
      const file = await s.startImport(owner, { fileName: "a.csv", rows: 1, mapping: {} });
      if (!file.ok) throw new Error(inspect(file));
      const rows = [{ row: 2, cells: { businessName: "Shop", email: `${randomUUID()}@example.test` } }];
      return [await s.importBatch(owner, { importId: file.importId, batch: 0, rows, assignTo: { evenly: [p.memberId] } }), await s.finishImport(owner, file.importId)];
    },
    finishImport: async () => s.finishImport(owner, randomUUID()),
    listImports: async () => s.listImports(owner),
    exportLeads: async (p) => {
      await leadOf(p);
      return [await s.exportLeads(owner, { ownerId: p.memberId }), await s.exportLeads(runner, {})];
    },
    listLeads: async (p) => {
      const { viewer } = await leadOf(p);
      const [own, all] = [await s.listLeads(viewer, { page: 1 }), await s.listLeads({ kind: "admin", userId: runner }, { page: 1 })];
      expect([own.total, all.total > 0]).toEqual([1, true]);
      return [own, all];
    },
    getLead: async (p) => {
      const { viewer, leadId } = await leadOf(p);
      await s.logContact(viewer, { leadId, kind: "call" });
      const seen = [await s.getLead(viewer, leadId), await s.getLead({ kind: "admin", userId: runner }, leadId)];
      expect(seen).not.toContain(null);
      return seen;
    },
    linkAtSignIn: async (p) => {
      const refused = await s.linkAtSignIn(p.userId, "a".repeat(43), "password", async () => {});
      await s.linkSalesMember(p.userId, p.email);
      return [refused, await s.linkAtSignIn(p.userId, "a".repeat(43), "password", async () => {})];
    },
    sendTeamInvitation: async (p) => {
      const seen = await s.getPerson(runner, p.memberId);
      if (!seen.ok) throw new Error(seen.error);
      const send = () => s.sendTeamInvitation(runner, { memberId: p.memberId, revision: seen.revision });
      return [await send(), await send(), await s.sendTeamInvitation(owner, { memberId: "98765.43", revision: "" })];
    },
    makeInvitationToken: async (p) => {
      const ids = { memberId: p.memberId, invitationId: randomUUID() };
      await d.db.insert(d.salesInvitations).values({ ...ids, email: p.email });
      return [await s.makeInvitationToken(ids), await s.makeInvitationToken(ids)];
    },
    savePlan: async (p) => [
      await s.savePlan(runner, { memberId: p.memberId, rules: PART_TIME_RULES }),
      await s.savePlan(owner, { memberId: p.memberId, rules: PART_TIME_RULES }),
      await s.savePlan(runner, { memberId: p.memberId, month: nextMonth(next), rules: PART_TIME_RULES }),
      // With a later month in the answer.
      await s.savePlan(runner, { memberId: p.memberId, rules: PART_TIME_RULES }),
      await s.savePlan(runner, { memberId: p.memberId, rules: PART_TIME_RULES, salary: SALARY } as never),
    ],
    listPeople: async (p) => [
      await s.listPeople(owner, { q: p.email, role: null, status: null, manager: null, page: 1 }),
      await s.listPeople(runner, { q: "98765.43", role: null, status: null, manager: null, page: 1 }),
    ],
    listManagers: async () => [await s.listManagers(owner), await s.listManagers(runner)],
    listPickable: async () => [await s.listPickable(owner), await s.listPickable(runner)],
    listReceivers: async () => [await s.listReceivers(owner), await s.listReceivers(runner)],
    getPerson: async (p) => [await s.getPerson(owner, p.memberId), await s.getPerson(runner, p.memberId), await s.getPerson(runner, "98765.43")],
    savePerson: async (p) => {
      const seen = await s.getPerson(runner, p.memberId);
      if (!seen.ok) throw new Error(seen.error);
      const change = { memberId: p.memberId, revision: seen.revision, person: { hoursPerDay: 6 }, plan: { month: next, rules: PART_TIME_RULES } };
      return [
        await s.savePerson(runner, { ...change, plan: { ...change.plan, salary: SALARY } } as never),
        await s.savePerson(owner, change),
        await s.savePerson(owner, change),
      ];
    },
    ifUnchanged: async (p) => {
      const seen = await s.getPerson(runner, p.memberId);
      if (!seen.ok) throw new Error(seen.error);
      const pause = () => s.ifUnchanged(runner, { memberId: p.memberId, revision: seen.revision }, (tx) => s.setMemberStatus(runner, { memberId: p.memberId, status: "paused" }, tx));
      return [await pause(), await pause()];
    },
    listTemplates: async () => [await s.listTemplates(owner, { archived: true }), await s.listTemplates(runner)],
    recordAcquisition: async (p) => {
      const merchant = await merchantOf(p);
      await d.db.transaction((tx) => s.recordAcquisition(tx, merchant));
      // And what it prints when the save fails on the person's own row.
      await d.db.transaction(async (tx) => {
        await tx.execute(sql`DELETE FROM merchant_acquisitions WHERE merchant_account_id = ${merchant}`);
        await tx.execute(sql`ALTER TABLE sales_credits ADD CONSTRAINT never CHECK (false) NOT VALID`);
        await tx.execute(sql`DELETE FROM sales_credits WHERE merchant_account_id = ${merchant}`);
        await s.recordAcquisition(tx, merchant);
        throw new Error("undo");
      }).catch(() => undefined);
      expect(printed.length).toBeGreaterThan(0);
      return d.db.select().from(d.salesCredits).where(inArray(d.salesCredits.merchantAccountId, [merchant]));
    },
    repairAcquisitions: async (p) => {
      await merchantOf(p);
      return s.repairAcquisitions();
    },
    moveMerchant: async (p) => {
      const move = { merchantAccountId: await merchantOf(p), memberId: p.memberId, credit: { registered: true, paying: false }, reason: "Brought by phone" };
      return [await s.moveMerchant(runner, move), await s.moveMerchant(owner, move), await s.moveMerchant(runner, { ...move, salary: SALARY } as never), await s.moveMerchant(runner, { ...move, credit: { registered: true, paying: true } })];
    },
    createInvite: async (p) => [await invite(p), await invite(p), await s.createInvite({ kind: "employee", id: p.memberId }, { email: p.email, locale: "ar", salary: SALARY } as never)],
    listInvites: async (p) => {
      await invite(p);
      return s.listInvites({ kind: "employee", id: p.memberId }, { page: 1, state: null });
    },
    cancelInvite: async (p) => {
      const inviteId = await invite(p);
      return [await s.cancelInvite({ kind: "employee", id: p.memberId }, inviteId), await s.cancelInvite({ kind: "employee", id: p.memberId }, inviteId)];
    },
    makeInviteToken: async (p) => [await s.makeInviteToken(await invite(p)), await s.makeInviteToken(randomUUID())],
    readInvite: async (p) => {
      const made = await s.makeInviteToken(await invite(p));
      const seen = await s.readInvite(made!.token);
      expect(seen.state).toBe("open");
      return [seen, await s.readInvite("98765.43")];
    },
    readInvitedLogin: async (p) => [await s.readInvitedLogin(p.email), await s.readInvitedLogin("98765.43")],
    withInvitedLogin: (p) => s.withInvitedLogin(p.email, async (login) => login),
    isInviteLink: async () => [await s.isInviteLink("98765.43"), await s.isInviteLink("a".repeat(43))],
    storeFromInvite: async (p) => {
      const made = await s.makeInviteToken(await invite(p));
      return [await s.storeFromInvite(made!.token, p.userId), await s.storeFromInvite("98765.43", p.userId)];
    },
    markInviteSent: async (p) => {
      const inviteId = await invite(p);
      return [await s.markInviteSent(inviteId), await s.markInviteSent(inviteId), await s.markInviteSent(randomUUID())];
    },
    takeInviteMail: async (p) => [await mailOf(p), await s.takeInviteMail(100)],
    prepareInviteMail: async (p) => {
      const mail = await mailOf(p);
      return [await s.prepareInviteMail(mail), await s.prepareInviteMail({ ...mail, reference: randomUUID() })];
    },
    finishInviteMail: async (p) => {
      const mail = await mailOf(p);
      return [await s.finishInviteMail(mail), await s.finishInviteMail({ ...mail, kind: "reminder" })];
    },
    failInviteMail: async (p) => {
      const mail = await mailOf(p);
      return [await s.failInviteMail(mail, "x"), await s.failInviteMail({ ...mail, tries: 10 }, "x")];
    },
    endInviteByProvider: async (p) => {
      const inviteId = await invite(p);
      return [await s.endInviteByProvider(inviteId, "failed"), await s.endInviteByProvider(inviteId, "bounced"), await s.endInviteByProvider(randomUUID(), "bounced")];
    },
    stopInvites: async (p) => {
      const made = await s.prepareInviteMail(await mailOf(p));
      return [await s.stopInvites(made!.stopToken), await s.stopInvites("98765.43")];
    },
    emptyOldInvites: async (p) => {
      await invite(p);
      return s.emptyOldInvites();
    },
    forgetInvitedMerchant: async (p) => {
      const merchant = await merchantOf(p);
      return d.db.transaction((tx) => s.forgetInvitedMerchant(tx, merchant));
    },
    repairLeads: () => s.repairLeads(),
    recordFirstPayment: async (p) => {
      const merchant = await merchantOf(p);
      await makePayment(merchant);
      // First what it prints when the save fails on the person's own row.
      await d.db.transaction(async (tx) => {
        await tx.execute(sql`ALTER TABLE sales_credits ADD CONSTRAINT never CHECK (kind <> 'paying') NOT VALID`);
        await s.recordFirstPayment(tx, merchant);
        throw new Error("undo");
      }).catch(() => undefined);
      expect(printed.length).toBeGreaterThan(0);
      await d.db.transaction((tx) => s.recordFirstPayment(tx, merchant));
      const credits = await d.db.select().from(d.salesCredits).where(inArray(d.salesCredits.merchantAccountId, [merchant]));
      expect(credits.map((credit) => credit.kind).sort()).toEqual(["paying", "registered"]);
      return credits;
    },
    repairFirstPayments: async (p) => {
      await makePayment(await merchantOf(p));
      return s.repairFirstPayments();
    },
    approveDueCredits: async (p) => {
      await makePayment(await merchantOf(p));
      await s.repairFirstPayments();
      return s.approveDueCredits(new Date(Date.now() + 100 * 86_400_000));
    },
    decideCredit: async (p) => {
      const merchant = await merchantOf(p);
      await d.db.transaction((tx) => s.recordAcquisition(tx, merchant));
      const [credit] = await d.db.select().from(d.salesCredits).where(inArray(d.salesCredits.merchantAccountId, [merchant]));
      const decide = (decision: "approve" | "reject" | "reopen", extra: object = {}) => s.decideCredit(runner, { creditId: credit!.id, decision, ...extra });
      const answers = [await decide("reject", { reason: "Fake account" }), await decide("approve"), await decide("reopen", { reason: "It is real" }), await decide("approve"), await decide("approve", { salary: SALARY })];
      return [...answers, await d.db.select().from(d.adminAuditLog).where(inArray(d.adminAuditLog.targetId, [credit!.id]))];
    },
    saveSalesSettings: async () => {
      const [before] = await d.db.select().from(d.salesSettings);
      const answers = [await s.saveSalesSettings(owner, { firstPaymentMin: 40_000, validationDays: 10 }), await s.saveSalesSettings(runner, { firstPaymentMin: 40_000, salary: SALARY } as never)];
      await d.db.update(d.salesSettings).set({ firstPaymentMin: before!.firstPaymentMin, validationDays: before!.validationDays });
      return answers;
    },
    creditWaitingDays: async () => {
      const days = await s.creditWaitingDays();
      expect(days).toBe(14);
      return days;
    },
    listAccess: async () => [await s.listAccess(owner), await s.listAccess(runner)],
    whoGivesAccess: async () => [await s.whoGivesAccess(owner), await s.whoGivesAccess(runner)],
    saveTemplate: async (p) => [await s.saveTemplate(runner, { ...templateInput(), id: p.templateId, archived: true }), await s.saveTemplate(owner, { ...templateInput(), id: p.templateId })],
    applyTemplate: async (p) => [
      await s.applyTemplate(owner, p.templateId, [p.memberId], next, { preview: true }),
      await s.applyTemplate(runner, p.templateId, [p.memberId], next),
    ],
  };

  it("has a case for every function of ./sales/server", () => {
    const functions = Object.entries(s).filter(([, value]) => typeof value === "function").map(([name]) => name);
    expect(functions.sort()).toEqual(Object.keys(CASES).sort());
  });

  it.each(Object.keys(CASES))("%s says nothing about pay", async (name) => {
    const p = await paid();
    printed.length = 0;
    const answer = await CASES[name]!(p);
    expectPrivate(answer, name);
    expect(JSON.stringify(answer) ?? "").not.toMatch(PRIVATE_NAMES);
    expectPrivate(printed, `${name}'s console output`);

    const rows = await d.db.select().from(d.adminAuditLog).where(inArray(d.adminAuditLog.targetId, [p.memberId, p.templateId]));
    expect(rows.map((row) => row.action)).toEqual(expect.arrayContaining(["sales_member_created", "sales_pay_changed", "sales_template_pay_changed"]));
    expectPrivate(rows, "the audit log");
    expect(JSON.stringify(rows.map((row) => [row.before, row.after]))).not.toMatch(PRIVATE_NAMES);
    // And the salary is still there, untouched.
    expect(await pay.getPay(owner, p.memberId)).toEqual({ salary: SALARY, notes: NOTE });
  });

  it("a failing query tells nothing, also when the database names the row", async () => {
    const p = await paid();
    printed.length = 0;
    const undo = new Error("roll back");
    await d.db
      .transaction(async (tx) => {
        await tx.execute(sql`ALTER TABLE sales_plan_private ADD CONSTRAINT no_copy CHECK (monthly_salary IS DISTINCT FROM 98765.43) NOT VALID`);
        const failure = (run: () => Promise<unknown>) => run().then(() => null, (error: unknown) => error);

        // What the database itself says, so the test is known to look in the right place.
        const raw = await failure(() => tx.transaction((inner) => inner.insert(d.salesPlanVersions).values({ memberId: p.memberId, effectiveMonth: "2100-01", rules: PART_TIME_RULES })));
        expect(amountsIn(raw)).not.toEqual([]);

        const failures = {
          savePlan: await failure(() => s.savePlan(runner, { memberId: p.memberId, rules: PART_TIME_RULES }, tx)),
          applyTemplate: await failure(() => s.applyTemplate(runner, p.templateId, [p.memberId], next, {}, tx)),
          savePlanWithPay: await failure(() => pay.savePlanWithPay(owner, { memberId: p.memberId, rules: PART_TIME_RULES, salary: SALARY, notes: NOTE, reason: REASON }, tx)),
          setPay: await failure(() => tx.transaction((inner) => pay.setPay(inner, owner, p.versionId, { salary: SALARY, notes: `${NOTE} 2`, reason: REASON }))),
        };
        for (const [name, error] of Object.entries(failures)) {
          expect(error, name).toBeInstanceOf(Error);
          expect((error as Error).message, name).toContain("23514");
          expectPrivate(error, `${name}'s error`);
          expect(everything(error), name).not.toMatch(/salary|sales_plan_(?:private|history)/i);
        }
        throw undo;
      })
      .catch((error) => {
        if (error !== undo) throw error;
      });
    expectPrivate(printed, "the console");
  });
});
