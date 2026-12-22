import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { WhatsAppEvent } from "../whatsapp/events.lib";
import { ORDER_EMAILS_APP, orderStatusPackCents, orderStatusPackPiastres, WHATSAPP_APP, type OrderMessageApp } from "./order-messages.lib";

/**
 * Customer order messages against a real database (ROADMAP.md F-127): the
 * defaults, customers with messages stopped, and the status pack's charge.
 * Uses throwaway sellers. Runs only when TEST_DATABASE_URL is set; never point
 * it at production. Needs 0202.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("order messages (integration)", { timeout: 120_000 }, () => {
  const sellerId = randomUUID();
  const otherSellerId = randomUUID();
  const storeId = randomUUID();
  const phone = `010${randomInt(10_000_000, 99_999_999)}`;

  const load = async () => ({
    ...(await import("@workspace/db")),
    ...(await import("./order-messages.server")),
    ...(await import("../whatsapp/charge.server")),
    ...(await import("../emails/email-policy.server")),
  });

  const setBalance = async (egp: string) => {
    const { db, sellerWallet, eq } = await load();
    await db.update(sellerWallet).set({ balance: egp, status: "active" }).where(eq(sellerWallet.sellerId, sellerId));
  };
  const balance = async () => {
    const { db, sellerWallet, eq } = await load();
    const [row] = await db.select({ b: sellerWallet.balance }).from(sellerWallet).where(eq(sellerWallet.sellerId, sellerId));
    return Number(row!.b);
  };
  /** Below the billing-live check, so the test doesn't depend on the database's billing state. The packs cost EGP 0.50 (emails) and EGP 4 (WhatsApp) per order. */
  const packOn = async (app: OrderMessageApp) => {
    const { chargeAndInstallApp } = await import("../billing/app-billing.server");
    const result = await chargeAndInstallApp(
      { sellerId, storeId, appKey: app, actorId: sellerId },
      { key: app, pricing: { model: "per_order", usdCents: orderStatusPackCents(app), piastres: orderStatusPackPiastres(app) }, live: true },
    );
    expect(result).toEqual({ success: true });
  };
  const makeOrder = async () => {
    const { db, sql } = await load();
    const id = randomUUID();
    await db.execute(sql`INSERT INTO orders (id, order_number, user_id, store_id, status, subtotal, total_amount) VALUES (${id}, ${`QA-${id}`}, ${sellerId}, ${storeId}, 'confirmed', 0, 0)`);
    return id;
  };
  const makeMessage = async (orderId: string, event: WhatsAppEvent) => {
    const { db, whatsappMessages } = await load();
    const [row] = await db
      .insert(whatsappMessages)
      .values({ sellerId, storeId, orderId, event, dedupeKey: `qa:${randomUUID()}`, toPhone: `2${phone}`, locale: "ar", kind: "template", templateName: `tallaby_${event}`, templateLanguage: "ar", status: "delivered", payload: {} })
      .returning({ id: whatsappMessages.id });
    return row!.id;
  };
  const priceOf = async (messageId: string) => {
    const { db, whatsappMessages, eq } = await load();
    const [row] = await db.select({ cents: whatsappMessages.priceUsdCents }).from(whatsappMessages).where(eq(whatsappMessages.id, messageId));
    return row!.cents;
  };

  beforeAll(async () => {
    const { db, sql, sellerWallet } = await load();
    for (const id of [sellerId, otherSellerId]) {
      const email = `qa-${id.slice(0, 8)}@example.test`;
      await db.execute(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${id}, ${email}, 'authenticated', 'authenticated')`);
      await db.execute(sql`INSERT INTO users (id, email, is_guest) VALUES (${id}, ${email}, false) ON CONFLICT DO NOTHING`);
      await db.execute(sql`INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, status) VALUES (${id}, 'QA', 'QA', ${`qa-${id.slice(0, 8)}`}, ${`qa-${id.slice(0, 8)}`}, ${email}, 'approved')`);
      await db.insert(sellerWallet).values({ sellerId: id, balance: "0", currency: "EGP" }).onConflictDoUpdate({ target: sellerWallet.sellerId, set: { currency: "EGP", balance: "0" } });
    }
    await db.execute(sql`UPDATE users SET phone = ${phone} WHERE id = ${sellerId}`);
    await db.execute(sql`INSERT INTO stores (id, seller_id, name, subdomain, status) VALUES (${storeId}, ${sellerId}, 'QA', ${`qa-msg-${storeId.slice(0, 8)}`}, 'active')`);
  }, 120_000);

  afterAll(async () => {
    const { db, sql } = await load();
    await db.execute(sql`DELETE FROM orders WHERE store_id = ${storeId}`);
    await db.execute(sql`DELETE FROM auth.users WHERE id IN (${sellerId}, ${otherSellerId})`);
  }, 120_000);

  beforeEach(async () => {
    const { db, storeAppInstalls, storeMessageMutes, storeOrderEmailSettings, eq } = await load();
    await db.delete(storeAppInstalls).where(eq(storeAppInstalls.storeId, storeId));
    await db.delete(storeMessageMutes).where(eq(storeMessageMutes.storeId, storeId));
    await db.delete(storeOrderEmailSettings).where(eq(storeOrderEmailSettings.storeId, storeId));
    await setBalance("100.00");
  });

  it("is on with the confirmation and without the pack for a store that never touched it", async () => {
    const { getStoreOrderEmails, decideEmail } = await load();
    expect(await getStoreOrderEmails(sellerId, storeId)).toEqual({ enabled: true, confirmation: true, statuses: false });
    expect(await decideEmail("order_confirmation", storeId, await makeOrder())).toEqual({ action: "send", charge: false });
  });

  it("stops the confirmation when it's turned off or the app is removed, and removing ends the pack", async () => {
    const { decideEmail, getStoreOrderEmails, isStatusPackOn, setOrderEmailConfirmation, setOrderEmailsInstalled } = await load();
    await packOn(ORDER_EMAILS_APP);
    await setOrderEmailConfirmation(sellerId, storeId, false);
    expect(await getStoreOrderEmails(sellerId, storeId)).toEqual({ enabled: true, confirmation: false, statuses: true });
    expect(await decideEmail("order_confirmation", storeId)).toEqual({ action: "skip", reason: "turned_off" });

    await setOrderEmailsInstalled(sellerId, storeId, false);
    expect(await isStatusPackOn(storeId, ORDER_EMAILS_APP)).toBe(false);
    expect(await decideEmail("order_confirmation", storeId)).toEqual({ action: "skip", reason: "turned_off" });

    await setOrderEmailsInstalled(sellerId, storeId, true);
    expect(await getStoreOrderEmails(sellerId, storeId)).toEqual({ enabled: true, confirmation: true, statuses: false });
  });

  it("stops order emails to one customer only, and refuses another seller", async () => {
    const { decideEmail, isOrderCustomerMuted, listMutedCustomers, setCustomerMuted } = await load();
    const orderId = await makeOrder();
    const key = `p:${phone}`;
    await expect(setCustomerMuted(otherSellerId, { storeId, key, muted: true, userId: otherSellerId })).rejects.toThrow();
    expect(await setCustomerMuted(sellerId, { storeId, key: "p:nope", muted: true, userId: sellerId })).toBe(false);
    expect(await isOrderCustomerMuted(orderId)).toBe(false);

    for (let i = 0; i < 2; i++) expect(await setCustomerMuted(sellerId, { storeId, key, muted: true, userId: sellerId })).toBe(true);
    expect(await listMutedCustomers(sellerId, storeId)).toEqual([key]);
    expect(await listMutedCustomers(otherSellerId, storeId)).toEqual([]);
    expect(await isOrderCustomerMuted(orderId)).toBe(true);
    expect(await decideEmail("order_confirmation", storeId, orderId)).toEqual({ action: "skip", reason: "muted" });
    expect(await decideEmail("order_shipped", storeId, orderId)).toEqual({ action: "skip", reason: "muted" });

    await setCustomerMuted(sellerId, { storeId, key, muted: false, userId: sellerId });
    expect(await isOrderCustomerMuted(orderId)).toBe(false);
  });

  it("charges the WhatsApp pack once per order, on its first delivered status message, and never for the confirmation", async () => {
    const { chargeDeliveredWhatsAppStatus } = await load();
    await packOn(WHATSAPP_APP);
    // The email pack is on too: a WhatsApp message must not bill it.
    await packOn(ORDER_EMAILS_APP);
    const orderId = await makeOrder();

    const placed = await makeMessage(orderId, "order_placed");
    await chargeDeliveredWhatsAppStatus(placed);
    expect(await balance()).toBe(100);

    const shipped = await makeMessage(orderId, "order_shipped");
    await Promise.all([chargeDeliveredWhatsAppStatus(shipped), chargeDeliveredWhatsAppStatus(shipped)]);
    const delivered = await makeMessage(orderId, "order_delivered");
    await chargeDeliveredWhatsAppStatus(delivered);
    expect(await balance()).toBe(96);
    // The history column still counts the legacy USD cents of the order's charge.
    expect([await priceOf(placed), await priceOf(shipped), await priceOf(delivered)]).toEqual([0, 5, 0]);

    await chargeDeliveredWhatsAppStatus(await makeMessage(await makeOrder(), "order_cancelled"));
    expect(await balance()).toBe(92);
  });

  it("charges the email pack EGP 0.50 without touching the WhatsApp pack", async () => {
    const { chargeOrderNotification } = await load();
    await packOn(WHATSAPP_APP);
    await packOn(ORDER_EMAILS_APP);
    const orderId = await makeOrder();
    await chargeOrderNotification({ orderId, storeId });
    await chargeOrderNotification({ orderId, storeId });
    expect(await balance()).toBe(99.5);
  });

  it("refuses a status message the wallet can't pay for, starts the grace once, and still allows an order already paid for", async () => {
    const { canPayWhatsAppStatus, chargeDeliveredWhatsAppStatus, db, storeAppInstalls, eq } = await load();
    const paid = { sellerId, storeId, orderId: await makeOrder() };
    expect(await canPayWhatsAppStatus(paid)).toBe(false); // the pack is off
    await packOn(WHATSAPP_APP);
    await setBalance("4.00");
    expect(await canPayWhatsAppStatus(paid)).toBe(true);
    await chargeDeliveredWhatsAppStatus(await makeMessage(paid.orderId, "order_shipped"));
    expect(await balance()).toBe(0);

    const next = { sellerId, storeId, orderId: await makeOrder() };
    expect(await canPayWhatsAppStatus(next)).toBe(false);
    const grace = async () => (await db.select({ g: storeAppInstalls.graceUntil }).from(storeAppInstalls).where(eq(storeAppInstalls.storeId, storeId)))[0]!.g;
    const started = await grace();
    expect(started).not.toBeNull();
    expect(await canPayWhatsAppStatus(next)).toBe(false);
    expect(await grace()).toBe(started);
    expect(await canPayWhatsAppStatus(paid)).toBe(true);

    // After a top-up the next charge ends the grace.
    await setBalance("50.00");
    expect(await canPayWhatsAppStatus(next)).toBe(true);
    await chargeDeliveredWhatsAppStatus(await makeMessage(next.orderId, "order_shipped"));
    expect(await grace()).toBeNull();
    expect(await balance()).toBe(46);
  });
});
