import { randomInt, randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createPartners } from "../../../../db/src/testing/auth-users";
import { addCalendarDays, cairoDate } from "../../emails/seller-insights.lib";
import type { Tx } from "../access.server";
import { salesFixtures } from "../testing";
import { hashOf } from "../token.server";

/** Who gets a merchant who was invited (F-202d, 0251; spec section 8). Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

/** What fails while a test says so: the look for a partner's invite, or the question whether a partner works here (all of them, or these). */
const broken = vi.hoisted(() => ({ look: false, employment: false as boolean | string[] }));
const stopped = () => Object.assign(new Error("canceling statement due to statement timeout"), { code: "57014" });
vi.mock("./claims.server", async (original) => {
  const real = await original<typeof import("./claims.server")>();
  return { ...real, partnerInvites: async (...args: Parameters<typeof real.partnerInvites>) => { if (broken.look) throw stopped(); return real.partnerInvites(...args); } };
});
vi.mock("../employment.server", async (original) => {
  const real = await original<typeof import("../employment.server")>();
  return { ...real, isEmployedLogin: async (...args: Parameters<typeof real.isEmployedLogin>) => { if (Array.isArray(broken.employment) ? broken.employment.includes(args[1].userId!) : broken.employment) throw stopped(); return real.isEmployedLogin(...args); } };
});

const phoneNumber = () => `010${String(randomInt(1e8)).padStart(8, "0")}`;

describe.skipIf(!TEST_DATABASE_URL)("who an invite counts for (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let o: typeof import("../origin.server");
  let s: typeof import("../server");
  let ensure: typeof import("../../sellers/ensure-seller-account");
  let money: typeof import("../../partners/money.server");
  const { makeLogin, makeAdmin, makeEmployee, makePayment, changeEmail, track, cleanUp } = salesFixtures(() => d);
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
    money = await import("../../partners/money.server");
    admin = (await makeAdmin("sales.manage")).id;
    vi.spyOn(console, "error").mockImplementation((...args) => void logged.push(args));
  }, 120_000);
  afterEach(() => {
    Object.assign(broken, { look: false, employment: false });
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
      .values({ senderKind: kind, senderId, channel: "email", email, emailHash: hashOf(email.toLowerCase()), state: "sent", createdAt: at(-1), sentAt: at(-1), expiresAt: at(10), ...values })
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
  const emailNow = async (id: string) => (await d.db.execute<{ email: string }>(sql`SELECT email FROM auth.users WHERE id = ${id}`))[0]!.email;
  const seller = async (id: string) => (await d.db.select().from(d.sellers).where(eq(d.sellers.id, id)))[0]!;
  const acquisition = async (id: string) => (await d.db.select().from(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, id)))[0]!;
  const credits = (id: string) => d.db.select().from(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, id));
  const row = async (id: string) => (await d.db.select().from(d.merchantInvites).where(eq(d.merchantInvites.id, id)))[0]!;
  const emailHash = (login: { email: string }) => hashOf(login.email.toLowerCase());
  const record = (id: string) => d.db.transaction((tx) => s.recordAcquisition(tx, id));
  const forget = (id: string) => d.db.delete(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, id));
  /** The daily repair, as if 0248 had run three days ago. */
  async function repair<T>(run: () => Promise<T>): Promise<T> {
    const which = eq(d.platformSwitches.key, "sales_origin_repair");
    const [start] = await d.db.select().from(d.platformSwitches).where(which);
    try {
      await d.db.update(d.platformSwitches).set({ changedAt: at(-3) }).where(which);
      return await run();
    } finally {
      await d.db.update(d.platformSwitches).set({ changedAt: start!.changedAt }).where(which);
    }
  }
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
    expect((await seller(login.id)).signupOrigin).toEqual({ invite: id, emailHash: emailHash(login) });
    expect(await row(id)).toMatchObject({ state: "registered", merchantAccountId: login.id });
  });

  it("without the link, the oldest of two partners wins; the one that was opened comes first", async () => {
    const [a, b] = [await makePartner(), await makePartner()];
    const pair = async (email: string) => [await invite("partner", b.id, email, { sentAt: at(-1) }), await invite("partner", a.id, email, { sentAt: at(-32) })] as const;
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
    await ensure.ensureSellerAccount({ userId: login.id, email: login.email, subdomain: `si-${login.id.slice(0, 13)}`, phone: phoneNumber(), referralCode: partner.code, origin: { partnerInvite: randomUUID(), partnerLookFailed: true, emailHash: "a".repeat(64) } });
    expect((await seller(login.id)).signupOrigin).toEqual({ emailHash: emailHash(login) });
    expect(await acquisition(login.id)).toMatchObject({ source: "partner_link", inviteId: null });
  });

  it("an expired, cancelled, undelivered, later or somebody else's invite gives nothing", async () => {
    const [partner, member] = [await makePartner(), await makeMember()];
    const useless: [string, Values][] = [
      ["expired", { expiresAt: at(-0.01) }],
      ["cancelled", { state: "cancelled", endedAt: at(-0.01) }],
      ["not delivered", { state: "not_delivered", notDeliveredReason: "other_partner", endedAt: at(-1), sentAt: null }],
      ["sent after the sign-up", { sentAt: at(1) }],
      ["never emailed", { state: "queued", sentAt: null }],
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
    await invite("partner", working.id, login.email, { sentAt: at(-40) });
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
    await invite("employee", gone.id, login.email, { sentAt: at(-5) });
    await invite("employee", here.id, login.email);
    expect(await acquisition(await signUp({ login }))).toMatchObject({ ownerMemberId: here.id });
  });

  it("a merchant without an invite: `referred_by` as before, and of the sign-up only the hash of its address is new", async () => {
    const [partner, member] = [await makePartner(), await makeMember()];
    const byLink = await signUp({ ref: partner.code, emp: member.referralCode });
    expect(await seller(byLink)).toMatchObject({ referredBySellerId: partner.id, signupOrigin: { emp: member.referralCode } });
    const login = await makeLogin();
    const byNobody = await signUp({ login });
    const saved = await seller(byNobody);
    expect(saved).toMatchObject({ referredBySellerId: null, referredAt: null });
    expect(saved.signupOrigin).toEqual({ emailHash: emailHash(login) });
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
          expect(saved!.signupOrigin, "and a mark, when nobody could look").toEqual({ emailHash: emailHash(login), ...(!ref && { partnerLookFailed: true }) });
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
      await repair(() => o.repairAcquisitions());
      expect(await acquisition(one.id)).toMatchObject({ ownerPartnerId: partner.id, source: "partner_invite", inviteId: ids[0] });
      expect(await acquisition(two.id)).toMatchObject({ ownerMemberId: member.id, source: "employee_invite", inviteId: ids[1] });
      expect(await row(ids[1]!)).toMatchObject({ state: "registered", endedAt: null, merchantAccountId: two.id });
    });
  });

  describe("the look for a partner's invite fails", () => {
    /** Signed up while nobody could look. */
    async function unlooked({ byPartner = true } = {}) {
      const [partner, member, login] = [await makePartner(), await makeMember(), await makeLogin()];
      const partnerInvite = byPartner ? await invite("partner", partner.id, login.email, { sentAt: at(-3) }) : null;
      const memberInvite = await invite("employee", member.id, login.email, { sentAt: at(-3) });
      broken.look = true;
      await signUp({ login });
      broken.look = false;
      return { id: login.id, partner, member, partnerInvite, memberInvite };
    }
    const bells = (partnerId: string, id: string) => d.db.execute(sql`SELECT 1 FROM partner_notifications WHERE partner_id = ${partnerId} AND dedupe_key = ${`merchant_signed_up:${id}`}`);
    const commissions = (id: string) => d.db.select().from(d.referralCommissions).where(eq(d.referralCommissions.merchantAccountId, id));
    const isPartners = async ({ id, partner, member, partnerInvite }: Awaited<ReturnType<typeof unlooked>>) => {
      const saved = await seller(id);
      expect(saved).toMatchObject({ referredBySellerId: partner.id, referredAt: saved.createdAt });
      expect(saved.signupOrigin).toEqual({ emailHash: expect.any(String), partnerInvite });
      expect(await acquisition(id)).toMatchObject({ ownerKind: "partner", ownerPartnerId: partner.id, source: "partner_invite", inviteId: partnerInvite, conflictMemberId: member.id });
      expect(await credits(id)).toEqual([]);
      expect(await row(partnerInvite!)).toMatchObject({ state: "registered", merchantAccountId: id });
    };

    it("nobody gets the merchant that day, and the repair gives them to the partner, once", async () => {
      const merchant = await unlooked();
      const { id, partner, member, partnerInvite, memberInvite } = merchant;
      const before = await seller(id);
      expect(before).toMatchObject({ referredBySellerId: null, referredAt: null });
      expect(before.signupOrigin).toEqual({ emailHash: expect.any(String), partnerLookFailed: true });
      expect([await acquisition(id), await credits(id)]).toEqual([undefined, []]);
      expect(JSON.stringify(logged)).toContain("could not look for a partner's invite");

      broken.look = true;
      await repair(() => o.repairAcquisitions());
      expect([await acquisition(id), (await seller(id)).signupOrigin], "still can't look").toEqual([undefined, before.signupOrigin]);
      broken.look = false;

      // Everything has changed by then; the day of the sign-up decides.
      await d.db.update(d.sellers).set({ createdAt: at(-2) }).where(eq(d.sellers.id, id));
      await d.db.update(d.merchantInvites).set({ state: "cancelled", endedAt: at(0), expiresAt: at(0) }).where(inArray(d.merchantInvites.id, [partnerInvite!, memberInvite]));
      await d.db.update(d.partners).set({ status: "closed", closedAt: at(-0.1) }).where(eq(d.partners.id, partner.id));
      await makeMember({ userId: partner.id, linkedAt: at(0), joinedOn: today });
      await repair(() => Promise.all([o.repairAcquisitions(), o.repairAcquisitions()]));
      await repair(() => o.repairAcquisitions());
      await isPartners(merchant);
      expect(await acquisition(id)).toMatchObject({ conflictMemberId: member.id });
    });

    it("the partner's bell rings once", async () => {
      const { id, partner } = await unlooked();
      expect(await bells(partner.id, id)).toHaveLength(0);
      await repair(() => o.repairAcquisitions());
      await record(id);
      expect(await bells(partner.id, id)).toHaveLength(1);
    });

    it("a payment before the repair: the partner's commission, once, and never a bonus", async () => {
      const merchant = await unlooked();
      const { id, partner } = merchant;
      const topUpId = await makePayment(id, { at: at(0) });
      await d.db.transaction((tx) => s.recordFirstPayment(tx, id));
      expect(logged.filter(([line]) => String(line).startsWith("[sales] first payment"))).toEqual([]);
      await isPartners(merchant);
      await repair(async () => {
        for (let run = 0; run < 2; run++) {
          await o.repairAcquisitions();
          await money.repairMissingCommissions();
          await s.repairFirstPayments();
        }
      });
      expect(await commissions(id)).toEqual([expect.objectContaining({ referrerSellerId: partner.id, topUpId, amount: "60.00" })]);
      await isPartners(merchant);
    });

    it("a payment that no employee is credited for waits for the repair, which runs before the commissions", async () => {
      const merchant = await unlooked();
      await makePayment(merchant.id, { at: at(0), amount: "50.00" });
      await d.db.transaction((tx) => s.recordFirstPayment(tx, merchant.id));
      expect((await seller(merchant.id)).referredBySellerId).toBeNull();
      await repair(async () => {
        await o.repairAcquisitions();
        await money.repairMissingCommissions();
      });
      await isPartners(merchant);
      expect(await commissions(merchant.id)).toHaveLength(1);
    });

    it("no partner invited them: the employee gets them, as without the fault", async () => {
      const { id, member } = await unlooked({ byPartner: false });
      expect(await acquisition(id)).toBeUndefined();
      await repair(() => o.repairAcquisitions());
      expect(await seller(id)).toMatchObject({ referredBySellerId: null, referredAt: null, signupOrigin: { emailHash: expect.any(String) } });
      expect((await seller(id)).signupOrigin).not.toHaveProperty("partnerLookFailed");
      expect(await acquisition(id)).toMatchObject({ ownerMemberId: member.id, source: "employee_invite" });
      expect(await credits(id)).toHaveLength(1);
    });

    it("a merchant without the mark never gets a partner later", async () => {
      const [partner, member, login] = [await makePartner(), await makeMember(), await makeLogin()];
      await invite("employee", member.id, login.email);
      await signUp({ login });
      await invite("partner", partner.id, login.email);
      await d.db.delete(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, login.id));
      await forget(login.id);
      await repair(() => o.repairAcquisitions());
      expect(await seller(login.id)).toMatchObject({ referredBySellerId: null, referredAt: null });
      expect(await acquisition(login.id)).toMatchObject({ ownerMemberId: member.id });
    });

    it("an admin who moves the merchant first finds the partner's", async () => {
      const { id, partner, member } = await unlooked();
      const move = (credit: { registered: boolean; paying: boolean }) => s.moveMerchant(admin, { merchantAccountId: id, memberId: member.id, credit, reason: "Asked for it" });
      expect(await move({ registered: true, paying: false })).toEqual({ ok: false, error: "partner_earns" });
      expect(await move({ registered: false, paying: false })).toMatchObject({ ok: true });
      expect((await seller(id)).referredBySellerId).toBe(partner.id);
      const [event] = await d.db.select().from(d.merchantAcquisitionEvents).where(eq(d.merchantAcquisitionEvents.merchantAccountId, id));
      expect(event).toMatchObject({ fromKind: "partner", fromPartnerId: partner.id, toMemberId: member.id });
    });

    describe("a first payment, and an employee who invited them", () => {
      const firstPayment = (id: string) => d.db.select().from(d.merchantFirstPayments).where(eq(d.merchantFirstPayments.merchantAccountId, id));
      const kinds = async (id: string) => (await credits(id)).map((credit) => [credit.kind, credit.memberId]).sort();
      const pay = (id: string) => d.db.transaction((tx) => s.recordFirstPayment(tx, id));
      const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
      /** `first` holds its locks for a moment while `second` starts. */
      async function beside(first: (tx: Tx) => Promise<void>, second: () => Promise<void>) {
        let other!: Promise<void>;
        await d.db.transaction(async (tx) => {
          await first(tx);
          other = second();
          await wait(120);
        });
        await other;
      }

      it.each(["the look failed", "only the save failed"])("beside the repair of the same merchant, in both orders: both credits, once (%s)", async (how) => {
        for (const order of ["repair first", "payment first"]) {
          const { id, member } = await unlooked({ byPartner: false });
          if (how === "only the save failed") {
            await record(id);
            await d.db.delete(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, id));
            await forget(id);
          }
          await makePayment(id, { at: at(0) });
          if (order === "repair first") await beside((tx) => s.recordAcquisition(tx, id), () => pay(id));
          else await beside((tx) => s.recordFirstPayment(tx, id), () => record(id));
          expect(await acquisition(id), order).toMatchObject({ ownerMemberId: member.id });
          expect(await firstPayment(id), order).toHaveLength(1);
          const both = [["paying", member.id], ["registered", member.id]];
          expect(await kinds(id), order).toEqual(both);
          await repair(async () => {
            await o.repairAcquisitions();
            await s.repairFirstPayments();
          });
          expect(await kinds(id), order).toEqual(both);
        }
      });

      it("while nobody can look, a payment isn't finished without its credit: the repair completes it", async () => {
        const { id, member } = await unlooked({ byPartner: false });
        await makePayment(id, { at: at(0) });
        const daily = () => repair(async () => {
          await o.repairAcquisitions();
          await s.repairFirstPayments();
        });
        broken.look = true;
        await pay(id);
        expect(JSON.stringify(logged)).toContain("first payment not saved, the daily repair will");
        await daily();
        expect(JSON.stringify(logged)).toContain("first payment repair failed");
        expect([await acquisition(id), await firstPayment(id), await kinds(id)]).toEqual([undefined, [], []]);
        broken.look = false;
        await daily();
        await daily();
        expect(await firstPayment(id)).toHaveLength(1);
        expect(await kinds(id)).toEqual([["paying", member.id], ["registered", member.id]]);
      });
    });

    it("a partner who works here never wins because the question about the next one failed", async () => {
      const [a, b, c, free] = [await makePartner(), await makePartner(), await makePartner(), await makePartner()];
      for (const { id } of [a, b]) await makeMember({ userId: id, linkedAt: at(-1) });
      async function winner(invited: { id: string }[], unread: { id: string }[]) {
        const login = await makeLogin();
        for (const [index, { id }] of invited.entries()) await invite("partner", id, login.email, { sentAt: at(index - 9) });
        broken.employment = unread.map(({ id }) => id);
        await signUp({ login });
        broken.employment = false;
        return (await seller(login.id)).referredBySellerId;
      }
      expect(await winner([a, c], [c]), "two").toBe(c.id);
      expect(await winner([a, b, c], [c]), "three").toBe(c.id);
      expect(await winner([a, c, free], [c]), "the first that isn't known to work here").toBe(c.id);
      expect(await winner([a, free, c], [c]), "answered no before the failure").toBe(free.id);
      expect(await winner([a, b], [a]), "its own question failed").toBe(a.id);
      expect(await winner([a, b], [])).toBeNull();
    });

    it("when only the partner's own employment can't be read, the partner keeps the merchant, as with a code", async () => {
      const [partner, member, login] = [await makePartner(), await makeMember(), await makeLogin()];
      await invite("partner", partner.id, login.email);
      await invite("employee", member.id, login.email);
      broken.employment = true;
      await signUp({ login });
      expect((await seller(login.id)).referredBySellerId).toBe(partner.id);
      expect(await acquisition(login.id)).toMatchObject({ ownerPartnerId: partner.id, conflictMemberId: member.id });
      expect(JSON.stringify(logged)).toContain("could not check whether the partner works here");
    });
  });

  it("an address changed after the sign-up changes nothing: the one of that day decides", async () => {
    const member = await makeMember();
    const newAddress = () => `new-${randomUUID()}@example.test`;
    async function changed(first: "invited" | "not invited") {
      const [login, later] = [await makeLogin(), newAddress()];
      await invite("employee", member.id, first === "invited" ? login.email : later);
      await signUp({ login });
      await d.db.delete(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, login.id));
      await forget(login.id);
      await changeEmail(login.id, later);
      await record(login.id);
      return acquisition(login.id);
    }
    expect(await changed("not invited")).toMatchObject(nobody);
    expect(await changed("invited")).toMatchObject({ ownerMemberId: member.id });
    // Not confirmed that day, so no invite counted.
    const login = await makeLogin({ confirmed: false });
    await invite("employee", member.id, login.email);
    await signUp({ login });
    await forget(login.id);
    await d.db.execute(sql`UPDATE auth.users SET email_confirmed_at = now() WHERE id = ${login.id}`);
    await record(login.id);
    expect(await acquisition(login.id)).toMatchObject(nobody);
    // Made before the hash was kept: the address of today.
    await d.db.update(d.sellers).set({ signupOrigin: {} }).where(eq(d.sellers.id, login.id));
    await forget(login.id);
    await record(login.id);
    expect(await acquisition(login.id)).toMatchObject({ ownerMemberId: member.id });
  });

  it("a deleted merchant's names, address, phone and note go from every invite, and who they count for stays", async () => {
    const [partner, member, other, login] = [await makePartner(), await makeMember(), await makeMember(), await makeLogin()];
    const team = { merchantName: "Hoda Ali", phone: "010", notes: "Calls back", businessName: "Shop", industry: "fashion", website: "https://shop.test/", socialLinks: "https://instagram.com/hoda" };
    const ids = [await invite("partner", partner.id, login.email, { merchantName: "Hoda Ali", sentAt: at(1) }), await invite("employee", member.id, login.email, team), await invite("employee", other.id, login.email, { ...team, sentAt: at(-0.5) })];
    const stays = await invite("employee", other.id, `stays-${randomUUID()}@example.test`, team);
    await signUp({ login });
    await changeEmail(login.id, `moved-${randomUUID()}@example.test`);
    const later = await invite("employee", other.id, await emailNow(login.id), team);
    await d.db.transaction((tx) => s.forgetInvitedMerchant(tx, login.id));
    for (const id of [...ids, later]) expect(await row(id)).toMatchObject({ merchantName: null, businessName: null, email: null, phone: null, notes: null, industry: null, website: null, socialLinks: null, emailHash: expect.any(String) });
    expect(await row(stays)).toMatchObject({ email: expect.any(String), ...team });
    for (const sender of [{ kind: "partner", id: partner.id }, { kind: "employee", id: member.id }] as const)
      expect((await s.listInvites(sender, { page: 1, state: null })).rows, "the list still opens").toMatchObject([{ merchantName: null, email: null }]);

    await d.db.delete(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, login.id));
    await forget(login.id);
    await record(login.id);
    expect(await acquisition(login.id)).toMatchObject({ ownerMemberId: member.id, inviteId: ids[1] });
    expect(logged).toEqual([]);
  });

  it("forgetting never stops the deletion", async () => {
    const id = await signUp();
    const stop = new Error("undo");
    await d.db.transaction(async (tx) => {
      await tx.execute(sql`ALTER TABLE merchant_invites RENAME TO gone`);
      await s.forgetInvitedMerchant(tx, id);
      expect(await tx.select({ id: d.sellers.id }).from(d.sellers).where(eq(d.sellers.id, id))).toHaveLength(1);
      throw stop;
    }).catch((error) => { if (error !== stop) throw error; });
    expect(JSON.stringify(logged)).toContain("42P01");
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
        // Their address today isn't the one that was invited.
        await changeEmail(login.id, `today-${randomUUID()}@example.test`);
        return { merchant: login.id, invite: id };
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
