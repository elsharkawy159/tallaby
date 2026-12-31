import { createHash, randomInt, randomUUID } from "node:crypto";
import { inspect } from "node:util";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { and, db, emailDeliveries, emailEvents, eq, inArray, merchantInviteLinks, merchantInviteOptOuts, merchantInvites, partners, salesMembers, sql } from "@workspace/db";
import { generateSalesCode } from "@workspace/lib/sales";

type Mail = { to: string; subject: string; idempotencyKey: string; from?: string; replyTo?: string; headers: Record<string, string>; content: { props: Record<string, unknown> } };
/** What the provider took: `mail` is what our code asked for, `body` what reached Resend, `account` the key it came with. */
type Taken = { id: string; mail: Mail; body: { from: string; text: string; tags?: { name: string; value: string }[] }; account: string };
/** `down`: it never arrived. `lost`: it did, but no answer came. `refused`: a certain no. */
type Fail = null | "down" | "lost" | "refused";
const box = vi.hoisted(() => ({ asked: new Map<string, unknown>(), tries: [] as unknown[], taken: [] as unknown[], keys: new Map<string, unknown>(), fail: null as string | null, off: new Set<string>() }));
// Only the provider's own server and the switches are faked: it remembers keys as Resend does.
vi.mock("../resend", async (original) => {
  const real = await original<typeof import("../resend")>();
  return {
    ...real,
    sendEmail: (mail: Parameters<typeof real.sendEmail>[0]) => {
      box.tries.push(mail);
      box.asked.set(mail.idempotencyKey!, mail);
      return real.sendEmail(mail);
    },
  };
});
vi.mock("resend", async (original) => ({
  ...(await original<object>()),
  Resend: class {
    constructor(readonly account: string) {}
    emails = {
      send: async (body: Taken["body"], { idempotencyKey: key }: { idempotencyKey: string }) => {
        const error = (name: string, statusCode: number | null, message = name) => ({ data: null, error: { name, statusCode, message } });
        if (box.fail === "refused") return error("validation_error", 422);
        if (box.fail === "down") return error("application_error", null, "Unable to fetch data");
        const before = box.keys.get(key) as Taken | undefined;
        if (before) return before.body.text === body.text ? { data: { id: before.id }, error: null } : error("invalid_idempotent_request", 409);
        const taken: Taken = { id: `qa-${randomUUID()}`, mail: box.asked.get(key) as Mail, body, account: this.account };
        box.keys.set(key, taken);
        box.taken.push(taken);
        return box.fail === "lost" ? error("application_error", null, "Unable to fetch data") : { data: { id: taken.id }, error: null };
      },
    };
    // The signature is Resend's own to check: here it is the secret itself.
    webhooks = {
      verify: ({ payload, headers, webhookSecret }: { payload: string; headers: { signature: string }; webhookSecret: string }) => {
        if (headers.signature !== webhookSecret) throw new Error("bad signature");
        return JSON.parse(payload);
      },
    };
  },
}));
vi.mock("@workspace/lib/stores/switches/server", async (original) => ({ ...(await original<object>()), isSwitchOn: async (key: string) => !box.off.has(key) }));

import { app } from "../../api/hono-app";
import { cancelInvite, createInvite, listInvites, makeInviteToken, markInviteSent, readInvite, stopInvites } from "@workspace/lib/sales/server";
import { checkInviteSettings, inviteOfEvent, noteInviteEvent, sendInviteEmails } from "./merchant-invites";

type Sender = { kind: "partner" | "employee"; id: string };

describe.skipIf(!process.env.TEST_DATABASE_URL)("emails of merchants' invites (database)", { timeout: 60_000 }, () => {
  const SETTINGS = { RESEND_API_KEY: "re_main", RESEND_WEBHOOK_SECRET: "main", INVITE_RESEND_API_KEY: "re_invites", INVITE_EMAIL_FROM: "invites@invites.example", INVITE_RESEND_WEBHOOK_SECRET: "invites" };
  const people: string[] = [];
  const members: string[] = [];
  const hashes: string[] = [];
  const printed: unknown[][] = [];
  const taken = () => box.taken as Taken[];
  /** What arrived, one for each email. */
  const mails = () => taken().map(({ mail }) => mail);
  const tries = () => box.tries as Mail[];
  const hash = (text: string) => createHash("sha256").update(text).digest("hex");
  const address = () => {
    const email = `shop-${randomUUID()}@example.test`;
    hashes.push(hash(email));
    return email;
  };

  async function partner(name = "Karim Adel"): Promise<Sender> {
    const id = randomUUID();
    people.push(id);
    await db.execute(sql`INSERT INTO auth.users (id, email) VALUES (${id}, ${`qa-${id}@example.test`})`);
    const referralCode = Array.from({ length: 7 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)]).join("");
    await db.insert(partners).values({ id, name, referralCode, termsAcceptedAt: new Date().toISOString() });
    return { kind: "partner", id };
  }
  async function employee(): Promise<Sender> {
    const [row] = await db
      .insert(salesMembers)
      .values({ email: `e-${randomUUID()}@example.test`, name: "Mona Ali", role: "specialist", status: "active", employmentType: "part_time", hoursPerDay: "4", joinedOn: "2026-01-01", referralCode: generateSalesCode() })
      .returning();
    members.push(row!.id);
    return { kind: "employee", id: row!.id };
  }
  async function invite(sender: Sender, email = address(), extra: { locale?: "ar" | "en"; merchantName?: string } = {}) {
    const input = { email, merchantName: "Hoda Ali", locale: "ar" as const, ...extra };
    const made = await createInvite(sender, sender.kind === "partner" ? { channel: "email", ...input } : input);
    if (!made.ok) throw new Error(made.error);
    return made.inviteId;
  }
  const row = async (id: string) => (await db.select().from(merchantInvites).where(eq(merchantInvites.id, id)))[0]!;
  const change = (id: string, values: Partial<typeof merchantInvites.$inferInsert>) => db.update(merchantInvites).set(values).where(eq(merchantInvites.id, id));
  const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  const deliveries = (id: string) => db.select().from(emailDeliveries).where(sql`${emailDeliveries.metadata}->>'inviteId' = ${id}`);
  const link = (mail: Mail | undefined) => String(mail?.content.props.url).split("/").at(-1)!;
  const stopLink = (mail: Mail | undefined) => String(mail?.content.props.stopUrl).split("/").at(-1)!;
  /** The wait after a try is over. */
  const waited = (id: string) => change(id, { nextEmailAt: daysAgo(0.01) });
  const opens = async (mail: Mail | undefined) => (await readInvite(link(mail))).state;
  const linksOf = (id: string) => db.select().from(merchantInviteLinks).where(eq(merchantInviteLinks.inviteId, id));

  beforeEach(() => {
    Object.assign(box, { asked: new Map(), tries: [], taken: [], keys: new Map(), fail: null as Fail, off: new Set() });
    for (const [name, value] of Object.entries(SETTINGS)) vi.stubEnv(name, value);
    for (const method of ["log", "info", "warn", "error"] as const) vi.spyOn(console, method).mockImplementation((...args) => void printed.push(args));
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    const senders = [...people, ...members];
    const ids = (await db.select({ id: merchantInvites.id }).from(merchantInvites).where(inArray(merchantInvites.senderId, senders))).map(({ id }) => id);
    if (ids.length) {
      await db.delete(emailDeliveries).where(inArray(sql`${emailDeliveries.metadata}->>'inviteId'`, ids));
      await db.delete(merchantInviteLinks).where(inArray(merchantInviteLinks.inviteId, ids));
      await db.delete(merchantInvites).where(inArray(merchantInvites.id, ids));
    }
    await db.delete(merchantInviteOptOuts).where(inArray(merchantInviteOptOuts.emailHash, hashes));
  });
  afterAll(async () => {
    const text = inspect(printed, { depth: 10, showHidden: true, maxArrayLength: null, maxStringLength: null });
    expect(text, "no address in a log").not.toContain("@");
    if (hashes.length) await db.execute(sql`DELETE FROM merchant_invite_stop_links WHERE email_hash IN ${hashes}`);
    if (members.length) await db.delete(salesMembers).where(inArray(salesMembers.id, members));
    await db.execute(sql`DELETE FROM auth.users WHERE id IN ${people}`);
    await db.delete(partners).where(inArray(partners.id, people));
  });

  describe("the invite", () => {
    it("one invite, one email, also when the loop runs twice at once", async () => {
      const [p, e] = [await partner(), await employee()];
      const ids = [await invite(p), await invite(e), await invite(p, address(), { locale: "en" })];
      await Promise.all([sendInviteEmails(), sendInviteEmails()]);
      await sendInviteEmails();
      expect(mails()).toHaveLength(3);
      for (const id of ids) {
        const saved = await row(id);
        expect(saved).toMatchObject({ state: "sent", emailTries: 0, nextEmailAt: null, emailRef: null, emailRefAt: null });
        expect((await linksOf(id)).map((one) => one.tokenHash)).toEqual([hash(link(mails().find((mail) => mail.to === saved.email)))]);
        expect(saved.sentAt).not.toBeNull();
      }
    });

    it("says who invites, holds a link that works and a way to stop, and names no sender's address", async () => {
      const [p, e] = [await partner(), await employee()];
      await invite(p, address(), { locale: "en" });
      await invite(e);
      await sendInviteEmails();
      const [fromPartner, fromTeam] = [mails().find((mail) => mail.content.props.from === "partner")!, mails().find((mail) => mail.content.props.from === "employee")!];
      expect(fromPartner.content.props).toMatchObject({ locale: "en", reminder: false, senderName: "Karim Adel", merchantName: "Hoda Ali" });
      expect(fromTeam.content.props).toMatchObject({ locale: "ar", reminder: false, senderName: "Mona Ali" });
      expect(fromPartner.content.props.url).toMatch(/^https:\/\/www\.tallaby\.com\/en\/invite\/[\w-]{43}$/);
      expect(fromTeam.content.props.url).toMatch(/^https:\/\/www\.tallaby\.com\/invite\/[\w-]{43}$/);
      expect(fromTeam.content.props.stopUrl).toMatch(/^https:\/\/www\.tallaby\.com\/invite\/stop\/[\w-]{43}$/);
      // Gmail and Yahoo post to it without following a redirect.
      expect(fromPartner.headers).toEqual({ "List-Unsubscribe": `<https://www.tallaby.com/api/invite/stop/${stopLink(fromPartner)}?lang=en>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });
      expect(fromTeam.headers["List-Unsubscribe"]).toBe(`<https://www.tallaby.com/api/invite/stop/${stopLink(fromTeam)}>`);
      expect(fromPartner.replyTo).toBeUndefined();
      expect(await readInvite(link(fromPartner))).toMatchObject({ state: "open", from: { kind: "partner", name: "Karim Adel" } });
    });

    it("one that never arrived is tried again after its wait, under the same reference", async () => {
      const id = await invite(await partner());
      box.fail = "down";
      await sendInviteEmails();
      expect(await row(id)).toMatchObject({ state: "queued", sentAt: null, emailTries: 1 });
      // Not at once: the wait comes first.
      box.fail = null;
      await sendInviteEmails();
      expect(tries()).toHaveLength(1);
      await waited(id);
      await sendInviteEmails();
      expect([tries().length, mails().length]).toEqual([2, 1]);
      expect(tries()[0]!.idempotencyKey).toBe(tries()[1]!.idempotencyKey);
      expect(await row(id)).toMatchObject({ state: "sent", emailTries: 0 });
      // Whichever of them arrived, its links work.
      for (const one of tries()) expect([await opens(one), await stopInvites(stopLink(one))]).toEqual(["open", true]);
    });

    it("the answer was lost but the email arrived: one email, and its link works", async () => {
      const id = await invite(await partner());
      box.fail = "lost";
      await sendInviteEmails();
      expect((await row(id)).state).toBe("queued");
      box.fail = null;
      await waited(id);
      await sendInviteEmails();
      // Another body under the same key: Resend says so, and that counts as sent.
      expect([tries().length, mails().length]).toEqual([2, 1]);
      expect(await row(id)).toMatchObject({ state: "sent", emailTries: 0 });
      expect(await opens(mails()[0])).toBe("open");
    });

    it("a refusal in between doesn't make a lost answer a second email", async () => {
      const id = await invite(await partner());
      for (const fail of ["lost", "refused", "down", null]) {
        box.fail = fail;
        await waited(id);
        await sendInviteEmails();
      }
      expect([tries().length, mails().length]).toEqual([4, 1]);
      expect(await row(id)).toMatchObject({ state: "sent" });
      expect(await opens(mails()[0])).toBe("open");
    });

    it("once the provider has forgotten the reference, a new one is used", async () => {
      const id = await invite(await partner());
      box.fail = "down";
      await sendInviteEmails();
      await change(id, { emailRefAt: daysAgo(23.1 / 24) });
      box.fail = null;
      await waited(id);
      await sendInviteEmails();
      expect(tries()[0]!.idempotencyKey).not.toBe(tries()[1]!.idempotencyKey);
    });

    it("the answer was lost but the email arrived: opening its link counts it as sent, and nothing goes out again", async () => {
      const id = await invite(await partner());
      box.fail = "lost";
      await sendInviteEmails();
      box.fail = null;
      expect(await opens(mails()[0])).toBe("open");
      await waited(id);
      await sendInviteEmails();
      expect(tries()).toHaveLength(1);
      expect(await row(id)).toMatchObject({ state: "opened", emailTries: 0 });
    });

    it("a refused send leaves no link behind, and has a new reference the next time", async () => {
      const id = await invite(await partner());
      box.fail = "refused";
      for (let n = 1; n <= 2; n++) {
        await waited(id);
        await sendInviteEmails();
        expect(await row(id)).toMatchObject({ state: "queued", emailTries: n, emailRef: null });
        expect(await linksOf(id)).toEqual([]);
      }
      expect(tries()[0]!.idempotencyKey).not.toBe(tries()[1]!.idempotencyKey);
    });

    /** Runs the loop until nothing more is tried, with the times of the waits moved back as they pass. Returns the waits in minutes. */
    async function runs(id: string, fails: (string | null)[]) {
      const waits: number[] = [];
      for (let n = 0; n < 14; n++) {
        box.fail = fails[n] ?? null;
        const before = tries().length;
        await sendInviteEmails();
        const saved = await row(id);
        if (saved.state !== "queued" || tries().length === before) break;
        const wait = Math.round((Date.parse(saved.nextEmailAt!) - Date.parse(saved.updatedAt)) / 60_000);
        waits.push(wait);
        await db.execute(sql`UPDATE merchant_invites SET next_email_at = now() - interval '1 second', email_ref_at = email_ref_at - make_interval(mins => ${wait}) WHERE id = ${id}`);
      }
      return waits;
    }
    const always = (fail: string) => Array<string>(14).fill(fail);

    it.each(["refused", "down"])("an outage of days doesn't end it: %s for at least 4 days, at most every 16 hours", async (fail) => {
      const p = await partner();
      const email = address();
      const id = await invite(p, email);
      const waits = await runs(id, always(fail));
      expect(tries()).toHaveLength(10);
      expect(waits.slice(0, 5)).toEqual([15, 60, 240, 960, 960]);
      expect(Math.max(...waits)).toBe(960);
      expect(waits.slice(0, 9).reduce((sum, wait) => sum + wait)).toBeGreaterThanOrEqual(4 * 24 * 60);
      expect(mails()).toEqual([]);
      if (fail === "down") return;
      expect(await row(id)).toMatchObject({ state: "not_delivered", notDeliveredReason: "failed", sentAt: null });
      // Nobody got an email, which the partner doesn't learn: the 30 days hold them like any other. Another partner's goes out.
      expect((await listInvites(p, { page: 1, state: null })).rows).toMatchObject([{ id, state: "invited" }]);
      expect(await createInvite(p, { channel: "email", email, locale: "ar" })).toEqual({ ok: false, error: "invited_recently" });
      box.fail = null;
      await invite(await partner(), email);
      await sendInviteEmails();
      expect(mails()).toHaveLength(1);
    });

    it.each([5, 7, 9])("down until try %i, whose answer was lost: one email, and its link works", async (n) => {
      const id = await invite(await partner());
      await runs(id, [...Array<string>(n - 1).fill("down"), "lost"]);
      expect([tries().length, mails().length]).toEqual([n + 1, 1]);
      expect((await row(id)).state).toBe("sent");
      expect(await opens(mails()[0])).toBe("open");
    });

    it.each([
      ["the last answer is lost", [...Array<string>(9).fill("down"), "lost"]],
      ["one was lost, and the last is refused", [...Array<string>(8).fill("down"), "lost", "refused"]],
    ])("%s: the invite stays open and isn't tried again", async (_, fails) => {
      const p = await partner();
      const email = address();
      const id = await invite(p, email);
      await runs(id, fails);
      await waited(id);
      await sendInviteEmails();
      expect([tries().length, mails().length]).toEqual([10, 1]);
      expect(await row(id)).toMatchObject({ state: "queued", sentAt: null, endedAt: null, notDeliveredReason: null });
      const shown = async () => (await listInvites(p, { page: 1, state: null })).rows[0]!.state;
      expect(await shown()).toBe("invited");
      // It may have arrived, so it holds its sender to the 30 days.
      expect(await createInvite(p, { channel: "email", email, locale: "ar" })).toEqual({ ok: false, error: "invited_recently" });
      expect(await opens(mails()[0])).toBe("open");
      expect(await row(id)).toMatchObject({ state: "opened", sentAt: expect.any(String) });
      expect(await shown()).toBe("invited");
    });

    it("an event also counts one with a lost last answer as sent", async () => {
      const id = await invite(await partner());
      await runs(id, [...Array<string>(9).fill("down"), "lost"]);
      await noteInviteEvent({ inviteId: id, reminder: false }, { type: "email.delivered" });
      expect(await row(id)).toMatchObject({ state: "sent", emailTries: 0 });
    });

    it("sent at the last try, but saving that failed: it is found, not left open", async () => {
      const id = await invite(await partner());
      await sendInviteEmails();
      await change(id, { state: "queued", sentAt: null, emailTries: 10, nextEmailAt: daysAgo(0.01) });
      await sendInviteEmails();
      expect(tries()).toHaveLength(1);
      expect((await row(id)).state).toBe("sent");
    });

    it.each([0.02, 23.5 / 24, 3])("a process that died left its claim %d days ago: the email still goes out, once", async (days) => {
      const id = await invite(await partner());
      const reference = randomUUID();
      await db.insert(emailDeliveries).values({ emailType: "merchant_invite", referenceId: reference, recipient: "x", status: "claimed", metadata: { inviteId: id }, createdAt: daysAgo(days), updatedAt: daysAgo(Math.min(days, 16 / 24)) });
      await change(id, { emailTries: 4, emailRef: reference, emailRefAt: daysAgo(Math.min(days, 16 / 24)), nextEmailAt: daysAgo(0.001) });
      await sendInviteEmails();
      expect(mails()).toHaveLength(1);
      // The same key: if the dead process did send it, the provider still knows.
      expect(mails()[0]!.idempotencyKey).toBe(`merchant_invite:${reference}`);
      expect((await row(id)).state).toBe("sent");
      expect(await deliveries(id)).toHaveLength(1);
    });

    it("a claim that another worker holds now is left alone", async () => {
      const id = await invite(await partner());
      const reference = randomUUID();
      await db.insert(emailDeliveries).values({ emailType: "merchant_invite", referenceId: reference, recipient: "x", status: "claimed", metadata: { inviteId: id }, createdAt: daysAgo(3), updatedAt: daysAgo(0) });
      await change(id, { emailTries: 4, emailRef: reference, emailRefAt: daysAgo(0), nextEmailAt: daysAgo(0.001) });
      await sendInviteEmails();
      expect(tries()).toEqual([]);
      expect(await deliveries(id)).toHaveLength(1);
    });

    it("never tries past the end date", async () => {
      const id = await invite(await partner());
      box.fail = "down";
      await sendInviteEmails();
      await change(id, { nextEmailAt: daysAgo(0.01), expiresAt: daysAgo(0.001) });
      await sendInviteEmails();
      expect(tries()).toHaveLength(1);
    });

    it("sent, but saving it failed, and the next look died too: no second email", async () => {
      const id = await invite(await partner());
      await sendInviteEmails();
      await change(id, { state: "queued", sentAt: null, emailTries: 2, emailRef: randomUUID(), emailRefAt: daysAgo(2), nextEmailAt: daysAgo(0.01) });
      await sendInviteEmails();
      expect(tries()).toHaveLength(1);
      expect(await row(id)).toMatchObject({ state: "sent", emailTries: 0 });
    });

    it("a partner who calls themselves Tallaby is shown without a name", async () => {
      const [fake, real] = [await partner("T a l l a b y Support"), await partner("Karim Adel")];
      await invite(fake, address(), { locale: "en" });
      await invite(real, address(), { locale: "en" });
      await sendInviteEmails();
      const [one, other] = taken().sort((a, b) => a.body.text.indexOf("Karim") - b.body.text.indexOf("Karim"));
      expect(one!.mail.subject).toBe("A Tallaby partner invites you to create a store");
      expect(one!.body.text).not.toContain("Support");
      expect(await readInvite(link(one!.mail))).toMatchObject({ from: { kind: "partner", name: null } });
      expect(other!.mail.subject).toContain("Karim Adel");
    });

    it("the process died after the provider took it: only what was missing is saved", async () => {
      const id = await invite(await partner());
      await sendInviteEmails();
      const [delivery] = await deliveries(id);
      await change(id, { state: "queued", sentAt: null, emailTries: 1, emailRef: delivery!.referenceId, emailRefAt: daysAgo(0.02), nextEmailAt: daysAgo(0.01) });
      await sendInviteEmails();
      expect(tries()).toHaveLength(1);
      expect(await row(id)).toMatchObject({ state: "sent", emailTries: 0 });
      expect(await opens(mails()[0])).toBe("open");
    });

    it("waits while its sender's switch is off, then goes out; the other senders go on", async () => {
      const [mine, theirs] = [await invite(await partner()), await invite(await employee())];
      box.off = new Set(["sales_team_open"]);
      await sendInviteEmails();
      expect((await row(mine)).state).toBe("sent");
      expect(await row(theirs)).toMatchObject({ state: "queued", emailTries: 0 });
      box.off = new Set(["partners_open", "sales_team_open"]);
      await sendInviteEmails();
      expect(mails()).toHaveLength(1);
      box.off = new Set();
      await sendInviteEmails();
      expect((await row(theirs)).state).toBe("sent");
    });

    it("nothing goes to who opted out, has a store, was cancelled or whose time ran out", async () => {
      const p = await partner();
      const [stopped, late, cancelled] = [await invite(p), await invite(p), await invite(p)];
      await db.insert(merchantInviteOptOuts).values({ emailHash: (await row(stopped)).emailHash! });
      await change(late, { expiresAt: daysAgo(1) });
      await cancelInvite(p, cancelled);
      await sendInviteEmails();
      expect(mails()).toEqual([]);
      expect(await row(stopped)).toMatchObject({ state: "not_delivered", notDeliveredReason: "opted_out" });
      expect((await row(late)).state).toBe("queued");
    });

    it("the log holds the invite id only", async () => {
      const id = await invite(await partner());
      const from = printed.length;
      box.fail = "lost";
      await sendInviteEmails();
      const text = inspect(printed.slice(from), { depth: 10, showHidden: true });
      expect(text).toContain(id);
      for (const secret of ["@", "Hoda", "Karim", "re_invites", link(mails()[0]), stopLink(mails()[0])]) expect(text).not.toContain(secret);
      const saved = JSON.stringify(await deliveries(id));
      for (const secret of [link(mails()[0]), stopLink(mails()[0])]) expect(saved).not.toContain(secret);
    });

    it("sends no more than 20 in one run", async () => {
      const [p, q] = [await partner(), await partner()];
      for (let n = 0; n < 11; n++) await Promise.all([invite(p), invite(q)]);
      await sendInviteEmails();
      expect(mails()).toHaveLength(20);
      await sendInviteEmails();
      expect(mails()).toHaveLength(22);
    });
  });

  describe("their own Resend account", () => {
    it("sends with the key and the sender of the invites, and names the invite in a tag", async () => {
      const id = await invite(await partner());
      await sendInviteEmails();
      expect(taken()[0]).toMatchObject({ account: "re_invites", body: { from: "Tallaby <invites@invites.example>", tags: [{ name: "invite_id", value: id }, { name: "email_type", value: "merchant_invite" }] } });
    });

    it.each(["INVITE_RESEND_API_KEY", "INVITE_EMAIL_FROM"])("without %s nothing is sent, nothing is counted, and the log says so once", async (name) => {
      const p = await partner();
      const id = await invite(p);
      vi.stubEnv(name, "");
      const from = printed.length;
      await sendInviteEmails();
      await sendInviteEmails();
      expect(tries()).toEqual([]);
      expect(await row(id)).toMatchObject({ state: "queued", emailTries: 0, nextEmailAt: null });
      expect((await listInvites(p, { page: 1, state: null })).rows, "the partner sees nothing of it").toMatchObject([{ id, state: "invited", sentAt: null }]);
      expect(printed.slice(from).length).toBeLessThanOrEqual(1);
      said.push(...printed.slice(from));
      vi.stubEnv(name, SETTINGS[name as keyof typeof SETTINGS]);
      await sendInviteEmails();
      expect(mails()).toHaveLength(1);
    });

    it("says at the start when nobody would hear of a bounce or a complaint", () => {
      const lines = (settings: Partial<typeof SETTINGS>) => {
        for (const [name, value] of Object.entries({ ...SETTINGS, ...settings })) vi.stubEnv(name, value);
        const from = printed.length;
        checkInviteSettings();
        return printed.slice(from).map(String);
      };
      expect(lines({ INVITE_RESEND_WEBHOOK_SECRET: "" })).toEqual([expect.stringContaining("INVITE_RESEND_WEBHOOK_SECRET")]);
      for (const fine of [{}, { INVITE_RESEND_WEBHOOK_SECRET: "", INVITE_RESEND_API_KEY: SETTINGS.RESEND_API_KEY }, { INVITE_RESEND_WEBHOOK_SECRET: "", INVITE_RESEND_API_KEY: "" }]) expect(lines(fine)).toEqual([]);
    });
    const said: unknown[][] = [];
    afterAll(() => expect(inspect(said)).toContain("INVITE_RESEND_API_KEY"));
  });

  describe("the reminder", () => {
    /** An invite whose email went out `days` ago. */
    async function sentAgo(sender: Sender, days = 6) {
      const id = await invite(sender);
      await makeInviteToken(id);
      await markInviteSent(id);
      await change(id, { sentAt: daysAgo(days) });
      return id;
    }
    /** The same, with the link that is in it. */
    async function sentWithLink(sender: Sender) {
      const id = await invite(sender);
      const { token } = (await makeInviteToken(id))!;
      await markInviteSent(id);
      await change(id, { sentAt: daysAgo(6) });
      return { id, token };
    }

    it.each(["down", "lost", "refused"])("one that fails to the end (%s) leaves the link of the invite working", async (fail) => {
      const { id, token } = await sentWithLink(await partner());
      box.fail = fail;
      for (let n = 0; n < 15; n++) {
        await waited(id);
        await sendInviteEmails();
        expect(await readInvite(token)).toMatchObject({ state: "open", inviteId: id });
      }
      // "Lost" did arrive the first time, and Resend says so the second.
      expect(tries()).toHaveLength(fail === "lost" ? 2 : 10);
      expect(["sent", "opened"]).toContain((await row(id)).state);
    });

    it("both links work after it, also when the provider gives up on it", async () => {
      const { id, token } = await sentWithLink(await partner());
      await sendInviteEmails();
      const [mail] = await deliveries(id);
      await noteInviteEvent((await inviteOfEvent({ resendEmailId: mail!.resendEmailId }))!, { type: "email.failed" });
      await noteInviteEvent((await inviteOfEvent({ resendEmailId: mail!.resendEmailId }))!, { type: "email.bounced", bounceType: "Transient" });
      expect([(await readInvite(token)).state, await opens(mails()[0])]).toEqual(["open", "open"]);
      // All of them end with the invite.
      await change(id, { state: "registered", registeredAt: daysAgo(0), merchantAccountId: randomUUID() });
      expect([(await readInvite(token)).state, await opens(mails()[0])]).toEqual(["invalid", "invalid"]);
    });

    it("goes out once, five days after a partner's invite, with a new link and the same end date", async () => {
      const [p, e] = [await partner(), await employee()];
      const [due, early, team] = [await sentAgo(p), await sentAgo(p, 4.9), await sentAgo(e)];
      const before = await row(due);
      await Promise.all([sendInviteEmails(), sendInviteEmails()]);
      await sendInviteEmails();
      expect(mails()).toHaveLength(1);
      expect(mails()[0]).toMatchObject({ to: before.email, content: { props: { reminder: true, from: "partner" } } });
      const after = await row(due);
      expect(after).toMatchObject({ state: "sent", sentAt: before.sentAt, expiresAt: before.expiresAt });
      expect(await opens(mails()[0])).toBe("open");
      expect(after.remindedAt).not.toBeNull();
      for (const id of [early, team]) expect((await row(id)).remindedAt).toBeNull();
      expect((await deliveries(due)).map((one) => one.emailType)).toEqual(["merchant_invite_reminder"]);
    });

    it("no reminder after a sign-up, an opt-out or a cancel", async () => {
      const p = await partner();
      const [registered, stopped, cancelled, store, ended, bounced] = [await sentAgo(p), await sentAgo(p), await sentAgo(p), await sentAgo(p), await sentAgo(p), await sentAgo(p)];
      await change(registered, { state: "registered", registeredAt: daysAgo(1), merchantAccountId: randomUUID() });
      await db.insert(merchantInviteOptOuts).values({ emailHash: (await row(stopped)).emailHash! });
      await cancelInvite(p, cancelled);
      await change(ended, { expiresAt: daysAgo(1) });
      await change(bounced, { state: "not_delivered", notDeliveredReason: "bounced", endedAt: daysAgo(1) });
      const seller = randomUUID();
      people.push(seller);
      await db.execute(sql`INSERT INTO auth.users (id, email) VALUES (${seller}, ${(await row(store)).email})`);
      await db.execute(sql`INSERT INTO users (id, email, is_guest) VALUES (${seller}, ${(await row(store)).email}, false) ON CONFLICT DO NOTHING`);
      const slug = `mi-${seller.slice(0, 13)}`;
      await db.execute(sql`INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, support_phone) VALUES (${seller}, ${slug}, ${slug}, ${slug}, ${slug}, ${"a@example.test"}, '01012345678')`);
      await sendInviteEmails();
      expect(mails()).toEqual([]);
      // Not looked at again every minute either.
      expect((await row(stopped)).emailTries).toBeGreaterThan(10);
      expect((await row(stopped)).state).toBe("sent");
    });

    it("waits while the switch is off", async () => {
      const id = await sentAgo(await partner());
      box.off = new Set(["partners_open"]);
      await sendInviteEmails();
      expect(await row(id)).toMatchObject({ emailTries: 0, remindedAt: null });
      box.off = new Set();
      await sendInviteEmails();
      expect(mails()).toHaveLength(1);
    });
  });

  describe("what the provider says later", () => {
    const events: string[] = [];
    afterAll(async () => {
      if (events.length) await db.delete(emailEvents).where(inArray(emailEvents.eventId, events));
    });

    async function tell(type: string, resendEmailId: string, data: object = {}, eventId: string = randomUUID(), secret = "invites") {
      events.push(eventId);
      const answer = await app.request("/api/webhooks/resend", {
        method: "POST",
        headers: { "svix-id": eventId, "svix-timestamp": "1", "svix-signature": secret },
        body: JSON.stringify({ type, data: { email_id: resendEmailId, to: ["shop-secret@example.test"], ...data } }),
      });
      expect(answer.status).toBe(200);
      return answer;
    }
    async function delivered(sender: Sender) {
      const id = await invite(sender);
      await sendInviteEmails();
      return { id, resendId: (await deliveries(id))[0]!.resendEmailId! };
    }
    const optedOut = async (id: string) => (await db.select().from(merchantInviteOptOuts).where(eq(merchantInviteOptOuts.emailHash, (await row(id)).emailHash!))).length === 1;

    it("a bounce for good ends the invite; one that may pass doesn't", async () => {
      const { id, resendId } = await delivered(await partner());
      await tell("email.bounced", resendId, { bounce: { type: "Transient", message: "mailbox full: shop-secret@example.test" } });
      expect((await row(id)).state).toBe("sent");
      await tell("email.bounced", resendId, { bounce: { type: "Permanent", message: "no such user shop-secret@example.test" } });
      expect(await row(id)).toMatchObject({ state: "not_delivered", notDeliveredReason: "bounced" });
      expect(await optedOut(id)).toBe(false);
    });

    it("a complaint also stops every later invite to that address", async () => {
      const { id, resendId } = await delivered(await partner());
      await tell("email.complained", resendId);
      expect(await row(id)).toMatchObject({ state: "not_delivered", notDeliveredReason: "bounced" });
      expect(await optedOut(id)).toBe(true);
    });

    it("never touches a merchant who signed up, but keeps their complaint", async () => {
      const { id, resendId } = await delivered(await partner());
      await change(id, { state: "registered", registeredAt: daysAgo(0), merchantAccountId: randomUUID() });
      await tell("email.bounced", resendId, { bounce: { type: "Permanent" } });
      await tell("email.complained", resendId);
      expect(await row(id)).toMatchObject({ state: "registered", notDeliveredReason: null });
      expect(await optedOut(id)).toBe(true);
    });

    it("an invite the provider gave up ends as failed, a reminder doesn't end the invite", async () => {
      const p = await partner();
      const { id, resendId } = await delivered(p);
      await tell("email.suppressed", resendId);
      expect(await row(id)).toMatchObject({ state: "not_delivered", notDeliveredReason: "failed" });
      expect(await opens(mails()[0])).toBe("invalid");
      const other = await delivered(p);
      await change(other.id, { sentAt: daysAgo(6) });
      await sendInviteEmails();
      const reminder = (await deliveries(other.id)).find((one) => one.emailType === "merchant_invite_reminder")!;
      await tell("email.failed", reminder.resendEmailId!, { failed: { reason: "shop-secret@example.test" } });
      expect((await row(other.id)).state).toBe("sent");
    });

    const stored = (eventId: string) => db.select().from(emailEvents).where(eq(emailEvents.eventId, eventId));

    it("the invites' secret speaks only for invites, the main one for every email", async () => {
      const { id, resendId } = await delivered(await partner());
      const [orderMail, wrong] = [randomUUID(), randomUUID()];
      const [order] = await db.insert(emailDeliveries).values({ emailType: "order_shipped", referenceId: randomUUID(), recipient: "x", resendEmailId: `qa-${orderMail}`, status: "sent", metadata: { inviteId: id } }).returning();
      const status = async () => (await db.select().from(emailDeliveries).where(eq(emailDeliveries.id, order!.id)))[0]!.status;
      await tell("email.bounced", `qa-${orderMail}`, { bounce: { type: "Permanent" } }, orderMail);
      expect(await status()).toBe("sent");
      expect(await stored(orderMail)).toEqual([]);
      await tell("email.bounced", `qa-${orderMail}`, { bounce: { type: "Permanent" } }, wrong, "main");
      expect([await status(), (await stored(wrong)).length]).toEqual(["bounced", 1]);
      expect((await row(id)).state).toBe("sent");
      // Sent through the main account before the invites got their own.
      await tell("email.complained", resendId, {}, randomUUID(), "main");
      expect(await row(id)).toMatchObject({ state: "not_delivered" });
      expect(await optedOut(id)).toBe(true);
      const before = printed.length;
      const answer = await app.request("/api/webhooks/resend", { method: "POST", headers: { "svix-id": "x", "svix-timestamp": "1", "svix-signature": "other" }, body: "{}" });
      expect(answer.status).toBe(401);
      // The stack of that error has an @ in its paths.
      printed.splice(before);
    });

    it("on purpose in the same account: the one webhook speaks for both", async () => {
      vi.stubEnv("INVITE_RESEND_WEBHOOK_SECRET", "");
      const { id, resendId } = await delivered(await partner());
      await tell("email.complained", resendId, {}, randomUUID(), "main");
      expect(await row(id)).toMatchObject({ state: "not_delivered" });
    });

    it("an email whose answer was lost is known by its tag", async () => {
      const [arrived, gone] = [await invite(await partner()), await invite(await partner())];
      box.fail = "lost";
      await sendInviteEmails();
      expect((await deliveries(arrived)).length).toBe(0);
      const tags = (id: string) => ({ tags: { invite_id: id, email_type: "merchant_invite" } });
      await tell("email.delivered", `qa-${randomUUID()}`, tags(arrived));
      await tell("email.bounced", `qa-${randomUUID()}`, { ...tags(gone), bounce: { type: "Permanent" } });
      await tell("email.bounced", `qa-${randomUUID()}`, { tags: { invite_id: "' OR 1", email_type: "merchant_invite" }, bounce: { type: "Permanent" } });
      expect(await row(arrived)).toMatchObject({ state: "sent", emailTries: 0 });
      expect(await row(gone)).toMatchObject({ state: "not_delivered", notDeliveredReason: "bounced" });
      box.fail = null;
      await waited(arrived);
      await sendInviteEmails();
      expect(mails()).toHaveLength(2);
    });

    it("the same event twice, or one of another email, changes nothing", async () => {
      const { id, resendId } = await delivered(await partner());
      const eventId = randomUUID();
      await tell("email.bounced", resendId, { bounce: { type: "Permanent" } }, eventId);
      const first = await row(id);
      await tell("email.bounced", resendId, { bounce: { type: "Permanent" } }, eventId);
      expect((await row(id)).endedAt).toBe(first.endedAt);
      await tell("email.complained", `other-${randomUUID()}`);
      expect(await db.select().from(emailEvents).where(and(eq(emailEvents.resendEmailId, resendId)))).toHaveLength(1);
    });
  });
});
