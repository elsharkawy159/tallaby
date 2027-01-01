import { randomInt, randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq, inArray, sql } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createPartners } from "../../../db/src/testing/auth-users";
import * as schema from "@workspace/db/schema";
import { addCalendarDays, cairoDate } from "../emails/seller-insights.lib";
import type { Tx } from "./access.server";
import { cairoMonth } from "./month.lib";
import { salesFixtures } from "./testing";

/** Where merchants come from (F-202d, 0248). Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

const closed = vi.hoisted(() => ({ months: new Set<string>() }));
vi.mock("./closed-months.server", () => ({ closedMonths: async () => closed.months }));

const phoneNumber = () => `010${String(randomInt(1e8)).padStart(8, "0")}`;
const TOUCH = { at: "2026-12-30T09:00:00.000Z", path: "/pricing", utm: { source: "facebook", medium: "paid", campaign: "winter" }, ref: "facebook.com", ad: "meta" };

describe.skipIf(!TEST_DATABASE_URL)("where merchants come from (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let o: typeof import("./origin.server");
  let ensure: typeof import("../sellers/ensure-seller-account");
  const { makeLogin, makeAdmin, makeEmployee, track, cleanUp } = salesFixtures(() => d);
  const today = cairoDate(new Date());
  const month = cairoMonth(new Date());
  let admin: string;
  let logged: unknown[][] = [];

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    o = await import("./origin.server");
    ensure = await import("../sellers/ensure-seller-account");
    admin = (await makeAdmin("sales.manage")).id;
    vi.spyOn(console, "error").mockImplementation((...args) => void logged.push(args));
  }, 120_000);
  afterEach(() => {
    closed.months = new Set();
    logged = [];
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    await cleanUp();
  }, 120_000);

  async function makePartner() {
    const login = await makeLogin();
    await createPartners(login.id);
    const [row] = await d.db.select().from(d.partners).where(eq(d.partners.id, login.id));
    return { ...login, code: row!.referralCode };
  }

  type SignUp = { ref?: string; origin?: unknown; email?: string; phone?: string; login?: { id: string; email: string } };
  /** A real sign-up. The store must exist after it, whatever the case is about. */
  async function signUp({ ref, origin, email, phone, login }: SignUp = {}, q?: Tx) {
    const user = login ?? (await makeLogin({ email }));
    track.merchant(user.id);
    const result = await ensure.ensureSellerAccount(
      { userId: user.id, email: user.email, subdomain: `so-${user.id.slice(0, 13)}`, phone: phone ?? phoneNumber(), referralCode: ref, origin },
      q ?? d.db,
    );
    expect(result).toMatchObject({ success: true, data: { created: true, storeId: expect.any(String) } });
    return user.id;
  }
  const acquisition = async (id: string) => (await d.db.select().from(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, id)))[0];
  const credits = (id: string) => d.db.select().from(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, id));
  const events = (id: string) => d.db.select().from(d.merchantAcquisitionEvents).where(eq(d.merchantAcquisitionEvents.merchantAccountId, id));
  const forget = async (id: string) => {
    await d.db.delete(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, id));
    await d.db.delete(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, id));
  };
  const registeredAt = (id: string, at: string) => d.db.update(d.sellers).set({ createdAt: at }).where(eq(d.sellers.id, id));
  /** Runs `test` with the start of 0248 moved back, in a transaction that is undone. */
  async function undone(test: (tx: Tx) => Promise<void>) {
    const stop = new Error("undo");
    await d.db.transaction(async (tx) => { await test(tx); throw stop; }).catch((error) => { if (error !== stop) throw error; });
  }

  describe("at sign-up", () => {
    it("partner link beats employee link, in both orders", async () => {
      // The order of the two visits leaves no trace: each kind of code has its own cookie.
      const partner = await makePartner();
      const employee = await makeEmployee();
      const id = await signUp({ ref: partner.code, origin: { emp: employee.referralCode, src: TOUCH } });
      expect(await acquisition(id)).toMatchObject({
        source: "partner_link", method: "link", ownerKind: "partner", ownerPartnerId: partner.id, ownerMemberId: null,
        conflictMemberId: employee.id, conflictSource: "employee_link", conflictDecidedAt: null, utmCampaign: "winter",
      });
      expect(await credits(id)).toEqual([]);
      const [seller] = await d.db.select().from(d.sellers).where(eq(d.sellers.id, id));
      expect(seller!.referredBySellerId).toBe(partner.id);
    });

    it("a partner's code in the place of an employee's, or the other way round, gives nothing", async () => {
      const partner = await makePartner();
      const employee = await makeEmployee();
      const id = await signUp({ ref: employee.referralCode, origin: { emp: partner.code } });
      expect(await acquisition(id)).toMatchObject({ source: "unknown", ownerKind: "none", method: null });
      expect(await credits(id)).toEqual([]);
    });

    it("an employee link alone gives the employee a registered credit in the Cairo month", async () => {
      const employee = await makeEmployee();
      const id = await signUp({ origin: { emp: employee.referralCode, src: TOUCH } });
      expect(await acquisition(id)).toMatchObject({
        source: "employee_link", method: "link", ownerKind: "employee", ownerMemberId: employee.id, ownerPartnerId: null, conflictMemberId: null,
        landingPath: "/pricing", utmSource: "facebook", utmMedium: "paid", referringSite: "facebook.com", adNetwork: "meta",
      });
      expect(await credits(id)).toEqual([expect.objectContaining({ memberId: employee.id, kind: "registered", month, state: "approved", note: null, decidedBy: null })]);
    });

    it("saves the source from the first touch when nobody brought them", async () => {
      const id = await signUp({ origin: { src: TOUCH } });
      expect(await acquisition(id)).toMatchObject({ source: "paid_ads", ownerKind: "none", method: null });
      const none = await signUp();
      expect(await acquisition(none)).toMatchObject({ source: "unknown", firstSeenAt: null, landingPath: null });
      const [seller] = await d.db.select().from(d.sellers).where(eq(d.sellers.id, none));
      expect(seller!.signupOrigin, "only a hash of the address they signed up with").toEqual({ emailHash: expect.stringMatching(/^[0-9a-f]{64}$/) });
    });

    it("metadata with unknown keys, long text or a code that doesn't exist is dropped", async () => {
      const id = await signUp({ origin: { emp: "E000000", role: "admin", src: { ...TOUCH, path: `/${"x".repeat(5000)}`, clickId: "secret", utm: { source: "a\u0000b" } } } });
      const [seller] = await d.db.select().from(d.sellers).where(eq(d.sellers.id, id));
      expect(JSON.stringify(seller!.signupOrigin)).not.toMatch(/admin|secret/);
      const row = await acquisition(id);
      expect(row).toMatchObject({ ownerKind: "none", utmSource: "ab" });
      expect(row!.landingPath).toHaveLength(100);
      const junk = await signUp({ origin: "x".repeat(100_000) });
      expect(await acquisition(junk)).toMatchObject({ source: "unknown" });
    });

    it("no credit for their own email or phone", async () => {
      const login = await makeLogin();
      const employee = await makeEmployee({ userId: login.id, email: `Work-${randomUUID()}@Example.test`, phone: "+201055501234", linkedAt: new Date().toISOString() });
      const origin = { emp: employee.referralCode };
      const none = { ownerKind: "none", ownerMemberId: null, conflictMemberId: null };
      expect(await acquisition(await signUp({ origin, phone: "01055501234" })), "same phone, written another way").toMatchObject(none);
      expect(await acquisition(await signUp({ origin, email: employee.email.toUpperCase() })), "the record's email").toMatchObject(none);
      const own = await signUp({ origin, login });
      expect(await acquisition(own), "the same login").toMatchObject(none);
      const [shop] = await d.db.select().from(d.sellers).where(eq(d.sellers.id, own));
      expect(await acquisition(await signUp({ origin, phone: shop!.supportPhone! })), "the phone of their own shop").toMatchObject(none);
      expect(await acquisition(await signUp({ origin })), "somebody else").toMatchObject({ ownerMemberId: employee.id });
    });

    it("an ended person's link gives nothing, a paused person's does", async () => {
      const yesterday = addCalendarDays(today, -1);
      const ownerOf = async (values: Parameters<typeof makeEmployee>[0]) => {
        const employee = await makeEmployee(values);
        const id = await signUp({ origin: { emp: employee.referralCode } });
        const row = await acquisition(id);
        expect((await credits(id)).length).toBe(row!.ownerMemberId ? 1 : 0);
        return row!.ownerMemberId === employee.id;
      };
      expect(await ownerOf({ status: "ended", endedOn: yesterday })).toBe(false);
      expect(await ownerOf({ status: "ended", endedOn: today }), "their last day").toBe(true);
      expect(await ownerOf({ status: "paused" })).toBe(true);
      expect(await ownerOf({ status: "invited" }), "works here, never signed in").toBe(true);
      expect(await ownerOf({ status: "invited", joinedOn: today }), "their first day").toBe(true);
      expect(await ownerOf({ status: "invited", joinedOn: addCalendarDays(today, 1) }), "starts tomorrow").toBe(false);
      expect(await ownerOf({ status: "ended", joinedOn: today, endedOn: yesterday }), "never started").toBe(false);
    });

    it("an active employee's partner link takes no new merchants, a former employee's does", async () => {
      const referrer = async (id: string) => (await d.db.select().from(d.sellers).where(eq(d.sellers.id, id)))[0]!.referredBySellerId;
      const partner = await makePartner();
      const employee = await makeEmployee({ userId: partner.id, linkedAt: new Date().toISOString() });
      const during = await signUp({ ref: partner.code });
      expect(await referrer(during)).toBeNull();
      expect(await acquisition(during)).toMatchObject({ ownerKind: "none" });
      await d.db.update(d.salesMembers).set({ status: "ended", endedOn: addCalendarDays(today, -1) }).where(eq(d.salesMembers.id, employee.id));
      expect(await referrer(await signUp({ ref: partner.code }))).toBe(partner.id);

      const waiting = await makePartner();
      await makeEmployee({ status: "invited", email: waiting.email.toUpperCase() });
      expect(await referrer(await signUp({ ref: waiting.code })), "invited, not signed in yet").toBeNull();

      // Linked once, and that login was deleted: whoever has the email now is somebody else.
      const newOwner = await makePartner();
      await makeEmployee({ email: newOwner.email, userId: null, linkedAt: new Date().toISOString() });
      expect(await referrer(await signUp({ ref: newOwner.code })), "the email of a record linked before").toBe(newOwner.id);
    });
  });

  describe("a save that fails", () => {
    const failing = (what: string, breakIt: (tx: Tx) => Promise<unknown>, code: string) =>
      it(`a sign-up survives ${what}`, async () => {
        const partner = await makePartner();
        const employee = await makeEmployee();
        // Before the tables are locked by the change to them.
        const login = await makeLogin();
        await undone(async (tx) => {
          await breakIt(tx);
          const id = await signUp({ login, ref: partner.code, origin: { emp: employee.referralCode }, phone: "01012340000" }, tx);
          const [seller] = await tx.select().from(d.sellers).where(eq(d.sellers.id, id));
          expect(seller).toMatchObject({ referredBySellerId: partner.id, signupOrigin: { emp: employee.referralCode } });
          expect(await tx.select().from(d.stores).where(eq(d.stores.sellerId, id))).toHaveLength(1);
          const saved = JSON.stringify(logged);
          expect(saved).toContain("merchant origin not saved");
          expect(saved).toContain(code);
          // Without the ids: one in thirty has something like an employee's code in it.
          expect(saved.replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g, "id"), "no values in the log").not.toMatch(/01012340000|@example|E\d{6}/i);
        });
      });

    failing("a missing table", (tx) => tx.execute(sql`ALTER TABLE merchant_acquisitions RENAME TO gone`), "42P01");
    failing("a missing table of the team", (tx) => tx.execute(sql`ALTER TABLE sales_members RENAME TO gone`), "42P01");
    failing("a rule that refuses the row", (tx) => tx.execute(sql`ALTER TABLE merchant_acquisitions ADD CONSTRAINT never CHECK (merchant_name IS NULL) NOT VALID`), "23514");
    failing("an exception in the database", async (tx) => {
      await tx.execute(sql`CREATE FUNCTION pg_temp.refuse() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'no'; END $$`);
      await tx.execute(sql`CREATE TRIGGER refuse BEFORE INSERT ON merchant_acquisitions FOR EACH ROW EXECUTE FUNCTION pg_temp.refuse()`);
    }, "P0001");
    failing("a query that never ends", async (tx) => {
      await tx.execute(sql`CREATE FUNCTION pg_temp.wait() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN PERFORM pg_sleep(30); RETURN NEW; END $$`);
      await tx.execute(sql`CREATE TRIGGER wait BEFORE INSERT ON merchant_acquisitions FOR EACH ROW EXECUTE FUNCTION pg_temp.wait()`);
    }, "57014");

    it("a sign-up survives a failing save, and the repair restores the same owner and month", async () => {
      const partner = await makePartner();
      const employee = await makeEmployee();
      const [byEmployee, byPartner] = [await makeLogin(), await makeLogin()];
      const other = postgres(TEST_DATABASE_URL!, { max: 1 });
      let release = () => {};
      const held = new Promise<void>((resolve) => (release = resolve));
      let locked = () => {};
      const ready = new Promise<void>((resolve) => (locked = resolve));
      const holding = other.begin(async (tx) => {
        await tx`LOCK TABLE merchant_acquisitions IN ACCESS EXCLUSIVE MODE`;
        locked();
        await held;
      });
      await ready;
      const started = Date.now();
      let took = 0;
      try {
        await signUp({ login: byEmployee, origin: { emp: employee.referralCode, src: TOUCH } });
        await signUp({ login: byPartner, ref: partner.code, origin: { emp: employee.referralCode } });
        took = Date.now() - started;
      } finally {
        release();
        await holding;
        await other.end();
      }
      expect(took, "two sign-ups with a lock they can't get").toBeLessThan(4000);
      expect(JSON.stringify(logged)).toContain("55P03");
      expect(await acquisition(byEmployee.id)).toBeUndefined();

      // Days later, in another month, after the employee left. They worked here on the day itself.
      const then = `${addCalendarDays(today, -40)}T10:00:00.000Z`;
      const [start] = await d.db.select().from(d.platformSwitches).where(eq(d.platformSwitches.key, "sales_origin_repair"));
      await registeredAt(byEmployee.id, then);
      await registeredAt(byPartner.id, then);
      await d.db.update(d.salesMembers).set({ status: "ended", endedOn: addCalendarDays(today, -39) }).where(eq(d.salesMembers.id, employee.id));
      let saved = 0;
      let again = 0;
      try {
        await d.db.update(d.platformSwitches).set({ changedAt: addCalendarDays(today, -60) }).where(eq(d.platformSwitches.key, "sales_origin_repair"));
        saved = await o.repairAcquisitions();
        again = await o.repairAcquisitions();
      } finally {
        await d.db.update(d.platformSwitches).set({ changedAt: start!.changedAt }).where(eq(d.platformSwitches.key, "sales_origin_repair"));
      }
      expect(saved).toBeGreaterThanOrEqual(2);
      expect(again, "a second run").toBe(0);
      expect(await acquisition(byEmployee.id)).toMatchObject({ source: "employee_link", ownerMemberId: employee.id, utmCampaign: "winter" });
      expect(await credits(byEmployee.id)).toEqual([expect.objectContaining({ memberId: employee.id, month: cairoMonth(new Date(then)), state: "approved" })]);
      expect(await acquisition(byPartner.id)).toMatchObject({ ownerPartnerId: partner.id, conflictMemberId: employee.id });
      expect(await credits(byEmployee.id)).toHaveLength(1);
    });

    it("waits for nobody who edits the team, the employee or the partner", async () => {
      const partner = await makePartner();
      const employee = await makeEmployee();
      const other = postgres(TEST_DATABASE_URL!, { max: 1 });
      await other.begin(async (tx) => {
        await tx`SELECT pg_advisory_xact_lock(hashtextextended('sales-team', 0))`;
        await tx`SELECT 1 FROM sales_members WHERE id = ${employee.id} FOR UPDATE`;
        await tx`SELECT 1 FROM partners WHERE id = ${partner.id} FOR NO KEY UPDATE`;
        const id = await signUp({ origin: { emp: employee.referralCode } });
        expect(await credits(id)).toHaveLength(1);
        await signUp({ ref: partner.code });
      });
      await other.end();
      expect(logged).toEqual([]);
    });

    it("gives the limits of the sign-up's transaction back", async () => {
      await undone(async (tx) => {
        await tx.execute(sql`SELECT set_config('lock_timeout', '7s', true), set_config('statement_timeout', '9s', true)`);
        const limits = async () => (await tx.execute(sql`SELECT current_setting('lock_timeout') AS lock, current_setting('statement_timeout') AS statement`))[0];
        await signUp({}, tx);
        expect(await limits()).toEqual({ lock: "7s", statement: "9s" });
        await tx.execute(sql`ALTER TABLE merchant_acquisitions RENAME TO gone`);
        await signUp({}, tx);
        expect(await limits(), "after a failure").toEqual({ lock: "7s", statement: "9s" });
      });
    });

    it("adds few queries to a sign-up", async () => {
      const seen: string[] = [];
      const client = postgres(TEST_DATABASE_URL!, { max: 1, prepare: false, debug: (_connection, query) => void seen.push(query) });
      const counted = drizzle(client, { schema });
      const employee = await makeEmployee();
      const partner = await makePartner();
      const count = async (options: SignUp) => {
        const user = await makeLogin();
        track.merchant(user.id);
        seen.length = 0;
        await ensure.ensureSellerAccount({ userId: user.id, email: user.email, subdomain: `so-${user.id.slice(0, 13)}`, phone: phoneNumber(), referralCode: options.ref, origin: options.origin }, counted);
        // Each group is a savepoint, its limits, the work, and the limits given back.
        const before = seen.findIndex((query) => /set_config/.test(query)) - 1;
        const check = options.ref ? seen.slice(before).findIndex((query) => /set_config/.test(query) && !/before/.test(query)) + 1 : 0;
        const save = seen.length - (seen.findIndex((query) => /signup_origin AS origin/.test(query)) - 2) - 1;
        return check + save;
      };
      const numbers = { nothing: await count({}), employee: await count({ origin: { emp: employee.referralCode } }), partner: await count({ ref: partner.code }) };
      await client.end();
      expect(numbers).toEqual({ nothing: 5, employee: 7, partner: 9 });
    });
  });

  describe("the repair", () => {
    it("leaves merchants from before the start alone, and one bad row stops nobody", async () => {
      const [old, bad, good] = [await signUp(), await signUp(), await signUp()];
      for (const id of [old, bad, good]) await forget(id);
      const [start] = await d.db.select().from(d.platformSwitches).where(eq(d.platformSwitches.key, "sales_origin_repair"));
      await registeredAt(old, new Date(Date.parse(start!.changedAt!) - 1000).toISOString());
      await d.db.execute(sql.raw(`ALTER TABLE merchant_acquisitions ADD CONSTRAINT not_this CHECK (merchant_account_id <> '${bad}') NOT VALID`));
      try {
        await o.repairAcquisitions();
      } finally {
        await d.db.execute(sql`ALTER TABLE merchant_acquisitions DROP CONSTRAINT not_this`);
      }
      expect(await acquisition(old)).toBeUndefined();
      expect(await acquisition(bad)).toBeUndefined();
      expect(await acquisition(good)).toBeDefined();
      await o.repairAcquisitions(1);
      expect(await acquisition(bad)).toBeDefined();
    });

    it("rows that always fail don't keep newer ones waiting, up to the limit", async () => {
      const ids = [await signUp(), await signUp(), await signUp()];
      for (const id of ids) await forget(id);
      const bad = ids.slice(0, 2);
      await d.db.execute(sql.raw(`ALTER TABLE merchant_acquisitions ADD CONSTRAINT not_these CHECK (merchant_account_id NOT IN ('${bad.join("', '")}')) NOT VALID`));
      try {
        // Pages of one: the two that fail come first.
        expect(await o.repairAcquisitions(2, 1)).toBe(0);
        expect(logged, "each tried once in a run").toHaveLength(2);
        expect(await o.repairAcquisitions(3, 1)).toBe(1);
      } finally {
        await d.db.execute(sql`ALTER TABLE merchant_acquisitions DROP CONSTRAINT not_these`);
      }
      expect(await Promise.all(ids.map(async (id) => Boolean(await acquisition(id))))).toEqual([false, false, true]);
      expect(await o.repairAcquisitions()).toBe(2);
    });
  });

  describe("days and months", () => {
    /** The repair's answer for a merchant registered at `at`, as the sign-up's own would have been. */
    async function creditFor(member: string, at: string) {
      const [row] = await d.db.select().from(d.salesMembers).where(eq(d.salesMembers.id, member));
      const id = await signUp({ origin: { emp: row!.referralCode } });
      await forget(id);
      await registeredAt(id, at);
      await d.db.transaction((tx) => o.recordAcquisition(tx, id));
      return (await credits(id))[0];
    }

    it("a registration on the last day counts, the day after doesn't", async () => {
      const { id } = await makeEmployee({ status: "ended", joinedOn: "2026-11-10", endedOn: "2026-11-30" });
      // Cairo is two hours ahead in winter.
      expect(await creditFor(id, "2026-11-30T21:59:59Z")).toMatchObject({ month: "2026-11" });
      expect(await creditFor(id, "2026-11-30T22:00:00Z")).toBeUndefined();
      expect(await creditFor(id, "2026-11-09T22:00:00Z")).toMatchObject({ month: "2026-11" });
      expect(await creditFor(id, "2026-11-09T21:59:59Z")).toBeUndefined();
    });

    it("an earlier period counts too, the gap between two doesn't", async () => {
      const { id } = await makeEmployee({ joinedOn: "2026-12-01" });
      await d.db.insert(d.salesMemberPeriods).values({ memberId: id, joinedOn: "2026-09-01", endedOn: "2026-09-30" });
      expect(await creditFor(id, "2026-09-30T12:00:00Z")).toMatchObject({ month: "2026-09" });
      expect(await creditFor(id, "2026-10-15T12:00:00Z")).toBeUndefined();
    });

    it("a closed month sends the credit to the next open one, with a note", async () => {
      closed.months = new Set(["2026-09", "2026-10"]);
      const { id } = await makeEmployee();
      expect(await creditFor(id, "2026-09-30T12:00:00Z")).toMatchObject({ month: "2026-11", note: expect.stringContaining("2026-09"), state: "approved" });
      expect(await creditFor(id, "2026-11-05T12:00:00Z")).toMatchObject({ month: "2026-11", note: null });
    });
  });

  describe("moveMerchant", () => {
    const REASON = "Brought by phone";
    const move = (merchantAccountId: string, memberId: string, extra: object = {}, actor = admin) =>
      o.moveMerchant(actor, { merchantAccountId, memberId, credit: { registered: false, paying: false }, reason: REASON, ...extra });
    const both = { registered: true, paying: false };

    it("an approved claim credits only what the admin ticked, and writes the event", async () => {
      const employee = await makeEmployee();
      const plain = await signUp();
      expect(await move(plain, employee.id)).toEqual({ ok: true, credited: [] });
      expect(await credits(plain)).toEqual([]);
      expect(await acquisition(plain)).toMatchObject({ ownerKind: "employee", ownerMemberId: employee.id, method: "admin", source: "unknown" });

      const ticked = await signUp();
      expect(await move(ticked, employee.id, { credit: both })).toEqual({ ok: true, credited: ["registered"] });
      expect(await credits(ticked)).toEqual([expect.objectContaining({ memberId: employee.id, month, reason: REASON, decidedBy: admin })]);
      expect(await events(ticked)).toEqual([expect.objectContaining({ fromKind: "none", toKind: "employee", toMemberId: employee.id, credited: ["registered"], actorId: admin, reason: REASON })]);
      const audit = await d.db.select().from(d.adminAuditLog).where(eq(d.adminAuditLog.targetId, ticked));
      expect(audit).toEqual([expect.objectContaining({ action: "sales_merchant_moved", actorId: admin, reason: REASON })]);
    });

    it("moves the owner, never a credit already given, and never credits twice", async () => {
      const [first, second] = [await makeEmployee(), await makeEmployee()];
      const id = await signUp({ origin: { emp: first.referralCode } });
      expect(await move(id, second.id, { credit: both })).toMatchObject({ ok: false, error: "credit_exists" });
      expect(await acquisition(id), "a refusal changes nothing").toMatchObject({ ownerMemberId: first.id, method: "link" });
      expect(await move(id, second.id)).toMatchObject({ ok: true });
      expect(await acquisition(id)).toMatchObject({ ownerMemberId: second.id });
      expect(await credits(id)).toEqual([expect.objectContaining({ memberId: first.id })]);
      expect(await move(id, second.id)).toMatchObject({ ok: false, error: "no_change" });
    });

    it("a rejected credit keeps the right person from nothing, and stays out while they have it", async () => {
      const { decideCredit } = await import("./credits.server");
      const [first, second] = [await makeEmployee(), await makeEmployee()];
      const id = await signUp({ origin: { emp: first.referralCode } });
      const [wrong] = await credits(id);
      const decide = (creditId: string, decision: "reject" | "reopen") => decideCredit(admin, { creditId, decision, reason: "Not theirs" });
      expect(await decide(wrong!.id, "reject")).toMatchObject({ ok: true });
      // A rejection is a decision, not a gap to fill.
      await o.repairAcquisitions();
      expect(await credits(id)).toHaveLength(1);
      expect(await move(id, second.id, { credit: both })).toEqual({ ok: true, credited: ["registered"] });
      const live = async () => (await credits(id)).filter((row) => row.state !== "rejected");
      expect(await live()).toEqual([expect.objectContaining({ memberId: second.id, state: "approved" })]);
      expect(await decide(wrong!.id, "reopen")).toEqual({ ok: false, error: "credit_exists" });
      expect(await live()).toHaveLength(1);
      // Once the other one is rejected too, it can come back.
      await decide((await live())[0]!.id, "reject");
      expect(await decide(wrong!.id, "reopen")).toEqual({ ok: true, state: "pending" });
      expect(await live()).toEqual([expect.objectContaining({ id: wrong!.id })]);
    });

    it("two moves at once give one credit", async () => {
      const [first, second] = [await makeEmployee(), await makeEmployee()];
      const id = await signUp();
      const answers = await Promise.all([move(id, first.id, { credit: both }), move(id, second.id, { credit: both })]);
      expect(answers.map((answer) => (answer.ok ? "ok" : answer.error)).sort()).toEqual(["credit_exists", "ok"]);
      expect(await credits(id)).toHaveLength(1);
    });

    it("dates moves by the clock, also in one transaction, so they are in order", async () => {
      const [first, second] = [await makeEmployee(), await makeEmployee()];
      const id = await signUp();
      await d.db.transaction(async (tx) => {
        for (const member of [first, second, first]) {
          const input = { merchantAccountId: id, memberId: member.id, credit: { registered: false, paying: false }, reason: REASON };
          expect(await o.moveMerchant(admin, input, tx)).toMatchObject({ ok: true });
        }
      });
      const history = (await events(id)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      expect(history.map((event) => event.toMemberId)).toEqual([first.id, second.id, first.id]);
      expect(new Set(history.map((event) => event.createdAt)).size).toBe(3);
      expect(history.every((event) => event.madeBy === "admin")).toBe(true);
    });

    it("credits nobody while a partner earns, unless both are approved with their own reason", async () => {
      const partner = await makePartner();
      const [employee, next] = [await makeEmployee(), await makeEmployee()];
      const id = await signUp({ ref: partner.code, origin: { emp: employee.referralCode } });
      expect(await move(id, employee.id, { credit: both })).toMatchObject({ ok: false, error: "partner_earns" });
      expect(await move(id, employee.id, { credit: both, doubleReward: { reason: " " } })).toMatchObject({ ok: false, error: "invalid" });
      expect(await move(id, employee.id, { credit: both, doubleReward: { reason: "Both worked on it" } })).toMatchObject({ ok: true, credited: ["registered"] });
      const row = await acquisition(id);
      expect(row).toMatchObject({ source: "partner_link", ownerMemberId: employee.id, doubleRewardBy: admin, doubleRewardReason: "Both worked on it" });
      expect(row).toMatchObject({ conflictDecidedAt: expect.any(String), conflictDecidedBy: admin, conflictDecisionReason: REASON });
      const [seller] = await d.db.select().from(d.sellers).where(eq(d.sellers.id, id));
      expect(seller!.referredBySellerId, "the partner keeps earning").toBe(partner.id);
      await move(id, next.id);
      expect(await acquisition(id), "the approval was for one employee").toMatchObject({ ownerMemberId: next.id, doubleRewardAt: null, doubleRewardBy: null });
      // The first employee's credit stays, so why both were paid must stay readable too.
      expect(await credits(id)).toEqual([expect.objectContaining({ memberId: employee.id })]);
      const history = (await events(id)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      expect(history).toEqual([
        expect.objectContaining({ toMemberId: employee.id, actorId: admin, doubleRewardReason: "Both worked on it" }),
        expect.objectContaining({ fromMemberId: employee.id, toMemberId: next.id, doubleRewardReason: null }),
      ]);
    });

    const monthsAgo = (months: number) => {
      const date = new Date();
      date.setUTCMonth(date.getUTCMonth() - months);
      return date.toISOString();
    };
    it.each([
      ["an admin excluded the merchant from the partner's commission", () => ({ referralExcludedAt: new Date().toISOString() }), { ok: true, credited: ["registered"] }],
      ["the partner's year is over", () => ({ referredAt: monthsAgo(13) }), { ok: true, credited: ["registered"] }],
      ["the partner's year isn't over", () => ({ referredAt: monthsAgo(11) }), { ok: false, error: "partner_earns" }],
    ])("a credit without a second approval, when %s", async (_, change, answer) => {
      const partner = await makePartner();
      const employee = await makeEmployee();
      const id = await signUp({ ref: partner.code });
      await d.db.update(d.sellers).set(change()).where(eq(d.sellers.id, id));
      expect(await move(id, employee.id, { credit: both })).toMatchObject(answer);
    });

    it("the partner's own months decide whether they still earn", async () => {
      const [partner, employee] = [await makePartner(), await makeEmployee()];
      const id = await signUp({ ref: partner.code });
      await d.db.update(d.sellers).set({ referredAt: monthsAgo(13) }).where(eq(d.sellers.id, id));
      const months = (value: number) =>
        d.db.insert(d.partnerTerms).values({ partnerId: partner.id, percent: 20, months: value, appliesTo: "all", adminId: admin, note: "Agreed" });
      await months(24);
      expect(await move(id, employee.id, { credit: both })).toMatchObject({ ok: false, error: "partner_earns" });
      await months(6);
      expect(await move(id, employee.id, { credit: both })).toMatchObject({ ok: true, credited: ["registered"] });
    });

    it("a top-up that waits still earns the partner, if it was started in time and isn't an old checkout", async () => {
      const [partner, employee] = [await makePartner(), await makeEmployee()];
      const started = async (daysBeforeEnd: number, age: number) => {
        const id = await signUp({ ref: partner.code });
        // Their 12 months ended `age - daysBeforeEnd` days ago.
        await d.db.execute(sql`UPDATE sellers SET referred_at = now() - make_interval(days => ${age - daysBeforeEnd}) - interval '12 months' WHERE id = ${id}`);
        await d.db.execute(sql`INSERT INTO seller_wallet_top_ups (seller_id, amount, created_at) VALUES (${id}, 300, now() - make_interval(days => ${age}))`);
        return id;
      };
      expect(await move(await started(3, 5), employee.id, { credit: both }), "in time").toMatchObject({ ok: false, error: "partner_earns" });
      expect(await move(await started(-3, 2), employee.id, { credit: both }), "too late").toMatchObject({ ok: true });
      expect(await move(await started(3, 40), employee.id, { credit: both }), "an old checkout").toMatchObject({ ok: true });
    });

    it("why a credit was given goes with a deleted merchant, and the credit stays", async () => {
      const employee = await makeEmployee();
      const id = await signUp();
      expect(await move(id, employee.id, { credit: both, reason: "Hoda called" })).toMatchObject({ ok: true });
      const { forgetMerchantRequests } = await import("./forget-requests.server");
      await d.db.transaction((tx) => forgetMerchantRequests(tx, id));
      expect(await credits(id)).toMatchObject([{ memberId: employee.id, reason: "[removed]" }]);
    });

    it("refuses what can't be credited or given", async () => {
      const employee = await makeEmployee({ phone: "01055509999" });
      const id = await signUp();
      expect(await move(id, employee.id, { credit: { registered: true, paying: true } })).toMatchObject({ error: "no_payment" });
      expect(await move(id, (await makeEmployee({ status: "ended", endedOn: today })).id)).toMatchObject({ error: "ended" });
      expect(await move(id, (await makeEmployee({ joinedOn: addCalendarDays(today, 1), status: "invited" })).id, { credit: both })).toMatchObject({ error: "not_employed" });
      expect(await move(await signUp({ phone: "+20 10 5550 9999" }), employee.id)).toMatchObject({ error: "own_shop" });
      expect(await move(randomUUID(), employee.id)).toMatchObject({ error: "not_found" });
      expect(await move(id, randomUUID())).toMatchObject({ error: "not_found" });
      expect(await move(id, employee.id, { reason: "x" })).toMatchObject({ error: "invalid" });
      expect(await events(id)).toEqual([]);
    });

    it("gives a merchant from before the start an owner, never a credit", async () => {
      const partner = await makePartner();
      const employee = await makeEmployee();
      const id = await signUp({ ref: partner.code });
      await forget(id);
      await registeredAt(id, "2026-02-01T10:00:00Z");
      expect(await move(id, employee.id, { credit: both })).toMatchObject({ error: "before_start" });
      expect(await acquisition(id), "nothing stays of a refusal").toBeUndefined();
      expect(await move(id, employee.id)).toMatchObject({ ok: true });
      expect(await acquisition(id)).toMatchObject({ source: "partner_link", ownerMemberId: employee.id });
      expect(await credits(id)).toEqual([]);
    });

    it("needs sales.manage, and never the admin's own record on either side", async () => {
      const me = await makeAdmin("sales.manage");
      const mine = await makeEmployee({ userId: me.id, linkedAt: new Date().toISOString() });
      const other = await makeEmployee();
      const id = await signUp({ origin: { emp: mine.referralCode } });
      expect(await move(id, mine.id, {}, me.id)).toMatchObject({ error: "own_account" });
      expect(await move(id, other.id, {}, me.id), "from their own record").toMatchObject({ error: "own_account" });
      expect(await move(id, other.id, {}, (await makeAdmin()).id)).toMatchObject({ error: "not_allowed" });
      expect(await acquisition(id)).toMatchObject({ ownerMemberId: mine.id });
    });
  });

  it("deleting the merchant keeps the acquisition and the credit", async () => {
    const employee = await makeEmployee();
    const id = await signUp({ origin: { emp: employee.referralCode } });
    const name = (await acquisition(id))!.merchantName;
    await d.db.execute(sql`DELETE FROM auth.users WHERE id = ${id}`);
    expect(await d.db.select().from(d.sellers).where(inArray(d.sellers.id, [id]))).toEqual([]);
    expect(await acquisition(id)).toMatchObject({ merchantName: name, ownerMemberId: employee.id });
    expect(await credits(id)).toHaveLength(1);
  });
});
