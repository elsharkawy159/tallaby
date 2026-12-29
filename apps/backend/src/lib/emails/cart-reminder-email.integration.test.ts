import { randomUUID } from "node:crypto";
import { render } from "@react-email/render";
import type { ReactElement } from "react";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The paid cart reminder email against a real database (ROADMAP.md F-158):
 * the run plans it, sends it once and charges EGP 6 once. Resend is mocked; no
 * request leaves. Runs only when TEST_DATABASE_URL is set. Needs 0221.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

type Mail = { to: string; subject: string; content: ReactElement; fromName?: string; headers?: Record<string, string>; idempotencyKey?: string };
const sendEmail = vi.hoisted(() => vi.fn<(mail: Mail) => Promise<{ id: string }>>());
vi.mock("../resend", async (original) => ({ ...(await original<object>()), sendEmail }));

describe.skipIf(!TEST_DATABASE_URL)("cart reminder email (integration)", { timeout: 60_000 }, () => {
  const sellerId = randomUUID();
  const storeId = randomUUID();
  const users = [sellerId];
  const load = async () => ({
    ...(await import("@workspace/db")),
    run: await import("@workspace/lib/cart-reminders/run"),
    campaigns: await import("@workspace/lib/email-campaigns/server"),
    mail: await import("./cart-reminder-email"),
    routes: (await import("../../routes/cart-reminders")).default,
  });
  const rows = async (query: unknown) => [...((await (await load()).db.execute(query as never)) as unknown as Iterable<Record<string, unknown>>)];
  const user = async (id: string, guest: boolean) => {
    const { sql } = await load();
    await rows(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${id}, ${`cre-${id}@example.test`}, 'authenticated', 'authenticated')`);
    await rows(sql`INSERT INTO users (id, email, is_guest) VALUES (${id}, ${`cre-${id}@example.test`}, ${guest}) ON CONFLICT DO NOTHING`);
  };
  const lead = async (email: string) => {
    const { sql } = await load();
    const id = randomUUID();
    users.push(id);
    await user(id, true);
    const phone = `010${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
    const items = JSON.stringify([{ productId: randomUUID(), title: "Blue Lamp", quantity: 2, price: "50.00", image: "https://cdn.example.test/lamp.jpg" }]);
    const [row] = await rows(sql`
      INSERT INTO store_checkout_leads (store_id, seller_id, user_id, full_name, phone, email, items, subtotal, created_at, updated_at)
      VALUES (${storeId}, ${sellerId}, ${id}, 'Mona', ${phone}, ${email}, ${items}::jsonb, 100, now() - interval '4 hours', now() - interval '4 hours')
      RETURNING id`);
    return String(row!.id);
  };
  const plan = async () => {
    const { run } = await load();
    const result = await run.planCartReminders("email");
    if (result.status !== "done") throw new Error(result.status);
    return result.ids;
  };
  const wallet = async () => Number((await rows((await load()).sql`SELECT balance FROM seller_wallet WHERE seller_id = ${sellerId}`))[0]!.balance);
  const send = async (id: string) => (await rows((await load()).sql`SELECT status, sent_at, unsubscribe_token FROM store_cart_reminder_sends WHERE id = ${id}::uuid`))[0]!;

  beforeAll(async () => {
    const { db, sql, sellerWallet } = await load();
    const name = `cre-${sellerId.slice(0, 8)}`;
    await user(sellerId, false);
    await rows(sql`INSERT INTO sellers (id, business_name, display_name, slug, support_email, status) VALUES (${sellerId}, ${name}, ${name}, ${name}, 'cre@example.test', 'approved')`);
    const set = { balance: "100.00", currency: "EGP", negativeLimit: "0", status: "active" } as const;
    await db.insert(sellerWallet).values({ sellerId, ...set }).onConflictDoUpdate({ target: sellerWallet.sellerId, set });
    await rows(sql`INSERT INTO stores (id, seller_id, name, subdomain, status, site_status, default_locale) VALUES (${storeId}, ${sellerId}, 'Rose Shop', ${`${name}-b`}, 'active', 'published', 'en')`);
    await rows(sql`INSERT INTO platform_switches (key, enabled) VALUES ('cart_reminders_email', true) ON CONFLICT (key) DO UPDATE SET enabled = true`);
    await rows(sql`INSERT INTO store_app_installs (seller_id, store_id, app_key, pricing_model, price_usd_cents, price_piastres, usage_unit, installed_at)
      VALUES (${sellerId}, ${storeId}, 'cart_reminders_email', 'usage', 12, 600, 'message', now() - interval '2 days')`);
  }, 60_000);

  afterAll(async () => {
    vi.useRealTimers();
    const { sql } = await load();
    await rows(sql`DELETE FROM platform_switches WHERE key = 'cart_reminders_email'`);
    await rows(sql`DELETE FROM email_deliveries WHERE metadata ->> 'storeId' = ${storeId}`);
    await rows(sql`DELETE FROM auth.users WHERE id IN (${sql.join(users.map((id) => sql`${id}::uuid`), sql`, `)})`);
  }, 60_000);

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-27T10:00:00Z") });
    sendEmail.mockReset().mockResolvedValue({ id: "re_test" });
    const { sql } = await load();
    await rows(sql`DELETE FROM store_checkout_leads WHERE store_id = ${storeId}`);
    await rows(sql`DELETE FROM store_cart_reminder_sends WHERE store_id = ${storeId}`);
    await rows(sql`UPDATE seller_wallet SET balance = 100 WHERE seller_id = ${sellerId}`);
  });

  it("sends the store's cart once, with a way back and a way out, and charges EGP 6 once", async () => {
    const { mail } = await load();
    await lead("Mona@Example.com");
    const [id] = await plan();
    expect(await Promise.all([mail.sendCartReminderEmail(id!), mail.sendCartReminderEmail(id!)])).toContain("sent");
    expect(await mail.sendCartReminderEmail(id!)).toBe("skipped");
    expect(sendEmail).toHaveBeenCalledTimes(1);
    const sent = sendEmail.mock.calls[0]![0];
    expect(sent).toMatchObject({ to: "mona@example.com", subject: "Your order from Rose Shop isn't finished yet", fromName: "Rose Shop" });
    const html = await render(sent.content);
    expect(html).toContain("Blue Lamp");
    expect(html).toContain("/cart?restore=");
    const row = await send(id!);
    expect(html).toContain(`/api/email/unsubscribe?token=${String(row.unsubscribe_token)}`);
    expect(sent.headers).toMatchObject({ "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });
    expect(row.status).toBe("sent");
    expect(row.sent_at).not.toBeNull();
    expect(await wallet()).toBe(94);
  });

  it("finishes a send whose process stopped before the charge, without a second email", async () => {
    const { mail, campaigns, sql } = await load();
    await lead("back@example.com");
    const [id] = await plan();
    await rows(sql`INSERT INTO email_deliveries (email_type, reference_id, recipient, status, metadata) VALUES ('cart_reminder', ${id}, 'back@example.com', 'sent', ${JSON.stringify({ storeId })}::jsonb)`);
    // Unsubscribing in between changes nothing: that email did go out.
    await campaigns.unsubscribeByEmailToken(String((await send(id!)).unsubscribe_token));
    expect(await mail.sendCartReminderEmail(id!)).toBe("sent");
    expect((await send(id!)).status).toBe("sent");
    expect(sendEmail).not.toHaveBeenCalled();
    expect(await wallet()).toBe(94);
  });

  it("an email that couldn't be paid gives the cart its turn back", async () => {
    const { mail, sql } = await load();
    await lead("later@example.com");
    const [id] = await plan();
    await rows(sql`UPDATE seller_wallet SET balance = 0 WHERE seller_id = ${sellerId}`);
    expect(await mail.sendCartReminderEmail(id!)).toBe("skipped");
    await rows(sql`UPDATE seller_wallet SET balance = 100 WHERE seller_id = ${sellerId}`);
    const [again] = await plan();
    expect(await mail.sendCartReminderEmail(again!)).toBe("sent");
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("tries a failed send again for an hour, then gives up, and charges nothing", async () => {
    const { mail, sql } = await load();
    sendEmail.mockRejectedValue(new Error("Resend is down"));
    await lead("down@example.com");
    const [id] = await plan();
    expect(await mail.sendCartReminderEmail(id!)).toBe("retry");
    expect((await send(id!)).status).toBe("pending");
    await rows(sql`UPDATE store_cart_reminder_sends SET created_at = now() - interval '61 minutes' WHERE id = ${id}::uuid`);
    expect(await mail.sendCartReminderEmail(id!)).toBe("failed");
    expect((await send(id!)).status).toBe("failed");
    expect(await wallet()).toBe(100);
  });

  it("the unsubscribe link stops the email that is waiting and every later one", async () => {
    const { mail, campaigns, sql } = await load();
    await lead("gone@example.com");
    const [id] = await plan();
    expect(await campaigns.unsubscribeByEmailToken(String((await send(id!)).unsubscribe_token))).toEqual({ storeName: "Rose Shop" });
    expect(await mail.sendCartReminderEmail(id!)).toBe("skipped");
    expect((await send(id!)).status).toBe("skipped");
    await rows(sql`DELETE FROM store_cart_reminder_sends WHERE store_id = ${storeId}`);
    expect(await plan()).toEqual([]);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("the run answers counts only", async () => {
    const { routes } = await load();
    await lead("run@example.com");
    const response = await routes.request("/run", { method: "POST" });
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(JSON.parse(body)).toMatchObject({ whatsapp: { status: "switched_off" }, email: { due: 1, planned: 1, failed: 0, emails: { sent: 1, failed: 0 } } });
    expect(body).not.toContain("example.com");
    expect(await wallet()).toBe(94);
  });
});
