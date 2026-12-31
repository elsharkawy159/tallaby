import { randomUUID } from "node:crypto";
import { inspect } from "node:util";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db, emailDeliveries, eq, inArray, salesInvitations, salesMembers, sql } from "@workspace/db";
import { generateSalesCode } from "@workspace/lib/sales";

// Only the provider, the switch and Supabase's own link maker are faked: the claims are the real ones.
type Mail = { to: string; subject: string; idempotencyKey: string; content: { props: Record<string, unknown> } };
const box = vi.hoisted(() => ({ mails: [] as unknown[], tried: 0, fail: null as null | "lost" | "refused", open: true, links: [] as unknown[], linkError: null as null | { code?: string; message: string } }));
vi.mock("../resend", async (original) => {
  const { EmailNotSent, ...rest } = await original<typeof import("../resend")>();
  return {
    ...rest,
    EmailNotSent,
    // The real rule: a key that was used already counts as sent, and delivers nothing. A lost answer may have been delivered.
    sendEmail: async (mail: Mail) => {
      box.tried++;
      if (box.fail === "refused") throw new EmailNotSent("refused");
      if ((box.mails as Mail[]).some((one) => one.idempotencyKey === mail.idempotencyKey)) return { id: null };
      box.mails.push(mail);
      if (box.fail === "lost") throw new Error("socket hang up");
      return { id: `qa-${randomUUID()}` };
    },
  };
});
vi.mock("@workspace/lib/stores/switches/server", async (original) => ({ ...(await original<object>()), isSwitchOn: async () => box.open }));
vi.mock("@workspace/db/supabase/service", () => ({
  getServiceClient: () => ({
    auth: {
      admin: {
        generateLink: async (input: unknown) => {
          box.links.push(input);
          return box.linkError ? { data: { properties: null }, error: box.linkError } : { data: { properties: { hashed_token: `secret-token-${box.links.length}` } }, error: null };
        },
      },
    },
  }),
}));

import { app } from "../../api/hono-app";
import { sendSalesInvitation } from "./sales-invitation-email";

describe.skipIf(!process.env.TEST_DATABASE_URL)("the invitation of an employee (database)", { timeout: 60_000 }, () => {
  const members: string[] = [];
  const logins: string[] = [];
  const mails = () => box.mails as Mail[];
  let errors: ReturnType<typeof vi.spyOn>;

  async function makeMember(set: Partial<typeof salesMembers.$inferInsert> = {}) {
    const [row] = await db
      .insert(salesMembers)
      .values({ email: `qa-${randomUUID()}@example.test`, name: "Mona Ali", role: "specialist", status: "invited", employmentType: "part_time", hoursPerDay: "4", joinedOn: "2026-01-01", referralCode: generateSalesCode(), ...set })
      .returning();
    members.push(row!.id);
    return row!;
  }
  /** The invitation as Admin saves it before it asks for the email. */
  async function invite(memberId: string, email?: string) {
    const invitationId = randomUUID();
    const [member] = await db.select().from(salesMembers).where(eq(salesMembers.id, memberId));
    const fresh = { invitationId, email: email ?? member!.email, status: "sending", tokenHash: null, expiresAt: null };
    await db.insert(salesInvitations).values({ memberId, ...fresh }).onConflictDoUpdate({ target: salesInvitations.memberId, set: fresh });
    return { memberId, invitationId };
  }
  const links = (mail: Mail | undefined) => String(mail?.content.props.url).split("#")[1];
  async function makeLogin(email: string, confirmed: boolean) {
    const id = randomUUID();
    logins.push(id);
    await db.execute(sql`INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (${id}, ${email}, ${confirmed ? sql`now()` : null})`);
  }

  beforeEach(() => {
    Object.assign(box, { mails: [], tried: 0, fail: null, open: true, links: [], linkError: null });
    errors = vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(async () => {
    errors.mockRestore();
    const sent = mails().map((mail) => mail.idempotencyKey.split(":")[1]!);
    if (sent.length) await db.delete(emailDeliveries).where(inArray(emailDeliveries.referenceId, sent));
  });
  afterAll(async () => {
    if (members.length) await db.delete(salesMembers).where(inArray(salesMembers.id, members));
    if (logins.length) await db.execute(sql`DELETE FROM auth.users WHERE id IN ${logins}`);
  });

  it("an address with no login gets a link that sets a password, once", async () => {
    const { id, email } = await makeMember({ locale: "en" });
    const ids = await invite(id);
    expect(await sendSalesInvitation(ids)).toMatchObject({ status: "sent" });
    await db.update(salesInvitations).set({ status: "sent" }).where(eq(salesInvitations.memberId, id));
    // Asked again under the same id: no second email, and no new link that would end the first.
    expect(await sendSalesInvitation(ids)).toEqual({ status: "duplicate" });
    expect(box.links).toEqual([{ type: "invite", email }]);
    expect(mails()).toHaveLength(1);
    expect(mails()[0]).toMatchObject({ to: email, idempotencyKey: `sales_team_invitation:${ids.invitationId}`, content: { props: { locale: "en", hasLogin: false } } });
    // After the #: browsers never send that part, so no server log holds it.
    expect(mails()[0]!.content.props.url).toMatch(/\/en\/set-password#secret-token-1\.[\w-]{43}$/);
  });

  it("an address that already has a login is asked to sign in, with a token of its own", async () => {
    const { id, email } = await makeMember({ email: `qa-${randomUUID()}@example.test` });
    await makeLogin(email.toUpperCase(), true);
    await sendSalesInvitation(await invite(id));
    expect(box.links).toEqual([]);
    expect(mails()[0]!.content.props).toMatchObject({ locale: "ar", hasLogin: true });
    expect(mails()[0]!.content.props.url).toMatch(/\/invitation#[\w-]{43}$/);
  });

  // Three ways a second try used to end the link that was delivered, or say "sent" when nothing went.
  describe("a second try", () => {
    it("the answer was lost: the same id sends nothing more, and a new one holds the live link", async () => {
      const { id } = await makeMember();
      const first = await invite(id);
      box.fail = "lost";
      await expect(sendSalesInvitation(first)).rejects.toThrow("socket hang up");
      box.fail = null;
      expect(await sendSalesInvitation(first)).toEqual({ status: "duplicate", inProgress: true });
      expect(box.links).toHaveLength(1);
      expect(links(mails().at(-1))).toMatch(/^secret-token-1\./);
      expect(await sendSalesInvitation(await invite(id))).toMatchObject({ status: "sent" });
      expect(mails()).toHaveLength(2);
      expect(links(mails().at(-1))).toMatch(/^secret-token-2\./);
      // The first one, should it be asked for again, can't end the second.
      expect(await sendSalesInvitation(first)).toEqual({ status: "skipped", reason: "replaced" });
      expect(box.links).toHaveLength(2);
    });

    it("the first is still being sent: that is the answer, and no new link is made", async () => {
      const { id } = await makeMember();
      const ids = await invite(id);
      const answers = await Promise.all([sendSalesInvitation(ids), sendSalesInvitation(ids)]);
      expect(answers).toEqual(expect.arrayContaining([expect.objectContaining({ status: "sent" }), { status: "duplicate", inProgress: true }]));
      expect(box.links).toHaveLength(1);
      expect(box.tried).toBe(1);
    });

    it("the address was corrected: the right one gets its email, and the first try sends nothing to the wrong one", async () => {
      const { id, email } = await makeMember();
      const first = await invite(id);
      await db.update(salesMembers).set({ email: `right-${email}` }).where(eq(salesMembers.id, id));
      expect(await sendSalesInvitation(first)).toEqual({ status: "skipped", reason: "replaced" });
      expect(await sendSalesInvitation(await invite(id))).toMatchObject({ status: "sent" });
      expect(mails().map((mail) => mail.to)).toEqual([`right-${email}`]);
    });
  });

  it("a login whose email was never confirmed proves nothing: it gets the link", async () => {
    const { id, email } = await makeMember();
    await makeLogin(email, false);
    await sendSalesInvitation(await invite(id));
    expect(box.links).toHaveLength(1);
    expect(mails()[0]!.content.props.hasLogin).toBe(false);
  });

  it("skips who left, who has signed in, whose login was deleted, and everybody while the switch is off", async () => {
    const userId = randomUUID();
    logins.push(userId);
    await db.execute(sql`INSERT INTO auth.users (id, email) VALUES (${userId}, ${`qa-${userId}@example.test`})`);
    await db.execute(sql`INSERT INTO users (id, email, is_guest) VALUES (${userId}, ${`qa-${userId}@example.test`}, false) ON CONFLICT DO NOTHING`);
    const now = new Date().toISOString();
    const people = [await makeMember({ status: "ended", endedOn: "2026-02-01" }), await makeMember({ status: "active", userId, linkedAt: now }), await makeMember({ status: "active", linkedAt: now })];
    for (const { id } of people) expect(await sendSalesInvitation(await invite(id))).toMatchObject({ status: "skipped" });
    const waiting = await makeMember();
    box.open = false;
    expect(await sendSalesInvitation(await invite(waiting.id))).toMatchObject({ status: "skipped" });
    expect(box.links).toEqual([]);
    expect(mails()).toEqual([]);
  });

  describe("POST /api/emails/sales-invitation", () => {
    const post = (body: unknown, secret = process.env.INTERNAL_API_SECRET) =>
      app.request("/api/emails/sales-invitation", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` }, body: JSON.stringify(body) });
    beforeEach(() => void vi.stubEnv("INTERNAL_API_SECRET", "qa-internal"));
    afterEach(() => void vi.unstubAllEnvs());

    it("needs the internal secret and two ids", async () => {
      expect((await post({ memberId: randomUUID(), invitationId: randomUUID() }, "wrong")).status).toBe(401);
      expect((await post({ memberId: "x", invitationId: randomUUID() })).status).toBe(400);
      expect((await post({ memberId: randomUUID(), invitationId: randomUUID() })).status).toBe(404);
    });

    it("neither answers nor logs the link or the address, also when it fails", async () => {
      const { id, email } = await makeMember();
      const ids = await invite(id);
      const sent = await post(ids);
      expect(sent.status).toBe(200);
      const texts = [await sent.text()];
      // Asked again before Admin has the first answer.
      expect((await post(ids)).status).toBe(409);
      box.fail = "refused";
      const refused = await post(await invite(id));
      expect(refused.status).toBe(424);
      box.fail = "lost";
      const lost = await post(await invite(id));
      expect(lost.status).toBe(500);
      box.linkError = { message: `Database error for ${email}` };
      const noLink = await post(await invite(id));
      expect(noLink.status).toBe(424);
      texts.push(await refused.text(), await lost.text(), await noLink.text(), inspect(errors.mock.calls, { depth: 10, showHidden: true }));
      const tokens = mails().map((mail) => links(mail)!.split(".")[1]!);
      expect(tokens).toHaveLength(2);
      for (const text of texts) {
        expect(text).not.toContain("secret-token");
        expect(text).not.toContain(email);
        for (const token of tokens) expect(text).not.toContain(token);
      }
      const rows = await db.select().from(emailDeliveries).where(eq(emailDeliveries.emailType, "sales_team_invitation"));
      expect(JSON.stringify(rows)).not.toContain("secret-token");
    });
  });
});
