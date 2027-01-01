import { eq, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createPartners } from "../../../db/src/testing/auth-users";
import { addCalendarDays, cairoDate } from "../emails/seller-insights.lib";
import { salesFixtures } from "./testing";

/**
 * Credits after a change of somebody's working days (F-202d, ruling S13). Days are of March
 * 2026 in Cairo. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const REASON = "Working days changed";

const closed = vi.hoisted(() => ({ months: new Set<string>() }));
vi.mock("./closed-months.server", () => ({ closedMonths: async () => closed.months }));

describe.skipIf(!TEST_DATABASE_URL)("credits when working days change (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let s: typeof import("./server");
  let access: typeof import("./access.server");
  const { makeLogin, makeAdmin, makeEmployee, loadSignUp, makeMerchant, makePayment, cleanUp } = salesFixtures(() => d);
  let admin: string;
  let started: string | undefined;

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    await loadSignUp();
    s = await import("./server");
    access = await import("./access.server");
    admin = (await makeAdmin("sales.manage")).id;
    started = (await d.db.select().from(d.salesSettings))[0]!.firstPaymentsSince;
    await d.db.update(d.salesSettings).set({ firstPaymentsSince: "2026-01-01T00:00:00.000Z" });
  }, 120_000);
  afterEach(() => {
    closed.months = new Set();
  });
  afterAll(async () => {
    if (started) await d.db.update(d.salesSettings).set({ firstPaymentsSince: started });
    await cleanUp();
  }, 120_000);

  type Member = Awaited<ReturnType<typeof makeEmployee>>;
  const day = (n: number) => `2026-03-${String(n).padStart(2, "0")}`;
  const noon = (n: number) => `${day(n)}T10:00:00.000Z`;
  const none = { removed: 0, added: 0 };

  /** A merchant who signed up with this person's link and paid at these moments, saved as they were then. */
  async function shop(member: Member | null, { registered = noon(1), paid, ref }: { registered?: string; paid?: string; ref?: string } = {}) {
    const id = await makeMerchant({ emp: member?.referralCode, ref });
    await d.db.update(d.sellers).set({ createdAt: registered, ...(ref && { referredAt: registered }) }).where(eq(d.sellers.id, id));
    await d.db.delete(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, id));
    await d.db.delete(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, id));
    await d.db.transaction((tx) => s.recordAcquisition(tx, id));
    if (paid) await pay(id, paid);
    return id;
  }
  async function pay(id: string, at: string) {
    await makePayment(id, { at });
    await d.db.transaction((tx) => s.recordFirstPayment(tx, id));
  }
  /** Gives a merchant to somebody, on that day. */
  async function give(id: string, member: Member, n: number, extra: object = {}) {
    expect(await s.moveMerchant(admin, { merchantAccountId: id, memberId: member.id, credit: { registered: false, paying: false }, reason: "Moved", ...extra })).toMatchObject({ ok: true });
    await d.db.execute(sql`UPDATE merchant_acquisition_events SET created_at = ${noon(n)} WHERE merchant_account_id = ${id} AND to_member_id = ${member.id}`);
  }
  const rows = async (id: string, kind = "paying") => (await d.db.select().from(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, id))).filter((row) => row.kind === kind);
  /** Who holds the live credit of each of these merchants. */
  const holders = (ids: string[], kind = "paying") => Promise.all(ids.map(async (id) => (await rows(id, kind)).filter((row) => row.state !== "rejected").map((row) => row.memberId)));

  const end = (member: Member, n: number) => s.setMemberStatus(admin, { memberId: member.id, status: "ended", endedOn: day(n) });
  const correct = (member: Member, n: number) => s.correctLastDay(admin, { memberId: member.id, endedOn: day(n), reason: "Typed wrong" });
  const never = (member: Member) => s.correctLastDay(admin, { memberId: member.id, neverStarted: true, reason: "Never came" });
  const join = (member: Member, n: number) => s.updateMember(admin, { memberId: member.id, joinedOn: day(n) });
  const back = (member: Member, n: number) => s.bringBackMember(admin, { memberId: member.id, joinedOn: day(n) });
  const worker = (from = 1, to?: number) => makeEmployee({ joinedOn: day(from), ...(to !== undefined && { status: "ended", endedOn: day(to) }) });
  const audit = async (member: Member) => (await d.db.select().from(d.adminAuditLog).where(eq(d.adminAuditLog.targetId, member.id))).sort((a, b) => a.createdAt!.localeCompare(b.createdAt!)).at(-1)!;

  it("an earlier last day removes what happened after it, to the minute of the Cairo day", async () => {
    const m = await worker();
    // Cairo is two hours ahead in winter.
    const [r5, rLast, rNext] = [await shop(m, { registered: noon(5) }), await shop(m, { registered: "2026-03-10T21:59:59Z" }), await shop(m, { registered: "2026-03-10T22:00:00Z" })];
    const [pLast, pNext] = [await shop(m, { paid: "2026-03-10T21:59:59Z" }), await shop(m, { paid: "2026-03-10T22:00:00Z" })];
    expect(await end(m, 10)).toEqual({ ok: true, status: "ended", credits: { removed: 2, added: 0 } });
    expect(await holders([r5, rLast, rNext], "registered")).toEqual([[m.id], [m.id], []]);
    expect(await holders([pLast, pNext])).toEqual([[m.id], []]);
    expect(await rows(pNext)).toEqual([expect.objectContaining({ memberId: m.id, state: "rejected", outsideDays: true, reason: REASON, decidedBy: admin, decidedAt: expect.any(String), approvedAt: null })]);
    expect(await audit(m)).toMatchObject({ action: "sales_member_status_set", after: { creditsRemoved: 2, creditsAdded: 0 } });
  });

  it("the last day corrected earlier removes, and corrected later gives back and adds", async () => {
    const m = await worker(1, 20);
    const [p10, p11, p20, p21] = [await shop(m, { paid: noon(10) }), await shop(m, { paid: noon(11) }), await shop(m, { paid: noon(20) }), await shop(m, { paid: noon(21) })];
    const all = [p10, p11, p20, p21];
    expect(await holders(all)).toEqual([[m.id], [m.id], [m.id], []]);
    expect(await correct(m, 10)).toEqual({ ok: true, credits: { removed: 2, added: 0 } });
    expect(await holders(all)).toEqual([[m.id], [], [], []]);
    // This one was paid while the wrong day stood, so it never had a credit.
    const late = await shop(m, { paid: noon(15) });
    expect(await rows(late)).toEqual([]);
    expect(await correct(m, 20)).toEqual({ ok: true, credits: { removed: 0, added: 3 } });
    expect(await holders([...all, late])).toEqual([[m.id], [m.id], [m.id], [], [m.id]]);
    expect(await rows(p11), "the same credit, not a second one").toEqual([expect.objectContaining({ state: "approved", outsideDays: false, reason: REASON, approvedAt: expect.any(String) })]);
    expect(await rows(late)).toEqual([expect.objectContaining({ state: "approved", month: "2026-03", reason: REASON, decidedBy: admin })]);
    expect(await audit(m)).toMatchObject({ action: "sales_member_last_day_set", after: { creditsRemoved: 0, creditsAdded: 3 } });
  });

  it("a later joining day removes what came before it, an earlier one gives it back", async () => {
    const m = await worker();
    const [r9, r10] = [await shop(m, { registered: noon(9) }), await shop(m, { registered: noon(10) })];
    expect(await join(m, 10)).toEqual({ ok: true, credits: { removed: 1, added: 0 } });
    expect(await holders([r9, r10], "registered")).toEqual([[], [m.id]]);
    expect(await audit(m)).toMatchObject({ action: "sales_member_updated", after: { joinedOn: day(10), creditsRemoved: 1, creditsAdded: 0 } });
    expect(await join(m, 9)).toEqual({ ok: true, credits: { removed: 0, added: 1 } });
    expect(await holders([r9, r10], "registered")).toEqual([[m.id], [m.id]]);
    expect(await rows(r9, "registered")).toEqual([expect.objectContaining({ state: "approved", approvedAt: expect.any(String), decidedBy: admin })]);
  });

  it("an earlier joining day adds payments of merchants they had, and the sign-ups of their link", async () => {
    const m = await worker(10);
    const had = await shop(null);
    await give(had, m, 2);
    await pay(had, noon(9));
    const byLink = await shop(m, { registered: noon(9) });
    // Paid on a day that counted all along: only the lost sign-up kept it from them.
    const paidLater = await shop(m, { registered: noon(8), paid: noon(12) });
    expect(await holders([paidLater])).toEqual([[]]);
    expect(await join(m, 1)).toEqual({ ok: true, credits: { removed: 0, added: 4 } });
    expect(await holders([had, paidLater])).toEqual([[m.id], [m.id]]);
    expect(await holders([byLink, paidLater], "registered")).toEqual([[m.id], [m.id]]);
  });

  it("coming back adds from the new first day, never the gap", async () => {
    const m = await worker(1, 10);
    const [r5, p14, p15] = [await shop(m, { registered: noon(5) }), await shop(m, { paid: noon(14) }), await shop(m, { paid: noon(15) })];
    expect(await back(m, 15)).toEqual({ ok: true, status: "invited", credits: { removed: 0, added: 1 } });
    expect(await holders([p14, p15])).toEqual([[], [m.id]]);
    expect(await holders([r5], "registered")).toEqual([[m.id]]);
    expect(await audit(m)).toMatchObject({ action: "sales_member_returned", after: { creditsRemoved: 0, creditsAdded: 1 } });
  });

  describe("sign-ups of their link while a wrong day stood", () => {
    const origin = async (id: string) => (await d.db.select().from(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, id)))[0]!;

    it("become theirs when the last day is corrected, once, as the preview said", async () => {
      const m = await worker(1, 10);
      const id = await shop(m, { registered: noon(12), paid: noon(14) });
      const after = await shop(m, { registered: noon(21) });
      expect(await origin(id)).toMatchObject({ ownerKind: "none", ownerMemberId: null });
      const change = (q?: import("./access.server").Tx) => s.correctLastDay(admin, { memberId: m.id, endedOn: day(20), reason: "Typed wrong" }, q);
      const answer = { ok: true, credits: { removed: 0, added: 2 } };
      expect(await access.undone(d.db, change)).toEqual(answer);
      expect(await origin(id)).toMatchObject({ ownerKind: "none" });
      expect(await change()).toEqual(answer);
      expect(await origin(id)).toMatchObject({ ownerKind: "employee", ownerMemberId: m.id, source: "employee_link", method: "link" });
      expect(await d.db.$count(d.merchantAcquisitionEvents, eq(d.merchantAcquisitionEvents.merchantAccountId, id)), "no move").toBe(0);
      expect(await origin(after)).toMatchObject({ ownerKind: "none" });
      expect(await change()).toEqual({ ok: true });
      expect(await correct(m, 10)).toMatchObject({ credits: { removed: 2 } });
      expect(await correct(m, 20)).toMatchObject({ credits: { added: 2 } });
      expect([await holders([id], "registered"), await holders([id])]).toEqual([[[m.id]], [[m.id]]]);
      expect([await rows(id, "registered"), await rows(id)].map((list) => list.length)).toEqual([1, 1]);
    });

    it("become theirs when they were brought back late, but not those of the gap", async () => {
      const m = await worker(1, 10);
      const [gap, id] = [await shop(m, { registered: noon(14) }), await shop(m, { registered: noon(16) })];
      expect(await back(m, 15)).toMatchObject({ ok: true, credits: { removed: 0, added: 1 } });
      expect(await holders([gap, id], "registered")).toEqual([[], [m.id]]);
    });

    it("stay as they are for a partner's merchant, their own shop, one an admin moved, and another person's link", async () => {
      const login = await makeLogin();
      await createPartners(login.id);
      const [partner] = await d.db.select().from(d.partners).where(eq(d.partners.id, login.id));
      const [m, n, other] = [await worker(1, 10), await worker(), await worker(1, 10)];
      const ids = [await shop(m, { registered: noon(12), ref: partner!.referralCode }), await shop(m, { registered: noon(12) }), await shop(m, { registered: noon(12) }), await shop(other, { registered: noon(12) })];
      const [ofPartner, own, moved] = ids as [string, string, string];
      await d.db.update(d.salesMembers).set({ phone: "01055518181" }).where(eq(d.salesMembers.id, m.id));
      await d.db.update(d.sellers).set({ supportPhone: "+201055518181" }).where(eq(d.sellers.id, own));
      await give(moved, n, 13);
      const before = await Promise.all(ids.map(origin));
      expect(before[0]).toMatchObject({ ownerKind: "partner", ownerPartnerId: partner!.id });
      expect(await correct(m, 20)).toEqual({ ok: true, credits: none });
      expect(await Promise.all(ids.map(origin))).toEqual(before);
      expect(await holders([ofPartner, ...ids.slice(1)], "registered")).toEqual([[], [], [], []]);
    });

    it("stay as they are when the month is closed", async () => {
      const m = await worker(1, 10);
      const id = await shop(m, { registered: noon(12) });
      closed.months = new Set(["2026-03"]);
      expect(await correct(m, 20)).toEqual({ ok: false, error: "month_closed" });
      expect(await origin(id)).toMatchObject({ ownerKind: "none" });
    });
  });

  it("with two periods, moving the second leaves the first and the gap alone", async () => {
    const m = await worker(20);
    await d.db.insert(d.salesMemberPeriods).values({ memberId: m.id, joinedOn: day(1), endedOn: day(10) });
    const all = [await shop(m, { paid: noon(5) }), await shop(m, { paid: noon(12) }), await shop(m, { paid: noon(17) }), await shop(m, { paid: noon(22) })];
    expect(await holders(all)).toEqual([[m.id], [], [], [m.id]]);
    expect(await join(m, 15)).toMatchObject({ credits: { removed: 0, added: 1 } });
    expect(await holders(all)).toEqual([[m.id], [], [m.id], [m.id]]);
    expect(await join(m, 25)).toMatchObject({ credits: { removed: 2, added: 0 } });
    expect(await holders(all)).toEqual([[m.id], [], [], []]);
    expect(await join(m, 10)).toEqual({ ok: false, error: "before_last_day" });
  });

  it("never started takes everything, and the right day gives it back", async () => {
    const m = await worker(1, 20);
    const id = await shop(m, { registered: noon(1), paid: noon(6) });
    expect(await never(m)).toEqual({ ok: true, credits: { removed: 2, added: 0 } });
    expect(await holders([id])).toEqual([[]]);
    expect(await correct(m, 5)).toEqual({ ok: true, credits: { removed: 0, added: 1 } });
    expect([await holders([id], "registered"), await holders([id])]).toEqual([[[m.id]], [[]]]);
  });

  it("goes by who had the merchant at that moment, and never makes a second live credit", async () => {
    const [m, n] = [await worker(1, 10), await worker()];
    const [before, after, claimed] = [await shop(m, { paid: noon(11) }), await shop(m), await shop(m, { paid: noon(11) })];
    await give(before, n, 12);
    await give(after, n, 12);
    await pay(after, noon(13));
    await give(claimed, n, 12, { credit: { registered: false, paying: true } });
    expect(await holders([before, after, claimed])).toEqual([[], [n.id], [n.id]]);
    expect(await correct(m, 20)).toEqual({ ok: true, credits: { removed: 0, added: 1 } });
    expect(await holders([before, after, claimed])).toEqual([[m.id], [n.id], [n.id]]);
    // Nor by giving an old one back: somebody else got it while it was out.
    const kept = await shop(m, { paid: noon(15) });
    expect(await correct(m, 10)).toMatchObject({ credits: { removed: 2 } });
    await give(kept, n, 16, { credit: { registered: false, paying: true } });
    expect(await correct(m, 20)).toMatchObject({ credits: { removed: 0, added: 1 } });
    expect(await holders([kept])).toEqual([[n.id]]);
  });

  it("adds nothing while a partner earned, unless both were approved by then", async () => {
    const login = await makeLogin();
    await createPartners(login.id);
    const [partner] = await d.db.select().from(d.partners).where(eq(d.partners.id, login.id));
    const m = await worker(10);
    const [alone, both] = [await shop(null, { ref: partner!.referralCode }), await shop(null, { ref: partner!.referralCode })];
    await give(alone, m, 2);
    await give(both, m, 2, { doubleReward: { reason: "Both worked on it" } });
    for (const id of [alone, both]) await pay(id, noon(5));
    expect(await holders([alone, both])).toEqual([[], []]);
    expect(await join(m, 1)).toEqual({ ok: true, credits: { removed: 0, added: 1 } });
    expect(await holders([alone, both])).toEqual([[], [m.id]]);
  });

  it("adds nothing for their own shop, an old customer or a merchant who is gone", async () => {
    const m = await worker(10);
    const [own, old] = [await shop(null), await shop(null)];
    for (const id of [own, old]) await give(id, m, 2);
    await d.db.update(d.salesMembers).set({ phone: "01055517171" }).where(eq(d.salesMembers.id, m.id));
    await d.db.update(d.sellers).set({ supportPhone: "+201055517171" }).where(eq(d.sellers.id, own));
    for (const id of [own, old]) await pay(id, noon(5));
    await d.db.update(d.merchantFirstPayments).set({ rewardable: false }).where(eq(d.merchantFirstPayments.merchantAccountId, old));
    expect(await join(m, 1)).toEqual({ ok: true, credits: none });
    expect(await holders([own, old])).toEqual([[], []]);
  });

  it("a credit rejected by hand never comes back by itself, and isn't counted", async () => {
    const m = await worker();
    const [first, second] = [await shop(m, { paid: noon(15) }), await shop(m, { paid: noon(16) })];
    const reject = async (id: string) => expect(await s.decideCredit(admin, { creditId: (await rows(id))[0]!.id, decision: "reject", reason: REASON })).toMatchObject({ ok: true });
    // Even with the very words of the rule.
    await reject(first);
    expect(await end(m, 10)).toMatchObject({ credits: { removed: 1, added: 0 } });
    expect(await correct(m, 20)).toMatchObject({ credits: { removed: 0, added: 1 } });
    expect(await holders([first, second])).toEqual([[], [m.id]]);
    // Outside their days nobody can take a decision back either.
    await correct(m, 10);
    for (const id of [first, second]) expect(await s.decideCredit(admin, { creditId: (await rows(id))[0]!.id, decision: "reopen", reason: "It is real" })).toEqual({ ok: false, error: "not_employed" });
  });

  it("a payment comes back by the waiting rule, and what an admin held stays held", async () => {
    const today = cairoDate(new Date());
    const ago = (days: number) => `${addCalendarDays(today, -days)}T10:00:00.000Z`;
    const m = await worker();
    const all = [await shop(m, { paid: ago(20) }), await shop(m, { paid: ago(5) }), await shop(m, { paid: ago(19) }), await shop(m, { paid: ago(18) })];
    const [, , leaving, held] = all as [string, string, string, string];
    await d.db.insert(d.sellerAccountDeletions).values({ sellerId: leaving, email: "x@example.test", purgeAfter: ago(-30) });
    const heldId = (await rows(held))[0]!.id;
    await s.decideCredit(admin, { creditId: heldId, decision: "reject", reason: "Looks fake" });
    await s.decideCredit(admin, { creditId: heldId, decision: "reopen", reason: "Asked for papers" });
    expect(await s.setMemberStatus(admin, { memberId: m.id, status: "ended", endedOn: addCalendarDays(today, -30) })).toMatchObject({ credits: { removed: 4 } });
    expect(await s.correctLastDay(admin, { memberId: m.id, endedOn: today, reason: "Typed wrong" })).toMatchObject({ credits: { added: 4 } });
    expect(await Promise.all(all.map(async (id) => { const [{ state, flag }] = (await rows(id)) as [{ state: string; flag: string | null }]; return [state, flag]; }))).toEqual([
      ["approved", null],
      ["pending", null],
      ["pending", "account_deletion"],
      ["pending", "reopened"],
    ]);
    await d.db.delete(d.sellerAccountDeletions).where(eq(d.sellerAccountDeletions.sellerId, leaving));
  });

  describe("a closed month in the days that change", () => {
    it.each([
      ["ending", () => worker(), (m: Member) => end(m, 10)],
      ["correcting the last day", () => worker(1, 20), (m: Member) => correct(m, 10)],
      ["never started", () => worker(1, 20), never],
      ["a later joining day", () => worker(), (m: Member) => join(m, 10)],
      ["an earlier joining day", () => worker(10), (m: Member) => join(m, 1)],
      ["coming back", () => worker(1, 10), (m: Member) => back(m, 15)],
    ])("%s is refused and changes nothing", async (_, make, change) => {
      const m = await make();
      const id = await shop(m, { registered: noon(1), paid: noon(15) });
      const state = async () => [await d.db.select().from(d.salesMembers).where(eq(d.salesMembers.id, m.id)), await rows(id), await rows(id, "registered"), await d.db.$count(d.adminAuditLog, eq(d.adminAuditLog.targetId, m.id))];
      const before = await state();
      closed.months = new Set(["2026-03"]);
      expect(await change(m)).toEqual({ ok: false, error: "month_closed" });
      expect(await state()).toEqual(before);
      closed.months = new Set(["2026-02"]);
      expect(await change(m), "another month doesn't matter").toMatchObject({ ok: true });
    });

    it("nor may a credit that counts in a closed month change", async () => {
      const m = await worker();
      const id = await shop(m, { paid: noon(15) });
      await d.db.update(d.salesCredits).set({ month: "2026-04" }).where(eq(d.salesCredits.merchantAccountId, id));
      closed.months = new Set(["2026-04"]);
      expect(await join(m, 20)).toEqual({ ok: false, error: "month_closed" });
      expect(await holders([id])).toEqual([[m.id]]);
    });
  });

  it("the preview says the same numbers and saves nothing", async () => {
    const m = await worker();
    const id = await shop(m, { paid: noon(15) });
    const before = await d.db.select().from(d.salesMembers).where(eq(d.salesMembers.id, m.id));
    const change = (q: import("./access.server").Tx) => s.setMemberStatus(admin, { memberId: m.id, status: "ended", endedOn: day(10) }, q);
    expect(await access.undone(d.db, change)).toEqual({ ok: true, status: "ended", credits: { removed: 1, added: 0 } });
    expect(await d.db.select().from(d.salesMembers).where(eq(d.salesMembers.id, m.id))).toEqual(before);
    expect(await holders([id])).toEqual([[m.id]]);
    expect(await d.db.$count(d.adminAuditLog, eq(d.adminAuditLog.targetId, m.id))).toBe(0);
    expect(await d.db.transaction(change)).toMatchObject({ credits: { removed: 1, added: 0 } });
    expect(await access.undone(d.db, change), "a refusal is the answer").toEqual({ ok: false, error: "ended" });
  });

  it("other changes touch no credit", async () => {
    const m = await worker();
    const id = await shop(m, { paid: noon(15) });
    const before = await rows(id);
    expect(await s.updateMember(admin, { memberId: m.id, name: "Hoda", joinedOn: day(1) })).toEqual({ ok: true });
    expect(await s.setMemberStatus(admin, { memberId: m.id, status: "paused" })).toEqual({ ok: true, status: "paused" });
    expect(await rows(id)).toEqual(before);
  });
});
