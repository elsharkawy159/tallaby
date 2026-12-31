import { randomBytes, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as s from "@workspace/db/schema";
import { createIsolationWorld, type IsolationWorld } from "../stores/isolation.fixtures";
import { SECRETS, paidAnswer, signedNotice } from "./hosted-gateways.fixtures";
import { HOSTED_GATEWAY_PROVIDERS, type HostedGatewayProvider } from "./hosted-gateways.lib";
import { connectStoreGateway, createStoreGatewayCheckout, disconnectStoreGateway, handleStoreGatewayWebhook } from "./store-gateways.server";

/**
 * F-209 on a real database, the gateways faked: connect, pay, and an order
 * marked paid only by the gateway's own answer, once, for the exact amount and
 * its own store. Skipped when TEST_DATABASE_URL is unset.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const PAGE = "https://pay.example/1";

describe.skipIf(!TEST_DATABASE_URL)("hosted gateways (integration)", { timeout: 30_000 }, () => {
  const client = postgres(TEST_DATABASE_URL ?? "postgres://unused", { prepare: false, max: 4 });
  const db = drizzle(client, { schema: s });
  const env = { key: process.env.INTEGRATIONS_ENCRYPTION_KEY, base: process.env.STORE_PAYMENTS_WEBHOOK_BASE_URL };
  const orderIds: string[] = [];
  let w: IsolationWorld;
  /** What the gateway says when asked about a payment. */
  let status: () => Response;
  let calls: { url: string; method: string; body: string }[] = [];

  const json = (body: unknown, code = 200) => new Response(JSON.stringify(body), { status: code });
  const isStatus = (url: string, body: string) =>
    /sessions\/|getInvoiceData|externalIdentifier|cashier\/status/.test(url) || (url.endsWith("/payment/query") && body.includes("tran_ref"));

  beforeAll(async () => {
    process.env.INTEGRATIONS_ENCRYPTION_KEY ||= randomBytes(32).toString("hex");
    process.env.STORE_PAYMENTS_WEBHOOK_BASE_URL = "https://api.example.test";
    w = await createIsolationWorld(db);
    vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
      const call = { url: String(input), method: init?.method ?? "GET", body: String(init?.body ?? "") };
      calls.push(call);
      if (call.url.endsWith("/webhook-endpoints")) return json({ id: "we_1", secret: SECRETS.xpay.webhookSecret }, 201);
      if (isStatus(call.url, call.body) && !call.body.includes("keycheck")) return status();
      return json({ status: "success", code: "00000", url: PAGE, redirect_url: PAGE, data: { url: PAGE, cashierUrl: PAGE }, Data: { PaymentURL: PAGE } });
    });
  }, 60_000);

  afterAll(async () => {
    vi.unstubAllGlobals();
    for (const id of orderIds) {
      await db.delete(s.payments).where(eq(s.payments.orderId, id));
      await db.delete(s.orders).where(eq(s.orders.id, id));
    }
    await w?.cleanup();
    await client.end();
    process.env.INTEGRATIONS_ENCRYPTION_KEY = env.key;
    process.env.STORE_PAYMENTS_WEBHOOK_BASE_URL = env.base;
  });

  async function newOrder(provider: HostedGatewayProvider, integrationId: string, storeId = w.a.a1, sellerId = w.a.sellerId) {
    const id = randomUUID();
    await db.insert(s.orders).values({
      id,
      orderNumber: `HG-${id.slice(0, 12)}`,
      userId: sellerId,
      storeId,
      subtotal: "300.00",
      totalAmount: "300.00",
      currency: "EGP",
      paymentMethod: "online_payment",
      paymentStatus: "pending",
      status: "payment_processing",
      metadata: { paymentGateway: { provider, integrationId } },
    } as typeof s.orders.$inferInsert);
    orderIds.push(id);
    return id;
  }
  const order = async (id: string) => (await db.select().from(s.orders).where(eq(s.orders.id, id)))[0]!;
  const paymentsOf = (id: string) => db.select().from(s.payments).where(eq(s.payments.orderId, id));
  const send = (integrationId: string, provider: HostedGatewayProvider, reference: string) => {
    const { id: _id, ...req } = signedNotice(provider, reference);
    return handleStoreGatewayWebhook(integrationId, req);
  };

  it.each(HOSTED_GATEWAY_PROVIDERS)("%s: connects, takes a payment and marks its order paid once", async (provider) => {
    const input = { ...SECRETS[provider], mode: "test" };
    // Another seller can't connect it to this store.
    expect(await connectStoreGateway(w.b.sellerId, w.b.sellerId, w.a.a1, provider, input)).toMatchObject({ success: false, error: "not_found" });

    const connected = await connectStoreGateway(w.a.sellerId, w.a.sellerId, w.a.a1, provider, input);
    expect(connected).toMatchObject({ success: true, data: { connected: { provider, status: "connected" } } });
    const [row] = await db.select().from(s.storeIntegrations).where(and(eq(s.storeIntegrations.storeId, w.a.a1), eq(s.storeIntegrations.provider, provider)));
    for (const [name, value] of Object.entries(SECRETS[provider])) {
      if (["region", "webhookId"].includes(name)) continue;
      expect(row!.credentialsEncrypted).not.toContain(value);
      expect(JSON.stringify(row!.config)).not.toContain(value);
    }
    const hook = `https://api.example.test/api/webhooks/store-payments/${row!.id}`;
    if (provider === "xpay") expect(calls.find((c) => c.url.endsWith("/webhook-endpoints"))!.body).toContain(hook);

    // One gateway per store.
    const other = HOSTED_GATEWAY_PROVIDERS.find((p) => p !== provider)!;
    expect(await connectStoreGateway(w.a.sellerId, w.a.sellerId, w.a.a1, other, { ...SECRETS[other], mode: "test" })).toMatchObject({ error: "other_gateway_connected" });

    // Checkout: the exact total, and only for the order's own shopper.
    const id = await newOrder(provider, row!.id);
    const checkout = { orderId: id, siteUrl: "https://shop.example", locale: "ar" };
    expect(await createStoreGatewayCheckout({ ...checkout, userId: w.b.sellerId })).toMatchObject({ success: false });
    calls = [];
    expect(await createStoreGatewayCheckout({ ...checkout, userId: w.a.sellerId })).toEqual({ success: true, data: { checkoutUrl: PAGE } });
    const sent = calls[0]!.body;
    const reference = new RegExp(`${id}_[\\w-]+`).exec(sent)![0];
    if (provider !== "xpay") expect(sent).toContain(hook);
    expect(sent).toContain(`https://shop.example/api/store-payments/return/${id}`);

    // Forged, unreachable and unpaid change nothing.
    const { id: _id, ...real } = signedNotice(provider, reference);
    const forgedBody = JSON.parse(real.rawBody!.replace(/SUCCESS|completed|TST1|"77"|77/, "9")) as unknown;
    expect((await handleStoreGatewayWebhook(row!.id, { ...real, body: forgedBody, rawBody: JSON.stringify(forgedBody) })).status).toBe(401);
    status = () => json({}, 503);
    expect((await send(row!.id, provider, reference)).status).toBe(500);
    expect((await order(id)).paymentStatus).toBe("pending");

    // Paid, sent twice at the same time: one payment.
    status = () => json(paidAnswer(reference)[provider]);
    const results = await Promise.all([send(row!.id, provider, reference), send(row!.id, provider, reference)]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    expect(results.filter((r) => r.paidOrderId === id)).toHaveLength(1);
    expect((await order(id)).paymentStatus).toBe("paid");
    expect(await paymentsOf(id)).toMatchObject([{ amount: "300.00", status: "paid", currency: "EGP" }]);

    // The wrong amount never confirms an order.
    const short = await newOrder(provider, row!.id);
    status = () => json({ ...paidAnswer(`${short}_x1`, 29900)[provider], ...(provider === "xpay" && { id: "cs_short" }), ...(provider === "paytabs" && { tran_ref: "TSTSHORT" }) });
    expect(await send(row!.id, provider, `${short}_x1`)).toMatchObject({ status: 200, body: { outcome: "mismatch" } });
    expect((await order(short)).paymentStatus).not.toBe("paid");

    // Another store's order isn't touched, though this store's keys are right.
    const foreign = await newOrder(provider, row!.id, w.b.b1, w.b.sellerId);
    status = () => json(paidAnswer(`${foreign}_x1`)[provider]);
    expect(await send(row!.id, provider, `${foreign}_x1`)).toMatchObject({ body: { outcome: "foreign" } });
    expect((await order(foreign)).paymentStatus).toBe("pending");

    calls = [];
    expect(await disconnectStoreGateway(w.a.sellerId, w.a.sellerId, w.a.a1, provider)).toMatchObject({ success: true });
    expect(calls.map((c) => c.method)).toEqual(provider === "xpay" ? ["DELETE"] : []);
    expect(await send(row!.id, provider, reference)).toMatchObject({ status: 200, body: { outcome: "ignored" } });
  });
});
