import { createTranslator } from "next-intl";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addCalendarDays, cairoDate } from "../../../packages/lib/src/emails/seller-insights.lib";
import { salesFixtures } from "../../../packages/lib/src/sales/testing";
import ar from "../messages/ar.json";
import en from "../messages/en.json";

/**
 * An employee's months and their file against a real Postgres (F-202d): whose numbers they are,
 * and who gets none. Only the session, the words and the switch are stubbed. Skipped without TEST_DATABASE_URL.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const session = vi.hoisted(() => ({ user: null as string | null, down: false }));
const open = vi.hoisted(() => ({ team: true }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session.server", () => ({
  freshUserId: async () => {
    if (session.down) throw new Error("unreachable");
    return session.user;
  },
}));
vi.mock("next-intl/server", () => ({ getTranslations: async ({ locale, namespace }: { locale: string; namespace: never }) => createTranslator({ locale, messages: (locale === "ar" ? ar : en) as never, namespace }) }));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn, revalidateTag: () => {}, updateTag: () => {} }));
vi.mock("../../../packages/lib/src/stores/platform-switches.server", async (original) => {
  const real = await original<typeof import("../../../packages/lib/src/stores/platform-switches.server")>();
  return { ...real, isSwitchOn: async (...args: Parameters<typeof real.isSwitchOn>) => (args[0] === "sales_team_open" ? open.team : real.isSwitchOn(...args)) };
});

describe.skipIf(!TEST_DATABASE_URL)("an employee's performance (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let GET: (typeof import("../app/[locale]/(team)/team/performance/export/route"))["GET"];
  let performanceView: (typeof import("./performance-view.server"))["performanceView"];
  let PART_TIME_RULES: (typeof import("@workspace/lib/sales"))["PART_TIME_RULES"];
  const { makeLogin, makeEmployee, cleanUp } = salesFixtures(() => d);
  const today = cairoDate(new Date());
  const month = today.slice(0, 7);
  const thisYear = Number(today.slice(0, 4));
  const lastYear = thisYear - 1;

  async function person(values: Parameters<typeof makeEmployee>[0] = {}) {
    const login = await makeLogin();
    const row = await makeEmployee({ userId: login.id, linkedAt: "2026-01-01", email: login.email, joinedOn: `${lastYear}-11-01`, ...values });
    return { id: row.id, userId: login.id, code: row.referralCode };
  }
  const credit = (memberId: string, kind: "registered" | "paying", of: string, state: "approved" | "pending" = "approved") =>
    d.db.insert(d.salesCredits).values({ memberId, merchantAccountId: crypto.randomUUID(), kind, state, month: of, eventAt: `${of}-02T10:00:00Z`, approvedAt: state === "approved" ? `${of}-20T10:00:00Z` : null });
  const ask = (query = "", locale = "en") => GET(new NextRequest(`http://partners.test/team/performance/export${query}`), { params: Promise.resolve({ locale }) });

  let mona: Awaited<ReturnType<typeof person>>, ali: typeof mona, manager: typeof mona, paused: typeof mona, partner: string;
  beforeAll(async () => {
    d = await import("@workspace/db");
    ({ GET } = await import("../app/[locale]/(team)/team/performance/export/route"));
    ({ performanceView } = await import("./performance-view.server"));
    ({ PART_TIME_RULES } = await import("@workspace/lib/sales"));
    manager = await person({ role: "manager" });
    [mona, ali] = [await person({ managerId: manager.id, name: '=HYPERLINK("http://evil.test","منى")' }), await person({ managerId: manager.id, name: "Ali Colleague" })];
    paused = await person({ status: "paused" });
    partner = (await makeLogin()).id;
    for (const { id } of [mona, ali, paused]) await d.db.insert(d.salesPlanVersions).values({ memberId: id, effectiveMonth: `${lastYear}-11`, rules: PART_TIME_RULES });
    for (let n = 0; n < 3; n++) await credit(mona.id, "registered", `${lastYear}-12`);
    await credit(mona.id, "paying", `${lastYear}-12`, "pending");
    for (let n = 0; n < 7; n++) await credit(ali.id, "paying", `${lastYear}-12`);
    await credit(paused.id, "paying", `${lastYear}-12`);
  }, 120_000);
  beforeEach(() => {
    Object.assign(session, { user: mona.userId, down: false });
    open.team = true;
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    await d.db.delete(d.salesCredits).where(d.inArray(d.salesCredits.memberId, [mona.id, ali.id, paused.id]));
    await cleanUp();
  }, 120_000);

  it("is a file of one year that Excel reads in Arabic, safe against formulas, kept nowhere", async () => {
    const answer = await ask(`?year=${lastYear}`, "ar");
    expect(answer.status).toBe(200);
    expect(Object.fromEntries(answer.headers)).toMatchObject({ "cache-control": "private, no-store", "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="performance-${lastYear}.csv"` });
    const bytes = new Uint8Array(await answer.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const lines = new TextDecoder().decode(bytes).trimEnd().split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("الموظف,الشهر,الحالة,التسجيلات,هدف التسجيلات");
    // 3 registrations that the one payment doesn't open, and 1 of 20 payments: 52.50, still waiting.
    expect(lines[1]).toBe(`"'=HYPERLINK(""http://evil.test"",""منى"")",${lastYear}-12,لم يُغلق بعد,3,50,1,20,0.00,52.50,0.00,0.00,52.50`);
  });

  it("leaves the bonus of a count without a target empty, and not 0", async () => {
    const someone = await person();
    const [registered, paying] = PART_TIME_RULES.kpis;
    await d.db.insert(d.salesPlanVersions).values({ memberId: someone.id, effectiveMonth: `${lastYear}-11`, rules: { ...PART_TIME_RULES, kpis: [{ ...registered!, target: 0, unlock: undefined }, paying!] } });
    session.user = someone.userId;
    expect((await (await ask(`?year=${lastYear}`)).text()).trimEnd().split("\r\n")[1]).toMatch(/,0,,0,20,,0\.00,0\.00,0\.00,0\.00$/);
  });

  it("says of the running month that it is so far", async () => {
    const lines = (await (await ask(`?year=${thisYear}`)).text()).trimEnd().split("\r\n");
    expect(lines[1]).toContain(`${month},So far,`);
  });

  it("whatever is added to the address, it is the numbers of who asks", async () => {
    const own = await (await ask(`?year=${lastYear}`)).text();
    for (const more of [`&memberId=${ali.id}`, `&userId=${ali.userId}`, `&code=${ali.code}`, "&scope=team"]) expect(await (await ask(`?year=${lastYear}${more}`)).text()).toBe(own);
    session.user = manager.userId;
    expect(await (await ask(`?year=${lastYear}&memberId=${ali.id}`)).text()).not.toContain("Ali Colleague");
  });

  it("without a year is the newest one; a year without months, or what isn't a year, isn't there", async () => {
    expect((await ask()).headers.get("content-disposition")).toContain(`performance-${thisYear}.csv`);
    for (const year of ["1999", "2999", "x", "", "-1", `${lastYear}.5`, "1e999"]) expect((await ask(`?year=${year}`)).status, year).toBe(404);
  });

  it("is not found for everybody else: signed out, a partner, paused, left, and while the team is closed", async () => {
    const left = await person({ status: "ended", endedOn: addCalendarDays(today, -1) });
    for (const user of [null, partner, paused.userId, left.userId]) {
      session.user = user;
      const answer = await ask(`?year=${lastYear}`);
      expect([answer.status, answer.headers.get("cache-control"), await answer.text()]).toEqual([404, "private, no-store", "Not found"]);
    }
    session.user = mona.userId;
    open.team = false;
    expect((await ask()).status).toBe(404);
  });

  it("an outage of the sign-in service gives nobody's numbers", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    session.down = true;
    const answer = await ask(`?year=${lastYear}`);
    expect([answer.status, answer.headers.get("cache-control"), await answer.text()]).toEqual([503, "private, no-store", "Unavailable"]);
  });

  it("the page has the year asked for, or the newest, and the last twelve months", async () => {
    const view = await performanceView(mona.userId, lastYear);
    expect(view).toMatchObject({ year: lastYear, years: [thisYear, lastYear], months: [{ month: `${lastYear}-12` }, { month: `${lastYear}-11` }] });
    expect(view!.latest.map((one) => one.month)).toEqual([...Array(Math.min(12, Number(month.slice(5)) + 2))].map((_, back) => new Date(Date.UTC(thisYear, Number(month.slice(5)) - 1 - back, 1)).toISOString().slice(0, 7)));
    for (const other of [undefined, 1999]) expect((await performanceView(mona.userId, other))!.year).toBe(thisYear);
  });

  it("somebody paused reads the months that are over, and who left does for 90 days after the last day", async () => {
    const past = await performanceView(paused.userId);
    expect(past!.latest.map((one) => one.month)).not.toContain(month);
    expect(past!.latest[0]!.money).toMatchObject({ approved: expect.any(Number) });
    const [recent, old] = [await person({ status: "ended", endedOn: addCalendarDays(today, -90), joinedOn: `${lastYear}-01-01` }), await person({ status: "ended", endedOn: addCalendarDays(today, -91), joinedOn: `${lastYear}-01-01` })];
    expect((await performanceView(recent.userId))!.latest.length).toBeGreaterThan(0);
    expect(await performanceView(old.userId)).toBeNull();
    expect(await performanceView(partner)).toBeNull();
  });
});
