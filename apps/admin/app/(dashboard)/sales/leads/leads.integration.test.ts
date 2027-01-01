import { randomInt, randomUUID } from "node:crypto";
import { inspect } from "node:util";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { inArray } from "@workspace/db";
import { salesFixtures } from "../../../../../../packages/lib/src/sales/testing";

/**
 * Admin › Sales team › Leads against a real Postgres (F-202d): what every action and page
 * answers, with and without `sales.manage`. Only the session and the Next cache are stubbed.
 * Skipped without TEST_DATABASE_URL.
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
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {}, updateTag: () => {}, unstable_cache: (fn: unknown) => fn }));

describe.skipIf(!TEST_DATABASE_URL)("Admin › Leads (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let actions: typeof import("./leads.server");
  let pages: typeof import("./_lib/leads-pages.server");
  const { makeAdmin, makeEmployee, cleanUp } = salesFixtures(() => d);
  let runner: string;
  let outsider: string;
  let member: string;
  const admins: string[] = [];
  const printed: unknown[][] = [];
  const as = (id: string, role = "admin") => Object.assign(session, { id, role });

  beforeAll(async () => {
    d = await import("@workspace/db");
    actions = await import("./leads.server");
    pages = await import("./_lib/leads-pages.server");
    runner = (await makeAdmin("sales.manage")).id;
    outsider = (await makeAdmin()).id;
    admins.push(runner, outsider);
    member = (await makeEmployee({ linkedAt: null })).id;
    for (const method of ["log", "info", "warn", "error", "debug"] as const) vi.spyOn(console, method).mockImplementation((...args) => void printed.push(args));
  }, 120_000);
  beforeEach(() => as(runner));
  afterAll(async () => {
    vi.restoreAllMocks();
    await d.db.delete(d.salesLeads).where(inArray(d.salesLeads.createdBy, admins));
    await d.db.delete(d.salesLeadImports).where(inArray(d.salesLeadImports.createdBy, admins));
    await cleanUp();
  }, 120_000);

  const contact = () => ({ phone: `010${String(randomInt(1e8)).padStart(8, "0")}`, email: `quiet-${randomUUID()}@example.test` });
  /** A lead that is in, by an import. */
  async function importOne(cells = contact()) {
    as(runner);
    const rows = [{ row: 2, cells: { businessName: "Quiet Shop", ...cells } }];
    const start = await actions.startImportAction({ fileName: "a.xlsx", rows: 1, mapping: { businessName: 0 } });
    if (!start.ok) throw new Error(inspect(start));
    const batch = await actions.importBatchAction({ importId: start.importId, batch: 0, rows });
    if (!batch.ok || batch.counts.new !== 1) throw new Error(inspect(batch));
    const [lead] = await d.db.select().from(d.salesLeads).where(d.eq(d.salesLeads.importId, start.importId));
    return { importId: start.importId, lead: lead!, rows };
  }

  /** Every action, as the page sends it. A new action needs its line here. */
  const CALLS: Record<string, (made: Awaited<ReturnType<typeof importOne>>) => Promise<{ ok: boolean }>> = {
    checkImportAction: ({ rows }) => actions.checkImportAction({ rows }),
    startImportAction: () => actions.startImportAction({ fileName: "b.csv", rows: 1, mapping: {} }),
    importBatchAction: ({ importId, rows }) => actions.importBatchAction({ importId, batch: 0, rows }),
    finishImportAction: ({ importId }) => actions.finishImportAction(importId),
    exportLeadsAction: () => actions.exportLeadsAction({ search: "Quiet" }),
    searchLeadsAction: () => actions.searchLeadsAction({ search: "Quiet", page: 1 }),
    assignLeadsAction: ({ lead }) => actions.assignLeadsAction({ leadIds: [lead.id], to: null }),
    saveLeadAction: ({ lead }) => actions.saveLeadAction({ leadId: lead.id, seenAt: lead.updatedAt, city: "Giza" }),
    setLeadStatusAction: ({ lead }) => actions.setLeadStatusAction({ leadId: lead.id, from: "new", status: "contacted" }),
  };

  it("has a line for every action", () => {
    expect(Object.keys(CALLS).sort()).toEqual(Object.keys(actions).sort());
  });

  it.each(Object.keys(CALLS))("%s works with access, and answers nothing without", async (name) => {
    const made = await importOne();
    for (const [id, role] of [[outsider, "admin"], [runner, "moderator"], [runner, "customer"]] as const) {
      as(id, role);
      expect(await CALLS[name]!(made).catch((error) => error), `${role} ${id === runner}`).toEqual({ ok: false, error: "not_allowed" });
    }
    as(runner);
    expect(await CALLS[name]!(made)).toMatchObject({ ok: true });
  });

  it("the pages answer nothing without access either", async () => {
    const { lead } = await importOne();
    const all = (id: string) => Promise.all([pages.loadLeads(id, { page: 1 }), pages.loadLead(id, lead.id), pages.loadImport(id)]);
    expect(await all(outsider)).toEqual(["no_access", "no_access", "no_access"]);
    const [list, one, imports] = await all(runner);
    expect(list).toMatchObject({ total: expect.any(Number), people: expect.arrayContaining([expect.objectContaining({ id: member })]) });
    expect(one).toMatchObject({ lead: { id: lead.id, businessName: "Quiet Shop", history: [] } });
    expect(imports).toMatchObject({ imports: expect.arrayContaining([expect.objectContaining({ fileName: "a.xlsx" })]) });
    expect(await pages.loadLead(runner, randomUUID())).toBe("not_found");
    // Neither the hash of an old address nor the key that makes an email unique.
    expect(JSON.stringify([list, one])).not.toMatch(/emailKey|emailHash|hash/i);
  });

  it("an admin who is also a manager isn't in the lists of who can get leads, and is refused", async () => {
    const login = await makeAdmin("sales.manage");
    admins.push(login.id);
    const own = await makeEmployee({ userId: login.id, linkedAt: "2026-01-01", email: login.email, role: "manager" });
    const { lead } = await importOne();
    for (const page of [await pages.loadLeads(login.id, { page: 1 }), await pages.loadLead(login.id, lead.id), await pages.loadImport(login.id)]) {
      if (typeof page === "string") throw new Error(page);
      expect([page.people, page.managers].map((list) => list.some(({ id }) => id === own.id))).toEqual([false, false]);
      expect(page.people.some(({ id }) => id === member)).toBe(true);
    }
    const others = await pages.loadImport(runner);
    expect(others).toMatchObject({ managers: expect.arrayContaining([{ id: own.id, name: own.name }]) });
    as(login.id);
    expect(await actions.assignLeadsAction({ leadIds: [lead.id], to: { teamManagerId: own.id } })).toEqual({ ok: false, error: "own_account" });
  });

  it("a search is the same list, and its words stay out of the answer", async () => {
    const cells = contact();
    await importOne(cells);
    const found = await actions.searchLeadsAction({ search: cells.phone, page: 1 });
    expect(found).toMatchObject({ ok: true, total: 1, rows: [{ phone: cells.phone }] });
    expect(await actions.searchLeadsAction({ search: cells.phone, status: "paid", page: 1 })).toMatchObject({ ok: true, total: 0, rows: [] });
  });

  it("nothing of a lead is printed", async () => {
    const cells = contact();
    const { lead } = await importOne(cells);
    await actions.saveLeadAction({ leadId: lead.id, seenAt: "old", phone: cells.phone });
    await actions.checkImportAction({ rows: "broken" as never });
    expect(inspect(printed, { depth: 20 })).not.toMatch(new RegExp(`quiet|${cells.phone.slice(1)}`, "i"));
  });
});
