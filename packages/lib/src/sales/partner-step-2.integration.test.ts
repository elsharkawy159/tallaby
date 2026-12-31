import { randomInt } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createPartners } from "../../../db/src/testing/auth-users";
import { addCalendarDays, cairoDate } from "../emails/seller-insights.lib";
import type { Tx } from "./access.server";
import { salesFixtures } from "./testing";
import { hashOf } from "./token.server";
import { signupReferral, type SignupReferral } from "../referrals/referrals.lib";

/**
 * The rest of the partners' step 2 (F-202d, 0254): visits, source names, a typed code, the
 * permission to be contacted, and the bell for a trial that ends. Skipped when
 * TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

const broken = vi.hoisted(() => ({ look: false }));
vi.mock("./invites/claims.server", async (original) => {
  const real = await original<typeof import("./invites/claims.server")>();
  return {
    ...real,
    partnerInvites: async (...args: Parameters<typeof real.partnerInvites>) => {
      if (broken.look) throw Object.assign(new Error("canceling statement due to statement timeout"), { code: "57014" });
      return real.partnerInvites(...args);
    },
  };
});

const DAY = 86_400_000;
const phoneNumber = () => `010${String(randomInt(1e8)).padStart(8, "0")}`;

describe.skipIf(!TEST_DATABASE_URL)("partners, step 2 (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let referrals: typeof import("../referrals/server");
  let partnersServer: typeof import("../partners/server");
  let ensure: typeof import("../sellers/ensure-seller-account");
  let origins: typeof import("./origin.server");
  const { makeLogin, makeEmployee, makePayment, track, cleanUp } = salesFixtures(() => d);
  const senders: string[] = [];
  const today = cairoDate(new Date());
  const at = (days: number) => new Date(Date.now() + days * DAY).toISOString();

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    referrals = await import("../referrals/server");
    partnersServer = await import("../partners/server");
    ensure = await import("../sellers/ensure-seller-account");
    origins = await import("./origin.server");
    vi.spyOn(console, "error").mockImplementation(() => {});
  }, 120_000);
  afterEach(() => {
    broken.look = false;
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    if (senders.length) await d.db.delete(d.merchantInvites).where(inArray(d.merchantInvites.senderId, senders));
    await cleanUp();
  }, 120_000);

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
  async function invite(kind: "partner" | "employee", senderId: string, email: string) {
    const [row] = await d.db
      .insert(d.merchantInvites)
      .values({ senderKind: kind, senderId, channel: "email", email: email.toLowerCase(), emailHash: hashOf(email.toLowerCase()), locale: "ar", state: "sent", sentAt: at(-1), expiresAt: at(13) } as typeof d.merchantInvites.$inferInsert)
      .returning();
    return row!.id;
  }
  type SignUp = { login?: { id: string; email: string }; phone?: string; emp?: string; invite?: string } & Partial<SignupReferral>;
  async function signUp({ login, phone, emp, invite: opened, ...referral }: SignUp = {}) {
    const person = login ?? (await makeLogin());
    track.merchant(person.id);
    const result = await ensure.ensureSellerAccount({
      userId: person.id,
      email: person.email,
      subdomain: `p2-${person.id.slice(0, 13)}`,
      phone: phone ?? phoneNumber(),
      origin: { ...(emp && { emp }), ...(opened && { invite: opened }) },
      ...referral,
    });
    expect(result).toMatchObject({ success: true, data: { created: true } });
    const [seller] = await d.db.select().from(d.sellers).where(eq(d.sellers.id, person.id));
    const [saved] = await d.db.select().from(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, person.id));
    return { id: person.id, seller: seller!, saved: saved!, phone: seller!.supportPhone };
  }
  const daysAgo = (id: string, days: number) => d.db.update(d.sellers).set({ createdAt: at(-days), referredAt: at(-days) }).where(eq(d.sellers.id, id));

  describe("who gets the merchant", () => {
    it("a typed code beats a saved link", async () => {
      const [linked, typed] = [await makePartner(), await makePartner()];
      const { seller, saved } = await signUp(signupReferral({ typed: typed.code.toLowerCase(), cookie: `${linked.code}.instagram` }));
      expect(seller).toMatchObject({ referredBySellerId: typed.id, referralSource: null });
      expect(saved).toMatchObject({ ownerKind: "partner", ownerPartnerId: typed.id, source: "partner_link", method: "code" });
    });

    it("the link's partner, with the link's source, when nobody typed", async () => {
      const linked = await makePartner();
      const { seller, saved } = await signUp(signupReferral({ cookie: `${linked.code}.instagram` }));
      expect(seller).toMatchObject({ referredBySellerId: linked.id, referralSource: "instagram", partnerContactConsentAt: null });
      expect(saved).toMatchObject({ ownerPartnerId: linked.id, method: "link" });
    });

    it("a wrong code: a message, and the store is made", async () => {
      const linked = await makePartner();
      expect(await referrals.isPartnerCode("ZZZZZZZ")).toBe(false);
      const { seller, saved } = await signUp(signupReferral({ typed: "ZZZZZZZ", cookie: linked.code }));
      expect(seller).toMatchObject({ referredBySellerId: null, referralSource: null });
      expect(saved).toMatchObject({ ownerKind: "none" });
    });

    it("every mix of a typed code, a link, a partner's invite, and an employee's invite and link", async () => {
      const [typed, linked, inviting] = [await makePartner(), await makePartner(), await makePartner()];
      const [inviter, linker] = [await makeMember({ joinedOn: addCalendarDays(today, -30) }), await makeMember({ joinedOn: addCalendarDays(today, -30) })];
      const fields = { untouched: undefined, typed: typed.code, wrong: "ZZZZZZZ", emptied: "" } as const;
      for (const [name, value] of Object.entries(fields)) {
        for (let mix = 0; mix < 16; mix++) {
          const [link, partnerInvite, employeeInvite, employeeLink] = [mix & 1, mix & 2, mix & 4, mix & 8].map(Boolean);
          const login = await makeLogin();
          if (partnerInvite) await invite("partner", inviting.id, login.email);
          if (employeeInvite) await invite("employee", inviter.id, login.email);
          const { seller, saved } = await signUp({ login, ...(employeeLink && { emp: linker.referralCode }), ...signupReferral({ typed: value, cookie: link ? linked.code : undefined }) });
          const partner =
            name === "typed" ? typed.id : name === "untouched" && link ? linked.id : name !== "emptied" && partnerInvite ? inviting.id : null;
          const member = employeeInvite ? inviter.id : employeeLink ? linker.id : null;
          const label = `${name} link:${link} partner invite:${partnerInvite} employee invite:${employeeInvite} employee link:${employeeLink}`;
          expect(seller.referredBySellerId, label).toBe(partner);
          expect([saved.ownerKind, saved.ownerPartnerId ?? saved.ownerMemberId], label).toEqual(partner ? ["partner", partner] : member ? ["employee", member] : ["none", null]);
          expect(saved.conflictMemberId, label).toBe(partner ? member : null);
        }
      }
    }, 240_000);

    it("a typed code is refused as a link is: closed, one's own, or somebody who works here; suspended still counts", async () => {
      const closed = await makePartner({ status: "closed" });
      const own = await makePartner({ phone: phoneNumber() });
      const suspended = await makePartner({ status: "suspended" });
      const employed = await makePartner();
      await makeMember({ userId: employed.id, linkedAt: at(-3), joinedOn: addCalendarDays(today, -3) });
      const [ownRow] = await d.db.select().from(d.partners).where(eq(d.partners.id, own.id));
      expect((await signUp(signupReferral({ typed: closed.code }))).seller.referredBySellerId).toBeNull();
      expect((await signUp({ ...signupReferral({ typed: own.code }), phone: ownRow!.phone! })).seller.referredBySellerId).toBeNull();
      expect((await signUp(signupReferral({ typed: employed.code }))).seller.referredBySellerId).toBeNull();
      expect((await signUp(signupReferral({ typed: suspended.code }))).seller.referredBySellerId).toBe(suspended.id);
    });

    it("the answer about a code says only whether it exists", async () => {
      const [open, closed] = [await makePartner(), await makePartner({ status: "closed" })];
      const member = await makeMember();
      expect(await referrals.isPartnerCode(open.code.toLowerCase())).toBe(true);
      for (const code of [closed.code, member.referralCode, "ZZZZZZZ", "", "x", "' OR 1=1", null]) expect(await referrals.isPartnerCode(code), String(code)).toBe(false);
    });
  });

  describe("the permission to be contacted", () => {
    const list = async (partnerId: string) => (await partnersServer.listPartnerMerchants(partnerId, { page: 1 })).rows;

    it("the phone appears only with permission and disappears when it is taken back", async () => {
      const partner = await makePartner();
      const quiet = await signUp(signupReferral({ cookie: partner.code }));
      const open = await signUp(signupReferral({ cookie: `${partner.code}.facebook`, contactCode: partner.code }));
      expect(open.seller.partnerContactConsentAt).not.toBeNull();
      const rows = await list(partner.id);
      expect(rows.find(({ id }) => id === open.id)).toMatchObject({ phone: open.phone, source: "facebook" });
      expect(rows.find(({ id }) => id === quiet.id)).toMatchObject({ phone: null, source: null });
      expect(JSON.stringify(rows)).not.toContain(quiet.phone);
      expect(JSON.stringify(rows), "never the email").not.toContain("@");

      expect(await partnersServer.getPartnerContact(open.id)).toEqual({ allowed: true });
      expect(await partnersServer.setPartnerContact(open.id, false)).toBe(true);
      expect(await partnersServer.getPartnerContact(open.id)).toEqual({ allowed: false });
      expect((await list(partner.id)).find(({ id }) => id === open.id)).toMatchObject({ phone: null });
      expect(JSON.stringify(await partnersServer.getPartnerOverview(partner.id, 7))).not.toContain(open.phone);
      await partnersServer.setPartnerContact(open.id, true);
      expect((await list(partner.id)).find(({ id }) => id === open.id)).toMatchObject({ phone: open.phone });
    });

    it("follows the partner who got the merchant: nobody or another one, no yes is saved", async () => {
      const [first, second] = [await makePartner(), await makePartner()];
      const other = await signUp(signupReferral({ cookie: second.code, metadata: { signup_ref: first.code, signup_contact: first.code } }));
      expect(other.seller).toMatchObject({ referredBySellerId: second.id, partnerContactConsentAt: null });
      const nobody = await signUp(signupReferral({ typed: "ZZZZZZZ", contactCode: "ZZZZZZZ" }));
      expect(nobody.seller.partnerContactConsentAt).toBeNull();
      expect(await partnersServer.getPartnerContact(nobody.id)).toBeNull();
      expect(await partnersServer.setPartnerContact(nobody.id, true), "nobody to allow").toBe(false);
      expect((await d.db.select().from(d.sellers).where(eq(d.sellers.id, nobody.id)))[0]!.partnerContactConsentAt).toBeNull();
    });

    it("of an invite: for the partner who sent it, also when their link won, not for the partner of another link", async () => {
      const [inviting, linked] = [await makePartner(), await makePartner()];
      const byInvite = async (cookie?: string) => {
        const login = await makeLogin();
        const id = await invite("partner", inviting.id, login.email);
        return signUp({ login, invite: id, ...signupReferral({ cookie }), contact: { inviteId: id } });
      };
      expect((await byInvite()).seller).toMatchObject({ referredBySellerId: inviting.id, partnerContactConsentAt: expect.any(String) });
      expect((await byInvite(inviting.code)).seller).toMatchObject({ referredBySellerId: inviting.id, partnerContactConsentAt: expect.any(String) });
      expect((await byInvite(linked.code)).seller).toMatchObject({ referredBySellerId: linked.id, partnerContactConsentAt: null });
    });

    it("isn't lost when the look for the invite failed", async () => {
      const inviting = await makePartner();
      const login = await makeLogin();
      const id = await invite("partner", inviting.id, login.email);
      broken.look = true;
      const made = await signUp({ login, invite: id, contact: { inviteId: id } });
      expect(made.seller).toMatchObject({ referredBySellerId: null, partnerContactConsentAt: null });
      broken.look = false;
      await d.db.transaction((tx: Tx) => referrals.finishPartnerLook(tx, made.id));
      const [after] = await d.db.select().from(d.sellers).where(eq(d.sellers.id, made.id));
      expect(after).toMatchObject({ referredBySellerId: inviting.id, partnerContactConsentAt: expect.any(String) });
      expect(after!.signupOrigin).not.toHaveProperty("contactInvite");
      expect(after!.signupOrigin).not.toHaveProperty("partnerLookFailed");
      expect(await origins.repairAcquisitions()).toBeGreaterThanOrEqual(1);
    });
  });

  describe("visits", () => {
    const visit = (code: unknown, source?: unknown, first = true) => referrals.recordLinkVisit({ code, source, first: async () => first });
    const allDays = { from: "2020-01-01", to: "2099-12-31" };

    it("one visit per code, address and day", async () => {
      const partner = await makePartner();
      const seen = new Set<string>();
      const from = (address: string) => referrals.recordLinkVisit({ code: partner.code, source: "Instagram", first: async (key) => !seen.has(key + address) && Boolean(seen.add(key + address)) });
      await from("1.1.1.1");
      await from("1.1.1.1");
      await from("2.2.2.2");
      expect(await referrals.getLinkClicks(partner.id, allDays)).toEqual({ total: 2, bySource: [{ source: "instagram", clicks: 2 }] });
      expect([...seen].every((key) => key.includes(partner.code) && key.includes(today)), "a new day is a new visit").toBe(true);
      expect(await referrals.getLinkClicks(partner.id, { from: "2020-01-01", to: "2020-12-31" })).toEqual({ total: 0, bySource: [] });
    });

    it("the 51st source name counts as other", async () => {
      const partner = await makePartner();
      await Promise.all(Array.from({ length: 60 }, (_, i) => visit(partner.code, `s${i}`)));
      await visit(partner.code);
      await visit(partner.code, "late");
      const { total, bySource } = await referrals.getLinkClicks(partner.id, allDays);
      expect(total).toBe(62);
      expect(bySource.filter(({ source }) => source !== "" && source !== "other")).toHaveLength(50);
      expect(bySource.find(({ source }) => source === "other")).toEqual({ source: "other", clicks: 11 });
      expect(bySource.find(({ source }) => source === "")).toEqual({ source: "", clicks: 1 });
      const [known] = bySource.filter(({ source }) => /^s\d/.test(source));
      await visit(partner.code, known!.source);
      expect((await referrals.getLinkClicks(partner.id, allDays)).bySource.find(({ source }) => source === known!.source)!.clicks).toBe(2);
    });

    it("an employee's link counts apart, only while they work here; an unknown or closed code not at all", async () => {
      const login = await makePartner();
      const member = await makeMember({ userId: login.id, linkedAt: at(-3), joinedOn: addCalendarDays(today, -3) });
      const left = await makeMember({ joinedOn: addCalendarDays(today, -30), endedOn: addCalendarDays(today, -2), status: "ended" });
      const closed = await makePartner({ status: "closed" });
      await visit(member.referralCode, "phone");
      for (const code of [left.referralCode, closed.code, "ZZZZZZZ", "nonsense", null, {}]) await visit(code);
      expect(await referrals.getSalesLinkClicks(member.id, allDays)).toEqual({ total: 1, bySource: [{ source: "phone", clicks: 1 }] });
      expect((await referrals.getLinkClicks(login.id, allDays)).total).toBe(0);
      expect((await referrals.getSalesLinkClicks(left.id, allDays)).total).toBe(0);
      expect((await referrals.getLinkClicks(closed.id, allDays)).total).toBe(0);
      expect(await referrals.isLinkCode(member.referralCode)).toBe(true);
      expect(await referrals.isLinkCode(left.referralCode)).toBe(false);
    });
  });

  describe("the bell for a trial that ends", () => {
    const bells = async (partnerId: string) => (await partnersServer.listPartnerBells(partnerId)).filter(({ type }) => type === "trial_ending");
    const mail = async (partnerId: string) => (await d.db.select().from(d.partnerNotifications).where(eq(d.partnerNotifications.partnerId, partnerId))).filter(({ type }) => type === "trial_ending");
    /** How long the trial of a sign-up made now is, in days. */
    const trial = async (id: string) => {
      const [row] = await d.db.execute<{ days: number }>(sql`SELECT extract(epoch FROM ${(await import("../billing/order-lock.server")).trialEndSql(sql`s.created_at`)} - s.created_at)::int / 86400 AS days FROM sellers s WHERE s.id = ${id}`);
      return row!.days;
    };
    async function merchantOf(partner: { code: string }, daysLeft: number) {
      const made = await signUp(signupReferral({ cookie: partner.code }));
      await daysAgo(made.id, (await trial(made.id)) - daysLeft);
      return made;
    }

    it("one bell per merchant for a trial that ends, none for a closed or suspended partner", async () => {
      const [partner, suspended, closed] = [await makePartner(), await makePartner(), await makePartner()];
      const ending = await merchantOf(partner, 2.5);
      await merchantOf(partner, 3.5);
      await merchantOf(partner, -0.5);
      const paid = await merchantOf(partner, 1);
      await makePayment(paid.id, { at: at(-1) });
      const fake = await merchantOf(partner, 1);
      await d.db.update(d.sellers).set({ referralExcludedAt: at(0) }).where(eq(d.sellers.id, fake.id));
      await merchantOf(suspended, 2);
      await merchantOf(closed, 2);
      await d.db.update(d.partners).set({ status: "suspended" }).where(eq(d.partners.id, suspended.id));
      await d.db.update(d.partners).set({ status: "closed" }).where(eq(d.partners.id, closed.id));

      expect(await partnersServer.ringEndingTrials(1), "page by page").toBeGreaterThanOrEqual(1);
      await partnersServer.ringEndingTrials();
      const found = await bells(partner.id);
      expect(found).toHaveLength(1);
      expect(found[0]!.data).toEqual({ merchantName: expect.any(String), endsAt: expect.any(String) });
      const [row] = await d.db.execute<{ ends: string }>(sql`SELECT ${(await import("../billing/order-lock.server")).trialEndSql(sql`s.created_at`)}::text AS ends FROM sellers s WHERE s.id = ${ending.id}`);
      expect(new Date(found[0]!.data.endsAt as string).getTime()).toBe(new Date(row!.ends).getTime());
      expect(await bells(suspended.id)).toEqual([]);
      expect(await bells(closed.id)).toEqual([]);
    });

    it("is never an email", async () => {
      const partner = await makePartner();
      await merchantOf(partner, 2);
      await partnersServer.ringEndingTrials();
      expect(await mail(partner.id)).toMatchObject([{ emailAttempts: 3, emailedAt: null }]);
      expect((await partnersServer.takePartnerMail(500)).filter((row) => row.partnerId === partner.id).map((row) => row.type)).not.toContain("trial_ending");
    });
  });
});
