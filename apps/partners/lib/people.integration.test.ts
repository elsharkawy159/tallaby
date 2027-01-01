import { createTranslator } from "next-intl";
import { NextRequest } from "next/server";
import { inspect } from "node:util";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addCalendarDays, cairoDate } from "../../../packages/lib/src/emails/seller-insights.lib";
import { salesFixtures } from "../../../packages/lib/src/sales/testing";
import ar from "../messages/ar.json";
import en from "../messages/en.json";

/**
 * A manager's pages, their lists and their file against a real Postgres (F-202d): whose numbers they
 * hold, that nobody's money is in them, and who gets nothing. Only the session, the words, the Next
 * cache and the switch are stubbed. Skipped without TEST_DATABASE_URL.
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
vi.mock("next/cache", () => ({ refresh: () => {}, revalidatePath: () => {}, unstable_cache: (fn: unknown) => fn, revalidateTag: () => {}, updateTag: () => {} }));
vi.mock("../../../packages/lib/src/stores/platform-switches.server", async (original) => {
  const real = await original<typeof import("../../../packages/lib/src/stores/platform-switches.server")>();
  return { ...real, isSwitchOn: async (...args: Parameters<typeof real.isSwitchOn>) => (args[0] === "sales_team_open" ? open.team : real.isSwitchOn(...args)) };
});

describe.skipIf(!TEST_DATABASE_URL)("a manager's pages (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let GET: (typeof import("../app/[locale]/(team)/team/people/export/route"))["GET"];
  let views: typeof import("./people-view.server");
  let merchantsView: (typeof import("./team-merchants-view.server"))["merchantsView"];
  let leadsView: (typeof import("./leads-view.server"))["leadsView"];
  let assignView: (typeof import("./leads-view.server"))["assignView"];
  let searchLeads: (typeof import("../actions/leads"))["searchLeads"];
  let searchTeamMerchants: (typeof import("../actions/team-merchants"))["searchTeamMerchants"];
  let PART_TIME_RULES: (typeof import("@workspace/lib/sales"))["PART_TIME_RULES"];
  const { makeLogin, makeEmployee, loadSignUp, makeMerchant, cleanUp } = salesFixtures(() => d);
  const today = cairoDate(new Date());
  const month = today.slice(0, 7);
  const thisYear = Number(today.slice(0, 4));
  const lastYear = thisYear - 1;
  const december = `${lastYear}-12`;

  async function person(values: Parameters<typeof makeEmployee>[0] = {}) {
    const login = await makeLogin();
    const row = await makeEmployee({ userId: login.id, linkedAt: "2026-01-01", email: login.email, joinedOn: `${lastYear}-11-01`, ...values });
    return { id: row.id, userId: login.id, code: row.referralCode, name: row.name };
  }
  type Person = Awaited<ReturnType<typeof person>>;
  const credit = (memberId: string, kind: "registered" | "paying", count: number, of = december, state: "approved" | "pending" = "approved") =>
    d.db.insert(d.salesCredits).values(Array.from({ length: count }, () => ({ memberId, merchantAccountId: crypto.randomUUID(), kind, state, month: of, eventAt: `${of}-02T10:00:00Z`, approvedAt: state === "approved" ? `${of}-20T10:00:00Z` : null })));
  const ask = (query = "", locale = "en") => GET(new NextRequest(`http://partners.test/team/people/export${query}`), { params: Promise.resolve({ locale }) });
  const me = (who: Person) => ({ id: who.id, userId: who.userId });
  const personOf = (who: Person, id: string, year?: number) => views.personView(me(who), id, year);

  let boss: Person, other: Person, mona: Person, ali: Person, noTarget: Person, left: Person, elsewhere: Person, paused: Person, partner: string;
  let hers: string, lead: string;
  // Amounts that no count, target or day can be by chance.
  const SECRETS = { maxBonus: 811_357, extra: { key: "paying", groupSize: 1, amount: 51_713, cap: 97_127 } } as const;
  const secret = /811[,.]?357|8[,.]?113|517[.]?13|971[.]?27|51[,.]?713|97[,.]?127/;

  beforeAll(async () => {
    d = await import("@workspace/db");
    await loadSignUp();
    ({ GET } = await import("../app/[locale]/(team)/team/people/export/route"));
    views = await import("./people-view.server");
    ({ merchantsView } = await import("./team-merchants-view.server"));
    ({ leadsView, assignView } = await import("./leads-view.server"));
    ({ searchLeads } = await import("../actions/leads"));
    ({ searchTeamMerchants } = await import("../actions/team-merchants"));
    ({ PART_TIME_RULES } = await import("@workspace/lib/sales"));
    [boss, other] = [await person({ role: "manager", name: "Boss Own" }), await person({ role: "manager" })];
    mona = await person({ managerId: boss.id, name: '=HYPERLINK("http://evil.test","منى")' });
    ali = await person({ managerId: boss.id, name: "Ali Colleague" });
    noTarget = await person({ managerId: boss.id, name: "Nada Without" });
    left = await person({ managerId: boss.id, name: "Left Early", status: "ended", joinedOn: `${lastYear}-10-01`, endedOn: `${lastYear}-12-20` });
    elsewhere = await person({ managerId: other.id, name: "Other Team" });
    paused = await person({ role: "manager", status: "paused" });
    partner = (await makeLogin()).id;
    for (const { id } of [boss, mona, ali, left, elsewhere]) await d.db.insert(d.salesPlanVersions).values({ memberId: id, effectiveMonth: `${lastYear}-10`, rules: { ...PART_TIME_RULES, ...SECRETS } });
    await credit(mona.id, "registered", 3);
    await credit(mona.id, "paying", 1, december, "pending");
    await credit(ali.id, "paying", 24);
    await credit(noTarget.id, "registered", 2);
    await credit(boss.id, "registered", 9);
    hers = await makeMerchant({ emp: mona.code, phone: "01055512345", email: `hoda-${Date.now()}@example.test` });
    await makeMerchant({ emp: elsewhere.code });
    const at = await d.db.insert(d.salesLeads).values(([
      { businessName: "Of Mona", status: "interested", ownerMemberId: mona.id },
      { businessName: "Of Ali", status: "new", ownerMemberId: ali.id },
      { businessName: "Of nobody", status: "new", teamManagerId: boss.id },
      { businessName: "Closed, of nobody", status: "not_interested", teamManagerId: boss.id },
      { businessName: "Of the other team", status: "new", ownerMemberId: elsewhere.id },
    ] as const).map((one) => {
      // A lead needs a way to be reached.
      const email = `${crypto.randomUUID()}@example.test`;
      return { ...one, email, emailKey: email, searchWords: one.businessName.toLowerCase() };
    })).returning({ id: d.salesLeads.id });
    lead = at[0]!.id;
  }, 240_000);
  beforeEach(() => {
    Object.assign(session, { user: boss.userId, down: false });
    open.team = true;
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    await d.db.delete(d.salesCredits).where(d.inArray(d.salesCredits.memberId, [boss, mona, ali, noTarget, left, elsewhere].map(({ id }) => id)));
    await cleanUp();
  }, 120_000);

  describe("the team", () => {
    it("has the month asked for, or the running one, with the manager's people and not the manager", async () => {
      const view = (await views.teamView(me(boss), december))!;
      expect(view.months.at(-1)).toBe(`${lastYear}-10`);
      expect(view).toMatchObject({ month: december, running: month, waiting: 1, total: { registered: { done: 5 }, paying: { done: 25, pending: 1 } } });
      expect(view.people.map(({ name, status }) => [name, status])).toEqual(expect.arrayContaining([["Left Early", "ended"], ["Nada Without", "active"]]));
      expect(view.people).toHaveLength(4);
      for (const asked of [undefined, "2019-01", "2999-01", "x"]) expect((await views.teamView(me(boss), asked))!.month).toBe(month);
    });

    it("the leads waiting are as many as the page that gives them out has", async () => {
      expect((await views.teamView(me(boss)))!.waiting).toBe((await assignView(me(boss), { page: 1 }))!.total);
    });

    it("is nobody's but a manager's who works here today", async () => {
      for (const who of [mona, paused]) expect(await views.teamView(me(who))).toBeNull();
      expect(await views.teamView({ id: partner, userId: partner })).toBeNull();
      open.team = false;
      expect(await views.teamView(me(boss))).toBeNull();
    });
  });

  describe("one person", () => {
    it("has their months, the newest year first, and their leads by status", async () => {
      const view = (await personOf(boss, mona.id))!;
      expect(view).toMatchObject({ person: { name: mona.name, leads: { open: 1 } }, year: thisYear, years: [thisYear, lastYear], statuses: { interested: 1, new: 0 } });
      expect((await personOf(boss, mona.id, lastYear))!.months.map((one) => one.month)).toEqual([december, `${lastYear}-11`]);
    });

    it("is not there for a specialist, another manager, the person, a partner, or with a broken id", async () => {
      for (const [who, id] of [[mona, mona.id], [ali, mona.id], [other, mona.id], [paused, mona.id], [boss, boss.id], [boss, elsewhere.id], [boss, "x"], [boss, crypto.randomUUID()]] as const) expect(await personOf(who, id)).toBeNull();
      expect(await views.personView({ id: partner, userId: partner }, mona.id)).toBeNull();
    });

    it("who moved to another team is the new manager's at once, on every page", async () => {
      const mover = await person({ managerId: boss.id, name: "Mover" });
      expect(await personOf(boss, mover.id)).not.toBeNull();
      await d.db.update(d.salesMembers).set({ managerId: other.id }).where(d.eq(d.salesMembers.id, mover.id));
      expect(await personOf(boss, mover.id)).toBeNull();
      expect(await views.personName(boss.userId, mover.id)).toBeNull();
      expect(await merchantsView(boss.userId, { whose: mover.id, page: 1 })).toBeNull();
      expect((await views.teamView(me(boss)))!.people.map(({ name }) => name)).not.toContain("Mover");
      expect(await (await ask(`?month=${month}`)).text()).not.toContain("Mover");
      expect(await personOf(other, mover.id)).not.toBeNull();
      expect(await views.personName(other.userId, mover.id)).toBe("Mover");
    });
  });

  it("nothing of a page holds an amount, a weight or what opens a bonus", async () => {
    for (const answer of [await views.teamView(me(boss), december), await personOf(boss, mona.id), await personOf(boss, ali.id, lastYear), await merchantsView(boss.userId, { whose: "team", page: 1 })]) {
      const text = inspect(answer, { depth: 20 }).replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g, "<id>");
      expect(text).not.toMatch(secret);
      expect(text).not.toMatch(/bonus|money|extra|weight|unlock|amount|cap\b|rules|salar|incentive|max/i);
    }
  });

  describe("merchants", () => {
    it("of the team or of one person: whose each is, and no phone, email or id", async () => {
      for (const whose of ["team", mona.id]) {
        const view = (await merchantsView(boss.userId, { whose, page: 1 }))!;
        expect(view).toMatchObject({ total: 1, rows: [{ owner: mona.name, contact: null }] });
        for (const hidden of [hers, mona.id, "01055512345", "hoda-"]) expect(JSON.stringify(view)).not.toContain(hidden);
      }
      expect((await merchantsView(boss.userId, { whose: ali.id, page: 1 }))!.total).toBe(0);
      expect((await merchantsView(boss.userId, { page: 1 }))!.total).toBe(0);
      expect(JSON.stringify(await merchantsView(other.userId, { whose: "team", page: 1 }))).not.toContain(mona.name);
    });

    it("of a team aren't there for a specialist, or of somebody else's person for a manager", async () => {
      for (const [who, whose] of [[mona, "team"], [mona, ali.id], [other, mona.id], [boss, elsewhere.id]] as const) expect(await merchantsView(who.userId, { whose, page: 1 })).toBeNull();
    });

    it("the search goes over the team by name, never by phone, and refuses a specialist who asks for it", async () => {
      const name = (await merchantsView(boss.userId, { whose: "team", page: 1 }))!.rows[0]!.name!;
      expect(await searchTeamMerchants({ search: name, page: 1, whose: "team" })).toMatchObject({ error: null, total: 1, rows: [{ owner: mona.name, contact: null }] });
      expect(await searchTeamMerchants({ search: "01055512345", page: 1, whose: "team" })).toMatchObject({ error: null, total: 0 });
      session.user = ali.userId;
      expect(await searchTeamMerchants({ search: name, page: 1, whose: "team" })).toEqual({ error: "not_allowed" });
      expect(await searchTeamMerchants({ search: name, page: 1 })).toMatchObject({ error: null, total: 0 });
    });
  });

  it("a search from one person's list stays within them, and finds nothing of somebody else's person", async () => {
    const name = (await merchantsView(boss.userId, { whose: "team", page: 1 }))!.rows[0]!.name!;
    const totals = async (whose: string) => {
      const [merchants, leads] = [await searchTeamMerchants({ search: name, whose, page: 1 }), await searchLeads({ search: "Of", whose, page: 1 })];
      return [merchants.error === null ? merchants.total : merchants.error, leads.error === null ? leads.rows.map(({ businessName }) => businessName) : leads.error];
    };
    expect(await totals(mona.id)).toEqual([1, ["Of Mona"]]);
    expect(await totals(ali.id)).toEqual([0, ["Of Ali"]]);
    for (const whose of [elsewhere.id, "x"]) expect(await totals(whose), whose).toEqual(["not_allowed", []]);
  });

  it("leads of one person: theirs alone, and none of somebody outside the team", async () => {
    const of = async (who: Person, whose?: string) => (await leadsView(me(who), { view: "all", whose, page: 1 })).rows.map(({ id }) => id);
    expect(await of(boss, mona.id)).toEqual([lead]);
    expect(await of(boss, "team")).toHaveLength(4);
    for (const [who, whose] of [[boss, elsewhere.id], [ali, mona.id], [other, mona.id]] as const) expect(await of(who, whose)).toEqual([]);
  });

  describe("the file", () => {
    it("is one month of the team that Excel reads in Arabic: counts and targets, and no amount", async () => {
      const answer = await ask(`?month=${december}`, "ar");
      expect(answer.status).toBe(200);
      expect(Object.fromEntries(answer.headers)).toMatchObject({ "cache-control": "private, no-store", "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="team-${december}.csv"` });
      const bytes = new Uint8Array(await answer.arrayBuffer());
      expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
      const lines = new TextDecoder().decode(bytes).trimEnd().split("\r\n");
      expect(lines).toHaveLength(5);
      expect(lines[0]).toBe("الموظف (في الفريق الآن، أو انتهى عمله وهو فيه),حالة الموظف,الشهر,حالة الشهر,التسجيلات مع ما ينتظر الاعتماد,هدف التسجيلات,التجار الذين دفعوا مع ما ينتظر الاعتماد,هدف التجار الذين دفعوا,مدة الهدف");
      expect(lines).toContain(`"'=HYPERLINK(""http://evil.test"",""منى"")",نشط,${december},لم يُغلق بعد,3,50,1,20,الشهر كله`);
      expect(lines).toContain(`Nada Without,نشط,${december},لم يُغلق بعد,2,,0,,`);
      // 20 of December's 31 days, rounded up.
      expect(lines).toContain(`Left Early,غادر الفريق,${december},لم يُغلق بعد,0,33,0,13,جزء من الشهر`);
      expect(lines.join()).not.toMatch(secret);
      expect(lines.join()).not.toMatch(/جنيه|مكافأة|Boss Own|Other Team/);
    });

    it("whatever is added to the address, it is the team of who asks", async () => {
      const own = await (await ask(`?month=${december}`)).text();
      for (const more of [`&memberId=${elsewhere.id}`, `&userId=${other.userId}`, `&managerId=${other.id}`, "&scope=own"]) expect(await (await ask(`?month=${december}${more}`)).text()).toBe(own);
      session.user = other.userId;
      expect(await (await ask(`?month=${december}&managerId=${boss.id}`)).text()).not.toContain("Ali Colleague");
    });

    it("without a month is the running one, so far; a month nobody worked in, or what isn't a month, isn't there", async () => {
      const answer = await ask();
      expect(answer.headers.get("content-disposition")).toContain(`team-${month}.csv`);
      expect(await answer.text()).toContain(`${month},So far,`);
      for (const asked of ["", "x", "2019-12", "2999-01", `${lastYear}-13`, `${december}-01`]) expect((await ask(`?month=${asked}`)).status, asked).toBe(404);
      const alone = await person({ role: "manager" });
      session.user = alone.userId;
      expect((await ask()).status).toBe(404);
    });

    it("is not found for everybody else, and says so when it fails", async () => {
      const gone = await person({ role: "manager", status: "ended", endedOn: addCalendarDays(today, -1) });
      for (const user of [null, partner, mona.userId, paused.userId, gone.userId]) {
        session.user = user;
        const answer = await ask(`?month=${december}`);
        expect([answer.status, answer.headers.get("cache-control"), await answer.text()]).toEqual([404, "private, no-store", "Not found"]);
      }
      session.user = boss.userId;
      open.team = false;
      expect((await ask()).status).toBe(404);
      open.team = true;
      vi.spyOn(console, "error").mockImplementation(() => {});
      session.down = true;
      const answer = await ask();
      expect([answer.status, answer.headers.get("cache-control"), await answer.text()]).toEqual([503, "private, no-store", "Unavailable"]);
    });
  });
});
