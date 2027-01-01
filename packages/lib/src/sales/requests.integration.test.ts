import { randomInt, randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq, sql } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@workspace/db/schema";
import { createPartners } from "../../../db/src/testing/auth-users";
import { addCalendarDays, cairoDate } from "../emails/seller-insights.lib";
import type { CaseRow, DecideCaseInput } from "./requests.server";
import type { CaseKind } from "./requests.lib";
import { salesFixtures } from "./testing";

/** Requests for merchants, and the cases an admin decides (F-202d, 0261). Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

const open = vi.hoisted(() => ({ team: true }));
vi.mock("../stores/platform-switches.server", async (original) => {
  const real = await original<typeof import("../stores/platform-switches.server")>();
  return { ...real, isSwitchOn: async (...args: Parameters<typeof real.isSwitchOn>) => (args[0] === "sales_team_open" ? open.team : args[0] === "partners_open" || real.isSwitchOn(...args)) };
});

const KINDS: CaseKind[] = ["conflict", "phone_match", "request", "left"];
const REASON = "Spoke with both sides";
const number = () => `010${String(randomInt(1e8)).padStart(8, "0")}`;

describe.skipIf(!TEST_DATABASE_URL)("requests and cases (integration)", { timeout: 120_000 }, () => {
  let d: typeof import("@workspace/db");
  let s: typeof import("./server");
  let moves: typeof import("./origin.server");
  const { makeLogin, makeAdmin, makeEmployee, makeMerchant: signUp, makePayment, cleanUp } = salesFixtures(() => d);
  /** Their address says nothing of their id, so a test can look for the id. */
  const makeMerchant = (values: Parameters<typeof signUp>[0] = {}) => signUp({ email: `shop-${randomUUID()}@example.test`, ...values });
  const today = cairoDate(new Date());
  let admin: string;
  let second: string;

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    s = await import("./server");
    moves = await import("./origin.server");
    admin = (await makeAdmin("sales.manage")).id;
    second = (await makeAdmin("sales.manage")).id;
  }, 120_000);
  beforeEach(() => void (open.team = true));
  afterAll(cleanUp, 120_000);

  /** Somebody of the team with a login. `userId`: of somebody who has one, an admin for example. */
  async function person(values: Parameters<typeof makeEmployee>[0] = {}) {
    const login = values.userId ? { id: values.userId, email: `own-${randomUUID()}@example.test` } : await makeLogin();
    const row = await makeEmployee({ userId: login.id, linkedAt: "2026-01-01", email: login.email, ...values });
    return { id: row.id, code: row.referralCode, userId: login.id };
  }
  type Person = Awaited<ReturnType<typeof person>>;
  async function makePartner(login?: { id: string }) {
    const { id } = login ?? (await makeLogin());
    await createPartners(id);
    const [row] = await d.db.update(d.partners).set({ name: "Karim Nabil", termsAcceptedAt: "2026-06-01" }).where(eq(d.partners.id, id)).returning();
    return { id, code: row!.referralCode };
  }
  const leave = (who: Person) => d.db.update(d.salesMembers).set({ status: "ended", endedOn: today }).where(eq(d.salesMembers.id, who.id));
  const emailOf = async (merchantId: string) => (await d.db.select({ email: d.users.email }).from(d.users).where(eq(d.users.id, merchantId)))[0]!.email!;
  const originOf = async (merchantId: string) => (await d.db.select().from(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, merchantId)))[0]!;
  const creditsOf = (merchantId: string) => d.db.select().from(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, merchantId));
  const eventsOf = (merchantId: string) => d.db.select().from(d.merchantAcquisitionEvents).where(eq(d.merchantAcquisitionEvents.merchantAccountId, merchantId));
  async function ask(who: Person, merchant: string) {
    expect(await s.askForMerchant(who.userId, { merchant, reason: "I visited their shop" })).toEqual({ ok: true });
  }
  async function pay(merchantId: string) {
    await makePayment(merchantId, { at: new Date().toISOString() });
    await d.db.transaction((tx) => s.recordFirstPayment(tx, merchantId));
  }

  async function cases(kind?: CaseKind, actor = admin): Promise<CaseRow[]> {
    const found: CaseRow[] = [];
    for (let page = 1; ; page++) {
      const answer = await s.listCases(actor, { kind, page });
      if (!answer.ok) throw new Error(answer.error);
      found.push(...answer.rows);
      if (page >= answer.pages) return found;
    }
  }
  /** One open case of each kind: who it is about, the merchant, and who would get them. */
  async function make(kind: CaseKind, { who, ref }: { who?: Person; ref?: string } = {}) {
    const employee = who ?? (await person());
    let merchantId: string;
    if (kind === "conflict") merchantId = await makeMerchant({ emp: employee.code, ref: ref ?? (await makePartner()).code });
    else if (kind === "left") {
      merchantId = await makeMerchant({ emp: employee.code });
      await leave(employee);
    } else {
      const phone = number();
      if (kind === "phone_match") await d.db.insert(d.salesLeads).values({ businessName: "Hoda Shop", phone, phoneKey: `2${phone}`, ownerMemberId: employee.id, status: "contacted" });
      merchantId = await makeMerchant({ phone, ref });
      if (kind === "request") await ask(employee, await emailOf(merchantId));
    }
    const row = (await cases(kind)).find((found) => found.merchant?.id === merchantId)!;
    expect(row, `an open ${kind}`).toMatchObject({ kind, employee: { id: employee.id } });
    return { row, merchantId, employee, receiver: kind === "left" ? await person() : employee };
  }
  type Made = Awaited<ReturnType<typeof make>>;
  const given = ({ row, receiver }: Made, more: Partial<DecideCaseInput> = {}): DecideCaseInput => ({
    caseId: row.caseId, revision: row.revision, give: true, reason: REASON, ...(row.kind === "left" && { memberId: receiver.id }), ...more,
  });
  const refused = ({ row }: Made): DecideCaseInput => ({ caseId: row.caseId, revision: row.revision, give: false, reason: REASON });
  const isOpen = async (made: Made) => (await cases(made.row.kind)).some((row) => row.caseId === made.row.caseId);

  describe("asking", () => {
    it("tells nothing about whether a merchant exists", async () => {
      const who = await person();
      const colleague = await person();
      const partner = await makePartner();
      const free = await makeMerchant();
      const partners = await makeMerchant({ ref: partner.code });
      const [store] = await d.db.select({ subdomain: d.stores.subdomain }).from(d.stores).where(eq(d.stores.sellerId, free));
      const typed = [
        `nobody-${randomUUID()}@example.test`,
        await emailOf(free),
        `https://${store!.subdomain}.tallaby.com/ar`,
        await emailOf(partners),
        await emailOf(await makeMerchant({ emp: who.code })),
        await emailOf(await makeMerchant({ emp: colleague.code })),
        "Somebody in Tanta",
      ];
      await ask(colleague, typed[1]!);

      const queries: string[] = [];
      const client = postgres(TEST_DATABASE_URL!, { prepare: false, max: 1, onnotice: () => {} });
      const watched = drizzle(client, { schema, logger: { logQuery: (query) => void queries.push(query) } }) as unknown as typeof d.db;
      const shapes: string[][] = [];
      for (const merchant of typed) {
        queries.length = 0;
        expect(await s.askForMerchant(who.userId, { merchant, reason: "I visited their shop" }, watched), merchant).toEqual({ ok: true });
        shapes.push([...queries]);
      }
      await client.end();
      // The same work each time, and none of it looks at a merchant: so also the same time.
      for (const shape of shapes) expect(shape).toEqual(shapes[0]);
      expect(shapes[0]!.join("\n")).not.toMatch(/sellers|"?stores"?\b|users|domains|acquisition|sales_leads|invites|partners/i);

      const mine = await s.listMyRequests(who.userId, {});
      expect(mine!.rows.map((row) => row.merchant)).toEqual([...typed].reverse());
      for (const row of mine!.rows) expect(row).toEqual({ id: expect.any(String), merchant: expect.any(String), reason: "I visited their shop", askedAt: expect.any(String), state: "asked", decidedAt: null, answer: null });
      const text = JSON.stringify(mine);
      for (const secret of [free, partners, partner.id, colleague.id, "Karim Nabil"]) expect(text).not.toContain(secret);
    });

    it("shows the answer, and the admin's words only when it was no", async () => {
      const yes = await make("request", { ref: (await makePartner()).code });
      const no = await make("request", { who: yes.employee });
      expect(await s.decideCase(admin, given(yes))).toEqual({ ok: true });
      expect(await s.decideCase(admin, { ...refused(no), reason: "Send the date of your visit" })).toEqual({ ok: true });
      const mine = await s.listMyRequests(yes.employee.userId, {});
      expect(mine!.rows.map(({ state, answer }) => [state, answer])).toEqual([["refused", "Send the date of your visit"], ["given", null]]);
      expect(Object.keys(mine!.rows[1]!).sort()).toEqual(["answer", "askedAt", "decidedAt", "id", "merchant", "reason", "state"]);
      for (const secret of [yes.merchantId, no.merchantId, REASON, admin, "partner", "Karim"]) expect(JSON.stringify(mine)).not.toContain(secret);
    });

    it("is for ten merchants a day, counted for each person, also at the same moment", async () => {
      const who = await person();
      await d.db.insert(d.salesMerchantRequests).values(Array.from({ length: 12 }, () => ({ memberId: who.id, merchant: "old", reason: "old", createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString() })));
      for (let i = 0; i < 9; i++) await ask(who, `m-${i}@example.test`);
      const last = await Promise.all([1, 2, 3].map((i) => s.askForMerchant(who.userId, { merchant: `last-${i}@example.test`, reason: "I visited" })));
      expect(last.filter((answer) => answer.ok)).toHaveLength(1);
      expect(last.filter((answer) => !answer.ok)).toEqual([{ ok: false, error: "daily_limit" }, { ok: false, error: "daily_limit" }]);
      // The same for a merchant who is there.
      expect(await s.askForMerchant(who.userId, { merchant: await emailOf(await makeMerchant()), reason: "I visited" })).toEqual({ ok: false, error: "daily_limit" });
      await ask(await person(), "another@example.test");
    });

    it("is only for who works here today", async () => {
      const input = { merchant: "hoda@example.test", reason: "I visited" };
      const people = [await person({ status: "paused" }), await person({ joinedOn: addCalendarDays(today, 1) }), await person({ status: "ended", endedOn: today }), { userId: randomUUID() }, { userId: "no-id" }, { userId: admin }];
      for (const { userId } of people) {
        expect(await s.askForMerchant(userId, input)).toEqual({ ok: false, error: "not_allowed" });
        expect(await s.listMyRequests(userId, {})).toBeNull();
      }
      const who = await person();
      expect(await s.askForMerchant(who.userId, { merchant: " ", reason: "" })).toEqual({ ok: false, error: "invalid", fields: ["merchant", "reason"] });
      open.team = false;
      expect(await s.askForMerchant(who.userId, input)).toEqual({ ok: false, error: "not_allowed" });
    });
  });

  describe("the list", () => {
    it("shows both sides to an admin with sales.manage, and nobody else", async () => {
      const partner = await makePartner();
      const made = await make("conflict", { ref: partner.code });
      expect(made.row).toMatchObject({
        isOwn: false,
        employee: { id: made.employee.id, name: "Mona Ali", status: "active" },
        merchant: { id: made.merchantId, email: await emailOf(made.merchantId), paidAt: null, owner: { kind: "partner", name: "Karim Nabil" } },
        claim: "employee_link",
        request: null,
        lead: null,
      });
      const request = await make("request");
      expect(request.row).toMatchObject({ request: { merchant: await emailOf(request.merchantId), reason: "I visited their shop" }, merchant: { owner: { kind: "none", name: null } } });
      const phone = await make("phone_match");
      expect(phone.row).toMatchObject({ lead: { businessName: "Hoda Shop", email: null } });
      expect(phone.row.lead!.phone).toBe(phone.row.merchant!.phone);
      const left = await make("left");
      expect(left.row).toMatchObject({ employee: { status: "ended", endedOn: today }, merchant: { owner: { kind: "employee", name: "Mona Ali" } } });

      const plain = (await makeAdmin()).id;
      for (const actor of [plain, made.employee.userId, randomUUID()]) {
        expect(await s.listCases(actor, {})).toEqual({ ok: false, error: "not_allowed" });
        expect(await s.previewCase(actor, { caseId: made.row.caseId })).toEqual({ ok: false, error: "not_allowed" });
        expect(await s.decideCase(actor, given(made))).toEqual({ ok: false, error: "not_allowed" });
      }
      expect(await isOpen(made)).toBe(true);
    });

    it("counts what it lists, as To do does", async () => {
      for (const kind of KINDS) await make(kind);
      const { countTodoForAdmin, listTodoForAdmin } = await import("../admin/todo.server");
      const all = await s.listCases(admin, {});
      if (!all.ok) throw new Error(all.error);
      expect(all.total).toBe((await cases()).length);
      expect(all.total).toBe(Object.values(all.counts).reduce((sum, n) => sum + n, 0));
      for (const kind of KINDS) expect(await s.listCases(admin, { kind })).toMatchObject({ total: all.counts[kind] });
      expect(await countTodoForAdmin(["sales_case"])).toEqual({ sales_case: all.total });
      expect(new Set((await listTodoForAdmin("sales_case", 1000)).map((item) => item.data.kind))).toEqual(new Set(KINDS));
    });

    it("finds the merchant of a request by email, store address or domain, and says when there is none", async () => {
      const who = await person();
      const merchantId = await makeMerchant();
      const [store] = await d.db.select().from(d.stores).where(eq(d.stores.sellerId, merchantId));
      const domain = `d-${merchantId.slice(0, 8)}.example.com`;
      await d.db.insert(d.sellerCustomDomains).values({ sellerId: merchantId, storeId: store!.id, domain });
      const typed = [(await emailOf(merchantId)).toUpperCase(), store!.subdomain, `https://${store!.subdomain}.tallaby.com/en/x`, `www.${domain}`];
      for (const text of typed) await ask(who, text);
      await ask(who, "A shop in Tanta");
      const rows = (await cases("request")).filter((row) => row.employee!.id === who.id);
      expect(rows.map((row) => row.merchant?.id ?? null)).toEqual([merchantId, merchantId, merchantId, merchantId, null]);
      expect(rows.map((row) => row.request!.merchant)).toEqual([...typed, "A shop in Tanta"]);
      const none = rows[4]!;
      expect(await s.decideCase(admin, { caseId: none.caseId, revision: none.revision, give: true, reason: REASON })).toEqual({ ok: false, error: "no_merchant" });
      expect(await s.decideCase(admin, { caseId: none.caseId, revision: none.revision, give: false, reason: REASON })).toEqual({ ok: true });
    });

    it("leaves out what is no dispute", async () => {
      const who = await person();
      const phone = number();
      const lead = { businessName: "Hoda Shop", phone, phoneKey: `2${phone}`, status: "contacted" };
      // Theirs already, and a lead nobody owns.
      const theirs = await makeMerchant({ emp: who.code, phone });
      await d.db.insert(d.salesLeads).values({ ...lead, ownerMemberId: who.id });
      const unowned = await makeMerchant({ phone: number() });
      const [seller] = await d.db.select().from(d.sellers).where(eq(d.sellers.id, unowned));
      await d.db.insert(d.salesLeads).values({ businessName: "Nobody's", phone: seller!.supportPhone!, phoneKey: `2${seller!.supportPhone}`, createdBy: who.id });
      // Of somebody who left, but paid.
      const leaver = await person();
      const paid = await makeMerchant({ emp: leaver.code });
      await pay(paid);
      await leave(leaver);
      const found = (await cases()).map((row) => row.merchant?.id);
      for (const id of [theirs, unowned, paid]) expect(found).not.toContain(id);
    });
  });

  describe("deciding", () => {
    it.each(KINDS)("two admins decide one %s: one decision", async (kind) => {
      for (const calls of [["yes", "no"], ["no", "yes"], ["yes", "yes"], ["no", "no"]]) {
        const made = await make(kind);
        const answers = await Promise.all(calls.map((call, i) => s.decideCase([admin, second][i]!, call === "yes" ? given(made, { credit: { registered: kind !== "left", paying: false }, ...(kind === "conflict" && { doubleReward: { reason: "Both worked on it" } }) }) : refused(made))));
        expect(answers.filter((answer) => answer.ok), calls.join()).toHaveLength(1);
        expect(answers.filter((answer) => !answer.ok)).toEqual([{ ok: false, error: "case_decided" }]);
        const isGiven = calls[answers.findIndex((answer) => answer.ok)] === "yes";
        expect(await eventsOf(made.merchantId)).toHaveLength(isGiven ? 1 : 0);
        expect((await originOf(made.merchantId)).ownerMemberId).toBe(isGiven ? made.receiver.id : kind === "left" ? made.employee.id : null);
        expect(await isOpen(made)).toBe(false);
      }
    });

    it.each(KINDS)("a decided %s never comes back", async (kind) => {
      for (const decision of [given, refused]) {
        const made = await make(kind);
        expect(await s.decideCase(admin, decision(made))).toEqual({ ok: true });
        expect(await isOpen(made)).toBe(false);
        for (const again of [given(made), refused(made)]) expect(await s.decideCase(second, again)).toEqual({ ok: false, error: "case_decided" });
        // Also when the merchant loses that owner again by another way.
        if (decision === given) await moves.moveMerchant(admin, { merchantAccountId: made.merchantId, memberId: (await person()).id, credit: { registered: false, paying: false }, reason: REASON });
        expect(await isOpen(made)).toBe(false);
      }
    });

    it.each(KINDS)("nobody decides a %s of their own, not even against themself", async (kind) => {
      const own = await makeAdmin("sales.manage");
      const who = await person({ userId: own.id });
      const made = await make(kind, { who });
      expect((await cases(kind, own.id)).find((row) => row.caseId === made.row.caseId)).toMatchObject({ isOwn: true });
      expect((await cases(kind, second)).find((row) => row.caseId === made.row.caseId)).toMatchObject({ isOwn: false });
      for (const decision of [given(made), refused(made)]) expect(await s.decideCase(own.id, decision)).toEqual({ ok: false, error: "own_account" });
      expect(await isOpen(made)).toBe(true);
      expect(await s.decideCase(second, refused(made))).toEqual({ ok: true });
    });

    it("nobody decides who loses a merchant that counts for them, as an employee or a partner", async () => {
      const own = await makeAdmin("sales.manage");
      const owner = await person({ userId: own.id });
      const other = await person();
      const merchantId = await makeMerchant({ emp: owner.code });
      await ask(other, await emailOf(merchantId));
      const partner = await makeAdmin("sales.manage");
      const won = await make("conflict", { ref: (await makePartner(partner)).code });
      const row = (await cases("request")).find((found) => found.merchant?.id === merchantId)!;
      for (const [actor, made] of [[own.id, { row }], [partner.id, won]] as const) {
        for (const give of [true, false]) expect(await s.decideCase(actor, { caseId: made.row.caseId, revision: made.row.revision, give, reason: REASON })).toEqual({ ok: false, error: "own_account" });
      }
    });

    it("an admin gives the merchant of somebody who left to another, never to themself", async () => {
      const own = await makeAdmin("sales.manage");
      const self = await person({ userId: own.id });
      const made = await make("left");
      expect(await s.decideCase(own.id, given(made, { memberId: self.id }))).toEqual({ ok: false, error: "own_account" });
      expect(await s.decideCase(admin, given(made, { memberId: undefined }))).toEqual({ ok: false, error: "invalid", fields: ["memberId"] });
      expect(await s.decideCase(admin, given(made, { memberId: made.employee.id }))).toEqual({ ok: false, error: "ended" });
      expect(await s.decideCase(admin, given(made))).toEqual({ ok: true });
      expect((await originOf(made.merchantId)).ownerMemberId).toBe(made.receiver.id);
      expect(await d.db.select().from(d.salesCaseDecisions).where(eq(d.salesCaseDecisions.merchantAccountId, made.merchantId))).toMatchObject([{ kind: "left", subjectId: made.employee.id, givenTo: made.receiver.id, decidedBy: admin, reason: REASON }]);
    });

    it("a double reward needs its own reason", async () => {
      const made = await make("conflict");
      const credit = { registered: true, paying: false };
      expect(await s.decideCase(admin, given(made, { credit }))).toEqual({ ok: false, error: "partner_earns" });
      for (const reason of ["", "  "]) expect(await s.decideCase(admin, given(made, { credit, doubleReward: { reason } }))).toEqual({ ok: false, error: "invalid", fields: ["doubleReward.reason"] });
      expect(await creditsOf(made.merchantId)).toEqual([]);
      expect(await originOf(made.merchantId)).toMatchObject({ ownerKind: "partner", conflictDecidedAt: null });
      expect(await isOpen(made)).toBe(true);
      expect(await s.decideCase(admin, given(made, { credit, doubleReward: { reason: "Both worked on it" } }))).toEqual({ ok: true });
      expect(await originOf(made.merchantId)).toMatchObject({ ownerMemberId: made.employee.id, doubleRewardReason: "Both worked on it", conflictDecidedBy: admin, conflictDecisionReason: REASON });
      expect(await creditsOf(made.merchantId)).toMatchObject([{ memberId: made.employee.id, kind: "registered", state: "approved" }]);
    });

    it("giving twice credits once, also from two cases at the same moment", async () => {
      const first = await make("request");
      const other = await person();
      await ask(other, await emailOf(first.merchantId));
      const rows = (await cases("request")).filter((row) => row.merchant?.id === first.merchantId);
      expect(rows).toHaveLength(2);
      const credit = { registered: true, paying: false };
      const answers = await Promise.all(rows.map((row, i) => s.decideCase([admin, second][i]!, { caseId: row.caseId, revision: row.revision, give: true, credit, reason: REASON })));
      // The owner changed under the other one, so its admin looks again.
      expect(answers.map((answer) => (answer.ok ? "ok" : answer.error)).sort()).toEqual(["changed", "ok"]);
      expect(await creditsOf(first.merchantId)).toHaveLength(1);
      const [left] = (await cases("request")).filter((row) => row.merchant?.id === first.merchantId);
      expect(await s.decideCase(admin, { caseId: left!.caseId, revision: left!.revision, give: true, credit, reason: REASON })).toEqual({ ok: false, error: "credit_exists" });
      expect(await creditsOf(first.merchantId)).toHaveLength(1);
      expect(await eventsOf(first.merchantId)).toHaveLength(1);
    });

    it("decides only what the admin saw", async () => {
      const made = await make("phone_match");
      const other = await person();
      await d.db.update(d.salesLeads).set({ ownerMemberId: other.id }).where(eq(d.salesLeads.ownerMemberId, made.employee.id));
      for (const decision of [given(made), refused(made)]) expect(await s.decideCase(admin, decision)).toEqual({ ok: false, error: "changed" });
      // They paid meanwhile: nothing to reassign any more.
      const left = await make("left");
      await pay(left.merchantId);
      expect(await s.decideCase(admin, given(left))).toEqual({ ok: false, error: "changed" });
      expect((await originOf(left.merchantId)).ownerMemberId).toBe(left.employee.id);
    });

    it("trusts no id from the browser", async () => {
      const request = await make("request");
      const conflict = await make("conflict");
      const subject = request.row.caseId.split(":")[1]!;
      for (const caseId of ["", "request", "nothing:x", `request:${randomUUID()}`, `conflict:${subject}`, `left:${subject}:${request.merchantId}`, `phone_match:${subject}:${request.merchantId}`, `${request.row.caseId}:${conflict.merchantId}`, `request:${subject}' OR true --`]) {
        for (const give of [true, false]) expect(await s.decideCase(admin, { caseId, revision: request.row.revision, give, reason: REASON, ...(give && caseId.startsWith("left:") && { memberId: request.employee.id }) }), caseId).toEqual({ ok: false, error: "not_found" });
        expect(await s.previewCase(admin, { caseId })).toEqual({ ok: false, error: "not_found" });
      }
      const other = await person();
      expect(await s.decideCase(admin, given(request, { memberId: other.id }))).toEqual({ ok: false, error: "invalid", fields: ["memberId"] });
      expect(await s.decideCase(admin, { ...given(request), merchantAccountId: conflict.merchantId } as never)).toMatchObject({ ok: false, error: "invalid" });
      expect(await s.decideCase(admin, { ...refused(request), credit: { registered: true, paying: false } })).toEqual({ ok: false, error: "invalid", fields: ["credit"] });
      expect(await s.decideCase(admin, { ...refused(request), reason: " " })).toEqual({ ok: false, error: "invalid", fields: ["reason"] });
      expect([await isOpen(request), await isOpen(conflict)]).toEqual([true, true]);
    });

    it("a refused decision writes no owner and no credit", async () => {
      for (const kind of KINDS) {
        const made = await make(kind);
        const before = await originOf(made.merchantId);
        expect(await s.decideCase(admin, refused(made))).toEqual({ ok: true });
        const { conflictDecidedAt: _1, conflictDecidedBy: _2, conflictDecisionReason: _3, updatedAt: _4, ...after } = await originOf(made.merchantId);
        expect(before).toMatchObject(after);
        expect(await eventsOf(made.merchantId)).toEqual([]);
        const [audit] = await d.db.select().from(d.adminAuditLog).where(eq(d.adminAuditLog.targetId, made.merchantId));
        expect(audit).toMatchObject({ actorId: admin, action: "sales_case_refused", after: { kind, memberId: made.employee.id } });
      }
    });

    it("waits for a lead somebody is giving away, without a deadlock", async () => {
      for (let i = 0; i < 8; i++) {
        const made = await make("phone_match");
        // Half of the time it is given to who has it: both then want the same two rows.
        const to = i % 2 ? made.employee : await person();
        const [lead] = await d.db.select().from(d.salesLeads).where(eq(d.salesLeads.ownerMemberId, made.employee.id));
        const [decided, moved] = await Promise.all([s.decideCase(admin, given(made)), s.assignLeads({ kind: "admin", userId: second }, { leadIds: [lead!.id], to: { memberId: to.id } })]);
        expect(moved).toMatchObject({ ok: true });
        expect(decided.ok || decided.error === "changed").toBe(true);
        expect((await originOf(made.merchantId)).ownerMemberId).toBe(decided.ok ? made.employee.id : null);
      }
    });
  });

  describe("before the button", () => {
    it("says exactly what giving would do", async () => {
      const partner = await makePartner();
      const since = await person({ joinedOn: addCalendarDays(today, 1) });
      const scenarios: [string, () => Promise<Made>][] = [
        ["a conflict", () => make("conflict", { ref: partner.code })],
        ["a partner's who paid", async () => { const made = await make("conflict", { ref: partner.code }); await pay(made.merchantId); return made; }],
        ["nobody's", () => make("request")],
        ["nobody's who paid", async () => { const made = await make("request"); await pay(made.merchantId); return made; }],
        ["a colleague's", async () => { const merchantId = await makeMerchant({ emp: (await person()).code }); const who = await person(); await ask(who, await emailOf(merchantId)); return { row: (await cases("request")).find((row) => row.merchant?.id === merchantId)!, merchantId, employee: who, receiver: who }; }],
        ["theirs already", async () => { const who = await person(); const merchantId = await makeMerchant({ emp: who.code }); await ask(who, await emailOf(merchantId)); return { row: (await cases("request")).find((row) => row.merchant?.id === merchantId)!, merchantId, employee: who, receiver: who }; }],
        ["who starts tomorrow", async () => ({ ...(await make("left")), receiver: since })],
        ["somebody who left", async () => { const made = await make("conflict"); await leave(made.employee); return made; }],
        ["from before", async () => { const made = await make("request"); await d.db.update(d.merchantAcquisitions).set({ registeredAt: "2020-01-01" }).where(eq(d.merchantAcquisitions.merchantAccountId, made.merchantId)); return made; }],
      ];
      for (const [name, scene] of scenarios) {
        const made = await scene();
        // Read again: a payment or a last day changes what was seen.
        const [row] = (await cases(made.row.kind)).filter((found) => found.caseId === made.row.caseId);
        const seen = await s.previewCase(admin, { caseId: made.row.caseId, ...(made.row.kind === "left" && { memberId: made.receiver.id }) });
        if (!seen.ok || !seen.move) throw new Error(name);
        const { move } = seen;
        for (const registered of [true, false]) {
          for (const paying of [true, false]) {
            for (const doubled of [true, false]) {
              const input = given({ ...made, row: row! }, { credit: { registered, paying }, ...(doubled && { doubleReward: { reason: "Both worked on it" } }) });
              const answer = await s.undone(d.db, (tx) => s.decideCase(admin, input, tx));
              const blocked = move.refused ?? (paying ? move.paying.refused : null) ?? (registered ? move.registered.refused : null);
              const twice = (registered && move.registered.rewardsTwice) || (paying && move.paying.rewardsTwice);
              const what = `${name}: ${registered} ${paying} ${doubled}`;
              if (blocked) expect(answer.ok, what).toBe(false);
              else if (twice && !doubled) expect(answer, what).toEqual({ ok: false, error: "partner_earns" });
              else if (move.isTheirs && !registered && !paying) expect(answer, what).toEqual({ ok: false, error: "no_change" });
              else expect(answer, what).toEqual({ ok: true });
            }
          }
        }
      }
    });

    it("tells of the partner, and needs a person for somebody who left", async () => {
      const conflict = await make("conflict");
      expect(await s.previewCase(admin, { caseId: conflict.row.caseId })).toMatchObject({ ok: true, move: { partnerEarns: true, registered: { refused: null, rewardsTwice: true }, paying: { refused: "no_payment" } } });
      const left = await make("left");
      expect(await s.previewCase(admin, { caseId: left.row.caseId })).toEqual({ ok: true, move: null });
      expect(await s.previewCase(admin, { caseId: left.row.caseId, memberId: left.receiver.id })).toMatchObject({ ok: true, move: { refused: null, registered: { refused: "credit_exists" }, partnerEarns: false } });
    });
  });

  describe("forgetting", () => {
    const row = async (who: Person) => d.db.select().from(d.salesMerchantRequests).where(eq(d.salesMerchantRequests.memberId, who.id)).orderBy(d.salesMerchantRequests.createdAt);

    it("a merchant who deletes their account is named in no request, open or decided", async () => {
      const made = await make("request");
      const [store] = await d.db.select().from(d.stores).where(eq(d.stores.sellerId, made.merchantId));
      expect(await s.decideCase(admin, refused(made))).toEqual({ ok: true });
      await ask(made.employee, `${store!.subdomain}.tallaby.com`);
      await ask(made.employee, "somebody-else@example.test");
      await d.db.transaction((tx) => s.forgetInvitedMerchant(tx, made.merchantId));
      const [decided, open, other] = await row(made.employee);
      for (const gone of [decided, open]) expect(gone).toMatchObject({ merchant: null, merchantKey: null, reason: null, answer: null, forgottenAt: expect.any(String) });
      expect(other).toMatchObject({ merchant: "somebody-else@example.test", forgottenAt: null });
      expect((await s.listMyRequests(made.employee.userId, {}))!.rows.map((mine) => mine.merchant)).toEqual(["somebody-else@example.test"]);
      const gone = `request:${open!.id}`;
      expect((await cases("request")).map((found) => found.caseId)).not.toContain(gone);
      expect(await s.decideCase(admin, { caseId: gone, revision: "x", give: false, reason: REASON })).toEqual({ ok: false, error: "changed" });
    });

    it("the daily run repeats it, and empties what was decided 90 days ago", async () => {
      const made = await make("request");
      const old = await make("request");
      await s.decideCase(admin, refused(old));
      await d.db.update(d.salesMerchantRequests).set({ decidedAt: new Date(Date.now() - 91 * 86_400_000).toISOString() }).where(eq(d.salesMerchantRequests.memberId, old.employee.id));
      const fresh = await make("request");
      await s.decideCase(admin, refused(fresh));
      await d.db.insert(d.sellerAccountDeletions).values({ sellerId: made.merchantId, email: "x@example.test", purgeAfter: new Date(Date.now() + 86_400_000).toISOString() });
      await s.emptyOldInvites();
      for (const who of [made.employee, old.employee]) expect((await row(who))[0]).toMatchObject({ merchant: null, forgottenAt: expect.any(String) });
      expect((await row(fresh.employee))[0]!.merchant).not.toBeNull();
      await d.db.delete(d.sellerAccountDeletions).where(eq(d.sellerAccountDeletions.sellerId, made.merchantId));
    });
  });

  it("only the server reads the two tables", async () => {
    for (const role of ["anon", "authenticated"]) {
      for (const table of ["sales_merchant_requests", "sales_case_decisions"]) {
        const [row] = await d.db.execute<{ may: boolean; rls: boolean }>(sql`SELECT has_table_privilege(${role}, ${`public.${table}`}, 'SELECT, INSERT, UPDATE, DELETE') AS may, (SELECT relrowsecurity FROM pg_class WHERE oid = ${`public.${table}`}::regclass) AS rls`);
        expect(row).toEqual({ may: false, rls: true });
      }
    }
  });
});
