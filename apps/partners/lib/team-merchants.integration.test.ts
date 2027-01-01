import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addCalendarDays, cairoDate } from "../../../packages/lib/src/emails/seller-insights.lib";
import { salesFixtures } from "../../../packages/lib/src/sales/testing";

/**
 * An employee's merchants against a real Postgres (F-202d): what the page and its search answer,
 * and to whom. Only the session, the Next cache and the switch are stubbed. Skipped without TEST_DATABASE_URL.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const session = vi.hoisted(() => ({ user: null as string | null }));
const open = vi.hoisted(() => ({ team: true }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session.server", () => ({ freshUserId: async () => session.user }));
vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {}, updateTag: () => {}, unstable_cache: (fn: unknown) => fn }));
vi.mock("../../../packages/lib/src/stores/platform-switches.server", async (original) => {
  const real = await original<typeof import("../../../packages/lib/src/stores/platform-switches.server")>();
  return { ...real, isSwitchOn: async (...args: Parameters<typeof real.isSwitchOn>) => (args[0] === "sales_team_open" ? open.team : real.isSwitchOn(...args)) };
});

describe.skipIf(!TEST_DATABASE_URL)("an employee's merchants (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let searchTeamMerchants: (typeof import("../actions/team-merchants"))["searchTeamMerchants"];
  let searchLeads: (typeof import("../actions/leads"))["searchLeads"];
  let merchantsView: (typeof import("./team-merchants-view.server"))["merchantsView"];
  const { makeLogin, makeEmployee, loadSignUp, makeMerchant, cleanUp } = salesFixtures(() => d);
  const printed: unknown[][] = [];

  async function person(values: Parameters<typeof makeEmployee>[0] = {}) {
    const login = await makeLogin();
    const row = await makeEmployee({ userId: login.id, linkedAt: "2026-01-01", email: login.email, ...values });
    return { id: row.id, userId: login.id, code: row.referralCode };
  }
  const PHONE = "01055512345";
  let mona: Awaited<ReturnType<typeof person>>, ali: typeof mona, manager: typeof mona, paused: typeof mona, partner: string;
  let hers: string, his: string;

  beforeAll(async () => {
    d = await import("@workspace/db");
    await loadSignUp();
    ({ searchTeamMerchants } = await import("../actions/team-merchants"));
    ({ searchLeads } = await import("../actions/leads"));
    ({ merchantsView } = await import("./team-merchants-view.server"));
    manager = await person({ role: "manager" });
    [mona, ali] = [await person({ managerId: manager.id, name: "Mona Own" }), await person({ managerId: manager.id, name: "Ali Colleague" })];
    paused = await person({ status: "paused" });
    partner = (await makeLogin()).id;
    [hers, his] = [await makeMerchant({ emp: mona.code, phone: PHONE, email: `hoda-${Date.now()}@example.test` }), await makeMerchant({ emp: ali.code, phone: "01055567890" })];
    for (const method of ["log", "info", "warn", "error", "debug"] as const) vi.spyOn(console, method).mockImplementation((...args) => void printed.push(args));
  }, 120_000);
  beforeEach(() => {
    session.user = mona.userId;
    open.team = true;
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    await cleanUp();
  }, 120_000);

  it("the page has the person's own merchants, with what opens WhatsApp and no id", async () => {
    const view = await merchantsView(mona.userId, { page: 1 });
    expect(view).toMatchObject({ total: 1, counts: { all: 1 }, page: 1, pages: 1, rows: [{ contact: { phone: expect.any(String), phoneKey: `2${PHONE}` } }] });
    expect(Object.keys(view!.rows[0]!)).not.toEqual(expect.arrayContaining(["merchantId"]));
    expect(Object.keys(view!.rows[0]!)).not.toEqual(expect.arrayContaining(["owner"]));
    for (const id of [hers, his, mona.id, ali.id]) expect(JSON.stringify(view)).not.toContain(id);
  });

  it("the search finds one's own by phone, and a colleague's not at all, also for their manager", async () => {
    expect(await searchTeamMerchants({ search: PHONE, page: 1 })).toMatchObject({ error: null, total: 1 });
    expect(await searchTeamMerchants({ search: "01055567890", page: 1 })).toEqual({ error: null, rows: [], total: 0, page: 1, pages: 1 });
    session.user = manager.userId;
    expect(await searchTeamMerchants({ search: PHONE, page: 1 })).toMatchObject({ error: null, total: 0 });
  });

  it("whatever else is sent along changes nothing about whose merchants they are", async () => {
    const more = { search: "01055567890", page: 1, scope: "team", memberId: ali.id, userId: ali.userId };
    expect(await searchTeamMerchants(more)).toMatchObject({ error: null, total: 0 });
  });

  it("refuses who has no such list: signed out, a partner, a paused person, and everybody while the team is closed", async () => {
    for (const [user, error] of [[null, "signed_out"], [partner, "team_closed"], [paused.userId, "team_paused"]] as const) {
      session.user = user;
      expect(await searchTeamMerchants({ search: PHONE, page: 1 })).toEqual({ error });
    }
    for (const user of [partner, paused.userId]) expect(await merchantsView(user, { page: 1 })).toBeNull();
    open.team = false;
    session.user = mona.userId;
    expect(await searchTeamMerchants({ search: PHONE, page: 1 })).toEqual({ error: "team_closed" });
  });

  it("with the page still open once somebody doesn't work here, a search is refused on both lists and never says that nothing was found", async () => {
    const today = cairoDate(new Date());
    const left = await person({ status: "ended", joinedOn: addCalendarDays(today, -30), endedOn: addCalendarDays(today, -1) });
    const startsLater = await person({ joinedOn: addCalendarDays(today, 3) });
    for (const [{ userId }, error] of [[left, "team_closed"], [startsLater, "not_allowed"]] as const) {
      session.user = userId;
      expect(await searchTeamMerchants({ search: "Hoda", page: 1 })).toEqual({ error });
      expect(await searchLeads({ search: "Hoda", page: 1 })).toEqual({ error });
    }
    session.user = mona.userId;
    expect(await searchLeads({ search: "Hoda", page: 1 })).toMatchObject({ error: null, total: 0 });
  });

  it("survives a search that isn't text or a page that isn't a number, and prints nothing of a merchant", async () => {
    for (const input of [{ search: null, page: 1 }, { search: { a: 1 }, page: "x" }, { search: PHONE, page: 1e99 }]) expect(await searchTeamMerchants(input as never)).toMatchObject({ error: null });
    expect(JSON.stringify(printed)).not.toContain(PHONE.slice(1));
  });
});
