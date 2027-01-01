import { createHmac, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { chatAccounts, chatPayments, chatSites, db, emailDeliveries, eq, inArray, users } from "@workspace/db";
import { buildTransactionHmacPayload, type PaymobTransactionObj } from "@workspace/lib/paymob";

const box = vi.hoisted(() => ({ mails: [] as { to: string; subject: string; content: { props: Record<string, unknown> } }[] }));
vi.mock("../lib/resend", () => ({ defaultSender: () => ({ name: "Tallaby", email: "sender@example.test" }), sendEmail: async (mail: never) => (box.mails.push(mail), { id: randomUUID() }) }));

import { sendChatAccountEmails } from "../lib/emails/chat-account-email";
import paymob from "./paymob";

describe.skipIf(!process.env.TEST_DATABASE_URL)("Tallaby Chat through Paymob's webhook (database)", { timeout: 60_000 }, () => {
  const userId = randomUUID();
  const email = `qa-${userId}@example.test`;
  const order = Math.floor(Math.random() * 1e9);
  let accountId = "";
  let paymentId = "";

  beforeAll(async () => {
    vi.stubEnv("PAYMOB_HMAC_SECRET", "test-secret");
    vi.spyOn(console, "error").mockImplementation(() => {});
    await db.insert(users).values({ id: userId, email, fullName: "QA" });
    accountId = (await db.insert(chatAccounts).values({ userId, locale: "en" }).returning({ id: chatAccounts.id }))[0]!.id;
    await db.insert(chatSites).values({ accountId, website: `https://q${order}.com`, host: `q${order}.com`, publicKey: randomUUID() });
    paymentId = (await db.insert(chatPayments).values({ accountId, item: "start", price: "299.00", amount: "299.00", live: false, paymobOrder: String(order) }).returning({ id: chatPayments.id }))[0]!.id;
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    await db.delete(emailDeliveries).where(eq(emailDeliveries.recipient, email));
    await db.delete(chatPayments).where(inArray(chatPayments.id, [paymentId]));
    await db.delete(users).where(eq(users.id, userId));
  });

  const transaction = (more: Partial<PaymobTransactionObj> = {}) =>
    ({ id: order + 1, amount_cents: 29900, created_at: "2027-01-01", currency: "EGP", error_occured: false, has_parent_transaction: false, integration_id: 7, is_3d_secure: true, is_auth: false, is_capture: false, is_refunded: false, is_standalone_payment: true, is_voided: false, order: { id: order, merchant_order_id: `chatpay_${paymentId}` }, owner: 1, pending: false, source_data: { pan: "2346", sub_type: "MasterCard", type: "card" }, success: true, is_live: false, ...more }) as PaymobTransactionObj;
  const send = async (obj: PaymobTransactionObj, secret = "test-secret") => {
    const hmac = createHmac("sha512", secret).update(buildTransactionHmacPayload(obj)).digest("hex");
    const response = await paymob.request(`/webhook?hmac=${hmac}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "TRANSACTION", obj }) });
    return { status: response.status, ...((await response.json()) as object) };
  };
  const account = async () => (await db.select().from(chatAccounts).where(eq(chatAccounts.id, accountId)))[0]!;

  it("starts the plan only for a signed payment of this page", async () => {
    expect(await send(transaction(), "another secret")).toMatchObject({ status: 400 });
    expect(await send(transaction({ order: { id: order + 5, merchant_order_id: `chatpay_${paymentId}` } }))).toMatchObject({ status: 200, outcome: "ignored" });
    expect((await account()).plan).toBeNull();
    expect(await send(transaction())).toMatchObject({ status: 200, outcome: "paid" });
    expect(await send(transaction())).toMatchObject({ status: 200, outcome: "duplicate" });
    expect((await account()).plan).toBe("start");
  });

  it("leaves every other reference to its own branch", async () => {
    expect(await send(transaction({ order: { id: 1, merchant_order_id: `stopup_${randomUUID()}` } }))).toMatchObject({ status: 200, outcome: "ignored" });
    expect(await send(transaction({ order: { id: 1, merchant_order_id: randomUUID() } }))).toMatchObject({ status: 404, error: "Order not found" });
  });

  it("sends each email once, in the account's language", async () => {
    const mine = () => box.mails.filter(({ to }) => to === email);
    const days = async (count: number) => sendChatAccountEmails(new Date(new Date((await account()).paidUntil!).getTime() - count * 86_400_000));
    for (const left of [6.5, 6.4, 2.5, 0.5, 0.4, -4, -5]) await days(left);
    expect(mine().map(({ subject }) => subject)).toEqual(["Your plan ends soon", "Your plan ends soon", "Your plan ends soon", "The assistant on your website stopped"]);
    expect(mine()[0]!.content.props.url).toMatch(/\/en\/plan$/);
  });
});
