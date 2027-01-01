import { randomInt, randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createPartners } from "../../../../db/src/testing/auth-users";
import { addCalendarDays, cairoDate } from "../../emails/seller-insights.lib";
import type { Tx } from "../access.server";
import { salesFixtures } from "../testing";
import { hashOf } from "../token.server";
import type { LeadStatus, LeadViewer } from "./leads.lib";

/** Leads and merchants: whose a merchant is, and the statuses only the system sets (F-202d, 0258, 0260). Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

vi.mock("../../stores/platform-switches.server", async (original) => {
  const real = await original<typeof import("../../stores/platform-switches.server")>();
  return { ...real, isSwitchOn: async (...args: Parameters<typeof real.isSwitchOn>) => ["sales_team_open", "partners_open"].includes(args[0]) || real.isSwitchOn(...args) };
});

const number = () => `010${String(randomInt(1e8)).padStart(8, "0")}`;

describe.skipIf(!TEST_DATABASE_URL)("leads and merchants (integration)", { timeout: 120_000 }, () => {
  let d: typeof import("@workspace/db");
  let s: typeof import("../server");
  let ensure: typeof import("../../sellers/ensure-seller-account");
  const { makeLogin, makeAdmin, makeEmployee, makePayment, changeEmail, track, cleanUp } = salesFixtures(() => d);
  const today = cairoDate(new Date());
  const senders: string[] = [];
  const made: string[] = [];
  let logged: unknown[][] = [];
  let admin: { kind: "admin"; userId: string };
  /** A second connection, for what somebody else does at the same moment. */
  const other = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 1, onnotice: () => {} });

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    s = await import("../server");
    ensure = await import("../../sellers/ensure-seller-account");
    admin = { kind: "admin", userId: (await makeAdmin("sales.manage")).id };
    vi.spyOn(console, "error").mockImplementation((...args) => void logged.push(args));
  }, 120_000);
  afterEach(() => {
    logged = [];
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    await other.end();
    if (made.length) await d.db.delete(d.salesLeads).where(inArray(d.salesLeads.id, made));
    if (senders.length) await d.db.delete(d.merchantInvites).where(inArray(d.merchantInvites.senderId, senders));
    await cleanUp();
  }, 120_000);

  const DAY = 86_400_000;
  const at = (days: number) => new Date(Date.now() + days * DAY).toISOString();
  type Person = { id: string; code: string; viewer: LeadViewer };
  async function person(values: Parameters<typeof makeEmployee>[0] = {}): Promise<Person> {
    const login = await makeLogin();
    const row = await makeEmployee({ userId: login.id, linkedAt: "2026-01-01", email: login.email, ...values });
    senders.push(row.id);
    return { id: row.id, code: row.referralCode, viewer: { kind: "member", userId: login.id } };
  }
  async function makePartner() {
    const login = await makeLogin();
    await createPartners(login.id);
    senders.push(login.id);
    const [row] = await d.db.update(d.partners).set({ termsAcceptedAt: at(-100) }).where(eq(d.partners.id, login.id)).returning();
    return { id: login.id, code: row!.referralCode };
  }
  type LeadValues = Partial<(typeof d)["salesLeads"]["$inferInsert"]>;
  async function lead(values: LeadValues = {}) {
    const email = values.email === undefined ? `lead-${randomUUID()}@example.test` : values.email;
    const [row] = await d.db.insert(d.salesLeads).values({ businessName: "Hoda Shop", status: "contacted", createdAt: at(-20), ...values, email, emailKey: email?.toLowerCase() ?? null }).returning();
    made.push(row!.id);
    return row!;
  }
  const activity = (leadId: string, values: Partial<(typeof d)["salesLeadActivities"]["$inferInsert"]>) => d.db.insert(d.salesLeadActivities).values({ leadId, kind: "call", ...values });
  const contact = (leadId: string, by: Person, days = -2, kind = "call") => activity(leadId, { kind, actorKind: "member", actorId: by.id, createdAt: at(days) });
  /** A lead its owner called two days ago. */
  async function contacted(owner: Person, email: string, values: LeadValues = {}) {
    const row = await lead({ ownerMemberId: owner.id, email, ...values });
    await contact(row.id, owner);
    return row;
  }
  async function invite(kind: "partner" | "employee", senderId: string, email: string, values: Partial<(typeof d)["merchantInvites"]["$inferInsert"]> = {}) {
    const [row] = await d.db
      .insert(d.merchantInvites)
      .values({ senderKind: kind, senderId, channel: "email", email, emailHash: hashOf(email.toLowerCase()), state: "sent", createdAt: at(-1), sentAt: at(-1), expiresAt: at(10), ...values })
      .returning({ id: d.merchantInvites.id });
    return row!.id;
  }
  type Login = { id: string; email: string };
  type SignUp = { login?: Login; ref?: string; typed?: string; emp?: string; phone?: string; src?: object };
  async function signUp({ login, ref, typed, emp, phone, src }: SignUp = {}, q?: Tx) {
    const user = login ?? (await makeLogin());
    track.merchant(user.id);
    const result = await ensure.ensureSellerAccount(
      { userId: user.id, email: user.email, subdomain: `sl-${user.id.slice(0, 13)}`, phone: phone ?? number(), referralCode: ref, typedCodes: typed ? [typed] : [], origin: { ...(emp && { emp }), ...(src && { src }) } },
      q ?? d.db,
    );
    expect(result).toMatchObject({ success: true, data: { created: true, storeId: expect.any(String) } });
    return user.id;
  }
  const acquisition = async (id: string) => (await d.db.select().from(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, id)))[0]!;
  const credits = (id: string) => d.db.select().from(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, id));
  const read = async (id: string) => (await d.db.select().from(d.salesLeads).where(eq(d.salesLeads.id, id)))[0]!;
  const history = (id: string) => d.db.select().from(d.salesLeadActivities).where(eq(d.salesLeadActivities.leadId, id)).orderBy(d.salesLeadActivities.id);
  /** What the system did to a lead, as "from>to". */
  const moves = async (id: string) => (await history(id)).filter((row) => row.kind === "system").map((row) => `${row.fromValue}>${row.toValue}`);
  const inviteRow = async (id: string) => (await d.db.select().from(d.merchantInvites).where(eq(d.merchantInvites.id, id)))[0]!;
  /** The daily repairs, as if 0248 had run three days ago. */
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
  const forgetOrigin = (id: string) => d.db.delete(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, id));
  const pay = async (id: string) => {
    await makePayment(id);
    await d.db.transaction((tx) => s.recordFirstPayment(tx, id));
  };
  const edit = async (viewer: LeadViewer, leadId: string, changes: object) => s.updateLead(viewer, { leadId, seenAt: (await read(leadId)).updatedAt, ...changes });
  /** The same, for an address that isn't refused because the store that signed up with it isn't known at this moment. */
  async function editUnseen(merchantId: string, viewer: LeadViewer, leadId: string, email: string) {
    const [kept] = await d.db.execute<{ hash: string }>(sql`SELECT signup_origin->>'emailHash' AS hash FROM sellers WHERE id = ${merchantId}`);
    await d.db.execute(sql`UPDATE sellers SET signup_origin = signup_origin - 'emailHash' WHERE id = ${merchantId}`);
    const answer = await edit(viewer, leadId, { email });
    await d.db.execute(sql`UPDATE sellers SET signup_origin = signup_origin || jsonb_build_object('emailHash', ${kept!.hash}::text) WHERE id = ${merchantId}`);
    return answer;
  }
  async function loseOrigin(id: string) {
    await d.db.delete(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, id));
    await forgetOrigin(id);
  }
  const fresh = () => `new-${randomUUID()}@example.test`;
  const NOBODY = { ownerKind: "none", ownerMemberId: null, leadId: null, method: null, conflictMemberId: null };
  /** Whose the merchant of a fresh login is, when this lead was there before them. */
  async function outcome(prepare: (login: Login) => Promise<unknown>, how: SignUp = {}) {
    const login = await makeLogin();
    await prepare(login);
    return acquisition(await signUp({ login, ...how }));
  }

  describe("who gets the merchant", () => {
    it("every mix of the order of section 8, with and without a lead", async () => {
      const [typedPartner, linked, inviting] = [await makePartner(), await makePartner(), await makePartner()];
      const [invites, typedMember, link, leads] = [await person(), await person(), await person(), await person()];
      const table: string[] = [];
      const ways = ["typed partner", "partner link", "partner invite", "employee invite", "typed employee", "employee link", "lead"] as const;
      for (let mix = 0; mix < 2 ** ways.length; mix++) {
        const has = Object.fromEntries(ways.map((way, bit) => [way, Boolean(mix & (1 << bit))])) as Record<(typeof ways)[number], boolean>;
        // There is one field for a code.
        if (has["typed partner"] && has["typed employee"]) continue;
        const login = await makeLogin();
        if (has["partner invite"]) await invite("partner", inviting.id, login.email);
        if (has["employee invite"]) await invite("employee", invites.id, login.email);
        const row = has.lead ? await contacted(leads, login.email) : null;
        const id = await signUp({
          login,
          typed: has["typed partner"] ? typedPartner.code : has["typed employee"] ? typedMember.code : undefined,
          ref: has["partner link"] ? linked.code : undefined,
          emp: has["employee link"] ? link.code : undefined,
        });
        const partner = ways.slice(0, 3).find((way) => has[way]);
        const employee = ways.slice(3).find((way) => has[way]);
        const memberId = { "employee invite": invites.id, "typed employee": typedMember.id, "employee link": link.id, lead: leads.id }[employee as string] ?? null;
        const partnerId = { "typed partner": typedPartner.id, "partner link": linked.id, "partner invite": inviting.id }[partner as string] ?? null;
        const method = { "typed partner": "code", "partner link": "link", "partner invite": "invite", "employee invite": "invite", "typed employee": "code", "employee link": "link", lead: "lead" }[(partner ?? employee) as string] ?? null;
        const names = ways.filter((way) => has[way]).join(" + ") || "nothing";
        const saved = await acquisition(id);
        expect(saved, names).toMatchObject({
          ownerKind: partner ? "partner" : employee ? "employee" : "none",
          ownerPartnerId: partnerId,
          ownerMemberId: partner ? null : memberId,
          method,
          conflictMemberId: partner ? memberId : null,
          leadId: employee === "lead" ? row!.id : null,
        });
        expect((await credits(id)).map((credit) => credit.memberId), names).toEqual(!partner && memberId ? [memberId] : []);
        if (row) expect(await read(row.id), names).toMatchObject({ status: "registered", merchantAccountId: id });
        table.push(`| ${names} | ${partner ?? employee ?? "nobody"} | ${method ?? "–"} | ${saved.source} | ${partner && employee ? `${employee} (\`${saved.conflictSource}\`)` : "–"} |`);
      }
      expect(table).toHaveLength(96);
      if (process.env.ORDER_TABLE) (await import("node:fs")).writeFileSync(process.env.ORDER_TABLE, table.join("\n"));
      expect(logged).toEqual([]);
    });

    it("keeps the first touch as the source", async () => {
      const mona = await person();
      const src = { at: at(-3), path: "/ar/pricing", utm: { source: "facebook", medium: "paid" }, ad: "meta" };
      const [plain, led] = [await outcome(async () => {}, { src }), await outcome((login) => contacted(mona, login.email), { src })];
      expect(led).toMatchObject({ ownerMemberId: mona.id, method: "lead", source: plain.source, landingPath: plain.landingPath, utmSource: "facebook" });
      expect(plain.source).not.toBe("direct");
    });

    it("a lead made after the sign-up claims nothing", async () => {
      const mona = await person();
      const id = await signUp();
      const [{ email }] = (await d.db.execute<{ email: string }>(sql`SELECT email FROM auth.users WHERE id = ${id}`)) as unknown as [{ email: string }];
      await forgetOrigin(id);
      const late = await lead({ ownerMemberId: mona.id, email, createdAt: at(0.001) });
      await contact(late.id, mona);
      await repair(() => s.repairAcquisitions());
      expect(await acquisition(id)).toMatchObject(NOBODY);
    });

    it("the contact: a call, a WhatsApp, an email or a meeting by the owner, in the 60 days before", async () => {
      const [mona, ali, boss] = [await person(), await person(), await person({ role: "manager" })];
      const owner = async (days: number, by: Person = mona, kind = "call") => (await outcome(async (login) => contact((await lead({ ownerMemberId: mona.id, email: login.email, createdAt: at(-90) })).id, by, days, kind))).ownerMemberId;
      expect(await owner(-61), "a contact 61 days ago claims nothing").toBeNull();
      expect(await owner(-59.9)).toBe(mona.id);
      expect(await owner(0.01), "after the sign-up").toBeNull();
      for (const kind of ["whatsapp", "email", "meeting"]) expect(await owner(-1, mona, kind), kind).toBe(mona.id);
      for (const kind of ["note", "status"]) expect(await owner(-1, mona, kind), kind).toBeNull();
      for (const by of [ali, boss]) expect(await owner(-1, by), "somebody else's contact").toBeNull();
      const byAdmin = await outcome(async (login) => activity((await lead({ ownerMemberId: mona.id, email: login.email })).id, { actorKind: "admin", actorId: mona.id, createdAt: at(-1) }));
      expect(byAdmin).toMatchObject(NOBODY);
    });

    it("a phone alone claims nothing, and isn't marked", async () => {
      const mona = await person();
      const phone = number();
      const rows: string[] = [];
      for (const email of [null, `other-${randomUUID()}@example.test`]) {
        const mobile = email ? number() : phone;
        const row = await contacted(mona, email as string, { phone: mobile, phoneKey: `2${mobile}` });
        rows.push(row.id);
        expect(await outcome(async () => {}, { phone: mobile })).toMatchObject(NOBODY);
      }
      for (const id of rows) expect(await read(id)).toMatchObject({ status: "contacted", merchantAccountId: null });
    });

    it("only a confirmed email, an owner, and one who worked here that day; never their own shop", async () => {
      const mona = await person();
      const unconfirmed = await makeLogin({ confirmed: false });
      const row = await contacted(mona, unconfirmed.email);
      expect(await acquisition(await signUp({ login: unconfirmed }))).toMatchObject(NOBODY);
      expect(await read(row.id)).toMatchObject({ status: "contacted", merchantAccountId: null });

      const boss = await person({ role: "manager" });
      const ofTeam = await outcome(async (login) => contact((await lead({ teamManagerId: boss.id, email: login.email })).id, boss));
      expect(ofTeam, "nobody owns it").toMatchObject(NOBODY);

      const owner = async (values: Parameters<typeof person>[0], phone?: string) => {
        const who = await person(values);
        return (await outcome((login) => contacted(who, login.email), { phone })).ownerMemberId === who.id;
      };
      expect(await owner({ status: "ended", endedOn: addCalendarDays(today, -1) })).toBe(false);
      expect(await owner({ status: "ended", endedOn: today }), "their last day").toBe(true);
      expect(await owner({ status: "paused" })).toBe(true);
      expect(await owner({ joinedOn: addCalendarDays(today, 1) }), "before their first day").toBe(false);
      expect(await owner({ phone: "01055501299" }, "+201055501299"), "their own shop").toBe(false);
    });

    it("with an open lead only that one can claim; a closed one claims when none was open, and the winner is marked", async () => {
      const [mona, ali] = [await person(), await person()];
      const both = await outcome(async (login) => {
        await contacted(mona, login.email, { status: "not_interested", createdAt: at(-5) });
        await contacted(ali, login.email, { createdAt: at(-30) });
      });
      expect(both.ownerMemberId).toBe(ali.id);
      const closed = await outcome((login) => contacted(mona, login.email, { status: "not_interested" }));
      expect(closed).toMatchObject({ ownerMemberId: mona.id, method: "lead" });
      let open = "";
      const untouched = await outcome(async (login) => {
        await contacted(mona, login.email, { status: "not_interested" });
        open = (await lead({ ownerMemberId: ali.id, email: login.email })).id;
      });
      expect(untouched, "the open one was never contacted").toMatchObject(NOBODY);
      expect((await read(open)).status).toBe("registered");

      // Two closed ones: the newest was never contacted, so the older one wins, and is the one marked.
      for (const busy of [false, true]) {
        const login = await makeLogin();
        const won = await contacted(mona, login.email, { status: "not_interested", createdAt: at(-9) });
        const newest = await lead({ ownerMemberId: ali.id, email: login.email, status: "not_interested", createdAt: at(-3) });
        let id = "";
        if (busy) {
          await other.begin(async (tx) => {
            await tx`SELECT 1 FROM sales_leads WHERE id = ${won.id} FOR UPDATE`;
            id = await signUp({ login });
          });
          await s.repairLeads();
        } else id = await signUp({ login });
        expect(await acquisition(id)).toMatchObject({ ownerMemberId: mona.id, leadId: won.id });
        expect(await read(won.id), `busy: ${busy}`).toMatchObject({ status: "registered", merchantAccountId: id });
        expect(await read(newest.id)).toMatchObject({ status: "not_interested", merchantAccountId: null });
      }
    });

    it("a payment that saves the missing origin marks the lead that won", async () => {
      const [mona, ali] = [await person(), await person()];
      const login = await makeLogin();
      const id = await signUp({ login });
      await loseOrigin(id);
      const won = await contacted(mona, login.email, { status: "not_interested", createdAt: at(-9) });
      const newest = await lead({ ownerMemberId: ali.id, email: login.email, status: "not_interested", createdAt: at(-3) });
      await repair(() => pay(id));
      expect(await acquisition(id)).toMatchObject({ ownerMemberId: mona.id, leadId: won.id });
      expect([(await read(won.id)).status, (await read(newest.id)).status]).toEqual(["paid", "not_interested"]);
    });

    it("an address a store signed up with is a merchant's, also after they changed it", async () => {
      const mona = await person();
      const login = await makeLogin();
      const id = await signUp({ login });
      await changeEmail(id, fresh());
      const row = await contacted(mona, fresh());
      expect(await edit(mona.viewer, row.id, { email: login.email.toUpperCase() })).toEqual({ ok: false, error: "is_merchant" });
      expect(await s.createLead(mona.viewer, { businessName: "Another", email: login.email })).toEqual({ ok: false, error: "is_merchant" });
    });

    it.each(["repairAcquisitions", "correctLastDay"] as const)("an old address given to another business's lead after the sign-up claims nothing: %s", async (how) => {
      const wrongDay = how === "correctLastDay";
      const mona = await person(wrongDay ? { status: "ended", endedOn: addCalendarDays(today, -1) } : {});
      const row = await contacted(mona, fresh());
      const login = await makeLogin();
      const id = await signUp({ login });
      await changeEmail(id, fresh());
      expect(await editUnseen(id, admin, row.id, login.email)).toMatchObject({ ok: true });
      if (wrongDay) expect(await s.correctLastDay(admin.userId, { memberId: mona.id, endedOn: today, reason: "Typed wrong" })).toMatchObject({ ok: true });
      else {
        await loseOrigin(id);
        await repair(() => s.repairAcquisitions());
      }
      expect(await acquisition(id)).toMatchObject(NOBODY);
      expect(await credits(id)).toEqual([]);
      await s.repairLeads();
      expect(await read(row.id), "nor is it marked").toMatchObject({ status: "contacted", merchantAccountId: null });
    });

    it.each([["repairAcquisitions", false], ["repairAcquisitions", true], ["correctLastDay", false], ["correctLastDay", true]] as const)("an edit after the sign-up takes no merchant away: %s, the merchant changed their email too: %s", async (how, moved) => {
      const wrongDay = how === "correctLastDay";
      const mona = await person(wrongDay ? { status: "ended", endedOn: addCalendarDays(today, -1) } : {});
      const login = await makeLogin();
      const row = await contacted(mona, login.email);
      const id = await signUp({ login });
      for (const email of [fresh(), "", fresh()]) expect(await edit(admin, row.id, { email, phone: number() })).toMatchObject({ ok: true });
      if (moved) await changeEmail(id, fresh());
      if (wrongDay) expect(await s.correctLastDay(admin.userId, { memberId: mona.id, endedOn: today, reason: "Typed wrong" })).toMatchObject({ ok: true, credits: { added: 1 } });
      else {
        await loseOrigin(id);
        await repair(() => s.repairAcquisitions());
      }
      expect(await acquisition(id)).toMatchObject({ ownerMemberId: mona.id, leadId: row.id, method: "lead" });
      expect((await credits(id)).map((credit) => credit.memberId)).toEqual([mona.id]);
    });

    it("an edit before the sign-up counts as it was at the sign-up, and the repair marks that lead", async () => {
      const mona = await person();
      const login = await makeLogin();
      const row = await contacted(mona, fresh());
      expect(await edit(mona.viewer, row.id, { email: login.email })).toMatchObject({ ok: true });
      let id = "";
      await other.begin(async (tx) => {
        await tx`SELECT 1 FROM sales_leads WHERE id = ${row.id} FOR UPDATE`;
        id = await signUp({ login });
      });
      expect(await acquisition(id)).toMatchObject({ ownerMemberId: mona.id, leadId: row.id });
      expect(await edit(mona.viewer, row.id, { email: fresh() })).toMatchObject({ ok: true });
      await forgetOrigin(id); // So only the address can tell.
      await s.repairLeads();
      expect(await read(row.id)).toMatchObject({ status: "registered", merchantAccountId: id });
    });

    it("a repair days later gives the answer of the sign-up: the owner, the status and the email of then", async () => {
      const [mona, ali] = [await person(), await person()];
      const login = await makeLogin();
      const row = await contacted(mona, login.email);
      await contact(row.id, ali);
      const id = await signUp({ login });
      await d.db.delete(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, id));
      await forgetOrigin(id);
      expect(await s.assignLeads(admin, { leadIds: [row.id], to: { memberId: ali.id } })).toMatchObject({ ok: true, moved: 1 });
      await changeEmail(id, `new-${randomUUID()}@example.test`);
      await repair(() => s.repairAcquisitions());
      expect(await acquisition(id)).toMatchObject({ ownerMemberId: mona.id, leadId: row.id, method: "lead" });
      expect((await credits(id)).map((credit) => credit.memberId)).toEqual([mona.id]);
    });

    it("working days corrected later bring back a merchant of a lead too", async () => {
      const mona = await person({ status: "ended", endedOn: addCalendarDays(today, -1) });
      const login = await makeLogin();
      const row = await contacted(mona, login.email);
      const id = await signUp({ login });
      expect(await acquisition(id)).toMatchObject(NOBODY);
      expect(await s.correctLastDay(admin.userId, { memberId: mona.id, endedOn: today, reason: "Typed wrong" })).toMatchObject({ ok: true, credits: { added: 1 } });
      expect(await acquisition(id)).toMatchObject({ ownerMemberId: mona.id, method: "lead", leadId: row.id });
    });
  });

  describe("registered and paid", () => {
    it("once each, also from the repair", async () => {
      const mona = await person();
      const login = await makeLogin();
      const row = await contacted(mona, login.email);
      const id = await signUp({ login });
      expect(await moves(row.id)).toEqual(["contacted>registered"]);
      await pay(id);
      await pay(id);
      await repair(() => s.repairLeads());
      await repair(() => s.repairLeads());
      expect(await read(row.id)).toMatchObject({ status: "paid", merchantAccountId: id });
      expect(await moves(row.id)).toEqual(["contacted>registered", "registered>paid"]);
      expect((await history(row.id)).filter((one) => one.kind === "system").every((one) => one.actorKind === null)).toBe(true);
      expect(logged).toEqual([]);
    });

    it("never paid before registered, and both when both were missed", async () => {
      const mona = await person();
      for (const repaired of [false, true]) {
        const login = await makeLogin();
        const id = await signUp({ login });
        const row = await contacted(mona, login.email);
        if (repaired) {
          await makePayment(id);
          await s.repairFirstPayments();
          expect(await moves(row.id)).toEqual([]);
          expect(await s.repairLeads()).toBeGreaterThan(0);
        } else await pay(id);
        expect(await moves(row.id)).toEqual(["contacted>registered", "registered>paid"]);
        expect(await read(row.id)).toMatchObject({ status: "paid", merchantAccountId: id });
      }
    });

    it("a payment that is no first payment yet marks nothing", async () => {
      const login = await makeLogin();
      const row = await contacted(await person(), login.email);
      const id = await signUp({ login });
      await makePayment(id, { amount: "5.00" });
      await d.db.transaction((tx) => s.recordFirstPayment(tx, id));
      await s.repairLeads();
      expect((await read(row.id)).status).toBe("registered");
    });

    it("the open lead is marked, else the newest closed one; one whose phone is taken waits", async () => {
      const mona = await person();
      const login = await makeLogin();
      const closed = await lead({ ownerMemberId: mona.id, email: login.email, status: "not_interested", createdAt: at(-3) });
      const open = await lead({ ownerMemberId: mona.id, email: login.email, createdAt: at(-9) });
      await signUp({ login });
      expect([(await read(closed.id)).status, (await read(open.id)).status]).toEqual(["not_interested", "registered"]);

      const second = await makeLogin();
      const [older, newer] = [await lead({ email: second.email, status: "not_interested", createdAt: at(-9) }), await lead({ email: second.email, status: "not_interested", createdAt: at(-3) })];
      await signUp({ login: second });
      expect([(await read(older.id)).status, (await read(newer.id)).status]).toEqual(["not_interested", "registered"]);

      const third = await makeLogin();
      const phone = number();
      const blocked = await lead({ email: third.email, status: "not_interested", phone, phoneKey: `2${phone}` });
      const holder = await lead({ email: null, phone, phoneKey: `2${phone}` });
      const id = await signUp({ login: third });
      await s.repairLeads();
      expect(await read(blocked.id)).toMatchObject({ status: "not_interested", merchantAccountId: null });
      await d.db.delete(d.salesLeads).where(eq(d.salesLeads.id, holder.id));
      await s.repairLeads();
      expect(await read(blocked.id)).toMatchObject({ status: "registered", merchantAccountId: id });
      expect(logged, "an ordinary case, not an error").toEqual([]);
    });

    it("finds the lead by its invite when its email was changed since", async () => {
      const mona = await person();
      const login = await makeLogin();
      const sent = await invite("employee", mona.id, login.email);
      const row = await lead({ ownerMemberId: mona.id, status: "invited", inviteId: sent });
      const id = await signUp({ login });
      expect(await acquisition(id)).toMatchObject({ ownerMemberId: mona.id, method: "invite", leadId: null });
      expect(await read(row.id)).toMatchObject({ status: "registered", merchantAccountId: id });
    });

    it("a closed lead whose owner left opens in their manager's team", async () => {
      const boss = await person({ role: "manager" });
      const gone = await person({ status: "ended", endedOn: addCalendarDays(today, -3), managerId: boss.id });
      const login = await makeLogin();
      const row = await lead({ ownerMemberId: gone.id, email: login.email, status: "not_interested" });
      await signUp({ login });
      expect(await read(row.id)).toMatchObject({ status: "registered", ownerMemberId: null, teamManagerId: boss.id });
    });
  });

  describe("a failure or a lock of a lead", () => {
    async function undone(test: (tx: Tx) => Promise<void>) {
      const stop = new Error("undo");
      await d.db.transaction(async (tx) => { await test(tx); throw stop; }).catch((error) => { if (error !== stop) throw error; });
    }

    it.each([
      ["a missing table", "42P01", sql`ALTER TABLE sales_leads RENAME TO gone`],
      ["a missing column", "42703", sql`ALTER TABLE sales_leads RENAME COLUMN email_key TO gone`],
      ["a missing column of the history", "42703", sql`ALTER TABLE sales_lead_activities RENAME COLUMN email_hash_before TO gone`],
      ["a refused status", "23514", sql`ALTER TABLE sales_leads ADD CONSTRAINT no_more CHECK (status NOT IN ('registered', 'paid')) NOT VALID`],
    ])("never stops a sign-up or a top-up: %s", async (_, code, breakIt) => {
      const login = await makeLogin();
      await contacted(await person(), login.email);
      await undone(async (tx) => {
        await tx.execute(breakIt);
        await signUp({ login }, tx);
        const [entry] = await tx.insert(d.walletTransactions).values({ sellerId: login.id, type: "top_up", amount: "300.00", referenceType: "top_up", referenceId: randomUUID() }).returning({ id: d.walletTransactions.id });
        await tx.insert(d.sellerWalletTopUps).values({ sellerId: login.id, amount: "300.00", provider: "kashier", status: "succeeded", transactionId: entry!.id });
        await s.recordFirstPayment(tx, login.id);
        expect(await tx.select().from(d.stores).where(eq(d.stores.sellerId, login.id))).toHaveLength(1);
        expect(await tx.select().from(d.sellerWalletTopUps).where(eq(d.sellerWalletTopUps.sellerId, login.id))).toHaveLength(1);
      });
      const text = JSON.stringify(logged);
      expect(text).toContain(code);
      expect(text, "no contact in a log").not.toContain(login.email.toLowerCase());
    });

    it("what a failed read of leads lost, the next repair gives to the right owner", async () => {
      const [mona, ali] = [await person(), await person()];
      const [login, second] = [await makeLogin(), await makeLogin()];
      const [row, alis] = [await contacted(mona, login.email), await contacted(mona, second.email)];
      await d.db.transaction(async (tx) => {
        await tx.execute(sql`ALTER TABLE sales_leads RENAME COLUMN email_key TO gone`);
        await signUp({ login }, tx);
        await signUp({ login: second, typed: ali.code }, tx);
        await tx.execute(sql`ALTER TABLE sales_leads RENAME COLUMN gone TO email_key`);
      });
      expect([await acquisition(login.id), await acquisition(second.id)], "the whole origin waits").toEqual([undefined, undefined]);
      await repair(() => s.repairAcquisitions());
      expect(await acquisition(login.id)).toMatchObject({ ownerMemberId: mona.id, method: "lead", leadId: row.id });
      expect(await acquisition(second.id)).toMatchObject({ ownerMemberId: ali.id, method: "code", leadId: null });
      expect([(await credits(login.id)).map((one) => one.memberId), (await credits(second.id)).map((one) => one.memberId)]).toEqual([[mona.id], [ali.id]]);
      await s.repairLeads();
      expect([(await read(row.id)).status, (await read(alis.id)).status]).toEqual(["registered", "registered"]);
    });

    it("a lead somebody is saving holds nothing up, and the repair marks it", async () => {
      const mona = await person();
      const [login, second] = [await makeLogin(), await makeLogin()];
      const [row, paying] = [await contacted(mona, login.email), await contacted(mona, second.email)];
      const payer = await signUp({ login: second });
      let id = "";
      await other.begin(async (tx) => {
        await tx`SELECT 1 FROM sales_leads WHERE id IN (${row.id}, ${paying.id}) FOR UPDATE`;
        const started = performance.now();
        id = await signUp({ login });
        await pay(payer);
        expect(performance.now() - started, "no wait for a lock").toBeLessThan(2000);
        expect(await s.repairLeads(), "nor does the repair").toBe(0);
      });
      expect(await acquisition(id), "the owner was known all the same").toMatchObject({ ownerMemberId: mona.id, leadId: row.id });
      expect([(await read(row.id)).status, (await read(paying.id)).status]).toEqual(["contacted", "registered"]);
      expect(logged, "a busy lead is no error").toEqual([]);
      await s.repairLeads();
      expect([(await read(row.id)).status, (await read(paying.id)).status]).toEqual(["registered", "paid"]);
    });
  });

  describe("invited, and back", () => {
    const wants = (email: string, more: object = {}) => ({ email, locale: "ar" as const, ...more });
    async function invited(owner: Person, values: LeadValues = {}) {
      const row = await lead({ ownerMemberId: owner.id, ...values });
      const answer = await s.createInvite({ kind: "employee", id: owner.id }, wants(row.email!, { leadId: row.id }));
      if (!answer.ok) throw new Error(answer.error);
      return { row, inviteId: answer.inviteId };
    }
    const status = async (id: string) => (await read(id)).status as LeadStatus;
    const sent = (inviteId: string) => s.finishInviteMail({ inviteId, kind: "invite" });
    const cancel = (owner: Person, inviteId: string) => s.cancelInvite({ kind: "employee", id: owner.id }, inviteId);

    it("an invite of somebody else's lead is refused, and only its own email is taken", async () => {
      const [boss, ali] = [await person({ role: "manager" }), await person()];
      const mona = await person({ managerId: boss.id });
      const row = await lead({ ownerMemberId: mona.id });
      const ask = (who: Person, leadId: string, email = row.email!) => s.createInvite({ kind: "employee", id: who.id }, wants(email, { leadId }));
      const refused = { ok: false, error: "invalid", fields: ["leadId"] };
      expect(await ask(ali, row.id)).toEqual(refused);
      expect(await ask(boss, row.id), "a manager doesn't invite for their team").toEqual(refused);
      expect(await ask(ali, randomUUID()), "the same as one that isn't there").toEqual(refused);
      expect(await ask(mona, row.id, `else-${randomUUID()}@example.test`)).toEqual({ ok: false, error: "invalid", fields: ["email"] });
      const partner = await makePartner();
      expect(await s.createInvite({ kind: "partner", id: partner.id }, { channel: "email", email: row.email!, locale: "ar", leadId: row.id } as never)).toMatchObject({ ok: false, error: "invalid" });
      expect(await d.db.select().from(d.merchantInvites).where(eq(d.merchantInvites.emailHash, hashOf(row.emailKey!)))).toEqual([]);
      expect(await read(row.id)).toMatchObject({ inviteId: null, status: "contacted" });
      expect(await ask(mona, row.id, row.email!.toUpperCase())).toMatchObject({ ok: true });
    });

    it("once the email really went out, not when it is queued", async () => {
      const mona = await person();
      const { row, inviteId } = await invited(mona);
      expect(await read(row.id)).toMatchObject({ status: "contacted", inviteId });
      expect(await read(row.id), "an open form of it can still be saved").toMatchObject({ updatedAt: row.updatedAt });
      await sent(inviteId);
      await sent(inviteId);
      expect(await status(row.id)).toBe("invited");
      expect(await moves(row.id)).toEqual(["contacted>invited"]);
      expect(await s.setLeadStatus(mona.viewer, { leadId: row.id, status: "interested" })).toMatchObject({ ok: false, error: "system_status" });
    });

    it("cancelled, not delivered or expired: back to contacted", async () => {
      const mona = await person();
      const ends: [string, (inviteId: string) => Promise<unknown>][] = [
        ["cancelled", (id) => cancel(mona, id)],
        ["bounced", (id) => s.endInviteByProvider(id, "bounced")],
        ["failed", (id) => s.endInviteByProvider(id, "failed")],
        ["expired", async (id) => { await d.db.update(d.merchantInvites).set({ expiresAt: at(-0.01) }).where(eq(d.merchantInvites.id, id)); await s.repairLeads(); }],
        ["ended without telling the lead", async (id) => { await d.db.update(d.merchantInvites).set({ state: "cancelled", endedAt: at(0) }).where(eq(d.merchantInvites.id, id)); await s.repairLeads(); }],
      ];
      for (const [name, end] of ends) {
        const { row, inviteId } = await invited(mona);
        await sent(inviteId);
        await end(inviteId);
        await s.repairLeads();
        expect(await moves(row.id), name).toEqual(["contacted>invited", "invited>contacted"]);
      }
      const { row, inviteId } = await invited(mona, { status: "interested" });
      await cancel(mona, inviteId);
      expect([await status(row.id), await moves(row.id)], "it never went out").toEqual(["interested", []]);
    });

    it("not while another invite is open, and not when the lead moved on", async () => {
      const mona = await person();
      const { row, inviteId: first } = await invited(mona);
      await sent(first);
      const again = await s.createInvite({ kind: "employee", id: mona.id }, wants(row.email!, { leadId: row.id }));
      if (!again.ok) throw new Error(again.error);
      await cancel(mona, again.inviteId);
      expect(await read(row.id), "the first one is still open").toMatchObject({ status: "invited", inviteId: first });
      await cancel(mona, first);
      expect(await status(row.id)).toBe("contacted");

      const login = await makeLogin();
      const lead2 = await lead({ ownerMemberId: mona.id, email: login.email });
      const answer = await s.createInvite({ kind: "employee", id: mona.id }, wants(login.email, { leadId: lead2.id }));
      if (!answer.ok) throw new Error(answer.error);
      await sent(answer.inviteId);
      const id = await signUp({ login });
      expect(await read(lead2.id)).toMatchObject({ status: "registered", merchantAccountId: id });
      await s.endInviteByProvider(answer.inviteId, "bounced");
      await s.repairLeads();
      expect(await moves(lead2.id)).toEqual(["contacted>invited", "invited>registered"]);
    });

    it("a newer invite takes the older one's place, also one sent without the lead", async () => {
      const mona = await person();
      const { row, inviteId: first } = await invited(mona);
      const plain = await s.createInvite({ kind: "employee", id: mona.id }, wants(row.email!));
      if (!plain.ok) throw new Error(plain.error);
      expect((await inviteRow(first)).state, "it had no email yet").toBe("cancelled");
      await sent(plain.inviteId);
      expect(await read(row.id)).toMatchObject({ status: "invited", inviteId: plain.inviteId });
      const third = await s.createInvite({ kind: "employee", id: mona.id }, wants(row.email!));
      if (!third.ok) throw new Error(third.error);
      await sent(third.inviteId);
      expect((await inviteRow(plain.inviteId)).state).toBe("cancelled");
      expect(await read(row.id)).toMatchObject({ status: "invited", inviteId: third.inviteId });
      expect(await moves(row.id)).toEqual(["contacted>invited"]);
    });

    it("a lead somebody is saving stops no email and no cancel, and the repair marks it", async () => {
      const mona = await person();
      const { row, inviteId } = await invited(mona);
      await other.begin(async (tx) => {
        await tx`SELECT 1 FROM sales_leads WHERE id = ${row.id} FOR UPDATE`;
        await sent(inviteId);
      });
      expect([(await inviteRow(inviteId)).state, await status(row.id)]).toEqual(["sent", "contacted"]);
      await s.repairLeads();
      expect(await status(row.id)).toBe("invited");
      expect(logged).toEqual([]);
    });
  });

  describe("what the lead says of the merchant", () => {
    it("the store only when it counts for the viewer or the owner; else that they signed up another way", async () => {
      const boss = await person({ role: "manager" });
      const [mona, ali] = [await person({ managerId: boss.id }), await person({ managerId: boss.id })];
      const partner = await makePartner();
      const seen = async (viewer: LeadViewer, id: string) => {
        const [detail, list] = [await s.getLead(viewer, id), (await s.listLeads(viewer, { page: 1 })).rows.find((row) => row.id === id)];
        expect(list?.merchant, "the list says the same").toEqual(detail?.merchant);
        return detail!;
      };
      const [login, second, third] = [await makeLogin(), await makeLogin(), await makeLogin()];
      const [mine, partners, alis] = [await contacted(mona, login.email), await contacted(mona, second.email), await contacted(mona, third.email)];
      expect((await seen(mona.viewer, mine.id)).merchant).toBeNull();
      const [id, lost] = [await signUp({ login }), await signUp({ login: second, ref: partner.code }), await signUp({ login: third, emp: ali.code })];
      const store = { id, name: (await acquisition(id)).merchantName };
      expect((await seen(mona.viewer, mine.id)).merchant).toEqual(store);
      expect((await seen(boss.viewer, mine.id)).merchant).toEqual(store);
      for (const hidden of [partners, alis]) {
        const detail = await seen(mona.viewer, hidden.id);
        expect(detail.merchant).toBe("another");
        const text = JSON.stringify({ ...detail, email: null }); // a login here has its id in its address
        for (const secret of [partner.id, ali.id, lost!, "partner", "conflict"]) expect(text).not.toContain(secret);
        expect((await seen(boss.viewer, hidden.id)).merchant).toBe("another");
      }
      expect((await seen(admin, partners.id)).merchant).toMatchObject({ id: lost });
      // Given to somebody else, the merchant stays Mona's.
      await s.assignLeads(admin, { leadIds: [mine.id], to: { memberId: ali.id } });
      expect((await seen(ali.viewer, mine.id)).merchant).toBe("another");
    });
  });

  describe("every day", () => {
    it("untouched for 12 months is deleted with its history; one with a contact isn't", async () => {
      const [mona, boss] = [await person(), await person({ role: "manager" })];
      const old = at(-370);
      const untouched = await lead({ status: "new", createdAt: old });
      await activity(untouched.id, { kind: "assignment", toValue: `member:${mona.id}`, actorKind: "admin", actorId: admin.userId });
      const young = await lead({ status: "new", createdAt: at(-360) });
      const kept: [string, string][] = [["younger", young.id]];
      for (const kind of ["call", "whatsapp", "email", "meeting", "note", "status"]) {
        const row = await lead({ status: "new", createdAt: old });
        await contact(row.id, mona, -365, kind);
        kept.push([kind, row.id]);
      }
      kept.push(["invited once", (await lead({ status: "new", createdAt: old, inviteId: randomUUID() })).id]);
      kept.push(["a merchant", (await lead({ status: "new", createdAt: old, merchantAccountId: randomUUID() })).id]);
      kept.push(["a note typed with it", (await lead({ status: "new", createdAt: old, note: "Met at the fair", createdBy: boss.id })).id]);
      const [file] = await d.db.insert(d.salesLeadImports).values({ fileName: "leads.xlsx", createdBy: admin.userId }).returning();
      const imported = await lead({ status: "new", createdAt: old, note: "From the file", importId: file!.id });
      await s.repairLeads();
      expect([await read(untouched.id), await read(imported.id)]).toEqual([undefined, undefined]);
      expect(await history(untouched.id)).toEqual([]);
      for (const [name, id] of kept) expect(await read(id), name).toBeDefined();
      await d.db.delete(d.salesLeadImports).where(eq(d.salesLeadImports.id, file!.id));
    });

    it("a lead a person edited, or with a follow-up, is never deleted", async () => {
      const mona = await person();
      const [file] = await d.db.insert(d.salesLeadImports).values({ fileName: "leads.xlsx", createdBy: admin.userId }).returning();
      const kept: [string, string][] = [];
      for (const importId of [file!.id, null]) {
        for (const changes of [{ note: "Hoda asks for a demo in May" }, { nextFollowUp: addCalendarDays(today, 9) }, { city: "Giza" }, { score: 7 }]) {
          for (const viewer of [mona.viewer, admin]) {
            const row = await lead({ ownerMemberId: mona.id, status: "new", createdAt: at(-400), importId });
            expect(await edit(viewer, row.id, changes)).toMatchObject({ ok: true });
            kept.push([`${Object.keys(changes)} by ${viewer.kind}, imported: ${importId !== null}`, row.id]);
          }
        }
      }
      // Its note was typed and emptied again: a person worked on it all the same.
      const emptied = await lead({ ownerMemberId: mona.id, status: "new", createdAt: at(-400) });
      for (const note of ["Typed", ""]) await edit(mona.viewer, emptied.id, { note });
      kept.push(["emptied again", emptied.id], ["a follow-up from the file", (await lead({ status: "new", createdAt: at(-400), importId: file!.id, nextFollowUp: today })).id]);
      const untouched = await lead({ ownerMemberId: mona.id, status: "new", createdAt: at(-400) });
      await s.repairLeads();
      for (const [name, id] of kept) expect(await read(id), name).toBeDefined();
      expect(await read(untouched.id)).toBeUndefined();
      await d.db.delete(d.salesLeadImports).where(eq(d.salesLeadImports.id, file!.id));
    });

    it("a team whose manager ended or isn't a manager any more holds nothing; a paused one keeps it", async () => {
      const [active, paused, gone, demoted] = [await person({ role: "manager" }), await person({ role: "manager", status: "paused" }), await person({ role: "manager", status: "ended", endedOn: today }), await person()];
      const pausedTeam = await lead({ teamManagerId: paused.id });
      const rows = [await lead({ teamManagerId: active.id }), await lead({ teamManagerId: gone.id }), await lead({ teamManagerId: demoted.id }), await lead({ teamManagerId: randomUUID() })];
      await s.repairLeads();
      expect((await Promise.all(rows.map((row) => read(row.id)))).map((row) => row.teamManagerId)).toEqual([active.id, null, null, null]);
      expect((await read(pausedTeam.id)).teamManagerId, "a pause is temporary").toBe(paused.id);
      expect(await history(pausedTeam.id)).toEqual([]);
      expect((await history(rows[1]!.id))[0]).toMatchObject({ kind: "assignment", fromValue: `team:${gone.id}`, toValue: null, actorKind: null });
    });

    it("stops at its limit, and does the rest the next time", async () => {
      await s.repairLeads();
      const rows = [];
      for (let i = 0; i < 3; i++) rows.push(await lead({ status: "new", createdAt: at(-400) }));
      expect(await s.repairLeads(2)).toBe(2);
      expect(await s.repairLeads(2)).toBe(1);
      expect(await s.repairLeads(2)).toBe(0);
    });

    it("no contact is ever logged, whatever fails", async () => {
      const row = await lead({ status: "new", createdAt: at(-400) });
      await other.unsafe("CREATE OR REPLACE FUNCTION public.test_refuse() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'refused %', OLD.email; END $$; CREATE TRIGGER test_refuse BEFORE DELETE ON sales_leads FOR EACH ROW EXECUTE FUNCTION public.test_refuse()");
      try {
        await s.repairLeads();
      } finally {
        await other.unsafe("DROP TRIGGER test_refuse ON sales_leads; DROP FUNCTION public.test_refuse()");
      }
      expect(logged.length).toBeGreaterThan(0);
      expect(JSON.stringify(logged)).not.toContain(row.emailKey);
    });

    it("when it can't forget, the To do says since when, until it can again", async () => {
      const { listTodoForAdmin } = await import("../../admin/todo.server");
      const since = async () => (await listTodoForAdmin("sales_cleanup", 10)).map((item) => item.since);
      await s.repairLeads();
      expect(await since()).toEqual([]);
      const mona = await person();
      const login = await makeLogin();
      const row = await contacted(mona, login.email);
      const id = await signUp({ login });
      await d.db.insert(d.sellerAccountDeletions).values({ sellerId: id, email: login.email, purgeAfter: at(30) });
      await other.unsafe("CREATE OR REPLACE FUNCTION public.test_refuse() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'refused'; END $$; CREATE TRIGGER test_refuse BEFORE UPDATE OF forgotten_at ON sales_leads FOR EACH ROW EXECUTE FUNCTION public.test_refuse()");
      try {
        await s.repairLeads();
        const [first] = await since();
        expect(first).toEqual(expect.any(String));
        // The other daily run works, which says nothing of this one; and a second failure keeps the first day.
        await s.emptyOldInvites();
        await s.repairLeads();
        expect(await since()).toEqual([first]);
      } finally {
        await other.unsafe("DROP TRIGGER test_refuse ON sales_leads; DROP FUNCTION public.test_refuse()");
      }
      expect((await read(row.id)).email).not.toBeNull();
      await s.repairLeads();
      expect([await since(), (await read(row.id)).email]).toEqual([[], null]);
    });
  });

  describe("a merchant who deleted their account", () => {
    const EMPTY = { businessName: null, contactName: null, email: null, emailKey: null, phone: null, phoneKey: null, industry: null, city: null, website: null, socialLinks: null, source: null, score: null, note: null, searchWords: "", nextFollowUp: null };
    /** The merchant's account is deleted: on the day itself, or that failed and the daily run does it. */
    async function forget(id: string, how: string) {
      if (how === "that day") return d.db.transaction((tx) => s.forgetInvitedMerchant(tx, id));
      await d.db.insert(d.sellerAccountDeletions).values({ sellerId: id, email: "x@example.test", purgeAfter: at(30) });
      await s.repairLeads();
    }
    const full = (phone: string) => ({ contactName: "Hoda", phone, phoneKey: `2${phone}`, industry: "fashion", city: "Giza", website: "https://hoda.test", socialLinks: "https://instagram.com/hoda", source: "Fair", score: 5, note: "Calls back", searchWords: "hoda shop", nextFollowUp: today });

    it("is forgotten by their lead and its history; that it happened, its dates and its statuses stay", async () => {
      const mona = await person();
      const login = await makeLogin();
      const row = await contacted(mona, login.email, full(number()));
      await activity(row.id, { kind: "note", text: "Hoda, 01012345678", actorKind: "member", actorId: mona.id });
      const closed = await lead({ ownerMemberId: mona.id, email: login.email, status: "not_interested" });
      const edited = await contacted(mona, fresh(), { status: "not_interested" });
      for (const email of ["", login.email]) await edit(mona.viewer, edited.id, { email, phone: number() });
      expect((await history(edited.id)).filter((one) => one.emailHashBefore)).toHaveLength(2);
      const bystander = await contacted(mona, `by-${randomUUID()}@example.test`);
      const id = await signUp({ login });
      const before = await history(row.id);
      await d.db.transaction((tx) => s.forgetInvitedMerchant(tx, id));
      expect(await read(row.id)).toMatchObject({ ...EMPTY, status: "registered", merchantAccountId: id, ownerMemberId: mona.id, createdAt: row.createdAt, forgottenAt: expect.any(String) });
      expect(await read(closed.id), "every lead with their address").toMatchObject(EMPTY);
      expect(await history(row.id)).toEqual(before.map((one) => ({ ...one, text: null })));
      expect((await history(edited.id)).map((one) => [one.kind, one.changedFields, one.emailHashBefore]), "that it was edited stays, the hashes go").toEqual([["call", null, null], ["edit", ["phone", "email"], null], ["edit", ["phone", "email"], null]]);
      expect(await read(bystander.id)).toMatchObject({ businessName: "Hoda Shop", forgottenAt: null });
      expect(await s.getLead(mona.viewer, row.id)).toMatchObject({ forgotten: true, businessName: null, merchant: { id, name: null } });
      expect(await s.logContact(mona.viewer, { leadId: row.id, kind: "note", text: "Hoda again" }), "nobody writes into it again").toMatchObject({ ok: false, error: "not_found" });
      expect(await s.createLead(admin, { businessName: "New owner", phone: number(), email: "" })).toMatchObject({ ok: true });
      await pay(id);
      // First why, then that: a status alone says nothing of the error that left it behind.
      expect(logged).toEqual([]);
      expect((await read(row.id)).status, "it still counts").toBe("paid");
    });

    it("its address is no longer in the history of a lead that has another one now; the rest of that history stays", async () => {
      const mona = await person();
      for (const how of ["that day", "every day"]) {
        const [login, before, now] = [await makeLogin(), fresh(), fresh()];
        const row = await contacted(mona, before);
        // Two addresses before today's: the merchant's is the second.
        for (const email of [login.email, now]) expect(await edit(mona.viewer, row.id, { email })).toMatchObject({ ok: true });
        const id = await signUp({ login });
        const was = await history(row.id);
        expect(was.map((one) => one.emailHashBefore)).toEqual([null, hashOf(before), hashOf(login.email.toLowerCase())]);
        await forget(id, how);
        // Not empty: then the address after it would be read as the one of that time.
        expect(await history(row.id), how).toEqual(was.map((one, n) => (n === 2 ? { ...one, emailHashBefore: "none" } : one)));
        expect(await read(row.id)).toMatchObject({ emailKey: now, forgottenAt: null });
      }
      expect(logged).toEqual([]);
    });

    it("nothing else of a history can change, and no address can come back", async () => {
      const mona = await person();
      const row = await contacted(mona, fresh());
      await edit(mona.viewer, row.id, { email: fresh() });
      const [call, changed] = await history(row.id);
      const update = (id: number, set: ReturnType<typeof sql>) => d.db.execute(sql`UPDATE sales_lead_activities SET ${set} WHERE id = ${id}`).then(() => "changed", () => "refused");
      expect(await update(changed!.id, sql`email_hash_before = NULL`)).toBe("refused");
      expect(await update(changed!.id, sql`email_hash_before = ${hashOf(fresh())}`)).toBe("refused");
      expect(await update(changed!.id, sql`email_hash_before = 'none', actor_id = NULL`)).toBe("refused");
      expect(await update(call!.id, sql`email_hash_before = 'none'`)).toBe("refused");
      expect(await update(changed!.id, sql`email_hash_before = 'none'`)).toBe("changed");
      expect(await update(changed!.id, sql`email_hash_before = ${changed!.emailHashBefore}`)).toBe("refused");
    });

    it("is forgotten by a lead with a phone only their store has; not by one two stores have, or of another merchant", async () => {
      const mona = await person();
      for (const how of ["that day", "every day"]) {
        const byPhone = (phone: string, values: LeadValues = {}) => lead({ ownerMemberId: mona.id, email: null, phone, phoneKey: `2${phone}`, note: "Calls back", ...values });
        const [alone, others, two] = [number(), number(), number()];
        const [only, tied, shared] = [await byPhone(alone), await byPhone(others, { status: "registered", merchantAccountId: randomUUID() }), await byPhone(two)];
        const gone = [await signUp({ phone: alone }), await signUp({ phone: others }), await signUp({ phone: two })];
        await signUp({ phone: `+2${two}` });
        for (const id of gone) await forget(id, how);
        expect(await read(only.id), how).toMatchObject(EMPTY);
        expect((await read(tied.id)).note, `${how}: of another merchant`).toBe("Calls back");
        expect((await read(shared.id)).note, `${how}: two stores have it`).toBe("Calls back");
      }
    });

    it("a lead and an invite of another merchant stay, also with the address a deleted one signed up with", async () => {
      const mona = await person();
      const login = await makeLogin();
      const [theirs, sent] = [
        await lead({ ownerMemberId: mona.id, email: login.email, emailKey: login.email, status: "registered", merchantAccountId: await signUp({ phone: number() }), note: "Calls back" }),
        await invite("employee", mona.id, login.email),
      ];
      const owner = (await read(theirs.id)).merchantAccountId!;
      const gone = await signUp({ login });
      await d.db.execute(sql`UPDATE merchant_invites SET merchant_account_id = ${owner}, state = 'registered', registered_at = now() WHERE id = ${sent}`);
      await forget(gone, "that day");
      expect(await read(theirs.id)).toMatchObject({ email: login.email, note: "Calls back", forgottenAt: null });
      expect((await inviteRow(sent)).email).toBe(login.email);
    });

    it("the daily run forgets what was missed, and a busy lead doesn't keep the invites", async () => {
      const mona = await person();
      const login = await makeLogin();
      const sentId = await invite("employee", mona.id, login.email);
      const row = await contacted(mona, login.email, full(number()));
      const id = await signUp({ login });
      await d.db.insert(d.sellerAccountDeletions).values({ sellerId: id, email: login.email, purgeAfter: at(30) });
      await other.begin(async (tx) => {
        await tx`SELECT 1 FROM sales_leads WHERE id = ${row.id} FOR UPDATE`;
        await d.db.transaction((tx2) => s.forgetInvitedMerchant(tx2, id));
      });
      expect((await inviteRow(sentId)).email).toBeNull();
      expect((await read(row.id)).email).not.toBeNull();
      await s.repairLeads();
      expect(await read(row.id)).toMatchObject(EMPTY);
    });
  });
});
