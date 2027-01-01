import { randomInt, randomUUID } from "node:crypto";
import { inspect } from "node:util";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addCalendarDays, cairoDate } from "../../../packages/lib/src/emails/seller-insights.lib";
import { contactInput } from "../components/leads/leads.lib";
import { boardState, reduceBoard, sizesOf, type BoardData } from "../components/leads/board.lib";
import { salesFixtures } from "../../../packages/lib/src/sales/testing";

/**
 * An employee's leads against a real Postgres (F-202d): what every page and action answers, and
 * to whom. Only the session, the Next cache and the switch are stubbed. Skipped without TEST_DATABASE_URL.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const session = vi.hoisted(() => ({ user: null as string | null }));
const refresh = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session.server", () => {
  const requireTeamLogin = async () => ({ member: await (await import("@workspace/lib/sales/server")).getTeamMember(session.user!), userId: session.user });
  return { freshUserId: async () => session.user, requireTeamLogin, requireMember: requireTeamLogin };
});
vi.mock("next-intl/server", () => ({ getLocale: async () => "en", getTranslations: async () => Object.assign((key: string) => key, { rich: (key: string) => key, has: () => true }) }));
vi.mock("next/cache", () => ({ refresh, revalidatePath: () => {}, revalidateTag: () => {}, updateTag: () => {}, unstable_cache: (fn: unknown) => fn }));
vi.mock("../../../packages/lib/src/stores/platform-switches.server", async (original) => {
  const real = await original<typeof import("../../../packages/lib/src/stores/platform-switches.server")>();
  return { ...real, isSwitchOn: async (...args: Parameters<typeof real.isSwitchOn>) => args[0] === "sales_team_open" || real.isSwitchOn(...args) };
});

describe.skipIf(!TEST_DATABASE_URL)("an employee's leads (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let s: typeof import("@workspace/lib/sales/server");
  let actions: typeof import("../actions/leads");
  let views: typeof import("./leads-view.server");
  const { makeLogin, makeEmployee, loadSignUp, makeMerchant, cleanUp } = salesFixtures(() => d);
  const printed: unknown[][] = [];
  const today = cairoDate(new Date());

  type Me = { id: string; userId: string; code: string };
  async function person(values: Parameters<typeof makeEmployee>[0] = {}): Promise<Me> {
    const login = await makeLogin();
    const row = await makeEmployee({ userId: login.id, linkedAt: "2026-01-01", email: login.email, ...values });
    return { id: row.id, userId: login.id, code: row.referralCode };
  }
  let mona: Me, ali: Me, manager: Me, stranger: Me, paused: Me, partner: string;
  const made: string[] = [];
  async function lead(values: Partial<(typeof d)["salesLeads"]["$inferInsert"]> = {}) {
    const email = `lead-${randomUUID()}@example.test`;
    const phone = `010${String(randomInt(1e8)).padStart(8, "0")}`;
    const [row] = await d.db.insert(d.salesLeads).values({ businessName: "Hoda Shop", email, emailKey: email, phone, phoneKey: `2${phone}`, ownerMemberId: mona.id, ...values }).returning();
    made.push(row!.id);
    return row!;
  }
  const read = async (id: string) => (await d.db.select().from(d.salesLeads).where(d.eq(d.salesLeads.id, id)))[0]!;
  const ask = { view: "all" as const, page: 1 };

  beforeAll(async () => {
    d = await import("@workspace/db");
    await loadSignUp();
    s = await import("@workspace/lib/sales/server");
    actions = await import("../actions/leads");
    views = await import("./leads-view.server");
    manager = await person({ role: "manager", name: "Manager One" });
    [mona, ali, stranger] = [await person({ managerId: manager.id, name: "Mona Own" }), await person({ managerId: manager.id, name: "Ali Colleague" }), await person({ name: "Stranger Else" })];
    paused = await person({ status: "paused" });
    partner = (await makeLogin()).id;
    for (const method of ["log", "info", "warn", "error", "debug"] as const) vi.spyOn(console, method).mockImplementation((...args) => void printed.push(args));
  }, 120_000);
  beforeEach(() => {
    session.user = mona.userId;
    refresh.mockClear();
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    await d.db.delete(d.salesLeads).where(d.inArray(d.salesLeads.id, made));
    await cleanUp();
  }, 120_000);

  /** Every action on a lead, as the page sends it. */
  const CHANGES = (row: { id: string; updatedAt: string }) => ({
    saveLead: () => actions.saveLead({ leadId: row.id, seenAt: row.updatedAt, city: "Giza" }),
    setLeadStatus: () => actions.setLeadStatus({ leadId: row.id, from: "new", status: "interested" }),
    recordContact: () => actions.recordContact({ leadId: row.id, kind: "call", text: "Spoke", entryKey: randomUUID() }),
  });

  it("only who reaches a lead changes it: the owner and their manager", async () => {
    for (const name of ["saveLead", "setLeadStatus", "recordContact"] as const) {
      const row = await lead();
      for (const [user, error] of [[ali.userId, "not_found"], [stranger.userId, "not_found"], [partner, "team_closed"], [paused.userId, "team_paused"], [null, "signed_out"]] as const) {
        session.user = user;
        expect(await CHANGES(row)[name](), `${name} ${error}`).toEqual({ error });
      }
      expect(await read(row.id), "nothing was saved").toEqual(row);
      for (const { userId } of [mona, manager]) {
        session.user = userId;
        expect(await CHANGES(await read(row.id))[name](), name).toMatchObject({ error: null });
      }
    }
  });

  it("who adds a lead has it; nobody else can", async () => {
    const input = () => ({ businessName: "Added", email: `added-${randomUUID()}@example.test` });
    for (const [user, error] of [[partner, "team_closed"], [paused.userId, "team_paused"], [null, "signed_out"]] as const) {
      session.user = user;
      expect(await actions.addLead(input())).toEqual({ error });
    }
    for (const { id, userId } of [mona, manager]) {
      session.user = userId;
      const answer = await actions.addLead(input());
      if (answer.error !== null) throw new Error(inspect(answer));
      made.push(answer.leadId);
      expect(await read(answer.leadId)).toMatchObject({ ownerMemberId: id, status: "new" });
    }
  });

  it("somebody else's lead: only that it is in the system, never whose or which", async () => {
    const row = await lead({ ownerMemberId: ali.id });
    expect(await actions.addLead({ businessName: "Again", phone: row.phone! })).toEqual({ error: "is_lead" });
    const mine = await lead();
    expect(await actions.addLead({ businessName: "Again", phone: mine.phone! }), "their own one can be opened").toEqual({ error: "is_lead", leadId: mine.id });
  });

  it("given to a colleague while its page is open: refused, nothing changes, and the page isn't taken away", async () => {
    const row = await lead({ ownerMemberId: mona.id, note: "Old" });
    expect(await views.leadView(mona, row.id)).toMatchObject({ id: row.id, mine: true });
    expect(await s.assignLeads({ kind: "member", userId: manager.userId }, { leadIds: [row.id], to: { memberId: ali.id } })).toMatchObject({ ok: true });
    const given = await read(row.id);
    for (const change of Object.values(CHANGES(row))) expect(await change()).toEqual({ error: "not_found" });
    expect(await read(row.id)).toEqual(given);
    expect(refresh, "what was typed would be gone").not.toHaveBeenCalled();
    expect(await views.leadView(mona, row.id)).toBeNull();
    expect((await views.leadsView(mona, ask)).rows.map(({ id }) => id)).not.toContain(row.id);
  });

  it("saved by the manager in between: says so, brings the page again, and the next save works", async () => {
    const row = await lead();
    session.user = manager.userId;
    expect(await actions.saveLead({ leadId: row.id, seenAt: row.updatedAt, city: "Tanta" })).toMatchObject({ error: null });
    session.user = mona.userId;
    refresh.mockClear();
    expect(await actions.saveLead({ leadId: row.id, seenAt: row.updatedAt, note: "New" })).toEqual({ error: "changed" });
    expect(refresh).toHaveBeenCalledTimes(1);
    const { updatedAt, city } = (await views.leadView(mona, row.id))!;
    expect(city).toBe("Tanta");
    expect(await actions.saveLead({ leadId: row.id, seenAt: updatedAt, note: "New" })).toMatchObject({ error: null });
    expect(await read(row.id)).toMatchObject({ city: "Tanta", note: "New" });
  });

  it("the list and the search hold nobody else's, whatever is asked for", async () => {
    const word = `w${randomUUID().slice(0, 8)}`;
    const [a, b] = [await lead({ searchWords: word }), await lead({ ownerMemberId: ali.id, businessName: "Theirs", searchWords: word })];
    const found = async (whose?: string) => {
      const answer = await actions.searchLeads({ search: word, whose, page: 1 });
      return answer.error === null ? answer.rows.map(({ id }) => id).sort() : answer.error;
    };
    expect([await found(), await found("team"), await found(ali.id), await found("none")]).toEqual([[a.id], [a.id], [], []]);
    for (const whose of [undefined, "team" as const]) {
      const { rows } = await views.leadsView(mona, { ...ask, whose });
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every(({ mine }) => mine)).toBe(true);
    }
    session.user = manager.userId;
    expect([await found(), await found("team")], "a manager asks for the team").toEqual([[], [a.id, b.id].sort()]);
    session.user = stranger.userId;
    expect([await found(), await found("team")]).toEqual([[], []]);
    expect(inspect(printed)).not.toContain(word);
  });

  it("what is due today and before, the oldest first", async () => {
    const me = await person();
    const [later, now, late] = [addCalendarDays(today, 3), today, addCalendarDays(today, -2)];
    const rows = [await lead({ ownerMemberId: me.id, nextFollowUp: now }), await lead({ ownerMemberId: me.id, nextFollowUp: late }), await lead({ ownerMemberId: me.id, nextFollowUp: later }), await lead({ ownerMemberId: me.id, nextFollowUp: late, status: "not_interested" })];
    const view = await views.leadsView(me, { view: "due", page: 1 });
    expect(view.rows.map(({ id }) => id)).toEqual([rows[1]!.id, rows[0]!.id]);
    expect(view.tabs).toEqual({ due: 2, all: 4 });
    expect(await views.followUps(me)).toEqual({ today: 1, overdue: 1 });
  });

  it("what reaches the browser names no colleague's merchant, no id of a person, and nothing of an admin", async () => {
    // Real sign-ups, each through an employee's own link.
    const [own, other] = [await makeMerchant({ emp: mona.code }), await makeMerchant({ emp: ali.code })];
    const [mine, another] = [await lead({ merchantAccountId: own, status: "registered" }), await lead({ merchantAccountId: other, status: "paid", ownerMemberId: ali.id })];
    const seen = (await views.leadView(ali, another.id))!.merchant;
    const theirs = seen && seen !== "another" ? seen.name : null;
    expect(theirs, "who it counts for sees its name").toBeTruthy();
    await d.db.update(d.salesLeads).set({ ownerMemberId: mona.id }).where(d.eq(d.salesLeads.id, another.id));
    await s.logContact({ kind: "member", userId: manager.userId }, { leadId: mine.id, kind: "note", text: "From the manager" });
    const pages = [await views.leadsView(mona, ask), await views.leadView(mona, mine.id), await views.leadView(mona, another.id)];
    expect(pages[1]).toMatchObject({ merchant: { name: expect.any(String) }, history: [{ kind: "note", by: { who: "person", name: "Manager One" } }] });
    expect(pages[2]).toMatchObject({ merchant: "another", status: "paid" });
    const text = JSON.stringify(pages);
    for (const secret of [own, other, theirs!, "Ali Colleague", mona.id, ali.id, manager.id, mona.userId, manager.userId, "salary", "bonus", "createdBy", "importId", "inviteId"]) expect(text, secret).not.toContain(secret);
    expect(Object.keys(pages[1]!).sort()).toEqual([
      "businessName", "city", "contactName", "createdAt", "email", "forgotten", "history", "id", "industry", "inviteState", "lastContactedAt", "merchant", "mine", "nextFollowUp", "note", "owner", "phone", "phoneKey", "phoneOfMerchant", "score", "socialLinks", "source", "status", "updatedAt", "website",
    ]);
  });

  /* The pages themselves. */

  type Element = { type: unknown; props: Record<string, unknown> };
  /** Every element a page answers, before any of them is drawn. */
  function elementsOf(node: unknown): Element[] {
    if (Array.isArray(node)) return node.flatMap(elementsOf);
    if (typeof node !== "object" || node === null || !("$$typeof" in node && "props" in node)) return [];
    const element = node as unknown as Element;
    return [element, ...Object.values(element.props).flatMap(elementsOf)];
  }
  const has = (page: unknown, type: unknown) => elementsOf(page).some((element) => element.type === type);
  const leadPage = async (leadId: string) => (await import("../app/[locale]/(team)/team/leads/[leadId]/page")).default({ params: Promise.resolve({ leadId }) });

  it("a contact from an old page leaves the day the manager chose since; one that is still due ends", async () => {
    const sunday = addCalendarDays(today, 4);
    const send = (row: { id: string; nextFollowUp: string | null }) => actions.recordContact(contactInput({ kind: "whatsapp", status: "", text: "Sent the prices", nextFollowUp: null }, row, today, randomUUID()));
    const [moved, due] = [await lead({ nextFollowUp: today }), await lead({ nextFollowUp: today })];
    const [old, same] = [(await views.leadView(mona, moved.id))!, (await views.leadView(mona, due.id))!];
    session.user = manager.userId;
    expect(await actions.saveLead({ leadId: moved.id, seenAt: old.updatedAt, nextFollowUp: sunday })).toMatchObject({ error: null });
    session.user = mona.userId;
    expect([await send(old), await send(same)]).toEqual([{ error: null }, { error: null }]);
    expect([(await read(moved.id)).nextFollowUp, (await read(due.id)).nextFollowUp]).toEqual([sunday, null]);
  });

  it("the same form sent again saves one contact", async () => {
    const row = await lead();
    const input = contactInput({ kind: "call", status: "", text: "Spoke", nextFollowUp: null }, row, today, randomUUID());
    expect([await actions.recordContact(input), ...(await Promise.all([actions.recordContact(input), actions.recordContact(input)]))]).toEqual(Array(3).fill({ error: null }));
    expect((await views.leadView(mona, row.id))!.history.filter(({ kind }) => kind === "call")).toHaveLength(1);
  });

  it("the page hands the browser a lead without its history, which is drawn here", async () => {
    const [{ LeadWork }, { LeadHistory }] = [await import("../components/leads/lead-work.client"), await import("../components/leads/lead-history")];
    const row = await lead();
    await s.logContact({ kind: "member", userId: mona.userId }, { leadId: row.id, kind: "note", text: "Only in the history" });
    const all = elementsOf(await leadPage(row.id));
    const [work, history] = [LeadWork, LeadHistory].map((type) => all.find((element) => element.type === type)!);
    expect(history!.props.history).toMatchObject([{ text: "Only in the history" }]);
    expect(work!.props.lead).toMatchObject({ id: row.id, businessName: "Hoda Shop" });
    expect(work!.props.lead).not.toHaveProperty("history");
    expect(JSON.stringify(work!.props.lead)).not.toContain("Only in the history");
  });

  it("before their first day: no lead on any page, and no action", async () => {
    const [{ LeadsData }, { AssignData }, { NotEmployed }, { LeadWork }, { AddLead }] = [
      await import("../app/[locale]/(team)/team/leads/leads.data"),
      await import("../app/[locale]/(team)/team/leads/assign/assign.data"),
      await import("../components/leads/not-employed"),
      await import("../components/leads/lead-work.client"),
      await import("../components/leads/add-lead.client"),
    ];
    const listPage = async () => (await import("../app/[locale]/(team)/team/leads/page")).default({ searchParams: Promise.resolve({}) });
    session.user = mona.userId;
    expect(has(await listPage(), AddLead), "who started can add").toBe(true);
    for (const role of ["specialist", "manager"] as const) {
      const me = await person({ role, joinedOn: addCalendarDays(today, 1) });
      const rep = await person({ managerId: role === "manager" ? me.id : null });
      const [mine, theirs] = [await lead({ ownerMemberId: me.id, nextFollowUp: today }), await lead({ ownerMemberId: rep.id, nextFollowUp: today })];
      session.user = me.userId;
      const member = (await s.getTeamMember(me.userId))!;
      const query = { view: "all", page: 1, whose: "team" } as never;
      for (const data of [LeadsData, AssignData]) expect((await data({ member, userId: me.userId, query }))!.type).toBe(NotEmployed);
      expect(has(await listPage(), AddLead)).toBe(false);
      for (const row of [mine, theirs]) {
        const page = await leadPage(row.id);
        expect(has(page, LeadWork)).toBe(false);
        expect(inspect(page, { depth: 30 })).not.toContain("Hoda Shop");
        for (const [name, change] of Object.entries(CHANGES(row))) expect(await change(), name).toEqual({ error: "not_found" });
        expect(await actions.moveLead({ leadId: row.id, from: "new", status: "contacted" })).toEqual({ error: "not_found", card: null });
        expect(await actions.findCard({ leadId: row.id })).toEqual({ error: null, card: null });
        expect(await actions.changeLeads({ leadIds: [row.id], status: "contacted" })).toEqual({ error: null, changed: 0, refused: [{ leadId: row.id, code: "not_found" }] });
        expect(await actions.giveLeads({ leadIds: [row.id], to: { memberId: me.id } })).toEqual({ error: "not_allowed" });
        expect(await read(row.id)).toEqual(row);
      }
      expect(await actions.addLead({ businessName: "Early", email: `early-${randomUUID()}@example.test` })).toEqual({ error: "not_allowed" });
      const filters = { view: "all", whose: "team" };
      expect(await actions.searchLeads({ search: "Hoda", whose: "team", page: 1 })).toEqual({ error: "not_allowed" });
      expect(await actions.moreCards({ status: "new", seen: [], filters })).toEqual({ error: null, cards: [], total: 0 });
      expect(await actions.boardAgain({ sizes: { new: 50 }, filters })).toMatchObject({ error: null, board: { new: { cards: [], total: 0 } } });
      expect([await views.followUps(me), await views.assignView(me, { page: 1 })]).toEqual([{ today: 0, overdue: 0 }, null]);
    }
  });

  /* The board, many at once, and giving leads out. */

  const board = async (me: Me, query: object = {}) => (await views.boardView(me, { view: "all", ...query })).board;
  const idsOf = (data: Awaited<ReturnType<typeof board>>) => Object.values(data).flatMap(({ cards }) => cards.map(({ id }) => id));

  it("the board, its next cards and one card hold nobody else's, and no contact", async () => {
    const me = await person({ managerId: manager.id });
    const [mine, theirs] = [await lead({ ownerMemberId: me.id, status: "interested" }), await lead({ ownerMemberId: ali.id, status: "interested" })];
    for (const whose of [undefined, "team" as const]) expect(idsOf(await board(me, { whose })), "a specialist who asks for the team too").toEqual([mine.id]);
    expect(idsOf(await board(manager, { whose: "team" }))).toEqual(expect.arrayContaining([mine.id, theirs.id]));
    expect(idsOf(await board(manager))).not.toContain(mine.id);
    expect(idsOf(await board(stranger, { whose: "team" }))).not.toContain(mine.id);
    session.user = me.userId;
    const more = (filters: Record<string, string>) => actions.moreCards({ status: "interested", seen: [], filters });
    expect(await more({ view: "all", whose: "team" })).toMatchObject({ error: null, total: 1, cards: [{ id: mine.id }] });
    expect(await more({ view: "all", ownerId: ali.id }), "nothing but the page's filters is read").toMatchObject({ cards: [{ id: mine.id }] });
    expect([await actions.findCard({ leadId: mine.id }), await actions.findCard({ leadId: theirs.id })]).toEqual([{ error: null, card: expect.objectContaining({ id: mine.id }) }, { error: null, card: null }]);
    const text = JSON.stringify([await board(me), await more({ view: "all" }), await actions.findCard({ leadId: mine.id })]);
    for (const secret of [mine.email!, mine.phone!, me.id, me.userId, manager.id]) expect(text).not.toContain(secret);
  });

  it("after Show more, the page that comes again holds only what is theirs now, and every lead can be reached", async () => {
    const me = await person({ managerId: manager.id });
    const at = (n: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString();
    const rows = [];
    for (let n = 0; n < 57; n++) rows.push(await lead({ ownerMemberId: me.id, createdAt: at(n) }));
    // Newer ones fill the first 50 of another column.
    for (let n = 0; n < 50; n++) await lead({ ownerMemberId: me.id, status: "contacted", createdAt: at(100 + n) });
    session.user = me.userId;
    const filters = { view: "all" };
    const ids = (data: BoardData, status: "new" | "contacted") => data[status].cards.map(({ id }) => id);
    const more = async (state: ReturnType<typeof boardState>, status: "new" | "contacted") => {
      const answer = await actions.moreCards({ status, seen: ids(state.board, status), filters });
      if (answer.error !== null) throw new Error(answer.error);
      return reduceBoard(state, { type: "more", status, column: answer });
    };
    let state = await more(boardState(await board(me)), "new");
    expect(ids(state.board, "new")).toHaveLength(57);

    const [given, moved, deleted, kept] = ids(state.board, "new").slice(-4) as [string, string, string, string];
    await d.db.update(d.salesLeads).set({ ownerMemberId: ali.id }).where(d.eq(d.salesLeads.id, given));
    await d.db.update(d.salesLeads).set({ status: "contacted" }).where(d.eq(d.salesLeads.id, moved));
    await d.db.delete(d.salesLeads).where(d.eq(d.salesLeads.id, deleted));

    const page = await board(me);
    const sizes = sizesOf(state.board, page);
    expect(sizes).toEqual({ new: 57 });
    const again = await actions.boardAgain({ filters, sizes: sizes! });
    if (again.error !== null) throw new Error(again.error);
    state = reduceBoard(state, { type: "fresh", data: again.board });
    expect([ids(state.board, "new").length, state.board.new.total, state.board.contacted.total]).toEqual([54, 54, 51]);
    expect(ids(state.board, "new")).toContain(kept);
    expect(ids(state.board, "contacted"), "not among its first 50").not.toContain(moved);
    state = await more(state, "contacted");
    const all = [...ids(state.board, "new"), ...ids(state.board, "contacted")];
    const saved = await d.db.select({ id: d.salesLeads.id }).from(d.salesLeads).where(d.eq(d.salesLeads.ownerMemberId, me.id));
    expect(new Set(all).size, "no card twice").toBe(all.length);
    expect([...all].sort(), "every lead, and no other").toEqual(saved.map(({ id }) => id).sort());

    // Nobody reads more with it than with the page.
    session.user = stranger.userId;
    expect(await actions.boardAgain({ filters: { view: "all", whose: "team", ownerId: me.id }, sizes: { new: 100 } })).toMatchObject({ error: null, board: { new: { cards: [], total: 0 } } });
  });

  it("a card moves only for who reaches it; two people at once, and the later one gets it as it is saved", async () => {
    const row = await lead();
    const move = (from: "new" | "contacted", status: "contacted" | "interested" | "paid") => actions.moveLead({ leadId: row.id, from, status });
    for (const user of [ali.userId, stranger.userId]) {
      session.user = user;
      expect(await move("new", "contacted")).toEqual({ error: "not_found", card: null });
    }
    for (const [user, error] of [[partner, "team_closed"], [paused.userId, "team_paused"], [null, "signed_out"]] as const) {
      session.user = user;
      expect(await move("new", "contacted")).toEqual({ error });
    }
    expect(await read(row.id)).toEqual(row);
    session.user = manager.userId;
    expect(await move("new", "contacted")).toEqual({ error: null });
    session.user = mona.userId;
    expect(await move("new", "interested")).toMatchObject({ error: "changed", card: { id: row.id, status: "contacted" } });
    expect(await move("contacted", "paid")).toMatchObject({ error: "system_status", card: { status: "contacted" } });
    expect(await read(row.id), "a move records no contact").toMatchObject({ status: "contacted", lastContactedAt: null });
  });

  it("opening one again that a colleague's stands in the way of: back, and not a word of whose", async () => {
    const other = await lead({ ownerMemberId: ali.id, businessName: "Ali's" });
    const mine = await lead({ status: "not_interested", phone: other.phone, phoneKey: other.phoneKey });
    const answer = await actions.moveLead({ leadId: mine.id, from: "not_interested", status: "interested" });
    expect(answer).toEqual({ error: "is_lead", card: expect.objectContaining({ id: mine.id, status: "not_interested" }) });
    for (const secret of ["Ali", other.id]) expect(JSON.stringify(answer)).not.toContain(secret);
  });

  it("many at once: how many changed, and why the rest weren't; out of reach is only not found", async () => {
    const [mine, system, theirs, foreign] = [await lead(), await lead({ status: "paid" }), await lead({ ownerMemberId: ali.id }), await lead({ ownerMemberId: stranger.id })];
    const leadIds = [mine.id, system.id, theirs.id, foreign.id];
    const answer = await actions.changeLeads({ leadIds, status: "interested" });
    if (answer.error !== null) throw new Error(inspect(answer));
    expect(answer.changed).toBe(1);
    expect(new Map(answer.refused.map(({ leadId, code }) => [leadId, code]))).toEqual(new Map([[system.id, "system_status"], [theirs.id, "not_found"], [foreign.id, "not_found"]]));
    for (const row of [system, theirs, foreign]) expect(await read(row.id)).toEqual(row);
    for (const [user, error] of [[partner, "team_closed"], [paused.userId, "team_paused"], [null, "signed_out"]] as const) {
      session.user = user;
      expect(await actions.changeLeads({ leadIds, status: "contacted" })).toEqual({ error });
    }
    expect((await read(mine.id)).status).toBe("interested");
  });

  it("a manager can't assign to another team, nor take another team's leads; a specialist can't assign at all", async () => {
    const [pool, foreign] = [await lead({ ownerMemberId: null, teamManagerId: manager.id }), await lead({ ownerMemberId: stranger.id })];
    for (const { userId } of [mona, stranger]) {
      session.user = userId;
      for (const to of [{ memberId: mona.id }, { evenly: [mona.id] }, "team" as const]) expect(await actions.giveLeads({ leadIds: [pool.id], to })).toEqual({ error: "not_allowed" });
    }
    session.user = manager.userId;
    for (const to of [{ memberId: stranger.id }, { evenly: [mona.id, stranger.id] }]) expect(await actions.giveLeads({ leadIds: [pool.id], to })).toEqual({ error: "assignee_invalid" });
    expect(await read(pool.id)).toEqual(pool);
    expect(await actions.giveLeads({ leadIds: [pool.id, foreign.id], to: { memberId: ali.id } })).toEqual({ error: null, moved: 1, skipped: 1 });
    expect([(await read(pool.id)).ownerMemberId, (await read(foreign.id)).ownerMemberId]).toEqual([ali.id, stranger.id]);
    expect(await actions.giveLeads({ leadIds: [pool.id], to: "team" }), "back to the team").toMatchObject({ moved: 1 });
    expect(await read(pool.id)).toMatchObject({ ownerMemberId: null, teamManagerId: manager.id });
  });

  it("the page that gives leads out: the team's unassigned ones and who can get them, with no login, email or pay", async () => {
    const [pool, owned, foreign, closed] = [await lead({ ownerMemberId: null, teamManagerId: manager.id }), await lead(), await lead({ ownerMemberId: null }), await lead({ ownerMemberId: null, teamManagerId: manager.id, status: "not_interested" })];
    const page = (await views.assignView(manager, { page: 1 }))!;
    const ids = page.rows.map(({ id }) => id);
    expect(ids).toContain(pool.id);
    for (const row of [owned, foreign, closed]) expect(ids).not.toContain(row.id);
    expect(page.people.map(({ id, you }) => [id, you])).toEqual(expect.arrayContaining([[manager.id, true], [mona.id, false], [ali.id, false]]));
    expect(page.people.map(({ id }) => id)).not.toContain(stranger.id);
    expect(Object.keys(page.people[0]!).sort()).toEqual(["id", "name", "open", "overdue", "startsOn", "you"]);
    for (const secret of [mona.userId, manager.userId, "salary", "bonus", "target"]) expect(JSON.stringify(page)).not.toContain(secret);
    for (const me of [mona, stranger, paused]) expect(await views.assignView(me, { page: 1 })).toBeNull();
  });
});
