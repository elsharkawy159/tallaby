import { randomUUID } from "node:crypto";
import { inspect } from "node:util";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db, emailDeliveries, eq, inArray, salesMembers, sql } from "@workspace/db";
import { generateSalesCode } from "@workspace/lib/sales";

// Only the provider, the switch and Supabase's own link maker are faked: the claims are the real ones.
type Mail = { to: string; subject: string; idempotencyKey: string; content: { props: Record<string, unknown> } };
const box = vi.hoisted(() => ({ mails: [] as unknown[], fail: false, open: true, links: [] as unknown[], linkError: null as null | { code?: string; message: string } }));
vi.mock("../resend", () => ({
  sendEmail: async (mail: Mail) => {
    if (box.fail) throw new Error("mail service down");
    box.mails.push(mail);
    return { id: `qa-${randomUUID()}` };
  },
}));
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
  async function makeLogin(email: string, confirmed: boolean) {
    const id = randomUUID();
    logins.push(id);
    await db.execute(sql`INSERT INTO auth.users (id, email, email_confirmed_at) VALUES (${id}, ${email}, ${confirmed ? sql`now()` : null})`);
  }

  beforeEach(() => {
    Object.assign(box, { mails: [], fail: false, open: true, links: [], linkError: null });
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
    const invitationId = randomUUID();
    expect(await sendSalesInvitation({ memberId: id, invitationId })).toMatchObject({ status: "sent" });
    // Asked again under the same id: no second email, and no new link that would end the first.
    expect(await sendSalesInvitation({ memberId: id, invitationId })).toMatchObject({ status: "duplicate" });
    expect(box.links).toEqual([{ type: "invite", email }]);
    expect(mails()).toHaveLength(1);
    expect(mails()[0]).toMatchObject({ to: email, idempotencyKey: `sales_team_invitation:${invitationId}`, content: { props: { locale: "en", hasLogin: false } } });
    // After the #: browsers never send that part, so no server log holds it.
    expect(mails()[0]!.content.props.url).toMatch(/\/en\/set-password#secret-token-1$/);
  });

  it("an address that already has a login is only asked to sign in", async () => {
    const { id, email } = await makeMember({ email: `qa-${randomUUID()}@example.test` });
    await makeLogin(email.toUpperCase(), true);
    await sendSalesInvitation({ memberId: id, invitationId: randomUUID() });
    expect(box.links).toEqual([]);
    expect(mails()[0]!.content.props).toMatchObject({ locale: "ar", hasLogin: true });
    expect(mails()[0]!.content.props.url).toMatch(/\/login\?next=%2Fteam$/);
  });

  it("a login whose email was never confirmed proves nothing: it gets the link", async () => {
    const { id, email } = await makeMember();
    await makeLogin(email, false);
    await sendSalesInvitation({ memberId: id, invitationId: randomUUID() });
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
    for (const { id } of people) expect(await sendSalesInvitation({ memberId: id, invitationId: randomUUID() })).toMatchObject({ status: "skipped" });
    const waiting = await makeMember();
    box.open = false;
    expect(await sendSalesInvitation({ memberId: waiting.id, invitationId: randomUUID() })).toMatchObject({ status: "skipped" });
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
      const sent = await post({ memberId: id, invitationId: randomUUID() });
      expect(sent.status).toBe(200);
      const texts = [await sent.text()];
      box.fail = true;
      const failed = await post({ memberId: id, invitationId: randomUUID() });
      expect(failed.status).toBe(500);
      texts.push(await failed.text());
      box.linkError = { message: `Database error for ${email}` };
      const noLink = await post({ memberId: id, invitationId: randomUUID() });
      expect(noLink.status).toBe(500);
      texts.push(await noLink.text(), inspect(errors.mock.calls, { depth: 10, showHidden: true }));
      for (const text of texts) {
        expect(text).not.toContain("secret-token");
        expect(text).not.toContain(email);
      }
      const rows = await db.select().from(emailDeliveries).where(eq(emailDeliveries.emailType, "sales_team_invitation"));
      expect(JSON.stringify(rows)).not.toContain("secret-token");
    });
  });
});
