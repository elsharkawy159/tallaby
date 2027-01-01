import { randomInt, randomUUID } from "node:crypto";
import { inspect } from "node:util";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { salesFixtures } from "../testing";
import { hashOf } from "../token.server";
import { batchesOf, type ImportRow, type RowResult } from "./import.lib";
import type { LeadViewer } from "./leads.lib";

/** Importing and exporting leads (F-202d), with real rows. Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

vi.mock("../../stores/platform-switches.server", async (original) => ({ ...(await original<object>()), isSwitchOn: async () => true }));
/** The codes of the database errors that reached our code: with a unique violation Postgres logs the phone or email itself. */
const errors = vi.hoisted(() => [] as (string | undefined)[]);
vi.mock("../../partners/partners.server", async (original) => {
  const real = await original<typeof import("../../partners/partners.server")>();
  return { ...real, pgCode: (error: unknown) => (errors.push(real.pgCode(error)), real.pgCode(error)) };
});

describe.skipIf(!TEST_DATABASE_URL)("importing leads (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let s: typeof import("../server");
  const { makeLogin, makeAdmin, makeEmployee, makeMerchant, cleanUp } = salesFixtures(() => d);
  const printed: unknown[][] = [];
  const admins: string[] = [];
  let admin: string;
  let other: string;
  let outsider: string;
  let viewer: LeadViewer;

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    s = await import("../server");
    await import("../../sellers/ensure-seller-account");
    admin = (await makeAdmin("sales.manage")).id;
    other = (await makeAdmin("sales.compensation")).id;
    outsider = (await makeAdmin()).id;
    admins.push(admin, other, outsider);
    viewer = { kind: "admin", userId: admin };
    for (const method of ["log", "info", "warn", "error", "debug"] as const) vi.spyOn(console, method).mockImplementation((...args) => void printed.push(args));
  }, 120_000);
  afterAll(async () => {
    vi.restoreAllMocks();
    await d.db.delete(d.salesLeads).where(inArray(d.salesLeads.createdBy, admins));
    await d.db.delete(d.salesLeadImports).where(inArray(d.salesLeadImports.createdBy, admins));
    await cleanUp();
  }, 120_000);

  const phone = () => `010${String(randomInt(1e8)).padStart(8, "0")}`;
  const email = () => `lead-${randomUUID()}@example.test`;
  const rowsOf = (...cells: ImportRow["cells"][]): ImportRow[] => cells.map((cell, index) => ({ row: index + 2, cells: { businessName: "Hoda Shop", ...cell } }));
  const many = (count: number) => rowsOf(...Array.from({ length: count }, () => ({ email: email() })));
  const ok = <T extends { ok: boolean }>(answer: T) => {
    if (!answer.ok) throw new Error(inspect(answer));
    return answer as Extract<T, { ok: true }>;
  };
  const start = async (rows: number, who = admin) => ok(await s.startImport(who, { fileName: "shops.xlsx", rows, mapping: { businessName: 0, phone: 1 } })).importId;
  const send = (importId: string, rows: ImportRow[], more: object = {}, who = admin) => s.importBatch(who, { importId, batch: 0, rows, ...more });
  /** A whole file as the page sends it. */
  async function importAll(rows: ImportRow[], more: object = {}, who = admin): Promise<{ importId: string; results: RowResult[] }> {
    const importId = await start(rows.length, who);
    const results: RowResult[] = [];
    for (const [batch, part] of batchesOf(rows).entries()) results.push(...ok(await s.importBatch(who, { importId, batch, rows: part, ...more })).results);
    return { importId, results };
  }
  const leadsOf = (importId: string) => d.db.select().from(d.salesLeads).where(eq(d.salesLeads.importId, importId));
  const outcomes = (results: RowResult[]) => results.map((row) => row.result);
  async function person(values: Parameters<typeof makeEmployee>[0] = {}) {
    const login = await makeLogin();
    return makeEmployee({ userId: login.id, linkedAt: "2026-01-01", email: login.email, ...values });
  }
  const audits = (who: string) => d.db.select().from(d.adminAuditLog).where(eq(d.adminAuditLog.actorId, who)).orderBy(desc(d.adminAuditLog.createdAt));

  describe("the check", () => {
    it("says what each row is, and saves nothing", async () => {
      const [known, taken, theirs, shopPhone, changed] = [phone(), email(), email(), phone(), email()];
      ok(await s.createLead(viewer, { businessName: "Known", phone: known, email: taken }));
      await makeMerchant({ email: theirs, phone: shopPhone });
      const moved = await makeMerchant();
      await d.db.update(d.sellers).set({ signupOrigin: { emailHash: hashOf(changed) } as never }).where(eq(d.sellers.id, moved));
      const [fresh, twice] = [phone(), email()];
      const rows = rowsOf({ phone: fresh, email: twice }, { phone: `+2${fresh}` }, { phone: phone(), email: twice.toUpperCase() }, { phone: `0020${known.slice(1)}` }, { email: taken }, { email: theirs }, { phone: shopPhone }, { email: changed }, { phone: "1.01E+09" }, { email: email(), industry: "guns" });
      const before = await d.db.$count(d.salesLeads);
      const { results } = ok(await s.checkImport(admin, { rows }));
      expect(results).toEqual([
        { row: 2, result: "new" },
        { row: 3, result: "duplicate_in_file", sameAs: 2 },
        { row: 4, result: "duplicate_in_file", sameAs: 2 },
        { row: 5, result: "is_lead" },
        { row: 6, result: "is_lead" },
        { row: 7, result: "is_merchant" },
        { row: 8, result: "new", phoneOfMerchant: true },
        { row: 9, result: "is_merchant" },
        { row: 10, result: "wrong", wrong: [{ field: "phone", reason: "unreadable" }] },
        { row: 11, result: "new", left: ["industry"] },
      ]);
      expect(await d.db.$count(d.salesLeads)).toBe(before);
      // And the import does what the check said.
      const { importId, results: done } = await importAll(rows);
      expect(done).toEqual(results);
      expect(await leadsOf(importId)).toHaveLength(3);
    });

    it("a closed lead doesn't stand in the way", async () => {
      const own = phone();
      const { leadId } = ok(await s.createLead(viewer, { businessName: "Gone", phone: own }));
      ok(await s.setLeadStatus(viewer, { leadId, status: "not_interested" }));
      expect(outcomes(ok(await s.checkImport(admin, { rows: rowsOf({ phone: own }) })).results)).toEqual(["new"]);
    });

    it("reads phones without a code as the file's country, and checks that itself", async () => {
      const local = `05${String(randomInt(1e8)).padStart(8, "0")}`;
      const { importId } = await importAll(rowsOf({ phone: local }), { country: "966" });
      expect((await leadsOf(importId))[0]).toMatchObject({ phone: `+966${local.slice(1)}`, phoneKey: `966${local.slice(1)}` });
      expect(await s.checkImport(admin, { rows: rowsOf({ phone: local }), country: "7" as never })).toMatchObject({ ok: false, error: "invalid" });
    });
  });

  describe("a batch", () => {
    it("keeps everything of a row, and the lead counts as imported", async () => {
      const [own, address] = [phone(), email()];
      const { importId } = await importAll(rowsOf({ contactName: "هدى علي", phone: own.slice(1), email: address, industry: "ملابس", city: "Giza", website: "shop.test", socialLinks: "instagram.com/h facebook.com/h", source: "Expo", score: "90", note: "Calls\nback" }));
      const [lead] = await leadsOf(importId);
      expect(lead).toMatchObject({
        businessName: "Hoda Shop", contactName: "هدى علي", phone: own, phoneKey: `2${own}`, email: address, emailKey: address, industry: "fashion", city: "Giza", website: "https://shop.test/", socialLinks: "https://instagram.com/h\nhttps://facebook.com/h",
        source: "Expo", score: 90, note: "Calls\nback", nextFollowUp: null, status: "new", ownerMemberId: null, teamManagerId: null, createdBy: admin, importId, searchWords: "hoda shop هدي علي",
      });
    });

    it("sent twice, also at once, is saved once and answered the same", async () => {
      const shared = phone();
      const rows = rowsOf({ phone: shared }, { phone: shared }, { phone: "16789" }, { email: email(), score: "x" });
      const importId = await start(rows.length);
      const first = ok(await send(importId, rows));
      const again = await Promise.all([send(importId, rows), send(importId, rows)]);
      expect(outcomes(first.results)).toEqual(["new", "duplicate_in_file", "wrong", "new"]);
      for (const answer of again) {
        expect(outcomes(ok(answer).results)).toEqual(outcomes(first.results));
        expect(ok(answer).results[2]).toEqual(first.results[2]);
        expect(ok(answer).counts).toEqual(first.counts);
      }
      expect(await leadsOf(importId)).toHaveLength(2);
      expect(first.counts).toEqual({ new: 2, duplicate_in_file: 1, is_lead: 0, is_merchant: 0, wrong: 1, phoneOfMerchant: 0 });
      // Another content under the same number is a mistake, not an answer.
      expect(await send(importId, rowsOf({ email: email() }))).toEqual({ ok: false, error: "invalid", fields: ["batch"] });
    });

    it("finds a duplicate of an earlier batch of the same file", async () => {
      const shared = phone();
      const importId = await start(2);
      ok(await send(importId, rowsOf({ phone: shared })));
      expect(outcomes(ok(await send(importId, rowsOf({ phone: `+2${shared}` }), { batch: 1 })).results)).toEqual(["duplicate_in_file"]);
      expect(ok(await s.finishImport(admin, importId)).counts).toMatchObject({ new: 1, duplicate_in_file: 1 });
    });

    it("is never more than 200 rows, nor a file more than it said or 5,000", async () => {
      const importId = await start(200);
      expect(await send(importId, many(201))).toMatchObject({ ok: false, error: "invalid" });
      ok(await send(importId, many(150)));
      expect(await send(importId, many(51), { batch: 1 })).toEqual({ ok: false, error: "invalid", fields: ["rows"] });
      expect(await s.startImport(admin, { fileName: "a.csv", rows: 5001, mapping: {} })).toEqual({ ok: false, error: "invalid", fields: ["rows"] });
      expect(await s.startImport(admin, { fileName: " ", rows: 1, mapping: {} })).toEqual({ ok: false, error: "invalid", fields: ["fileName"] });
      expect(await leadsOf(importId)).toHaveLength(150);
    });

    it("needs a handful of queries, and no more for 200 rows than for two", async () => {
      const merchants = await Promise.all([makeMerchant(), makeMerchant()]);
      expect(merchants).toHaveLength(2);
      const people = await Promise.all([person(), person(), person()]);
      const assignTo = { evenly: people.map(({ id }) => id) };
      const count = async (rows: ImportRow[]) => {
        const importId = await start(rows.length);
        let queries = 0;
        const logger = { logQuery: () => void queries++ };
        const q = (await import("drizzle-orm/postgres-js")).drizzle((d.db as unknown as { $client: never }).$client, { logger });
        ok(await s.importBatch(admin, { importId, batch: 0, rows, assignTo }, q as never));
        return queries;
      };
      const [few, all] = [await count(many(2)), await count(many(200))];
      expect(all).toBe(few);
      expect(all).toBeLessThanOrEqual(13);
    });
  });

  it("the same file sent again adds nothing", async () => {
    const rows = many(30);
    await importAll(rows);
    const { importId, results } = await importAll(rows);
    expect(new Set(outcomes(results))).toEqual(new Set(["is_lead"]));
    expect(await leadsOf(importId)).toEqual([]);
  });

  it("two admins import overlapping files at once: no duplicate, no failed batch, and both counts are right", async () => {
    const shared = Array.from({ length: 300 }, () => ({ phone: phone(), email: email() }));
    const mine = rowsOf(...shared, ...Array.from({ length: 100 }, () => ({ email: email() })));
    // The same shops the other way round, with the phone of one and the email of the next.
    const theirs = rowsOf(...shared.map((cells, index) => ({ phone: cells.phone, email: shared[(index + 1) % shared.length]!.email })).reverse(), ...Array.from({ length: 100 }, () => ({ email: email() })));
    errors.length = 0;
    const [a, b] = await Promise.all([importAll(mine), importAll(theirs, {}, other)]);
    const [inA, inB] = [await leadsOf(a.importId), await leadsOf(b.importId)];
    expect([outcomes(a.results).filter((result) => result === "new").length, outcomes(b.results).filter((result) => result === "new").length]).toEqual([inA.length, inB.length]);
    const all = [...inA, ...inB];
    for (const key of ["phoneKey", "emailKey"] as const) {
      const keys = all.map((lead) => lead[key]).filter(Boolean);
      expect(new Set(keys).size).toBe(keys.length);
    }
    expect(ok(await s.finishImport(admin, a.importId)).counts.new).toBe(inA.length);
    expect(ok(await s.finishImport(other, b.importId)).counts.new).toBe(inB.length);
    expect(errors, "nothing reached the database's log").toEqual([]);
  });

  it("an import while somebody types one of its leads", async () => {
    const shared = Array.from({ length: 20 }, () => phone());
    const typed = Promise.all(shared.map((own) => s.createLead(viewer, { businessName: "Typed", phone: own })));
    const [{ importId, results }, hand] = [await importAll(rowsOf(...shared.map((own) => ({ phone: own })))), await typed];
    const byHand = hand.filter((answer) => answer.ok).length;
    expect(outcomes(results).filter((result) => result === "new")).toHaveLength(20 - byHand);
    expect(await leadsOf(importId)).toHaveLength(20 - byHand);
  });

  describe("who gets them", () => {
    it("nobody, one person, a team, or evenly, with a row of history each", async () => {
      const manager = await person({ role: "manager" });
      const people = [await person({ managerId: manager.id }), await person(), await person()];
      const one = await importAll(many(3), { assignTo: { memberId: people[0]!.id } });
      expect((await leadsOf(one.importId)).map((lead) => lead.ownerMemberId)).toEqual(Array(3).fill(people[0]!.id));
      const team = await importAll(many(2), { assignTo: { teamManagerId: manager.id } });
      expect((await leadsOf(team.importId)).map((lead) => [lead.ownerMemberId, lead.teamManagerId])).toEqual(Array(2).fill([null, manager.id]));
      // 401 leads in three batches, among three.
      const even = await importAll(many(401), { assignTo: { evenly: people.map(({ id }) => id) } });
      const leads = await leadsOf(even.importId);
      const sizes = people.map(({ id }) => leads.filter((lead) => lead.ownerMemberId === id).length).sort();
      expect(sizes).toEqual([133, 134, 134]);
      const history = await d.db.select().from(d.salesLeadActivities).where(inArray(d.salesLeadActivities.leadId, leads.map(({ id }) => id)));
      expect(history).toHaveLength(401);
      for (const row of history) expect(row).toMatchObject({ kind: "assignment", fromValue: null, toValue: `member:${leads.find(({ id }) => id === row.leadId)!.ownerMemberId}`, actorKind: "admin", actorId: admin });
    });

    it("somebody who can't get leads any more stops the batch, by name, and nothing of it is in", async () => {
      const [fine, paused] = [await person(), await person({ status: "paused" })];
      const importId = await start(2);
      const rows = many(2);
      expect(await send(importId, rows, { assignTo: { evenly: [fine.id, paused.id] } })).toEqual({ ok: false, error: "assignee_invalid", assigneeIds: [paused.id] });
      expect(await send(importId, rows, { assignTo: { memberId: paused.id } })).toEqual({ ok: false, error: "assignee_invalid" });
      expect(await leadsOf(importId)).toEqual([]);
      // The same batch again, with somebody else.
      expect(ok(await send(importId, rows, { assignTo: { memberId: fine.id } })).counts.new).toBe(2);
    });

    it("never the admin themself, nor a team they manage: in an import and afterwards (ruling L-22)", async () => {
      const login = await makeAdmin("sales.manage");
      admins.push(login.id);
      const own = await makeEmployee({ userId: login.id, linkedAt: "2026-01-01", email: login.email, role: "manager" });
      const colleague = await person();
      const refused = { ok: false, error: "own_account" };
      const forms = [{ memberId: own.id }, { memberId: own.id.toUpperCase() }, { evenly: [colleague.id, own.id] }, { teamManagerId: own.id }];
      const rows = many(2);
      const importId = await start(2, login.id);
      for (const assignTo of forms) expect(await send(importId, rows, { assignTo }, login.id), JSON.stringify(assignTo)).toEqual(refused);
      expect(await leadsOf(importId)).toEqual([]);
      ok(await send(importId, rows, { assignTo: { memberId: colleague.id } }, login.id));
      const me = { kind: "admin", userId: login.id } as const;
      const leadIds = (await leadsOf(importId)).map(({ id }) => id);
      for (const to of forms) expect(await s.assignLeads(me, { leadIds, to }), JSON.stringify(to)).toEqual(refused);
      expect((await leadsOf(importId)).map((lead) => lead.ownerMemberId)).toEqual([colleague.id, colleague.id]);

      // Another admin can, and who has leads can give them away.
      for (const to of [{ memberId: own.id }, { teamManagerId: own.id }]) {
        expect(ok(await s.assignLeads(viewer, { leadIds, to })).moved).toBe(2);
        expect(ok(await s.assignLeads(me, { leadIds, to: null })).moved).toBe(2);
      }
      ok(await s.assignLeads(viewer, { leadIds, to: { teamManagerId: own.id } }));
      // In the partners app the same person is a manager, and gives out their team's leads, also to themself.
      expect(ok(await s.assignLeads({ kind: "member", userId: login.id }, { leadIds, to: { memberId: own.id } })).moved).toBe(2);
    });

    it("nor a record that waits for the admin's email", async () => {
      const login = await makeAdmin("sales.manage");
      admins.push(login.id);
      const waiting = await makeEmployee({ userId: null, linkedAt: null, email: login.email.toUpperCase() });
      const { importId } = await importAll(many(1), {}, login.id);
      const leadIds = (await leadsOf(importId)).map(({ id }) => id);
      expect(await s.assignLeads({ kind: "admin", userId: login.id }, { leadIds, to: { memberId: waiting.id } })).toEqual({ ok: false, error: "own_account" });
    });
  });

  describe("an import that stops half-way", () => {
    it("keeps what is in, and says it isn't finished", async () => {
      const importId = await start(300);
      ok(await send(importId, many(200)));
      expect(await s.finishImport(admin, importId)).toEqual({ ok: false, error: "invalid", fields: ["rows"] });
      const seen = ok(await s.listImports(admin)).imports.find(({ id }) => id === importId);
      expect(seen).toMatchObject({ fileName: "shops.xlsx", rows: 300, finishedAt: null, counts: { new: 200 } });
      ok(await send(importId, many(100), { batch: 1 }));
      expect(ok(await s.finishImport(admin, importId)).counts.new).toBe(300);
      expect(ok(await s.finishImport(admin, importId)).counts.new, "asked twice").toBe(300);
      expect(ok(await s.listImports(admin)).imports.find(({ id }) => id === importId)!.finishedAt).not.toBeNull();
      expect((await audits(admin)).filter((row) => row.targetId === importId).map((row) => row.action).sort()).toEqual(["sales_leads_import_started", "sales_leads_imported"]);
      expect(await send(importId, many(1), { batch: 2 })).toMatchObject({ ok: false, error: "invalid" });
    });
    it("isn't listed before something of it was sent", async () => {
      const importId = await start(1);
      const listed = async () => ok(await s.listImports(admin)).imports.some(({ id }) => id === importId);
      expect(await listed()).toBe(false);
      ok(await send(importId, many(1)));
      expect(await listed()).toBe(true);
    });
    it("is continued only by who started it", async () => {
      const importId = await start(1);
      expect(await send(importId, many(1), {}, other)).toEqual({ ok: false, error: "not_found" });
      expect(await s.finishImport(other, importId)).toEqual({ ok: false, error: "not_found" });
      expect(await send(randomUUID(), many(1))).toEqual({ ok: false, error: "not_found" });
    });
  });

  describe("assignLeads, evenly", () => {
    it("differs by at most one, and keeps a lead with who has it", async () => {
      const people = [await person(), await person(), await person()];
      const { importId } = await importAll(many(10));
      const ids = (await leadsOf(importId)).map(({ id }) => id);
      ok(await s.assignLeads(viewer, { leadIds: ids.slice(0, 2), to: { memberId: people[1]!.id } }));
      expect(ok(await s.assignLeads(viewer, { leadIds: ids, to: { evenly: people.map(({ id }) => id) } }))).toMatchObject({ moved: 8, skipped: 2 });
      const leads = await leadsOf(importId);
      expect(people.map(({ id }) => leads.filter((lead) => lead.ownerMemberId === id).length).sort()).toEqual([3, 3, 4]);
      for (const id of ids.slice(0, 2)) expect(leads.find((lead) => lead.id === id)!.ownerMemberId).toBe(people[1]!.id);
    });
    it("a lead whose merchant deleted their account is given to nobody, and doesn't make the shares uneven", async () => {
      const people = [await person(), await person()];
      const { importId } = await importAll(many(3));
      const ids = (await leadsOf(importId)).map(({ id }) => id);
      await d.db.update(d.salesLeads).set({ businessName: null, contactName: null, phone: null, phoneKey: null, email: null, emailKey: null, searchWords: "", forgottenAt: sql`now()` }).where(eq(d.salesLeads.id, ids[0]!));
      expect(ok(await s.assignLeads(viewer, { leadIds: ids, to: { evenly: people.map(({ id }) => id) } }))).toMatchObject({ moved: 2, skipped: 1 });
      const leads = await leadsOf(importId);
      expect(leads.find((lead) => lead.id === ids[0])!.ownerMemberId).toBeNull();
      expect(people.map(({ id }) => leads.filter((lead) => lead.ownerMemberId === id).length)).toEqual([1, 1]);
    });
    it("says who can't get leads, and a manager shares only in their own team", async () => {
      const managerLogin = await makeLogin();
      const manager = await makeEmployee({ userId: managerLogin.id, linkedAt: "2026-01-01", email: managerLogin.email, role: "manager" });
      const [mona, stranger, paused] = [await person({ managerId: manager.id }), await person(), await person({ status: "paused" })];
      const { importId } = await importAll(many(2), { assignTo: { teamManagerId: manager.id } });
      const leadIds = (await leadsOf(importId)).map(({ id }) => id);
      const lead = { kind: "member", userId: managerLogin.id } as const;
      expect(await s.assignLeads(lead, { leadIds, to: { evenly: [mona.id, stranger.id] } })).toEqual({ ok: false, error: "assignee_invalid", assigneeIds: [stranger.id] });
      expect(await s.assignLeads(viewer, { leadIds, to: { evenly: [mona.id, paused.id] } })).toEqual({ ok: false, error: "assignee_invalid", assigneeIds: [paused.id] });
      expect(await s.assignLeads(lead, { leadIds, to: { evenly: [mona.id, manager.id] } })).toEqual({ ok: true, moved: 2, skipped: 0 });
      expect(await s.assignLeads(viewer, { leadIds, to: { evenly: [] } })).toMatchObject({ ok: false, error: "invalid" });
    });
  });

  describe("the export", () => {
    it("has every lead of the filter, and is recorded without the contacts or the search", async () => {
      const [own, address] = [phone(), email()];
      const mona = await person();
      await importAll(rowsOf({ businessName: "=Zahra", phone: own, email: address, city: "Zagazig" }, { email: email(), city: "Zagazig" }), { assignTo: { memberId: mona.id } });
      const { rows } = ok(await s.exportLeads(admin, { search: "Zahra", city: "zagazig" }));
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ businessName: "=Zahra", phone: own, email: address, owner: mona.name, team: null, status: "new", socialLinks: [] });
      const [audit] = await audits(admin);
      expect(audit).toMatchObject({ action: "sales_leads_exported", targetType: "sales_leads", after: { leads: 1, filter: { city: "zagazig" }, searched: true } });
      expect(JSON.stringify(audit)).not.toMatch(new RegExp(`Zahra|${own}|${address}`, "i"));
      expect(ok(await s.exportLeads(admin, { city: "Zagazig" })).rows).toHaveLength(2);
      expect(await s.exportLeads(admin, { status: "nonsense" as never })).toMatchObject({ ok: false, error: "invalid" });
    });
    it("leaves out a lead that was forgotten", async () => {
      const { importId } = await importAll(rowsOf({ email: email(), city: "Forgotten" }));
      await d.db.execute(sql`UPDATE sales_leads SET business_name = NULL, email = NULL, email_key = NULL, forgotten_at = now() WHERE import_id = ${importId}`);
      expect(ok(await s.exportLeads(admin, { city: "Forgotten" })).rows).toEqual([]);
    });
  });

  it("an admin without sales.manage gets nothing, and an employee isn't an admin", async () => {
    const employee = await person();
    const importId = await start(1);
    for (const who of [outsider, employee.userId!, randomUUID(), "no-id"]) {
      expect(await s.checkImport(who, { rows: many(1) })).toEqual({ ok: false, error: "not_allowed" });
      expect(await s.startImport(who, { fileName: "a.csv", rows: 1, mapping: {} })).toEqual({ ok: false, error: "not_allowed" });
      expect(await send(importId, many(1), {}, who)).toEqual({ ok: false, error: "not_allowed" });
      expect(await s.finishImport(who, importId)).toEqual({ ok: false, error: "not_allowed" });
      expect(await s.listImports(who)).toEqual({ ok: false, error: "not_allowed" });
      expect(await s.exportLeads(who, {})).toEqual({ ok: false, error: "not_allowed" });
    }
    expect(await leadsOf(importId)).toEqual([]);
  });

  it("no contact is in an error, the log, the audit or what an import keeps", async () => {
    const [own, address] = [phone(), email()];
    const { importId } = await importAll(rowsOf({ businessName: "Quiet Name", phone: own, email: address }, { phone: "0555-quiet" }));
    ok(await s.finishImport(admin, importId));
    const broken = d.db.transaction(async (tx) => {
      await tx.execute(sql`ALTER TABLE sales_leads ADD CONSTRAINT never CHECK (business_name <> 'Quiet Name') NOT VALID`);
      const next = ok(await s.startImport(admin, { fileName: "b.csv", rows: 1, mapping: {} }, tx)).importId;
      await s.importBatch(admin, { importId: next, batch: 0, rows: rowsOf({ businessName: "Quiet Name", phone: phone(), email: address.replace("lead", "other") }) }, tx);
    });
    const error = await broken.then(() => null, (thrown) => thrown);
    expect(error).not.toBeNull();
    const [kept] = await d.db.select().from(d.salesLeadImports).where(eq(d.salesLeadImports.id, importId));
    for (const text of [inspect(error, { depth: 20, showHidden: true }), inspect(printed, { depth: 20 }), JSON.stringify(await audits(admin)), JSON.stringify(kept)]) expect(text).not.toMatch(new RegExp(`Quiet Name|quiet|${own.slice(1)}|${address.split("@")[0]}`, "i"));
  });
});
