import { createHash, randomInt, randomUUID } from "node:crypto";
import { inspect } from "node:util";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { and, db, emailDeliveries, emailEvents, eq, inArray, merchantInviteOptOuts, merchantInvites, partners, salesMembers, sql } from "@workspace/db";
import { generateSalesCode } from "@workspace/lib/sales";

// Only the provider and the switches are faked: the claims, the links and the limits are the real ones.
type Mail = { to: string; subject: string; idempotencyKey: string; from?: string; replyTo?: string; headers: Record<string, string>; content: { props: Record<string, unknown> } };
const box = vi.hoisted(() => ({ mails: [] as unknown[], fail: null as null | "lost" | "refused", off: new Set<string>(), onSend: null as null | (() => Promise<void>) }));
vi.mock("../resend", async (original) => {
  const { EmailNotSent, ...rest } = await original<typeof import("../resend")>();
  return {
    ...rest,
    EmailNotSent,
    sendEmail: async (mail: Mail) => {
      if (box.fail === "refused") throw new EmailNotSent("refused");
      box.mails.push(mail);
      await box.onSend?.();
      if (box.fail === "lost") throw new Error("socket hang up");
      return { id: `qa-${randomUUID()}` };
    },
  };
});
vi.mock("@workspace/lib/stores/switches/server", async (original) => ({ ...(await original<object>()), isSwitchOn: async (key: string) => !box.off.has(key) }));
vi.mock("resend", async (original) => ({
  ...(await original<object>()),
  // The signature is Resend's own to check: here every body is genuine.
  Resend: class {
    webhooks = { verify: ({ payload }: { payload: string }) => JSON.parse(payload) };
  },
}));

import { app } from "../../api/hono-app";
import { cancelInvite, createInvite, makeInviteToken, markInviteSent, readInvite, stopInvites } from "@workspace/lib/sales/server";
import { sendInviteEmails } from "./merchant-invites";

type Sender = { kind: "partner" | "employee"; id: string };

describe.skipIf(!process.env.TEST_DATABASE_URL)("emails of merchants' invites (database)", { timeout: 60_000 }, () => {
  const people: string[] = [];
  const members: string[] = [];
  const hashes: string[] = [];
  const printed: unknown[][] = [];
  const mails = () => box.mails as Mail[];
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

  beforeEach(() => {
    Object.assign(box, { mails: [], fail: null, off: new Set(), onSend: null });
    for (const method of ["log", "info", "warn", "error"] as const) vi.spyOn(console, method).mockImplementation((...args) => void printed.push(args));
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    const senders = [...people, ...members];
    const ids = (await db.select({ id: merchantInvites.id }).from(merchantInvites).where(inArray(merchantInvites.senderId, senders))).map(({ id }) => id);
    if (ids.length) {
      await db.delete(emailDeliveries).where(inArray(sql`${emailDeliveries.metadata}->>'inviteId'`, ids));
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
        expect(saved).toMatchObject({ state: "sent", emailTries: 0, nextEmailAt: null, emailRef: null, tokenHash: hash(link(mails().find((mail) => mail.to === saved.email))) });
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
      expect(fromPartner.headers).toEqual({ "List-Unsubscribe": `<https://www.tallaby.com/api/invite/stop/${stopLink(fromPartner)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });
      expect(fromPartner.from).toBeUndefined();
      expect(fromPartner.replyTo).toBeUndefined();
      expect(await readInvite(link(fromPartner))).toMatchObject({ state: "open", from: { kind: "partner", name: "Karim Adel" } });
    });

    it("a failed send is tried again with a new link, and the first link is dead", async () => {
      const id = await invite(await partner());
      box.fail = "lost";
      await sendInviteEmails();
      expect(await row(id)).toMatchObject({ state: "queued", sentAt: null, emailTries: 1 });
      // Not at once: the wait comes first.
      box.fail = null;
      await sendInviteEmails();
      expect(mails()).toHaveLength(1);
      await waited(id);
      await sendInviteEmails();
      expect(mails()).toHaveLength(2);
      expect(mails()[0]!.idempotencyKey).not.toBe(mails()[1]!.idempotencyKey);
      expect(await readInvite(link(mails()[0]))).toEqual({ state: "invalid" });
      expect(await readInvite(link(mails()[1]))).toMatchObject({ state: "open", inviteId: id });
      // The way out works from both.
      expect(await stopInvites(stopLink(mails()[0]))).toBe(true);
      expect(await stopInvites(stopLink(mails()[1]))).toBe(true);
    });

    it("the answer was lost but the email arrived: opening its link counts it as sent, and nothing goes out again", async () => {
      const id = await invite(await partner());
      box.fail = "lost";
      await sendInviteEmails();
      box.fail = null;
      expect(await readInvite(link(mails()[0]))).toMatchObject({ state: "open" });
      await waited(id);
      await sendInviteEmails();
      expect(mails()).toHaveLength(1);
      expect(await row(id)).toMatchObject({ state: "opened", emailTries: 0 });
    });

    it("a refused send leaves no link behind, and after the last try the invite ends", async () => {
      const id = await invite(await partner());
      box.fail = "refused";
      for (let tries = 1; tries <= 5; tries++) {
        expect((await row(id)).state).toBe("queued");
        await waited(id);
        await sendInviteEmails();
        expect(await row(id)).toMatchObject({ tokenHash: null, emailTries: tries });
      }
      expect(await row(id)).toMatchObject({ state: "not_delivered", notDeliveredReason: "failed", sentAt: null });
      box.fail = null;
      await waited(id);
      await sendInviteEmails();
      expect(mails()).toEqual([]);
    });

    it("no answer to the last try either: it ends instead of waiting for ever", async () => {
      const id = await invite(await partner());
      box.fail = "lost";
      for (let tries = 1; tries <= 5; tries++) {
        await waited(id);
        await sendInviteEmails();
      }
      expect(await row(id)).toMatchObject({ state: "queued", emailTries: 5 });
      await waited(id);
      await sendInviteEmails();
      expect(mails()).toHaveLength(5);
      expect(await row(id)).toMatchObject({ state: "not_delivered", notDeliveredReason: "failed", tokenHash: null });
    });

    it("the process died after the provider took it: only what was missing is saved", async () => {
      const id = await invite(await partner());
      await sendInviteEmails();
      const [delivery] = await deliveries(id);
      await change(id, { state: "queued", sentAt: null, emailTries: 1, emailRef: delivery!.referenceId, nextEmailAt: daysAgo(0.01) });
      await sendInviteEmails();
      expect(mails()).toHaveLength(1);
      expect(await row(id)).toMatchObject({ state: "sent", emailTries: 0, tokenHash: hash(link(mails()[0])) });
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
      for (const secret of ["@", "Hoda", "Karim", link(mails()[0]), stopLink(mails()[0])]) expect(text).not.toContain(secret);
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

  describe("the reminder", () => {
    /** An invite whose email went out `days` ago. */
    async function sentAgo(sender: Sender, days = 6) {
      const id = await invite(sender);
      await makeInviteToken(id);
      await markInviteSent(id);
      await change(id, { sentAt: daysAgo(days) });
      return id;
    }

    it("goes out once, five days after a partner's invite, with a new link and the same end date", async () => {
      const [p, e] = [await partner(), await employee()];
      const [due, early, team] = [await sentAgo(p), await sentAgo(p, 4.9), await sentAgo(e)];
      const before = await row(due);
      await Promise.all([sendInviteEmails(), sendInviteEmails()]);
      await sendInviteEmails();
      expect(mails()).toHaveLength(1);
      expect(mails()[0]).toMatchObject({ to: before.email, content: { props: { reminder: true, from: "partner" } } });
      const after = await row(due);
      expect(after).toMatchObject({ state: "sent", sentAt: before.sentAt, expiresAt: before.expiresAt, tokenHash: hash(link(mails()[0])) });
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
      expect((await row(stopped)).emailTries).toBeGreaterThan(5);
      expect((await row(stopped)).state).toBe("sent");
    });

    it("a refused one leaves the link of the invite working, and never ends the invite", async () => {
      const id = await sentAgo(await partner());
      const { tokenHash } = await row(id);
      box.fail = "refused";
      for (let tries = 1; tries <= 6; tries++) {
        await waited(id);
        await sendInviteEmails();
        expect(await row(id)).toMatchObject({ state: "sent", tokenHash });
      }
      box.fail = null;
      await waited(id);
      await sendInviteEmails();
      expect(mails()).toEqual([]);
      expect((await row(id)).remindedAt).toBeNull();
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
    beforeEach(() => void vi.stubEnv("RESEND_WEBHOOK_SECRET", "qa"));
    afterEach(() => void vi.unstubAllEnvs());
    const events: string[] = [];
    afterAll(async () => {
      if (events.length) await db.delete(emailEvents).where(inArray(emailEvents.eventId, events));
    });

    async function tell(type: string, resendEmailId: string, data: object = {}, eventId: string = randomUUID()) {
      events.push(eventId);
      const answer = await app.request("/api/webhooks/resend", {
        method: "POST",
        headers: { "svix-id": eventId, "svix-timestamp": "1", "svix-signature": "x" },
        body: JSON.stringify({ type, data: { email_id: resendEmailId, to: ["shop-secret@example.test"], ...data } }),
      });
      expect(answer.status).toBe(200);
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
      expect(await row(id)).toMatchObject({ state: "not_delivered", notDeliveredReason: "failed", tokenHash: null });
      const other = await delivered(p);
      await change(other.id, { sentAt: daysAgo(6) });
      await sendInviteEmails();
      const reminder = (await deliveries(other.id)).find((one) => one.emailType === "merchant_invite_reminder")!;
      await tell("email.failed", reminder.resendEmailId!, { failed: { reason: "shop-secret@example.test" } });
      expect((await row(other.id)).state).toBe("sent");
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
