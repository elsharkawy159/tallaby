import { randomInt, randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createPartners } from "../../../../db/src/testing/auth-users";
import { addCalendarDays, cairoDate } from "../../emails/seller-insights.lib";
import type { Tx } from "../access.server";
import { salesFixtures } from "../testing";

/** Who gets a merchant who was invited (F-202d, 0251; spec section 8). Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

const phoneNumber = () => `010${String(randomInt(1e8)).padStart(8, "0")}`;

describe.skipIf(!TEST_DATABASE_URL)("who an invite counts for (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let o: typeof import("../origin.server");
  let s: typeof import("../server");
  let ensure: typeof import("../../sellers/ensure-seller-account");
  const { makeLogin, makeAdmin, makeEmployee, makePayment, track, cleanUp } = salesFixtures(() => d);
  const today = cairoDate(new Date());
  const senders: string[] = [];
  let logged: unknown[][] = [];
  let admin: string;

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    o = await import("../origin.server");
    s = await import("../server");
    ensure = await import("../../sellers/ensure-seller-account");
    admin = (await makeAdmin("sales.manage")).id;
    vi.spyOn(console, "error").mockImplementation((...args) => void logged.push(args));
  }, 120_000);
  afterEach(() => {
    logged = [];
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    if (senders.length) await d.db.delete(d.merchantInvites).where(inArray(d.merchantInvites.senderId, senders));
    await cleanUp();
  }, 120_000);

  const at = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
  async function makePartner(values: Partial<typeof d.partners.$inferInsert> = {}) {
    const login = await makeLogin();
    await createPartners(login.id);
    senders.push(login.id);
    const [row] = await d.db.update(d.partners).set({ termsAcceptedAt: at(-100), ...values }).where(eq(d.partners.id, login.id)).returning();
    return { ...login, code: row!.referralCode };
  }
  async function makeMember(values: Parameters<typeof makeEmployee>[0] = {}) {
    const row = await makeEmployee(values);
    senders.push(row.id);
    return row;
  }
  type Values = Partial<typeof d.merchantInvites.$inferInsert>;
  async function invite(kind: "partner" | "employee", senderId: string, email: string, values: Values = {}) {
    const [row] = await d.db
      .insert(d.merchantInvites)
      .values({ senderKind: kind, senderId, channel: "email", email, emailNormalized: email.toLowerCase(), state: "sent", createdAt: at(-1), sentAt: at(-1), expiresAt: at(10), ...values })
      .returning({ id: d.merchantInvites.id });
    return row!.id;
  }
  type SignUp = { ref?: string; emp?: string; opened?: string; phone?: string; login?: { id: string; email: string } };
  /** A real sign-up. The store must exist after it, whatever the case is about. */
  async function signUp({ ref, emp, opened, phone, login }: SignUp = {}, q?: Tx) {
    const user = login ?? (await makeLogin());
    track.merchant(user.id);
    const result = await ensure.ensureSellerAccount(
      { userId: user.id, email: user.email, subdomain: `si-${user.id.slice(0, 13)}`, phone: phone ?? phoneNumber(), referralCode: ref, origin: { ...(emp && { emp }), ...(opened && { invite: opened }) } },
      q ?? d.db,
    );
    expect(result).toMatchObject({ success: true, data: { created: true, storeId: expect.any(String) } });
    return user.id;
  }
  const seller = async (id: string) => (await d.db.select().from(d.sellers).where(eq(d.sellers.id, id)))[0]!;
  const acquisition = async (id: string) => (await d.db.select().from(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, id)))[0]!;
  const credits = (id: string) => d.db.select().from(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, id));
  const row = async (id: string) => (await d.db.select().from(d.merchantInvites).where(eq(d.merchantInvites.id, id)))[0]!;
  const nobody = { ownerKind: "none", ownerPartnerId: null, ownerMemberId: null, inviteId: null, conflictMemberId: null, method: null };

  it("partner's code or link, partner's invite, employee's invite, employee's link: each beats the next", async () => {
    const [linked, inviting, mona, hoda] = [await makePartner(), await makePartner(), await makeMember(), await makeMember()];
    async function winner({ ref, byPartner, byEmployee, emp }: { ref?: string; byPartner?: boolean; byEmployee?: boolean; emp?: string }) {
      const login = await makeLogin();
      const partnerInvite = byPartner ? await invite("partner", inviting.id, login.email) : null;
      const memberInvite = byEmployee ? await invite("employee", mona.id, login.email) : null;
      const id = await signUp({ login, ref, emp });
      return { id, partnerInvite, memberInvite, saved: await acquisition(id), referredBy: (await seller(id)).referredBySellerId };
    }
    const emp = hoda.referralCode;
    const all = await winner({ ref: linked.code, byPartner: true, byEmployee: true, emp });
    expect(all.referredBy).toBe(linked.id);
    expect(all.saved).toMatchObject({ ownerPartnerId: linked.id, source: "partner_link", method: "link", inviteId: null, conflictMemberId: mona.id, conflictSource: "employee_invite" });
    expect(await credits(all.id)).toEqual([]);

    const second = await winner({ byPartner: true, byEmployee: true, emp });
    expect(second.referredBy).toBe(inviting.id);
    expect((await seller(second.id)).referredAt).toBeTruthy();
    expect(second.saved, "the partner owns, the conflict is saved").toMatchObject({ ownerKind: "partner", ownerPartnerId: inviting.id, source: "partner_invite", method: "invite", inviteId: second.partnerInvite, conflictMemberId: mona.id, conflictSource: "employee_invite" });
    expect(await credits(second.id)).toEqual([]);
    expect(await row(second.partnerInvite!)).toMatchObject({ state: "registered", merchantAccountId: second.id, registeredAt: (await seller(second.id)).createdAt });
    expect(await row(second.memberInvite!)).toMatchObject({ state: "registered", merchantAccountId: second.id });
    const bell = await d.db.execute(sql`SELECT 1 FROM partner_notifications WHERE partner_id = ${inviting.id} AND dedupe_key = ${`merchant_signed_up:${second.id}`}`);
    expect(bell, "told like after a link").toHaveLength(1);

    const third = await winner({ byEmployee: true, emp });
    expect(third.referredBy).toBeNull();
    expect(third.saved).toMatchObject({ ownerKind: "employee", ownerMemberId: mona.id, source: "employee_invite", method: "invite", inviteId: third.memberInvite, conflictMemberId: null });
    expect(await credits(third.id)).toEqual([expect.objectContaining({ memberId: mona.id, kind: "registered", state: "approved" })]);

    expect((await winner({ emp })).saved).toMatchObject({ ownerMemberId: hoda.id, source: "employee_link", method: "link", inviteId: null });
    expect(logged).toEqual([]);
  });

  it("a partner's link stays a link when they also sent an invite, which shows as signed up", async () => {
    const partner = await makePartner();
    const login = await makeLogin();
    const id = await invite("partner", partner.id, login.email);
    await signUp({ login, ref: partner.code, opened: id });
    expect(await acquisition(login.id)).toMatchObject({ ownerPartnerId: partner.id, source: "partner_link", method: "link", inviteId: null });
    expect((await seller(login.id)).signupOrigin).toEqual({ invite: id });
    expect(await row(id)).toMatchObject({ state: "registered", merchantAccountId: login.id });
  });

  it("without the link, the oldest of two partners wins; the one that was opened comes first", async () => {
    const [a, b] = [await makePartner(), await makePartner()];
    const pair = async (email: string) => [await invite("partner", b.id, email, { createdAt: at(-1) }), await invite("partner", a.id, email, { createdAt: at(-32) })] as const;
    const [one, two] = [await makeLogin(), await makeLogin()];
    await pair(one.email);
    await signUp({ login: one });
    expect((await seller(one.id)).referredBySellerId).toBe(a.id);
    const [newer, older] = await pair(two.email);
    await signUp({ login: two, opened: newer });
    expect((await seller(two.id)).referredBySellerId).toBe(b.id);
    expect(await acquisition(two.id)).toMatchObject({ ownerPartnerId: b.id, inviteId: newer });
    expect((await row(older)).state, "nobody signed up from it").toBe("sent");
  });

  it("an invite counts only for its own address, and only once that is confirmed", async () => {
    const [partner, member] = [await makePartner(), await makeMember()];
    const somebody = `other-${randomUUID()}@example.test`;
    const ids = [await invite("partner", partner.id, somebody), await invite("employee", member.id, somebody)];
    for (const opened of [...ids, randomUUID()]) {
      const id = await signUp({ opened });
      expect(await acquisition(id), "an id is no proof").toMatchObject(nobody);
      expect((await seller(id)).referredBySellerId).toBeNull();
    }
    const login = await makeLogin({ confirmed: false });
    await invite("partner", partner.id, login.email);
    await invite("employee", member.id, login.email);
    await signUp({ login });
    expect(await acquisition(login.id)).toMatchObject(nobody);
    expect((await seller(login.id)).referredBySellerId).toBeNull();
    expect((await row(ids[0]!)).state).toBe("sent");
  });

  it("a browser can't say that a partner's invite brought it", async () => {
    const partner = await makePartner();
    const login = await makeLogin();
    track.merchant(login.id);
    await ensure.ensureSellerAccount({ userId: login.id, email: login.email, subdomain: `si-${login.id.slice(0, 13)}`, phone: phoneNumber(), referralCode: partner.code, origin: { partnerInvite: randomUUID() } });
    expect((await seller(login.id)).signupOrigin).toEqual({});
    expect(await acquisition(login.id)).toMatchObject({ source: "partner_link", inviteId: null });
  });

  it("an expired, cancelled, undelivered, later or somebody else's invite gives nothing", async () => {
    const [partner, member] = [await makePartner(), await makeMember()];
    const useless: [string, Values][] = [
      ["expired", { expiresAt: at(-0.01) }],
      ["cancelled", { state: "cancelled", endedAt: at(-0.01) }],
      ["not delivered", { state: "not_delivered", notDeliveredReason: "other_partner", endedAt: at(-1), sentAt: null }],
      ["sent after the sign-up", { createdAt: at(1) }],
      ["of an account that was deleted", { state: "registered", registeredAt: at(-0.5), merchantAccountId: randomUUID() }],
    ];
    for (const [name, values] of useless) {
      const login = await makeLogin();
      const opened = await invite("partner", partner.id, login.email, values);
      await invite("employee", member.id, login.email, values.notDeliveredReason ? { ...values, notDeliveredReason: "team" } : values);
      await signUp({ login, opened });
      expect(await acquisition(login.id), name).toMatchObject(nobody);
      expect((await seller(login.id)).referredBySellerId, name).toBeNull();
      expect((await row(opened)).state, name).toBe(values.state ?? "sent");
    }
  });

  it("a partner's invite is refused like their code: own phone, closed, or working here now", async () => {
    const referredBy = async (partner: { id: string }, phone?: string) => {
      const login = await makeLogin();
      await invite("partner", partner.id, login.email);
      return (await seller(await signUp({ login, phone }))).referredBySellerId;
    };
    const partner = await makePartner({ phone: "01012345678" });
    expect(await referredBy(partner, "+20 101 234 5678")).toBeNull();
    expect(await referredBy(partner)).toBe(partner.id);
    await d.db.update(d.partners).set({ status: "suspended" }).where(eq(d.partners.id, partner.id));
    expect(await referredBy(partner), "sent before the suspension").toBe(partner.id);
    await d.db.update(d.partners).set({ status: "closed" }).where(eq(d.partners.id, partner.id));
    expect(await referredBy(partner)).toBeNull();
    const working = await makePartner();
    await makeMember({ userId: working.id, linkedAt: at(-1) });
    expect(await referredBy(working)).toBeNull();
    const own = await makePartner();
    await invite("partner", own.id, own.email);
    expect((await seller(await signUp({ login: own }))).referredBySellerId, "their own login").toBeNull();

    // The next in line gets the merchant.
    const login = await makeLogin();
    const next = await makePartner();
    await invite("partner", working.id, login.email, { createdAt: at(-40) });
    await invite("partner", next.id, login.email);
    expect((await seller(await signUp({ login, ref: working.code }))).referredBySellerId).toBe(next.id);
  });

  it("an ended employee's invites stop counting that day, a paused one's count, and nobody's own shop does", async () => {
    const owner = async (values: Parameters<typeof makeEmployee>[0], phone?: string) => {
      const member = await makeMember(values);
      const login = await makeLogin();
      await invite("employee", member.id, login.email);
      return (await acquisition(await signUp({ login, phone }))).ownerMemberId === member.id;
    };
    expect(await owner({ status: "ended", endedOn: addCalendarDays(today, -1) })).toBe(false);
    expect(await owner({ status: "ended", endedOn: today }), "their last day").toBe(true);
    expect(await owner({ status: "paused" })).toBe(true);
    expect(await owner({ phone: "01055501234" }, "+201055501234")).toBe(false);
    // The colleague who invited them after that gets the merchant.
    const login = await makeLogin();
    const [gone, here] = [await makeMember({ status: "ended", endedOn: addCalendarDays(today, -1) }), await makeMember()];
    await invite("employee", gone.id, login.email, { createdAt: at(-5) });
    await invite("employee", here.id, login.email);
    expect(await acquisition(await signUp({ login }))).toMatchObject({ ownerMemberId: here.id });
  });

  it("a merchant without an invite: `referred_by` and the saved origin exactly as before", async () => {
    const [partner, member] = [await makePartner(), await makeMember()];
    const byLink = await signUp({ ref: partner.code, emp: member.referralCode });
    expect(await seller(byLink)).toMatchObject({ referredBySellerId: partner.id, signupOrigin: { emp: member.referralCode } });
    const byNobody = await signUp();
    expect(await seller(byNobody)).toMatchObject({ referredBySellerId: null, referredAt: null, signupOrigin: {} });
    expect(await acquisition(byNobody)).toMatchObject(nobody);
  });

  describe("a failure", () => {
    async function undone(test: (tx: Tx) => Promise<void>) {
      const stop = new Error("undo");
      await d.db.transaction(async (tx) => { await test(tx); throw stop; }).catch((error) => { if (error !== stop) throw error; });
    }

    it.each([
      ["a missing table", "42P01", (tx: Tx) => tx.execute(sql`ALTER TABLE merchant_invites RENAME TO gone`)],
      ["a table without its columns", "42703", (tx: Tx) => tx.execute(sql`ALTER TABLE merchant_invites RENAME COLUMN ended_at TO gone`)],
    ])("inside never stops the sign-up: %s", async (_, code, breakIt) => {
      const partner = await makePartner();
      const [invited, linked] = [await makeLogin(), await makeLogin()];
      await invite("partner", partner.id, invited.email);
      await undone(async (tx) => {
        await breakIt(tx);
        for (const [login, ref] of [[invited, undefined], [linked, partner.code]] as const) {
          await signUp({ login, ref, phone: "01012340000" }, tx);
          const [saved] = await tx.select().from(d.sellers).where(eq(d.sellers.id, login.id));
          expect(saved!.referredBySellerId, "as without invites").toBe(ref ? partner.id : null);
          expect(await tx.select().from(d.stores).where(eq(d.stores.sellerId, login.id))).toHaveLength(1);
        }
        const text = JSON.stringify(logged);
        expect(text).toContain(code);
        expect(text).toContain("could not look for a partner's invite");
        expect(text).not.toMatch(/01012340000|@example/i);
      });
    });

    it("a sign-up doesn't wait for a locked invite, and the repair decides as the sign-up would have", async () => {
      const [partner, member] = [await makePartner(), await makeMember()];
      const [one, two] = [await makeLogin(), await makeLogin()];
      const ids = [await invite("partner", partner.id, one.email), await invite("employee", member.id, two.email)];
      const started = Date.now();
      await d.db.transaction(async (tx) => {
        await tx.select().from(d.merchantInvites).where(inArray(d.merchantInvites.id, ids)).for("update");
        await signUp({ login: one });
        await signUp({ login: two });
      });
      expect(Date.now() - started).toBeLessThan(4000);
      expect((await seller(one.id)).referredBySellerId, "the partner is saved all the same").toBe(partner.id);
      expect([await acquisition(one.id), await acquisition(two.id)]).toEqual([undefined, undefined]);

      // By the time of the repair the invites are cancelled and the employee is gone; then they counted.
      await d.db.update(d.merchantInvites).set({ state: "cancelled", endedAt: at(0), expiresAt: at(0) }).where(inArray(d.merchantInvites.id, ids));
      await d.db.update(d.sellers).set({ createdAt: at(-0.5) }).where(inArray(d.sellers.id, [one.id, two.id]));
      const joined = addCalendarDays(today, -30);
      await d.db.update(d.salesMembers).set({ joinedOn: joined, status: "ended", endedOn: cairoDate(new Date(at(-0.5))) }).where(eq(d.salesMembers.id, member.id));
      const [start] = await d.db.select().from(d.platformSwitches).where(eq(d.platformSwitches.key, "sales_origin_repair"));
      try {
        await d.db.update(d.platformSwitches).set({ changedAt: at(-1) }).where(eq(d.platformSwitches.key, "sales_origin_repair"));
        await o.repairAcquisitions();
      } finally {
        await d.db.update(d.platformSwitches).set({ changedAt: start!.changedAt }).where(eq(d.platformSwitches.key, "sales_origin_repair"));
      }
      expect(await acquisition(one.id)).toMatchObject({ ownerPartnerId: partner.id, source: "partner_invite", inviteId: ids[0] });
      expect(await acquisition(two.id)).toMatchObject({ ownerMemberId: member.id, source: "employee_invite", inviteId: ids[1] });
      expect(await row(ids[1]!)).toMatchObject({ state: "registered", endedAt: null, merchantAccountId: two.id });
    });
  });

  it("a merchant lost because a working day was wrong comes back from an invite, with their payment", async () => {
    const day = (n: number) => `2026-03-${String(n).padStart(2, "0")}`;
    const noon = (n: number) => `${day(n)}T10:00:00.000Z`;
    const [{ firstPaymentsSince }] = (await d.db.select().from(d.salesSettings)) as [typeof d.salesSettings.$inferSelect];
    await d.db.update(d.salesSettings).set({ firstPaymentsSince: "2026-01-01T00:00:00.000Z" });
    try {
      const member = await makeMember({ joinedOn: day(1), status: "ended", endedOn: day(10) });
      const other = await makeMember({ joinedOn: day(1) });
      /** Invited on the 9th, registered on the 12th. */
      async function lost(ends = 23) {
        const login = await makeLogin();
        await signUp({ login });
        const id = await invite("employee", member.id, login.email, { createdAt: noon(9), sentAt: noon(9), expiresAt: noon(ends) });
        await d.db.update(d.sellers).set({ createdAt: noon(12) }).where(eq(d.sellers.id, login.id));
        await d.db.delete(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, login.id));
        await d.db.transaction((tx) => s.recordAcquisition(tx, login.id));
        return { merchant: login.id, email: login.email, invite: id };
      }
      const [theirs, tooLate, taken] = [await lost(), await lost(11), await lost()];
      await makePayment(theirs.merchant, { at: noon(14) });
      await d.db.transaction((tx) => s.recordFirstPayment(tx, theirs.merchant));
      expect(await acquisition(theirs.merchant)).toMatchObject(nobody);
      expect(await credits(theirs.merchant)).toEqual([]);
      expect(await s.moveMerchant(admin, { merchantAccountId: taken.merchant, memberId: other.id, credit: { registered: false, paying: false }, reason: "Given by hand" })).toMatchObject({ ok: true });

      expect(await s.correctLastDay(admin, { memberId: member.id, endedOn: day(20), reason: "Typed wrong" })).toEqual({ ok: true, credits: { removed: 0, added: 2 } });
      expect(await acquisition(theirs.merchant)).toMatchObject({ ownerMemberId: member.id, source: "employee_invite", method: "invite", inviteId: theirs.invite });
      expect((await credits(theirs.merchant)).map((credit) => [credit.kind, credit.memberId]).sort()).toEqual([["paying", member.id], ["registered", member.id]]);
      expect(await row(theirs.invite)).toMatchObject({ state: "registered", merchantAccountId: theirs.merchant });
      expect(await acquisition(tooLate.merchant)).toMatchObject(nobody);
      expect(await acquisition(taken.merchant)).toMatchObject({ ownerMemberId: other.id });
    } finally {
      await d.db.update(d.salesSettings).set({ firstPaymentsSince });
    }
  });
});
