import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "@workspace/db";
import { salesFixtures } from "../../../../../../packages/lib/src/sales/testing";

/**
 * Admin › Sales team › Conflicts against a real Postgres (F-202d): what the page, both actions
 * and To do answer, with and without `sales.manage`. Only the session and the Next cache are
 * stubbed. Skipped without TEST_DATABASE_URL.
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

describe.skipIf(!TEST_DATABASE_URL)("Admin › Conflicts (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let actions: typeof import("./conflicts.server");
  let pages: typeof import("./_lib/conflicts-pages.server");
  let todo: typeof import("../../todo/todo.server");
  const { makeAdmin, makeEmployee, loadSignUp, makeMerchant, cleanUp } = salesFixtures(() => d);
  let runner: string;
  let outsider: string;
  const as = (id: string, role = "admin") => Object.assign(session, { id, role });

  beforeAll(async () => {
    d = await import("@workspace/db");
    await loadSignUp();
    actions = await import("./conflicts.server");
    pages = await import("./_lib/conflicts-pages.server");
    todo = await import("../../todo/todo.server");
    runner = (await makeAdmin("sales.manage")).id;
    outsider = (await makeAdmin()).id;
  }, 120_000);
  beforeEach(() => as(runner));
  afterAll(async () => cleanUp(), 120_000);

  /** The open case of a merchant whose employee left. */
  async function leftCase() {
    const leaver = await makeEmployee({ linkedAt: null });
    const merchantId = await makeMerchant({ emp: leaver.referralCode });
    await d.db.update(d.salesMembers).set({ status: "ended", endedOn: "2026-12-31" }).where(eq(d.salesMembers.id, leaver.id));
    for (let page = 1; ; page++) {
      const shown = await pages.loadConflicts(runner, { kind: "left", page });
      if (typeof shown === "string") throw new Error(shown);
      const row = shown.rows.find(({ merchant }) => merchant?.id === merchantId);
      if (row) return { row, merchantId, people: shown.people };
      if (page >= shown.pages) throw new Error("no case");
    }
  }

  it("shows, previews and decides for an admin of the sales team", async () => {
    const receiver = await makeEmployee({ linkedAt: null });
    const { row, merchantId, people } = await leftCase();
    expect(people).toContainEqual({ id: receiver.id, name: "Mona Ali" });
    expect(Object.keys(people[0]!)).toEqual(["id", "name"]);
    expect(await actions.previewCaseAction({ caseId: row.caseId, memberId: receiver.id })).toMatchObject({ ok: true, move: { refused: null } });
    const decision = { caseId: row.caseId, revision: row.revision, give: true, memberId: receiver.id, reason: "They look after the area" };
    expect(await actions.decideCaseAction(decision)).toEqual({ ok: true });
    expect(await actions.decideCaseAction(decision)).toEqual({ ok: false, error: "case_decided" });
    const [origin] = await d.db.select().from(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, merchantId));
    expect(origin!.ownerMemberId).toBe(receiver.id);
  });

  it("offers and gives nobody of a team the admin manages", async () => {
    const manager = await makeEmployee({ linkedAt: "2026-01-01", role: "manager", userId: runner });
    const mate = await makeEmployee({ linkedAt: null, managerId: manager.id });
    const { row, people } = await leftCase();
    for (const { id } of [manager, mate]) expect(people.map((person) => person.id)).not.toContain(id);
    expect(await actions.previewCaseAction({ caseId: row.caseId, memberId: mate.id })).toMatchObject({ ok: true, move: { refused: "own_team" } });
    expect(await actions.decideCaseAction({ caseId: row.caseId, revision: row.revision, give: true, memberId: mate.id, reason: "They look after the area" })).toEqual({ ok: false, error: "own_team" });
    await d.db.update(d.salesMembers).set({ userId: null, linkedAt: null }).where(eq(d.salesMembers.id, manager.id));
  });

  it("answers nobody else, and shows them no count in To do", async () => {
    const { row } = await leftCase();
    expect((await todo.getTodoCounts()).sales_case).toBeGreaterThan(0);
    for (const [id, role] of [[outsider, "admin"], [runner, "support"], [runner, "customer"], [randomUUID(), "admin"]] as const) {
      as(id, role);
      expect(await actions.previewCaseAction({ caseId: row.caseId })).toEqual({ ok: false, error: "not_allowed" });
      expect(await actions.decideCaseAction({ caseId: row.caseId, revision: row.revision, give: false, reason: "No reason" })).toEqual({ ok: false, error: "not_allowed" });
    }
    expect(await pages.loadConflicts(outsider, { page: 1 })).toBe("no_access");
    as(outsider);
    expect(await todo.getTodoCounts()).not.toHaveProperty("sales_case");
  });
});
