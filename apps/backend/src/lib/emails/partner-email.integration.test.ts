import { randomInt, randomUUID } from "node:crypto";
import { inspect } from "node:util";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db, emailDeliveries, eq, inArray, partnerCloseCodes, partnerNotifications, partners, sql } from "@workspace/db";
import { closePartner, createCloseCode, ringPartner, type PartnerBell } from "@workspace/lib/partners/server";

// Only the provider is faked: the claims are the real ones.
type Mail = { to: string; subject: string; idempotencyKey: string; content: { props: Record<string, unknown> } };
const box = vi.hoisted(() => ({ mails: [] as unknown[], tries: [] as string[], failFor: null as string | null, onSend: null as null | (() => Promise<void>) }));
vi.mock("../resend", () => ({
  sendEmail: async (mail: Mail) => {
    box.tries.push(mail.to);
    await box.onSend?.();
    if (mail.to === box.failFor) throw new Error("mail service down");
    box.mails.push(mail);
    return { id: `qa-${randomUUID()}` };
  },
}));

import { app } from "../../api/hono-app";
import { sendPartnerCloseCode, sendPartnerEmails } from "./partner-email";

describe.skipIf(!process.env.TEST_DATABASE_URL)("partner emails (database)", { timeout: 60_000 }, () => {
  const SECRET = "test-secret";
  const address = (id: string) => `qa-${id}@example.test`;
  const mailsTo = (id: string) => (box.mails as Mail[]).filter((mail) => mail.to === address(id));
  const triesTo = (id: string) => box.tries.filter((to) => to === address(id)).length;
  const rows = (id: string) => db.select().from(partnerNotifications).where(eq(partnerNotifications.partnerId, id));
  let errors: ReturnType<typeof vi.spyOn>;
  const people: string[] = [];

  async function makePartner(set: Partial<typeof partners.$inferInsert> = {}) {
    const id = randomUUID();
    people.push(id);
    await db.execute(sql`INSERT INTO auth.users (id, email) VALUES (${id}, ${address(id)})`);
    const referralCode = Array.from({ length: 7 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)]).join("");
    await db.insert(partners).values({ id, name: "QA partner", referralCode, termsAcceptedAt: new Date().toISOString(), ...set });
    return id;
  }
  const ring = (partnerId: string, type: PartnerBell, data: Record<string, unknown> = {}) =>
    db.transaction((tx) => ringPartner(tx, { partnerId, type, data, dedupeKey: `${type}:${randomUUID()}` }));
  /** As if the last try, and the claim it may have left, were `minutes` ago. */
  const age = async (id: string, minutes: number) => {
    await db.update(partnerNotifications).set({ emailedAt: sql`now() - make_interval(mins => ${minutes}::int)` }).where(eq(partnerNotifications.partnerId, id));
    const ids = (await rows(id)).map((row) => row.id);
    await db.update(emailDeliveries).set({ updatedAt: sql`now() - make_interval(mins => ${minutes}::int)` as unknown as string }).where(inArray(emailDeliveries.referenceId, ids));
  };

  beforeEach(() => {
    Object.assign(box, { mails: [], tries: [], failFor: null, onSend: null });
    errors = vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(async () => {
    errors.mockRestore();
    const sent = (box.mails as Mail[]).map((mail) => mail.idempotencyKey.split(":")[1]!);
    if (sent.length) await db.delete(emailDeliveries).where(inArray(emailDeliveries.referenceId, sent));
  });
  afterAll(async () => {
    if (!people.length) return;
    // The partner row outlives the login.
    await db.execute(sql`DELETE FROM auth.users WHERE id IN ${people}`);
    await db.delete(partners).where(inArray(partners.id, people));
  });

  it("one notification gives one email over two passes, under the notification's id", async () => {
    const id = await makePartner({ locale: "en" });
    await ring(id, "merchant_signed_up", { merchantName: "Lotus Store" });
    await sendPartnerEmails();
    await sendPartnerEmails();
    await age(id, 600);
    await sendPartnerEmails();
    const [row] = await rows(id);
    expect(mailsTo(id)).toHaveLength(1);
    const [mail] = mailsTo(id);
    expect(mail!.idempotencyKey).toBe(`partner_merchant_signed_up:${row!.id}`);
    expect(mail!.content.props).toMatchObject({ kind: "merchant_signed_up", locale: "en", merchantName: "Lotus Store" });
    expect(mail!.content.props.url).toMatch(/\/en\/merchants$/);
    expect(mail!.content.props.settingsUrl).toMatch(/\/en\/settings$/);
    expect(row).toMatchObject({ emailAttempts: 0 });
  });

  it("each kind leads to its page, in Arabic with no prefix, and holds only what the email shows", async () => {
    const id = await makePartner({ locale: "ar" });
    const pages: Partial<Record<PartnerBell, string>> = {
      merchant_signed_up: "merchants",
      first_payment: "commissions",
      identity_verified: "payouts",
      identity_rejected: "payouts",
      payout_paid: "payouts",
      payout_rejected: "payouts",
    };
    for (const type of Object.keys(pages) as PartnerBell[]) await ring(id, type, { merchantName: "لوتس", amount: "700.00", reason: "السبب", reference: "TRANSFER-9", payoutId: randomUUID() });
    await ring(id, "commission_earned", { count: 1, amount: "10.00" });
    await sendPartnerEmails();
    expect(mailsTo(id)).toHaveLength(6);
    for (const { content } of mailsTo(id)) {
      const { kind, url } = content.props as { kind: PartnerBell; url: string };
      expect(new URL(url).pathname).toBe(`/${pages[kind]}`);
      expect(JSON.stringify(content.props)).not.toContain("TRANSFER-9");
    }
  });

  it("writes an amount with the digits of the other emails", async () => {
    const [ar, en] = [await makePartner({ locale: "ar" }), await makePartner({ locale: "en" })];
    for (const id of [ar, en]) await ring(id, "payout_paid", { amount: "1250.50" });
    await sendPartnerEmails();
    expect(mailsTo(ar)[0]!.content.props.amount).toBe("1,250.50 جنيه");
    expect(mailsTo(en)[0]!.content.props.amount).toBe("EGP 1,250.50");
  });

  it("two backends at once send it once", async () => {
    const id = await makePartner();
    await ring(id, "payout_paid", { amount: "700.00" });
    await Promise.all([sendPartnerEmails(), sendPartnerEmails(), sendPartnerEmails()]);
    expect(triesTo(id)).toBe(1);
  });

  it("a slow send taken again by a second backend goes once", async () => {
    const id = await makePartner();
    await ring(id, "payout_paid", { amount: "700.00" });
    // The first is still sending when its 15 minutes are over.
    box.onSend = async () => {
      box.onSend = null;
      await db.update(partnerNotifications).set({ emailedAt: sql`now() - interval '16 minutes'` }).where(eq(partnerNotifications.partnerId, id));
      await sendPartnerEmails();
    };
    await sendPartnerEmails();
    expect(triesTo(id)).toBe(1);
    expect(mailsTo(id)).toHaveLength(1);
  });

  it("a failed send is tried again after 15 minutes, three times in all, and never stops the others", async () => {
    const [failing, other] = [await makePartner(), await makePartner()];
    await ring(failing, "payout_paid", { amount: "700.00" });
    await ring(other, "payout_paid", { amount: "700.00" });
    box.failFor = address(failing);
    await sendPartnerEmails();
    expect(mailsTo(other)).toHaveLength(1);
    await sendPartnerEmails();
    expect(triesTo(failing)).toBe(1);
    for (const tries of [2, 3, 3]) {
      await age(failing, 16);
      await sendPartnerEmails();
      expect(triesTo(failing)).toBe(tries);
    }
    expect(inspect(errors.mock.calls, { depth: null })).not.toContain(address(failing));
  });

  it("a worker that stopped after sending leaves nothing to send twice", async () => {
    const id = await makePartner();
    await ring(id, "payout_paid", { amount: "700.00" });
    await sendPartnerEmails();
    // Sent, but the row still says "taken".
    await db.update(partnerNotifications).set({ emailAttempts: 1, emailedAt: sql`now() - interval '16 minutes'` }).where(eq(partnerNotifications.partnerId, id));
    await sendPartnerEmails();
    expect(triesTo(id)).toBe(1);
    expect((await rows(id))[0]).toMatchObject({ emailAttempts: 0 });
  });

  it("a worker that stopped before saving the send tries again under the same provider key", async () => {
    const id = await makePartner();
    await ring(id, "payout_paid", { amount: "700.00" });
    await sendPartnerEmails();
    const [row] = await rows(id);
    await db.update(emailDeliveries).set({ status: "claimed" }).where(eq(emailDeliveries.referenceId, row!.id));
    await db.update(partnerNotifications).set({ emailAttempts: 1 }).where(eq(partnerNotifications.id, row!.id));
    await age(id, 16);
    await sendPartnerEmails();
    // The provider answers the second one with the first, and sends nothing.
    const keys = mailsTo(id).map((mail) => mail.idempotencyKey);
    expect(keys).toEqual([`partner_payout_paid:${row!.id}`, keys[0]]);
  });

  it("mails nobody who hasn't accepted the terms", async () => {
    const id = await makePartner({ termsAcceptedAt: null });
    await ring(id, "payout_paid", { amount: "700.00" });
    const made = await createCloseCode(id, SECRET);
    if (!made || made === "rate_limited") throw new Error("no code");
    await sendPartnerEmails();
    expect(await sendPartnerCloseCode({ codeId: made.id, code: made.code, locale: "ar" })).toEqual({ status: "skipped", reason: "not_found" });
    expect(triesTo(id)).toBe(0);
  });

  describe("the closing code", () => {
    const makeCode = async (id: string) => {
      const made = await createCloseCode(id, SECRET);
      if (!made || made === "rate_limited") throw new Error("no code");
      return { codeId: made.id, code: made.code };
    };

    it("goes to the login's address, once", async () => {
      const id = await makePartner({ locale: "ar" });
      const made = await makeCode(id);
      expect(await sendPartnerCloseCode({ ...made, locale: "en" })).toMatchObject({ status: "sent" });
      expect(await sendPartnerCloseCode({ ...made, locale: "en" })).toEqual({ status: "duplicate" });
      expect(mailsTo(id)).toMatchObject([{ content: { props: { kind: "close_code", locale: "en", code: made.code, minutes: 10 } } }]);
    });

    it("follows the partner's language when the request names none", async () => {
      const id = await makePartner({ locale: "ar" });
      await sendPartnerCloseCode(await makeCode(id));
      expect(mailsTo(id)).toMatchObject([{ content: { props: { locale: "ar" } } }]);
    });

    it("sends nothing for a used, expired or unknown code, or a closed account", async () => {
      const skipped = { status: "skipped", reason: "not_found" };
      const id = await makePartner();
      const [used, expired, last] = [await makeCode(id), await makeCode(id), await makeCode(id)];
      await db.update(partnerCloseCodes).set({ usedAt: sql`now()` }).where(eq(partnerCloseCodes.id, used.codeId));
      await db.update(partnerCloseCodes).set({ expiresAt: sql`now() - interval '1 second'` as unknown as string }).where(eq(partnerCloseCodes.id, expired.codeId));
      expect(await sendPartnerCloseCode(used)).toEqual(skipped);
      expect(await sendPartnerCloseCode(expired)).toEqual(skipped);
      expect(await sendPartnerCloseCode({ codeId: randomUUID(), code: "123456" })).toEqual(skipped);
      expect(await closePartner(id, last.code, SECRET, { lost: 0, open: 0 })).toEqual({ success: true });
      expect(await sendPartnerCloseCode(last)).toEqual(skipped);
      expect(triesTo(id)).toBe(0);
    });

    describe("over HTTP", () => {
      const API_SECRET = "qa-api-secret";
      beforeEach(() => {
        vi.stubEnv("INTERNAL_API_SECRET", API_SECRET);
      });
      afterEach(() => {
        vi.unstubAllEnvs();
      });
      const post = async (body: unknown, secret = API_SECRET) => {
        const response = await app.request("/api/emails/partner-close-code", {
          method: "POST",
          headers: { "content-type": "application/json", "x-internal-api-secret": secret },
          body: typeof body === "string" ? body : JSON.stringify(body),
        });
        return { status: response.status, text: await response.text() };
      };

      it("sends the code, and never answers with it or with the address", async () => {
        const id = await makePartner();
        const made = await makeCode(id);
        const { status, text } = await post({ ...made, locale: "ar" });
        expect(status).toBe(200);
        expect(mailsTo(id)).toHaveLength(1);
        for (const secret of [made.code, address(id)]) expect(text).not.toContain(secret);
      });

      it("refuses a caller without the secret, and a bad request", async () => {
        const id = await makePartner();
        const made = await makeCode(id);
        const refused = await post(made, "wrong");
        expect(refused.status).toBe(401);
        const bad = await Promise.all(["not json", {}, { code: made.code }, { ...made, codeId: "1" }, { ...made, code: "12345" }, { ...made, locale: "x".repeat(11) }].map((body) => post(body)));
        expect(bad.map(({ status }) => status)).toEqual(Array(6).fill(400));
        for (const { text } of [refused, ...bad]) expect(text).not.toContain(made.code);
        expect(triesTo(id)).toBe(0);
      });

      it("answers 404 for a used, expired or unknown code and for a closed account", async () => {
        const id = await makePartner();
        const [used, expired, last] = [await makeCode(id), await makeCode(id), await makeCode(id)];
        await db.update(partnerCloseCodes).set({ usedAt: sql`now()` }).where(eq(partnerCloseCodes.id, used.codeId));
        await db.update(partnerCloseCodes).set({ expiresAt: sql`now() - interval '1 second'` as unknown as string }).where(eq(partnerCloseCodes.id, expired.codeId));
        const answers = [await post(used), await post(expired), await post({ codeId: randomUUID(), code: "123456" })];
        expect(await closePartner(id, last.code, SECRET, { lost: 0, open: 0 })).toEqual({ success: true });
        answers.push(await post(last));
        expect(answers).toEqual(Array(4).fill({ status: 404, text: JSON.stringify({ error: "Code not found" }) }));
        expect(triesTo(id)).toBe(0);
      });

      it("a database failure logs neither the address nor the code", async () => {
        const id = await makePartner();
        const made = await makeCode(id);
        // The claim of this one address fails in Postgres, so the error is Drizzle's own, with its parameters.
        const name = sql.identifier(`qa_refuse_${id.replaceAll("-", "")}`);
        await db.execute(sql`CREATE FUNCTION ${name}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'qa: refused'; END $$`);
        await db.execute(sql`CREATE TRIGGER ${name} BEFORE INSERT ON email_deliveries FOR EACH ROW WHEN (NEW.recipient = ${sql.raw(`'${address(id)}'`)}) EXECUTE FUNCTION ${name}()`);
        try {
          const error = await sendPartnerCloseCode(made).catch((e: unknown) => e);
          expect(String((error as Error).message)).toContain(address(id));

          const { status, text } = await post(made);
          expect(status).toBe(500);
          const log = inspect(errors.mock.calls, { depth: null });
          expect(errors).toHaveBeenCalledExactlyOnceWith("[referrals] partner close code failed", { codeId: made.codeId, error: expect.objectContaining({ message: "qa: refused" }) });
          for (const secret of [made.code, address(id)]) {
            expect(log).not.toContain(secret);
            expect(text).not.toContain(secret);
          }
        } finally {
          await db.execute(sql`DROP TRIGGER ${name} ON email_deliveries`);
          await db.execute(sql`DROP FUNCTION ${name}()`);
        }
      });
    });
  });
});
