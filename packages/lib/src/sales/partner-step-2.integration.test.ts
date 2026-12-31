import { randomInt } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createPartners } from "../../../db/src/testing/auth-users";
import { addCalendarDays, cairoDate } from "../emails/seller-insights.lib";
import type { Tx } from "./access.server";
import { originForAccount, type SignupOrigin } from "./origin.lib";
import { salesFixtures } from "./testing";
import { hashOf } from "./token.server";
import { signupReferral, type SignupReferral } from "../referrals/referrals.lib";

/**
 * The rest of the partners' step 2 (F-202d, 0254): visits, source names, a typed code, the
 * permission to be contacted, and the bell for a trial that ends. Skipped when
 * TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

const broken = vi.hoisted(() => ({ look: false, code: false }));
vi.mock("../referrals/clicks.server", async (original) => {
  const real = await original<typeof import("../referrals/clicks.server")>();
  return {
    ...real,
    employeeOfCode: async (...args: Parameters<typeof real.employeeOfCode>) => {
      // A real failed query, which would also break the transaction around it.
      if (broken.code) await (args[0] as unknown as Tx).execute(sql`SELECT 1 / 0`);
      return real.employeeOfCode(...args);
    },
  };
});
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
  let sales: typeof import("./server");
  const { makeLogin, makeAdmin, makeEmployee, makePayment, track, cleanUp } = salesFixtures(() => d);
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
    sales = await import("./server");
    vi.spyOn(console, "error").mockImplementation(() => {});
  }, 120_000);
  afterEach(() => {
    Object.assign(broken, { look: false, code: false });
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
  type SignUp = { login?: { id: string; email: string }; phone?: string; emp?: string; invite?: string; from?: SignupOrigin } & Partial<SignupReferral>;
  async function signUp({ login, phone, emp, invite: opened, from, ...referral }: SignUp = {}) {
    const person = login ?? (await makeLogin());
    track.merchant(person.id);
    const result = await ensure.ensureSellerAccount({
      userId: person.id,
      email: person.email,
      subdomain: `p2-${person.id.slice(0, 13)}`,
      phone: phone ?? phoneNumber(),
      origin: from ?? { ...(emp && { emp }), ...(opened && { invite: opened }) },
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

    it("a code we don't know changes nothing: the link's partner, with the link's source", async () => {
      const linked = await makePartner();
      const { seller, saved } = await signUp(signupReferral({ typed: "ZZZZZZZ", cookie: `${linked.code}.instagram` }));
      expect(seller).toMatchObject({ referredBySellerId: linked.id, referralSource: "instagram" });
      expect(seller.signupOrigin).not.toHaveProperty("typedCode");
      expect(saved).toMatchObject({ ownerPartnerId: linked.id, method: "link" });
      expect((await signUp(signupReferral({ typed: "ZZZZZZZ" }))).saved).toMatchObject({ ownerKind: "none" });
    });

    it("the link's own code typed again keeps the link's source", async () => {
      const linked = await makePartner();
      const { seller, saved } = await signUp(signupReferral({ typed: linked.code, cookie: `${linked.code}.instagram` }));
      expect(seller).toMatchObject({ referredBySellerId: linked.id, referralSource: "instagram" });
      expect(saved).toMatchObject({ method: "link" });
    });

    it("every mix of a code field, a link, a partner's invite, and an employee's invite and link", async () => {
      const [typed, linked, inviting] = [await makePartner(), await makePartner(), await makePartner()];
      const [closed, own, employed] = [await makePartner({ status: "closed" }), await makePartner({ phone: phoneNumber() }), await makePartner()];
      const joinedOn = addCalendarDays(today, -30);
      const [inviter, linker, named] = [await makeMember({ joinedOn }), await makeMember({ joinedOn }), await makeMember({ joinedOn })];
      const left = await makeMember({ joinedOn, endedOn: addCalendarDays(today, -2), status: "ended" });
      await makeMember({ userId: employed.id, linkedAt: at(-3), joinedOn: addCalendarDays(today, -3) });
      const [{ phone: ownPhone }] = (await d.db.select().from(d.partners).where(eq(d.partners.id, own.id))) as [{ phone: string }];
      // Those that can't count give what an untouched field gives.
      const fields: Record<string, string | undefined> = {
        untouched: undefined, typed: typed.code, employee: named.referralCode, emptied: "",
        unknown: "ZZZZZZZ", "badly formed": "a\0b", closed: closed.code, own: own.code, employed: employed.code, "left employee": left.referralCode,
      };
      for (const [name, value] of Object.entries(fields)) {
        for (let mix = 0; mix < 16; mix++) {
          const [link, partnerInvite, employeeInvite, employeeLink] = [mix & 1, mix & 2, mix & 4, mix & 8].map(Boolean);
          const login = await makeLogin();
          if (partnerInvite) await invite("partner", inviting.id, login.email);
          if (employeeInvite) await invite("employee", inviter.id, login.email);
          const { seller, saved } = await signUp({
            login,
            ...(name === "own" && { phone: ownPhone }),
            ...(employeeLink && { emp: linker.referralCode }),
            ...signupReferral({ typed: value, cookie: link ? `${linked.code}.x` : undefined }),
          });
          const partner = name === "emptied" ? null : name === "typed" ? typed.id : link ? linked.id : partnerInvite ? inviting.id : null;
          const member = employeeInvite ? inviter.id : name === "employee" ? named.id : employeeLink ? linker.id : null;
          const how = partner ? (name === "typed" ? "code" : link ? "link" : "invite") : !member ? null : employeeInvite ? "invite" : name === "employee" ? "code" : "link";
          const label = `${name} link:${link} partner invite:${partnerInvite} employee invite:${employeeInvite} employee link:${employeeLink}`;
          expect(seller.referredBySellerId, label).toBe(partner);
          expect(seller.referralSource, label).toBe(partner === linked.id ? "x" : null);
          expect([saved.ownerKind, saved.ownerPartnerId ?? saved.ownerMemberId, saved.method], label).toEqual([partner ? "partner" : member ? "employee" : "none", partner ?? member, how]);
          expect(saved.conflictMemberId, label).toBe(partner ? member : null);
        }
      }
    }, 600_000);

    it("a code typed while a wrong last day stood is kept as a link is: theirs once the day is corrected, unless somebody has the merchant", async () => {
      const admin = await makeAdmin("sales.manage");
      const joinedOn = addCalendarDays(today, -30);
      const member = await makeMember({ joinedOn, endedOn: addCalendarDays(today, -1), status: "ended" });
      const [other, linked] = [await makeMember({ joinedOn }), await makePartner()];
      const code = member.referralCode;
      const invited = await makeLogin();
      await invite("employee", other.id, invited.email);
      const made = {
        link: await signUp({ emp: code }),
        typed: await signUp(signupReferral({ typed: code })),
        "typed, over an emptied field": await signUp(signupReferral({ typed: code, metadata: { signup_code: "" } })),
        "typed, another's link": await signUp({ emp: other.referralCode, ...signupReferral({ typed: code }) }),
        "typed over another's code": await signUp(signupReferral({ typed: code, metadata: { signup_code: other.referralCode } })),
        "typed, another's invite": await signUp({ login: invited, ...signupReferral({ typed: code }) }),
        "typed, a partner's link": await signUp(signupReferral({ typed: code, cookie: linked.code })),
        "typed over a partner's code": await signUp(signupReferral({ typed: code, metadata: { signup_code: linked.code } })),
      };
      const owners = async () =>
        Object.fromEntries(
          await Promise.all(
            Object.entries(made).map(async ([name, { id }]) => {
              const [row] = await d.db.select().from(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, id));
              return [name, [row!.ownerMemberId ?? row!.ownerPartnerId, row!.method, row!.conflictMemberId]];
            }),
          ),
        );
      const taken = {
        "typed, another's link": [other.id, "link", null],
        "typed over another's code": [other.id, "code", null],
        "typed, another's invite": [other.id, "invite", null],
        "typed, a partner's link": [linked.id, "link", null],
        "typed over a partner's code": [linked.id, "code", null],
      };
      const nobody = [null, null, null];
      expect(await owners()).toEqual({ link: nobody, typed: nobody, "typed, over an emptied field": nobody, ...taken });
      expect(await referrals.isLinkCode(code), "the form still doesn't know it").toBe(false);
      expect(await sales.correctLastDay(admin.id, { memberId: member.id, endedOn: today, reason: "Typed wrong" })).toEqual({ ok: true, credits: { removed: 0, added: 3 } });
      expect(await owners()).toEqual({ link: [member.id, "link", null], typed: [member.id, "code", null], "typed, over an emptied field": [member.id, "code", null], ...taken });
    });

    it("a suspended partner's typed code still counts", async () => {
      const suspended = await makePartner({ status: "suspended" });
      expect((await signUp(signupReferral({ typed: suspended.code }))).seller.referredBySellerId).toBe(suspended.id);
    });

    it("a wrong code over one typed before the email was confirmed: the earlier one counts, or its empty field", async () => {
      const [before, linked] = [await makePartner(), await makePartner()];
      const member = await makeMember();
      const by = async (typed: string, signup_code: string) => (await signUp(signupReferral({ typed, cookie: linked.code, metadata: { signup_code } }))).seller.referredBySellerId;
      expect(await by("ZZZZZZZ", before.code)).toBe(before.id);
      expect(await by("ZZZZZZZ", "")).toBeNull();
      expect(await by(member.referralCode, before.code), "an employee's code took its place: the link").toBe(linked.id);
    });

    it("an employee's own shop gives their typed code nothing, and the other employee's link counts", async () => {
      const login = await makeLogin();
      const joinedOn = addCalendarDays(today, -30);
      const [self, linker] = [await makeMember({ userId: login.id, linkedAt: at(-3), joinedOn }), await makeMember({ joinedOn })];
      expect((await signUp({ login, emp: linker.referralCode, ...signupReferral({ typed: self.referralCode }) })).saved).toMatchObject({ ownerMemberId: linker.id, method: "link" });
    });

    it("an employee's typed code isn't lost when the look for an invite failed", async () => {
      const member = await makeMember();
      broken.look = true;
      const made = await signUp(signupReferral({ typed: member.referralCode }));
      expect(made.saved).toBeUndefined();
      broken.look = false;
      await origins.repairAcquisitions();
      const [saved] = await d.db.select().from(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, made.id));
      expect(saved).toMatchObject({ ownerMemberId: member.id, method: "code" });
    });

    it("a typed code that couldn't be checked never stops the store, and still counts", async () => {
      const member = await makeMember();
      broken.code = true;
      const { saved } = await signUp(signupReferral({ typed: member.referralCode }));
      expect(saved).toMatchObject({ ownerMemberId: member.id, method: "code" });
    });

    it("no value in a field or in the account's metadata stops the store", async () => {
      const odd = ["\0", "AAA\0AAA", "\ud800", "\udc00x", "x".repeat(100_000), "😀".repeat(50), {}, [], ["AAAAAAA"], 5, true, null];
      for (const value of odd) {
        await signUp(signupReferral({ typed: value, contactCode: value, cookie: `AAAAAAA.${String(value)}` }));
        const metadata = { signup_ref: value, signup_code: value, signup_contact: value, signup_origin: { emp: value, invite: value, typedEmployee: value, src: { at: at(0), path: value, ref: value, utm: { source: value, campaign: value } } } };
        await signUp({ from: originForAccount(metadata, () => undefined), ...signupReferral({ metadata }) });
      }
    });

    it("neither a browser nor an account's metadata can say that a code was typed", async () => {
      const member = await makeMember();
      const marks = { typedEmployee: member.referralCode, typedCode: true };
      const planted = { ...marks, signup_origin: marks };
      const ways = {
        metadata: { from: originForAccount(planted, () => undefined), ...signupReferral({ metadata: planted }) },
        cookies: { from: originForAccount(null, (name) => (name === "tallaby_src" ? JSON.stringify(marks) : JSON.stringify(member.referralCode))), ...signupReferral({ cookie: JSON.stringify(marks) }) },
        "the origin itself": { from: marks as SignupOrigin },
      };
      for (const [name, way] of Object.entries(ways)) {
        const { seller, saved } = await signUp(way);
        expect(Object.keys(seller.signupOrigin as object), name).toEqual(["emailHash"]);
        expect(saved, name).toMatchObject({ ownerKind: "none", ownerMemberId: null });
      }
      expect((await signUp(signupReferral({ typed: member.referralCode }))).seller.signupOrigin, "typed in the field, it is saved").toMatchObject({ typedEmployee: member.referralCode });
    });

    it("the answer about a code says only whether it exists, a partner's or an employee's", async () => {
      const [open, closed] = [await makePartner(), await makePartner({ status: "closed" })];
      const member = await makeMember();
      const left = await makeMember({ joinedOn: addCalendarDays(today, -30), endedOn: addCalendarDays(today, -2), status: "ended" });
      for (const code of [open.code.toLowerCase(), member.referralCode.toLowerCase()]) expect(await referrals.isLinkCode(code), code).toBe(true);
      for (const code of [closed.code, left.referralCode, "ZZZZZZZ", "", "x", "' OR 1=1", null]) expect(await referrals.isLinkCode(code), String(code)).toBe(false);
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

    it("a yes given to a code that didn't count isn't for the link's partner, nor for an employee", async () => {
      const [linked, closed] = [await makePartner(), await makePartner({ status: "closed" })];
      const member = await makeMember();
      for (const code of [closed.code, member.referralCode, "ZZZZZZZ"]) {
        const { seller } = await signUp(signupReferral({ typed: code, contactCode: code, cookie: linked.code }));
        expect(seller, code).toMatchObject({ referredBySellerId: linked.id, partnerContactConsentAt: null });
      }
      expect((await signUp(signupReferral({ typed: member.referralCode, contactCode: member.referralCode }))).seller.partnerContactConsentAt).toBeNull();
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

    it("counts the names of the last 90 days only", async () => {
      const partner = await makePartner();
      const old = (day: number, from: number, count: number) =>
        d.db.insert(d.partnerLinkClicks).values(Array.from({ length: count }, (_, i) => ({ partnerId: partner.id, source: `s${from + i}`, day: addCalendarDays(today, day), clicks: 1 })));
      await old(-91, 0, 50);
      await visit(partner.code, "new");
      expect((await referrals.getLinkClicks(partner.id, allDays)).bySource.map(({ source }) => source)).toContain("new");
      await old(-89, 100, 49);
      await visit(partner.code, "late");
      expect((await referrals.getLinkClicks(partner.id, allDays)).bySource.map(({ source }) => source)).not.toContain("late");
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
      const ending = await merchantOf(partner, 1.5);
      await merchantOf(partner, 2.5);
      await merchantOf(partner, -0.5);
      const paid = await merchantOf(partner, 1);
      await makePayment(paid.id, { at: at(-1) });
      const fake = await merchantOf(partner, 1);
      await d.db.update(d.sellers).set({ referralExcludedAt: at(0) }).where(eq(d.sellers.id, fake.id));
      await merchantOf(suspended, 1);
      await merchantOf(closed, 1);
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
      await merchantOf(partner, 1);
      await partnersServer.ringEndingTrials();
      expect(await mail(partner.id)).toMatchObject([{ emailAttempts: 3, emailedAt: null }]);
      expect((await partnersServer.takePartnerMail(500)).filter((row) => row.partnerId === partner.id).map((row) => row.type)).not.toContain("trial_ending");
    });
  });
});
