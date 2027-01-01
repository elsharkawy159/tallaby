import { createHash, randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import * as schema from "@workspace/db/schema";
import { createPartners } from "../../../../db/src/testing/auth-users";
import { addCalendarDays, cairoDate } from "../../emails/seller-insights.lib";
import { salesFixtures } from "../testing";
import type { InviteSender } from "./invites.lib";

/** Invites of merchants (F-202d, 0251): sending, limits, lists and links. Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

const switches = vi.hoisted(() => ({ off: new Set<string>() }));
vi.mock("../../stores/platform-switches.server", async (original) => ({ ...(await original<object>()), isSwitchOn: async (key: string) => !switches.off.has(key) }));

describe.skipIf(!TEST_DATABASE_URL)("invites of merchants (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let i: typeof import("./invites.server");
  const { makeLogin, makeEmployee, loadSignUp, makeMerchant, changeEmail, cleanUp } = salesFixtures(() => d);
  const today = cairoDate(new Date());
  const senders: string[] = [];
  const optedOut: string[] = [];
  const printed: unknown[][] = [];

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    await loadSignUp();
    i = await import("./invites.server");
    for (const method of ["log", "info", "warn", "error", "debug"] as const) vi.spyOn(console, method).mockImplementation((...args) => void printed.push(args));
  }, 120_000);
  // Each test starts with the day's limit of all partners untouched.
  afterEach(async () => {
    switches.off = new Set();
    if (senders.length) await d.db.delete(d.merchantInvites).where(inArray(d.merchantInvites.senderId, senders));
    if (optedOut.length) await d.db.delete(d.merchantInviteOptOuts).where(inArray(d.merchantInviteOptOuts.emailHash, optedOut));
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    expect(JSON.stringify(printed), "no address in a log").not.toContain("@");
    await cleanUp();
  }, 120_000);

  const hash = (text: string) => createHash("sha256").update(text).digest("hex");
  const address = () => `shop-${randomUUID()}@example.test`;

  async function partner(values: Partial<typeof d.partners.$inferInsert> = {}): Promise<InviteSender & { email: string }> {
    const login = await makeLogin();
    await createPartners(login.id);
    await d.db.update(d.partners).set({ termsAcceptedAt: new Date().toISOString(), ...values }).where(eq(d.partners.id, login.id));
    senders.push(login.id);
    return { kind: "partner", id: login.id, email: login.email };
  }
  async function employee(values: Parameters<typeof makeEmployee>[0] = {}): Promise<InviteSender & { email: string }> {
    const row = await makeEmployee(values);
    senders.push(row.id);
    return { kind: "employee", id: row.id, email: row.email };
  }
  /** A WhatsApp note, each with a key of its own unless `extra` has one. */
  const note = (sender: InviteSender, extra: object = {}) => i.createInvite({ kind: sender.kind, id: sender.id }, { channel: "whatsapp", merchantName: "Hoda", locale: "ar", noteKey: randomUUID(), ...extra });
  const input = (email: string) => ({ email, merchantName: "Hoda Ali", locale: "ar" as const });
  const send = (sender: InviteSender, email: string, extra: object = {}) =>
    i.createInvite({ kind: sender.kind, id: sender.id }, { ...(sender.kind === "partner" && { channel: "email" }), ...input(email), ...extra });
  async function sent(sender: InviteSender, email: string, extra: object = {}): Promise<string> {
    const result = await send(sender, email, extra);
    if (!result.ok) throw new Error(result.error);
    return result.inviteId;
  }
  const row = async (id: string) => (await d.db.select().from(d.merchantInvites).where(eq(d.merchantInvites.id, id)))[0]!;
  const change = (id: string, values: Partial<typeof d.merchantInvites.$inferInsert>) => d.db.update(d.merchantInvites).set(values).where(eq(d.merchantInvites.id, id));
  const linksOf = (id: string) => d.db.select().from(d.merchantInviteLinks).where(eq(d.merchantInviteLinks.inviteId, id));
  const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  const token = async (id: string) => {
    const made = await i.makeInviteToken(id);
    if (!made) throw new Error("No token");
    return made.token;
  };
  /** The backend sent its email. Answers the token that was in it. */
  const emailed = async (id: string) => {
    const link = await token(id);
    await i.markInviteSent(id);
    return link;
  };
  /** Holds the lock `what` while `run` runs. */
  async function whileLocked<T>(what: string, run: () => Promise<T>): Promise<T> {
    const other = postgres(TEST_DATABASE_URL!, { max: 1 });
    try {
      return await other.begin(async (tx) => {
        await tx`SELECT pg_advisory_xact_lock(hashtextextended(${`merchant-invite:${what}`}, 0))`;
        return run();
      }) as T;
    } finally {
      await other.end();
    }
  }
  /** Rows as another day's or another sender's work left them. */
  const fill = (sender: InviteSender, count: number, values: object = {}) =>
    d.db.insert(d.merchantInvites).values(
      Array.from({ length: count }, () => {
        const email = address();
        return { senderKind: sender.kind, senderId: sender.id, channel: "email", email, emailHash: hash(email), state: "sent", expiresAt: daysAgo(-10), ...values };
      }),
    );

  describe("sending", () => {
    it("saves an invite that waits for its email, for 60 days of a partner and 14 of an employee", async () => {
      const [p, e] = [await partner(), await employee()];
      const email = `Shop-${randomUUID()}@Example.test`;
      const mine = await row(await sent(p, email, { source: "Facebook Group" }));
      expect(mine).toMatchObject({ senderKind: "partner", senderId: p.id, channel: "email", merchantName: "Hoda Ali", email, emailHash: hash(email.toLowerCase()), state: "queued", source: "facebook-group", sentAt: null });
      const theirs = await row(await sent(e, address(), { businessName: "Hoda Shop", phone: "010", note: "Calls back", industry: "fashion", website: "shop.test", socialLinks: ["instagram.com/hoda", "https://tiktok.com/@hoda"] }));
      expect(theirs).toMatchObject({ industry: "fashion", website: "https://shop.test/", socialLinks: "https://instagram.com/hoda\nhttps://tiktok.com/@hoda" });
      expect(theirs).toMatchObject({ senderKind: "employee", businessName: "Hoda Shop", phone: "010", notes: "Calls back", state: "queued" });
      const days = (r: typeof mine) => (Date.parse(r.expiresAt!) - Date.parse(r.createdAt)) / 86_400_000;
      expect([days(mine), days(theirs)].map(Math.round)).toEqual([60, 14]);
    });

    it("a shopper's address can be invited, a store's can't", async () => {
      const e = await employee();
      const shopper = await makeLogin();
      expect((await row(await sent(e, shopper.email))).state).toBe("queued");
      const email = address();
      await makeMerchant({ email });
      expect(await send(e, email.toUpperCase()), "an employee is told the merchant is already on Tallaby").toEqual({ ok: false, error: "already_on_tallaby" });
    });

    it("a partner's WhatsApp invite is a note without a number, an address or a token", async () => {
      const p = await partner();
      const made = await note(p);
      expect(made).toMatchObject({ ok: true });
      const id = (made as { inviteId: string }).inviteId;
      expect(await row(id)).toMatchObject({ channel: "whatsapp", state: "sent", email: null, phone: null, expiresAt: null });
      expect(await i.makeInviteToken(id)).toBeNull();
      expect(await note(p, { phone: "01012345678" })).toEqual({ ok: false, error: "invalid", fields: [""] });
      expect(await note(p, { merchantName: "Hoda ٠١٠١٢٣٤٥٦٧٨" }), "a number typed as the name").toEqual({ ok: false, error: "invalid", fields: ["merchantName"] });
    });

    it("a note whose answer was lost is saved once, also when the day is full or both arrive together", async () => {
      const [p, other] = [await partner(), await partner()];
      const noteKey = randomUUID();
      const both = await Promise.all([note(p, { noteKey }), note(p, { noteKey })]);
      expect(both[0]).toEqual({ ok: true, inviteId: expect.any(String) });
      expect(both[1]).toEqual(both[0]);
      await fill(p, 99, { channel: "whatsapp", email: null, emailHash: null, expiresAt: null });
      expect(await note(p, { noteKey })).toEqual(both[0]);
      expect(await note(p)).toEqual({ ok: false, error: "daily_limit" });
      const theirs = await note(other, { noteKey });
      expect(theirs, "the same key of somebody else is another note").toMatchObject({ ok: true });
      expect(theirs).not.toEqual(both[0]);
      expect((await i.listInvites(p, { page: 1, state: null })).total).toBe(100);
      expect(await i.createInvite(p, { channel: "whatsapp", locale: "ar" } as never), "a page without a key").toEqual({ ok: false, error: "invalid", fields: ["noteKey"] });
    });

    it("a partner who works here is told so, and invites as an employee", async () => {
      const works = async (values: Parameters<typeof makeEmployee>[0]) => {
        const p = await partner();
        await employee({ userId: p.id, linkedAt: new Date().toISOString(), ...values });
        return [await send(p, address()), await note(p)];
      };
      const no = Array(2).fill({ ok: false, error: "works_here" });
      expect(await works({})).toEqual(no);
      expect(await works({ status: "paused" }), "still works here").toEqual(no);
      expect(await works({ status: "ended", endedOn: today }), "the last day").toEqual(no);
      for (const values of [{ status: "ended", endedOn: addCalendarDays(today, -1) }, { joinedOn: addCalendarDays(today, 1) }] as const) {
        expect((await works(values)).map(({ ok }) => ok)).toEqual([true, true]);
      }
    });

    it.each([
      ["linked, while the team isn't open", true, false],
      ["before they open the invitation", false, true],
      ["before they open the invitation, while the team isn't open", false, false],
    ])("works here by the dates alone, as for who gets the merchant: %s", async (_, linked, teamOpen) => {
      const works = async (values: Parameters<typeof makeEmployee>[0]) => {
        switches.off = new Set();
        const p = await partner();
        const waits = await sent(p, address());
        // The login's email has capitals, the record's hasn't.
        expect(p.email).not.toBe(p.email.toLowerCase());
        await employee({ email: p.email.toLowerCase(), ...(linked ? { userId: p.id, linkedAt: new Date().toISOString() } : { status: "invited" }), ...values });
        if (!teamOpen) switches.off.add("sales_team_open");
        const answers = [await send(p, address()), await note(p)].map((answer) => (answer.ok ? "sent" : answer.error));
        return [...answers, (await i.makeInviteToken(waits)) ? "goes out" : (await row(waits)).state];
      };
      const [no, yes] = [["works_here", "works_here", "queued"], ["sent", "sent", "goes out"]];
      expect(await works({ joinedOn: today }), "the joining day").toEqual(no);
      expect(await works({ status: "paused" }), "paused").toEqual(no);
      expect(await works({ status: "ended", endedOn: today }), "the last day").toEqual(no);
      expect(await works({ joinedOn: addCalendarDays(today, 1) }), "the day before joining").toEqual(yes);
      expect(await works({ status: "ended", endedOn: addCalendarDays(today, -1) }), "the day after the last day").toEqual(yes);
    });

    it("a partner who works here can still cancel what they sent before", async () => {
      const p = await partner();
      const [mail, noted] = [await send(p, address()), await note(p)] as { inviteId: string }[];
      await employee({ userId: p.id, linkedAt: new Date().toISOString() });
      for (const { inviteId } of [mail!, noted!]) expect(await i.cancelInvite(p, inviteId)).toEqual({ ok: true });
    });

    it("the look for an account uses the login table's own index on the address, found or not", async () => {
      // The table is small here, so Postgres would read all of it.
      const plan = await d.db.transaction(async (tx) => {
        await tx.execute(sql`SET LOCAL enable_seqscan = off`);
        return JSON.stringify(await tx.execute(sql`EXPLAIN SELECT ${i.hasOrHadStore("nobody@example.test")}`));
      });
      expect(plan).toContain("users_email_partial_key");
      expect(plan).toContain("sellers_pkey");
      expect(plan).toContain("sellers_signup_email_idx");
      expect(plan).not.toContain("Seq Scan on");
    });

    it("an address a store signed up with and changed since still has a store, also when the email would go out", async () => {
      const [p, e] = [await partner(), await employee()];
      const [before, soon, now] = [address(), address(), address()];
      const waits = await sent(p, soon);
      for (const email of [before, soon]) await changeEmail(await makeMerchant({ email }), address());
      // A partner is never told, an employee is, as with today's address.
      expect(await row(await sent(p, before.toUpperCase()))).toMatchObject({ state: "not_delivered", notDeliveredReason: "account" });
      await makeMerchant({ email: now });
      const told = await send(e, now);
      expect(told).toMatchObject({ ok: false });
      expect(await send(e, before)).toEqual(told);
      expect(await i.makeInviteToken(waits)).toBeNull();
      expect(await row(waits)).toMatchObject({ state: "not_delivered", notDeliveredReason: "account" });
    });

    it("the sender's own address is refused", async () => {
      const p = await partner();
      const login = await makeLogin();
      const e = await employee({ userId: login.id, linkedAt: new Date().toISOString() });
      expect(await send(p, p.email.toUpperCase())).toEqual({ ok: false, error: "own_address" });
      expect(await send(e, e.email)).toEqual({ ok: false, error: "own_address" });
      expect(await send(e, login.email)).toEqual({ ok: false, error: "own_address" });
    });

    it("only an active sender, while their switch is on", async () => {
      const no = { ok: false, error: "not_allowed" };
      expect(await send(await partner({ status: "suspended" }), address())).toEqual(no);
      expect(await send(await partner({ status: "closed" }), address())).toEqual(no);
      expect(await send(await partner({ termsAcceptedAt: null }), address()), "never joined").toEqual(no);
      expect(await send(await employee({ status: "paused" }), address())).toEqual(no);
      expect(await send(await employee({ status: "ended", endedOn: today }), address())).toEqual(no);
      expect(await send(await employee({ joinedOn: addCalendarDays(today, 1) }), address()), "starts tomorrow").toEqual(no);
      expect(await send({ kind: "partner", id: randomUUID() }, address())).toEqual(no);
      const [p, e] = [await partner(), await employee()];
      expect(await send({ kind: "partner", id: e.id }, address()), "an employee's id as a partner's").toEqual(no);
      const [byPartner, byEmployee] = [await sent(p, address()), await sent(e, address())];
      const off = { ok: false, error: "not_open" };
      switches.off = new Set(["partners_open"]);
      expect([await send(p, address()), await i.cancelInvite(p, byPartner)]).toEqual([off, off]);
      expect(await send(e, address())).toMatchObject({ ok: true });
      switches.off = new Set(["sales_team_open"]);
      expect([await send(e, address()), await i.cancelInvite(e, byEmployee)]).toEqual([off, off]);
      expect(await send(p, address())).toMatchObject({ ok: true });
    });

    it("nothing here tells an address when the database fails", async () => {
      const [p, id] = [await partner(), randomUUID()];
      const calls: ((tx: typeof d.db) => Promise<unknown>)[] = [
        (tx) => i.cancelInvite(p, id, tx),
        (tx) => i.listInvites(p, { page: 1, state: null }, tx),
        (tx) => i.makeInviteToken(id, tx),
        (tx) => i.markInviteSent(id, tx),
        (tx) => i.readInvite("a".repeat(43), tx),
      ];
      for (const call of calls) {
        const failure = await d.db
          .transaction(async (tx) => {
            await tx.execute(sql`ALTER TABLE merchant_invites RENAME TO gone`);
            return call(tx as unknown as typeof d.db);
          })
          .catch((error: unknown) => error);
        expect((failure as Error).message, String(call)).toBe("Could not read or save the sales team's data (42P01)");
        expect((failure as Error).cause).toBeUndefined();
      }
    });

    it("a failed save tells no address", async () => {
      const p = await partner();
      const email = address();
      const failure = await d.db
        .transaction(async (tx) => {
          await tx.execute(sql`ALTER TABLE merchant_invites ADD CONSTRAINT never CHECK (false) NOT VALID`);
          return i.createInvite(p, { channel: "email", ...input(email) }, tx);
        })
        .catch((error: unknown) => error);
      expect(failure).toBeInstanceOf(Error);
      expect(`${(failure as Error).message}${(failure as Error).stack}${String((failure as Error).cause)}`).not.toContain(email);
    });
  });

  describe("sending again", () => {
    it("ends the sender's older link when the new email is sent, not before", async () => {
      const [e, p] = [await employee(), await partner()];
      const email = address();
      const [byPartner, elsewhere] = [await sent(p, email), await sent(e, address())];
      const first = await sent(e, email);
      const old = await emailed(first);
      const second = await sent(e, email);
      const link = await token(second);
      expect(await i.readInvite(old), "the new email may still fail").toMatchObject({ state: "open" });
      await i.markInviteSent(second);
      expect(await row(first)).toMatchObject({ state: "cancelled", endedAt: expect.any(String) });
      expect(await i.readInvite(old)).toEqual({ state: "invalid" });
      expect(await i.makeInviteToken(first)).toBeNull();
      expect(await i.readInvite(link)).toMatchObject({ state: "open", inviteId: second });
      expect([(await row(byPartner)).state, (await row(elsewhere)).state]).toEqual(["queued", "queued"]);
      // The older one's answer arrives late.
      await i.markInviteSent(first);
      expect([(await row(first)).state, (await row(second)).state]).toEqual(["cancelled", "opened"]);
    });

    it("an employee who presses twice sends one email", async () => {
      const e = await employee();
      const toSend = async (ids: string[]) => {
        const made = [];
        for (const id of ids) made.push(await i.makeInviteToken(id));
        return made.map(Boolean);
      };
      const email = address();
      const [first, second] = [await sent(e, email), await sent(e, email, { merchantName: "Hoda" })];
      expect(await row(first)).toMatchObject({ state: "cancelled", endedAt: expect.any(String) });
      expect(await toSend([first, second]), "the last one, as it was typed").toEqual([false, true]);

      const together = address();
      const both = await Promise.all([sent(e, together), sent(e, together)]);
      expect((await toSend(both)).filter(Boolean)).toHaveLength(1);

      // Its email is on the way already, so it ends only once the new one is sent.
      const third = await sent(e, email);
      expect([(await row(second)).state, (await row(third)).state]).toEqual(["queued", "queued"]);
      // Another address, and another employee's, stay.
      const [elsewhere, colleague] = [await sent(e, address()), await sent(await employee(), address())];
      await sent(e, address());
      expect([(await row(elsewhere)).state, (await row(colleague)).state]).toEqual(["queued", "queued"]);
    });

    it("an opened link proves that its email went out", async () => {
      const e = await employee();
      const email = address();
      const first = await sent(e, email);
      await emailed(first);
      const second = await sent(e, email);
      await i.readInvite(await token(second));
      expect(await row(second)).toMatchObject({ state: "opened", sentAt: expect.any(String), openedAt: expect.any(String) });
      expect((await row(first)).state).toBe("cancelled");
    });

    it("sent is saved once, and takes nothing back", async () => {
      const [e, email] = [await employee(), address()];
      const id = await sent(e, email);
      expect((await row(id)).sentAt).toBeNull();
      const link = await token(id);
      await Promise.all([i.markInviteSent(id), i.markInviteSent(id)]);
      const { sentAt, state } = await row(id);
      expect([typeof sentAt, state]).toEqual(["string", "sent"]);
      await i.readInvite(link);
      await i.markInviteSent(id);
      expect(await row(id)).toMatchObject({ state: "opened", sentAt });
      await change(id, { state: "registered", registeredAt: daysAgo(0), merchantAccountId: randomUUID() });
      await i.markInviteSent(id);
      expect(await row(id)).toMatchObject({ state: "registered", sentAt });
      await i.markInviteSent(randomUUID());
    });

    it("a partner waits 30 days, whatever became of the first", async () => {
      const p = await partner();
      const email = address();
      const first = await sent(p, email);
      expect(await send(p, email)).toEqual({ ok: false, error: "invited_recently" });
      expect(await i.cancelInvite(p, first)).toEqual({ ok: true });
      expect(await send(p, email), "cancelled before its email").toEqual({ ok: false, error: "invited_recently" });
      await change(first, { createdAt: daysAgo(31) });
      const second = await sent(p, email);
      await emailed(second);
      await change(second, { createdAt: daysAgo(31) });
      const third = await sent(p, email);
      await emailed(third);
      expect([(await row(second)).state, (await row(third)).state]).toEqual(["cancelled", "sent"]);
      // They didn't cancel it, so nothing tells them that the newer email went out.
      expect((await i.listInvites(p, { page: 1, state: null })).rows.map(({ id, state }) => [id, state])).toEqual([[third, "invited"], [second, "invited"], [first, "cancelled"]]);
      expect(await i.cancelInvite(p, second)).toEqual({ ok: true });

      const taken = address();
      await makeMerchant({ email: taken });
      await change(await sent(p, taken), { notDeliveredReason: "failed" });
      expect(await send(p, taken), "the same for one that wasn't delivered").toEqual({ ok: false, error: "invited_recently" });
    });
  });

  describe("limits", () => {
    it("the 51st of an employee's day is refused, also when two arrive together", async () => {
      const e = await employee();
      await fill(e, 49);
      const two = await Promise.all([send(e, address()), send(e, address())]);
      expect(two.filter((result) => result.ok)).toHaveLength(1);
      expect(two.find((result) => !result.ok)).toEqual({ ok: false, error: "daily_limit" });
      expect(await send(await employee(), address()), "somebody else").toMatchObject({ ok: true });
    });

    it("the 21st of a partner's day is refused, also when two arrive together, and a WhatsApp note doesn't count", async () => {
      const p = await partner();
      await fill(p, 19);
      const two = await Promise.all([send(p, address()), send(p, address())]);
      expect(two.filter((result) => result.ok)).toHaveLength(1);
      expect(two.find((result) => !result.ok)).toEqual({ ok: false, error: "daily_limit" });
      expect(await note(p)).toMatchObject({ ok: true });
    });

    it("the 101st WhatsApp note of a partner's day is refused, also when two arrive together, and emails don't count", async () => {
      const p = await partner();
      await fill(p, 99, { channel: "whatsapp", email: null, emailHash: null, expiresAt: null });
      const two = await Promise.all([note(p), note(p)]);
      expect(two.filter((result) => result.ok)).toHaveLength(1);
      expect(two.find((result) => !result.ok)).toEqual({ ok: false, error: "daily_limit" });
      expect(await send(p, address())).toMatchObject({ ok: true });
    });

    it("waits three seconds for somebody else's invite, then says to try again", async () => {
      const [p, e] = [await partner(), await employee()];
      const [known, email] = [address(), address()];
      await sent(p, known);
      const again = { ok: false, error: "try_again" };
      const timed = async (run: () => Promise<unknown>) => {
        const started = Date.now();
        return [await run(), Date.now() - started] as const;
      };
      await whileLocked("partners", async () => {
        const [answer, took] = await timed(() => send(p, email));
        expect(answer).toEqual(again);
        expect(took).toBeGreaterThan(2500);
        expect(took).toBeLessThan(5000);
        const [recent, quick] = await timed(() => send(p, known));
        expect(recent, "what needs no lock of everybody waits for nobody").toEqual({ ok: false, error: "invited_recently" });
        expect(quick).toBeLessThan(1500);
        expect(await send(e, address())).toMatchObject({ ok: true });
      });
      for (const what of [`sender:${p.id}`, `address:${email}`]) expect(await whileLocked(what, () => send(p, email)), what).toEqual(again);
      expect(await send(p, email)).toMatchObject({ ok: true });
    });

    it("the 30 days, a bounce and an opt-out are remembered when the address itself is gone", async () => {
      const [p, other] = [await partner(), await partner()];
      const [recent, bounced] = [address(), address()];
      const id = await sent(p, recent);
      await emailed(id);
      await change(id, { email: null, merchantName: null });
      const back = await sent(other, bounced);
      await change(back, { state: "not_delivered", notDeliveredReason: "bounced", endedAt: daysAgo(40), createdAt: daysAgo(40), email: null });
      expect(await send(p, recent)).toEqual({ ok: false, error: "invited_recently" });
      const reasons = [];
      for (const email of [recent, bounced]) reasons.push((await row(await sent(other, email))).notDeliveredReason);
      expect(reasons).toEqual(["other_partner", "bounced"]);
    });

    it("the 501st of all partners is refused, also when two partners arrive together", async () => {
      const [a, b, other] = [await partner(), await partner(), await partner()];
      // An employee's don't count. One that wasn't emailed does: a free place would tell that it wasn't.
      await fill(await employee(), 30);
      await fill(other, 5, { state: "not_delivered", notDeliveredReason: "account", endedAt: daysAgo(0) });
      await fill(other, 1, { state: "cancelled", endedAt: daysAgo(0), cancelledAt: daysAgo(0) });
      await d.db.insert(d.merchantInvites).values(
        Array.from({ length: 493 }, () => {
          const email = address();
          return { senderKind: "partner", senderId: other.id, channel: "email", email, emailHash: hash(email), state: "sent", expiresAt: daysAgo(-10) };
        }),
      );
      const two = await Promise.all([send(a, address()), send(b, address())]);
      expect(two.filter((result) => result.ok)).toHaveLength(1);
      expect(two.find((result) => !result.ok)).toEqual({ ok: false, error: "busy_today" });
      const taken = address();
      await makeMerchant({ email: taken });
      expect([await send(a, taken), await send(b, taken)], "the same answer for an address with a store").toEqual(Array(2).fill({ ok: false, error: "busy_today" }));
    });

    it("counts a Cairo day", async () => {
      const [e, p] = [await employee(), await partner()];
      const [{ start }] = (await d.db.execute<{ start: string }>(sql`SELECT ((date_trunc('day', now() AT TIME ZONE 'Africa/Cairo')) AT TIME ZONE 'Africa/Cairo')::text AS start`)) as unknown as [{ start: string }];
      const before = new Date(Date.parse(start) - 1000).toISOString();
      await fill(e, 50, { createdAt: before });
      await fill(p, 20, { createdAt: before });
      expect(await send(e, address())).toMatchObject({ ok: true });
      expect(await send(p, address())).toMatchObject({ ok: true });
      await fill(e, 49, { createdAt: new Date(Date.parse(start)).toISOString() });
      expect(await send(e, address())).toEqual({ ok: false, error: "daily_limit" });
    });
  });

  describe("what a partner may learn", () => {
    it("the database is asked the same for each of them as for an address that is free", async () => {
      const [p, other] = [await partner(), await partner()];
      const cases = { free: address(), account: address(), opted_out: address(), other_partner: address() };
      await makeMerchant({ email: cases.account });
      optedOut.push(hash(cases.opted_out));
      await d.db.insert(d.merchantInviteOptOuts).values({ emailHash: hash(cases.opted_out) });
      await sent(other, cases.other_partner);
      const seen: string[] = [];
      const client = postgres(TEST_DATABASE_URL!, { max: 1, prepare: false, debug: (_connection, query) => void seen.push(query) });
      const counted = drizzle(client, { schema }) as unknown as typeof d.db;
      await client`SELECT 1`; // The first query of a connection reads the types too.
      const asked: string[][] = [];
      for (const email of Object.values(cases)) {
        seen.length = 0;
        expect(await i.createInvite(p, { channel: "email", ...input(email) }, counted)).toMatchObject({ ok: true });
        asked.push([...seen].map((query) => query.split(" (")[0]!));
      }
      await client.end();
      expect(asked[0]!.length).toBeGreaterThan(5);
      expect(asked.slice(1)).toEqual([asked[0], asked[0], asked[0]]);
    });

    it("a second partner inviting the same address within 30 days isn't emailed, after 30 days it goes out", async () => {
      const [a, b] = [await partner(), await partner()];
      const email = address();
      const [first, second] = await Promise.all([sent(a, email), sent(b, email.toUpperCase())]);
      expect((await Promise.all([row(first), row(second)])).map((r) => r.state).sort(), "also when both arrive together").toEqual(["not_delivered", "queued"]);
      await d.db.update(d.merchantInvites).set({ createdAt: daysAgo(31) }).where(eq(d.merchantInvites.emailHash, hash(email)));
      expect((await row(await sent(b, email))).state).toBe("queued");
      // One cancelled before its email never was an invite.
      const other = address();
      await i.cancelInvite(a, await sent(a, other));
      expect((await row(await sent(b, other))).state).toBe("queued");
    });

    it("nothing about an employee's invite, nor an employee about a partner's", async () => {
      const [p, e] = [await partner(), await employee()];
      const [one, two] = [address(), address()];
      await sent(e, one);
      expect((await row(await sent(p, one))).state).toBe("queued");
      await sent(p, two);
      expect(await send(e, two)).toMatchObject({ ok: true });
    });
  });

  describe("two employees, one address", () => {
    it("the second is refused while the first's is open, without a name", async () => {
      const [a, b] = [await employee({ name: "Mona Secret" }), await employee()];
      const email = address();
      const both = await Promise.all([send(a, email), send(b, email)]);
      expect(both.filter((result) => !result.ok)).toEqual([{ ok: false, error: "team_invited" }]);
      const winner = both[0]!.ok ? a : b;
      const loser = winner === a ? b : a;
      const [open] = await d.db.select().from(d.merchantInvites).where(and(eq(d.merchantInvites.senderId, winner.id), eq(d.merchantInvites.emailHash, hash(email))));
      await i.cancelInvite(winner, open!.id);
      expect(await send(loser, email)).toMatchObject({ ok: true });
    });

    it("one that ran out, or of somebody who left, keeps nobody waiting", async () => {
      const [a, b, gone] = [await employee(), await employee(), await employee()];
      const [old, left] = [address(), address()];
      await change(await sent(a, old), { expiresAt: daysAgo(1) });
      await sent(gone, left);
      await d.db.update(d.salesMembers).set({ status: "ended", endedOn: addCalendarDays(today, -1) }).where(eq(d.salesMembers.id, gone.id));
      expect(await send(b, old)).toMatchObject({ ok: true });
      expect(await send(b, left)).toMatchObject({ ok: true });
    });

    it("every check of an address is saved and counts", async () => {
      const [e, other] = [await employee(), await employee()];
      const emails = [address(), address(), address(), address()] as const;
      await makeMerchant({ email: emails[0] });
      await sent(other, emails[1]);
      optedOut.push(hash(emails[2]));
      await d.db.insert(d.merchantInviteOptOuts).values({ emailHash: hash(emails[2]) });
      await fill(other, 1, { email: emails[3], emailHash: hash(emails[3]), state: "not_delivered", notDeliveredReason: "bounced", endedAt: daysAgo(0) });
      const answers = [];
      for (const email of emails) answers.push(await send(e, email));
      expect(answers.map((answer) => !answer.ok && answer.error)).toEqual(["already_on_tallaby", "team_invited", "opted_out", "bounced"]);
      const rows = await d.db.select().from(d.merchantInvites).where(eq(d.merchantInvites.senderId, e.id));
      expect(rows.map((r) => r.notDeliveredReason).sort()).toEqual(["account", "bounced", "opted_out", "team"]);
      await fill(e, 46);
      expect(await send(e, address())).toEqual({ ok: false, error: "daily_limit" });
    });
  });

  describe("lists", () => {
    it("partner A can't list or cancel partner B's, nor an employee with the same id", async () => {
      const [a, b] = [await partner(), await partner()];
      const id = await sent(a, address());
      expect(await i.listInvites(b, { page: 1, state: null })).toEqual({ rows: [], total: 0, counts: { waiting: 0, ended: 0 } });
      expect(await i.listInvites({ kind: "employee", id: a.id }, { page: 1, state: null })).toEqual({ rows: [], total: 0, counts: { waiting: 0, ended: 0 } });
      const no = { ok: false, error: "not_open_invite" };
      expect([await i.cancelInvite(b, id), await i.cancelInvite({ kind: "employee", id: a.id }, id), await i.cancelInvite(a, "no-id"), await i.cancelInvite(a, randomUUID())]).toEqual([no, no, no, no]);
      expect((await row(id)).state).toBe("queued");
      expect(await i.cancelInvite(a, id)).toEqual({ ok: true });
      expect(await i.cancelInvite(a, id)).toEqual(no);
    });

    it("pages, newest first, by the state that is shown", async () => {
      const e = await employee();
      await fill(e, 21, { createdAt: daysAgo(3) });
      const newest = await sent(e, address(), { businessName: "Hoda Shop", phone: "010", note: "Calls back" });
      await fill(e, 1, { state: "opened", openedAt: daysAgo(1), createdAt: daysAgo(4) });
      await fill(e, 1, { state: "sent", expiresAt: daysAgo(1), createdAt: daysAgo(20) });
      const first = await i.listInvites(e, { page: 1, state: null });
      expect([first.total, first.rows.length, first.rows[0]!.id]).toEqual([24, 20, newest]);
      expect(first.rows[0]).toMatchObject({ state: "queued", team: { businessName: "Hoda Shop", phone: "010", note: "Calls back", industry: null, website: null, socialLinks: [] } });
      expect((await i.listInvites(e, { page: 2, state: null })).rows.map((r) => r.state)).toEqual(["sent", "sent", "opened", "expired"]);
      expect(await i.listInvites(e, { page: 1, state: "expired" })).toMatchObject({ total: 1 });
      expect(await i.listInvites(e, { page: 1, state: "sent" })).toMatchObject({ total: 21 });
      expect((await i.listInvites(e, { page: -3, state: null })).rows).toHaveLength(20);
    });

    it("counts what nobody signed up from yet apart from what ended", async () => {
      const p = await partner();
      expect(await note(p)).toMatchObject({ ok: true });
      await sent(p, address());
      await fill(p, 1, { state: "opened", openedAt: daysAgo(0) });
      await fill(p, 1, { emailTries: 10, state: "queued" });
      await fill(p, 1, { state: "sent", expiresAt: daysAgo(1) });
      await fill(p, 1, { state: "not_delivered", notDeliveredReason: "account", endedAt: daysAgo(0) });
      await fill(p, 1, { state: "cancelled", endedAt: daysAgo(0), cancelledAt: daysAgo(0) });
      const merchant = await makeLogin();
      await fill(p, 1, { state: "registered", registeredAt: daysAgo(0), merchantAccountId: merchant.id });
      const waiting = await i.listInvites(p, { page: 1, state: "waiting" });
      expect(waiting).toMatchObject({ total: 5, counts: { waiting: 5, ended: 3 } });
      expect(waiting.rows.map((r) => r.state).sort()).toEqual(["invited", "invited", "invited", "invited", "noted"]);
      const ended = await i.listInvites(p, { page: 1, state: "ended" });
      expect(ended).toMatchObject({ total: 3, counts: { waiting: 5, ended: 3 } });
      expect(ended.rows.map((r) => r.state).sort()).toEqual(["cancelled", "expired", "registered"]);
      expect((await i.listInvites(p, { page: 9, state: "ended" })).rows, "a page past the end is the last one").toHaveLength(3);
    });

    it("a WhatsApp note waits 60 days, then it is an old one; removing it is cancelling it", async () => {
      const p = await partner();
      const [fresh, old] = [((await note(p)) as { inviteId: string }).inviteId, ((await note(p)) as { inviteId: string }).inviteId];
      await change(old, { createdAt: daysAgo(60.1) });
      const list = async () => (await i.listInvites(p, { page: 1, state: null })).rows.map(({ id, state }) => [id, state]);
      expect(await list()).toEqual([[fresh, "noted"], [old, "old_note"]]);
      expect((await i.listInvites(p, { page: 1, state: null })).counts).toEqual({ waiting: 1, ended: 1 });
      expect([await i.cancelInvite(p, fresh), await i.cancelInvite(p, old)]).toEqual([{ ok: true }, { ok: false, error: "not_open_invite" }]);
      expect(await list()).toEqual([[fresh, "cancelled"], [old, "old_note"]]);
    });

    it("an employee still sees what became of each email", async () => {
      const e = await employee();
      await fill(e, 1, { state: "opened", openedAt: daysAgo(0), sentAt: daysAgo(0) });
      await fill(e, 1, { emailTries: 10, state: "queued" });
      await fill(e, 1, { state: "not_delivered", notDeliveredReason: "bounced", endedAt: daysAgo(0) });
      const { rows, counts } = await i.listInvites(e, { page: 1, state: null });
      expect(rows.map(({ state }) => state).sort()).toEqual(["not_delivered", "opened", "unconfirmed"]);
      expect(counts).toEqual({ waiting: 2, ended: 1 });
      // For them nothing changed: a cancelled one can be sent again at once.
      const email = address();
      const id = await sent(e, email);
      await i.cancelInvite(e, id);
      expect((await row(id)).cancelledAt).toBeNull();
      expect(await send(e, email)).toMatchObject({ ok: true });
    });

    it("a partner's rows have no team fields, and no time of an email", async () => {
      const p = await partner();
      await fill(p, 1, { state: "opened", openedAt: daysAgo(0), sentAt: daysAgo(0), remindedAt: daysAgo(0) });
      const { rows } = await i.listInvites(p, { page: 1, state: "invited" });
      expect(rows).toEqual([expect.objectContaining({ state: "invited", sentAt: null, remindedAt: null })]);
      expect(rows[0]).not.toHaveProperty("team");
      expect(rows[0]).not.toHaveProperty("openedAt");
    });
  });

  describe("the link", () => {
    it("the token isn't in the database, and all of them work until the invite ends, with the same end date", async () => {
      const id = await sent(await partner(), address());
      const { expiresAt } = await row(id);
      const first = await token(id);
      expect(first).toMatch(/^[\w-]{43}$/);
      const saved = await row(id);
      expect(JSON.stringify([saved, await linksOf(id)])).not.toContain(first);
      expect(saved.expiresAt).toBe(expiresAt);
      const second = await token(id);
      expect((await row(id)).expiresAt).toBe(expiresAt);
      expect((await linksOf(id)).map((one) => one.tokenHash).sort()).toEqual([hash(first), hash(second)].sort());
      for (const link of [first, second]) expect(await i.readInvite(link)).toMatchObject({ state: "open", inviteId: id });
      for (const end of [{ state: "cancelled", endedAt: daysAgo(0) }, { state: "opened", endedAt: null, expiresAt: daysAgo(0) }]) {
        await change(id, end);
        for (const link of [first, second]) expect(await i.readInvite(link)).toEqual({ state: "invalid" });
      }
    });

    it("no token when nothing may be sent any more", async () => {
      const now = async (make: () => Promise<InviteSender>, then: (sender: InviteSender, email: string) => Promise<unknown>) => {
        const [sender, email] = [await make(), address()];
        const id = await sent(sender, email);
        await then(sender, email);
        const made = await i.makeInviteToken(id);
        expect((await linksOf(id)).length === 0, "saved only with an answer").toBe(made === null);
        return made;
      };
      expect(await now(partner, async () => {})).toEqual({ token: expect.any(String) });
      expect(await now(partner, (p) => d.db.update(d.partners).set({ status: "suspended" }).where(eq(d.partners.id, p.id)))).toBeNull();
      expect(await now(employee, (e) => d.db.update(d.salesMembers).set({ status: "paused" }).where(eq(d.salesMembers.id, e.id)))).toBeNull();
      expect(await now(partner, async () => void (switches.off = new Set(["partners_open"])))).toBeNull();
      switches.off = new Set();
      expect(await now(employee, (_, email) => makeMerchant({ email }))).toBeNull();
      expect(
        await now(partner, async (_, email) => {
          optedOut.push(hash(email));
          await d.db.insert(d.merchantInviteOptOuts).values({ emailHash: hash(email) });
        }),
      ).toBeNull();
      const id = await sent(await partner(), address());
      const link = await token(id);
      await change(id, { email: null });
      expect([await i.makeInviteToken(id), await i.readInvite(link)], "the address is gone").toEqual([null, { state: "invalid" }]);
    });

    it("one that can't be sent any more ends, so it keeps nobody waiting", async () => {
      const suspend = (p: InviteSender) => d.db.update(d.partners).set({ status: "suspended" }).where(eq(d.partners.id, p.id));
      const pause = (e: InviteSender) => d.db.update(d.salesMembers).set({ status: "paused" }).where(eq(d.salesMembers.id, e.id));
      const why = async (id: string) => {
        expect(await i.makeInviteToken(id)).toBeNull();
        const { state, notDeliveredReason, endedAt, sentAt } = await row(id);
        expect([state, typeof endedAt, sentAt]).toEqual(["not_delivered", "string", null]);
        return notDeliveredReason;
      };
      const [p, other, e, colleague] = [await partner(), await partner(), await employee(), await employee()];

      const email = address();
      const stuck = await sent(p, email);
      await token(stuck); // Its first try failed at the provider.
      await suspend(p);
      expect(await why(stuck)).toBe("not_allowed");
      expect((await i.listInvites(p, { page: 1, state: null })).rows).toMatchObject([{ id: stuck, state: "invited" }]);
      expect((await row(await sent(other, email))).state, "the 30 days of other partners").toBe("queued");

      const shared = address();
      const theirs = await sent(e, shared);
      expect(await send(colleague, shared)).toEqual({ ok: false, error: "team_invited" });
      await pause(e);
      expect(await why(theirs)).toBe("not_allowed");
      expect((await row(await sent(colleague, shared))).state).toBe("queued");

      const taken = address();
      const [toStore, toOptedOut, emptied] = [await sent(other, taken), await sent(other, address()), await sent(other, address())];
      await makeMerchant({ email: taken });
      expect(await why(toStore)).toBe("account");
      const no = (await row(toOptedOut)).emailHash!;
      optedOut.push(no);
      await d.db.insert(d.merchantInviteOptOuts).values({ emailHash: no });
      expect(await why(toOptedOut)).toBe("opted_out");
      await change(emptied, { email: null });
      expect(await why(emptied), "its merchant deleted their account").toBe("account");
    });

    it("it keeps its place in the day's 500 of all partners: a free one would tell", async () => {
      const [filler, p, other] = [await partner(), await partner(), await partner()];
      await fill(filler, 499);
      const stuck = await sent(p, address());
      expect(await send(other, address())).toEqual({ ok: false, error: "busy_today" });
      await d.db.update(d.partners).set({ status: "suspended" }).where(eq(d.partners.id, p.id));
      await i.makeInviteToken(stuck);
      expect((await row(stuck)).state).toBe("not_delivered");
      expect(await send(other, address())).toEqual({ ok: false, error: "busy_today" });
    });

    it("a switch that is off ends nothing, and an invite whose email went out stays as it is", async () => {
      const [p, q] = [await partner(), await partner()];
      const [waiting, out] = [await sent(p, address()), await sent(q, address())];
      const link = await emailed(out);
      switches.off = new Set(["partners_open"]);
      expect([await i.makeInviteToken(waiting), await i.makeInviteToken(out)]).toEqual([null, null]);
      expect((await row(waiting)).state).toBe("queued");
      switches.off = new Set();
      expect(await i.makeInviteToken(waiting)).toEqual({ token: expect.any(String) });
      await d.db.update(d.partners).set({ status: "suspended" }).where(eq(d.partners.id, q.id));
      expect(await i.makeInviteToken(out), "no reminder").toBeNull();
      expect(await row(out)).toMatchObject({ state: "sent", endedAt: null });
      expect(await i.readInvite(link)).toMatchObject({ state: "open" });
    });

    it("opening it never uses it up, and says who invites", async () => {
      const e = await employee({ name: "Mona Ali" });
      const email = address();
      const id = await sent(e, email, { businessName: "Hoda Shop", note: "Rude", phone: "010" });
      const link = await token(id);
      await change(id, { state: "sent", sentAt: daysAgo(0) });
      const open = { state: "open", inviteId: id, from: { kind: "employee", name: "Mona Ali" }, email, merchantName: "Hoda Ali", businessName: "Hoda Shop", locale: "ar" };
      expect(await i.readInvite(link)).toEqual(open);
      const { openedAt } = await row(id);
      expect(openedAt).toBeTruthy();
      expect(await i.readInvite(link)).toEqual(open);
      expect(await row(id)).toMatchObject({ state: "opened", openedAt });
    });

    it("the page and the email give the same name, and none that a merchant shouldn't read", async () => {
      const { takeInviteMail } = await import("./emails.server");
      const names: [string, string | null, string | null][] = [
        ["Karim Adel", "Karim Adel", "Karim Adel"],
        ["a".repeat(100), `${"a".repeat(59)}…`, `${"a".repeat(59)}…`],
        ...["01012345678", "٠١٠١٢٣٤٥٦٧٨", "010 1234 5678", "evil.example", "me@evil.example"].map((name): [string, null, null] => [name, null, null]),
        ["Tallaby Support", null, "Tallaby Support"],
        ["فريق طلبي", null, "فريق طلبي"],
      ];
      for (const [name, ofPartner, ofEmployee] of names) {
        for (const [sender, shown] of [[await partner({ name }), ofPartner], [await employee({ name }), ofEmployee]] as const) {
          const id = await sent(sender, address());
          const mail = (await takeInviteMail(100)).find((one) => one.inviteId === id);
          expect(mail?.senderName, `email, ${sender.kind}: ${name}`).toBe(shown ?? "");
          expect(await i.readInvite(await token(id)), `page, ${sender.kind}: ${name}`).toMatchObject({ from: { kind: sender.kind, name: shown } });
        }
      }
    });

    it("opens for nobody when it ran out, was used or cancelled, or its sender is gone", async () => {
      const invalid = { state: "invalid" };
      for (const text of ["", "a".repeat(43), "a".repeat(5000), null as never]) expect(await i.readInvite(text)).toEqual(invalid);
      const [p, e] = [await partner(), await employee()];
      const linkOf = async (sender: InviteSender, values: Partial<typeof d.merchantInvites.$inferInsert> = {}, email = address()) => {
        const id = await sent(sender, email);
        const link = await token(id);
        if (Object.keys(values).length) await change(id, values);
        return link;
      };
      expect(await i.readInvite(await linkOf(p, { expiresAt: daysAgo(0) }))).toEqual(invalid);
      expect(await i.readInvite(await linkOf(p, { state: "cancelled", endedAt: daysAgo(0) }))).toEqual(invalid);
      expect(await i.readInvite(await linkOf(p, { state: "registered", registeredAt: daysAgo(0), merchantAccountId: randomUUID() }))).toEqual(invalid);
      const email = address();
      const [used, byPartner, byEmployee] = [await linkOf(e, {}, email), await linkOf(p), await linkOf(e)];
      await makeMerchant({ email });
      expect(await i.readInvite(used), "the address has a store by now").toEqual(invalid);
      expect([await i.readInvite(byPartner), await i.readInvite(byEmployee)]).toMatchObject([{ state: "open" }, { state: "open" }]);
      await d.db.update(d.partners).set({ status: "suspended" }).where(eq(d.partners.id, p.id));
      expect(await i.readInvite(byPartner), "sent before the suspension").toMatchObject({ state: "open" });
      await d.db.update(d.partners).set({ status: "closed" }).where(eq(d.partners.id, p.id));
      await d.db.update(d.salesMembers).set({ status: "ended", endedOn: addCalendarDays(today, -1) }).where(eq(d.salesMembers.id, e.id));
      expect([await i.readInvite(byPartner), await i.readInvite(byEmployee)]).toEqual([invalid, invalid]);
    });
  });
});
