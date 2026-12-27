import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Cart reminders from an open checkout lead to the wallet charge (ROADMAP.md
 * F-158) against a real database. Twilio is mocked; no request leaves. Runs only
 * when TEST_DATABASE_URL is set, on a throwaway database: it switches the two
 * apps and WhatsApp on, and puts them back afterwards. Needs 0221.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const MAIN = "+201000000001";
const REMINDER = "+201000000002";
const ENV: Record<string, string> = {
  TWILIO_ACCOUNT_SID: `AC${"a".repeat(32)}`,
  TWILIO_AUTH_TOKEN: "t".repeat(32),
  TWILIO_WHATSAPP_FROM: MAIN,
  TWILIO_WHATSAPP_REMINDER_FROM: REMINDER,
  TWILIO_MESSAGING_SERVICE_SID: `MG${"b".repeat(32)}`,
  TWILIO_WEBHOOK_BASE_URL: "https://backend.example.com",
  WHATSAPP_PAYLOAD_SECRET: "p".repeat(40),
};
const TEMPLATE = "tallaby_cart_reminder";
const PRICE = 6;
const NOON = "2026-12-27T10:00:00.000Z";

describe.skipIf(!TEST_DATABASE_URL)("cart reminders (integration)", { timeout: 60_000 }, () => {
  const sellerId = randomUUID();
  const otherSellerId = randomUUID();
  const users: string[] = [sellerId, otherSellerId];
  const savedEnv: Record<string, string | undefined> = {};
  let storeId = "";
  let otherStoreId = "";
  let sent: URLSearchParams[] = [];
  let sid = 0;
  let spentBefore = 0;

  const load = async () => ({
    ...(await import("@workspace/db")),
    lib: await import("./cart-reminders.lib"),
    run: await import("./cart-reminders-run.server"),
    send: await import("./cart-reminders-send.server"),
    server: await import("./cart-reminders.server"),
    link: await import("./cart-link.server"),
    wa: await import("../whatsapp/server"),
  });
  const rows = async (query: unknown) => {
    const { db } = await load();
    return [...((await db.execute(query as never)) as unknown as Iterable<Record<string, unknown>>)];
  };

  async function user(id: string, guest: boolean) {
    const { sql } = await load();
    const email = `cr-${id.slice(0, 8)}@example.test`;
    await rows(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${id}, ${email}, 'authenticated', 'authenticated')`);
    await rows(sql`INSERT INTO users (id, email, is_guest) VALUES (${id}, ${email}, ${guest}) ON CONFLICT DO NOTHING`);
    return email;
  }

  async function seller(id: string) {
    const { db, sql, sellerWallet } = await load();
    const email = await user(id, false);
    await rows(sql`INSERT INTO sellers (id, business_name, display_name, slug, support_email, status)
      VALUES (${id}, 'QA cart', 'QA cart', ${`cr-${id.slice(0, 8)}`}, ${email}, 'approved')`);
    await db
      .insert(sellerWallet)
      .values({ sellerId: id, balance: "0", currency: "EGP", negativeLimit: "0" })
      .onConflictDoUpdate({ target: sellerWallet.sellerId, set: { currency: "EGP", balance: "0", negativeLimit: "0", status: "active" } });
    const store = randomUUID();
    await rows(sql`INSERT INTO stores (id, seller_id, name, subdomain, status, site_status, default_locale)
      VALUES (${store}, ${id}, 'Rose Shop', ${`cr-${store.slice(0, 8)}`}, 'active', 'published', 'en')`);
    return store;
  }

  const newPhone = () => `010${randomInt(10_000_000, 99_999_999)}`;

  /** An open lead whose shopper last touched checkout `hoursAgo` hours ago; `cartId` for a second one of the same cart. */
  async function lead(input: { hoursAgo?: number; phone?: string; email?: string | null; cartId?: string; store?: { id: string; sellerId: string } } = {}) {
    const { sql } = await load();
    const customer = randomUUID();
    users.push(customer);
    await user(customer, true);
    const phone = input.phone ?? newPhone();
    const store = input.store ?? { id: storeId, sellerId };
    const [cart] = input.cartId
      ? [{ id: input.cartId }]
      : await rows(sql`INSERT INTO carts (user_id, store_id, status) VALUES (${customer}, ${store.id}, 'active') RETURNING id`);
    const [row] = await rows(sql`
      INSERT INTO store_checkout_leads (store_id, seller_id, user_id, cart_id, full_name, phone, email, items, subtotal, created_at, updated_at)
      VALUES (${store.id}, ${store.sellerId}, ${customer}, ${String(cart!.id)}, 'Mona Ali', ${phone}, ${input.email ?? null},
              ${JSON.stringify([{ productId: randomUUID(), title: "Lamp", quantity: 2, price: "50.00", image: null }])}::jsonb, 100,
              now() - make_interval(mins => ${Math.round((input.hoursAgo ?? 4) * 60)}::int), now() - make_interval(mins => ${Math.round((input.hoursAgo ?? 4) * 60)}::int))
      RETURNING id`);
    return { id: String(row!.id), customer, cartId: String(cart!.id), phone, wa: `20${phone.slice(1)}` };
  }

  const setWallet = async (egp: string) => {
    const { db, sellerWallet, eq } = await load();
    await db.update(sellerWallet).set({ balance: egp }).where(eq(sellerWallet.sellerId, sellerId));
  };
  const wallet = async () => {
    const { db, sellerWallet, eq } = await load();
    const [row] = await db.select({ b: sellerWallet.balance }).from(sellerWallet).where(eq(sellerWallet.sellerId, sellerId));
    return Number(row!.b);
  };
  const setSwitch = async (key: string, on: boolean) => {
    const { sql } = await load();
    await rows(sql`INSERT INTO platform_switches (key, enabled) VALUES (${key}, ${on}) ON CONFLICT (key) DO UPDATE SET enabled = ${on}`);
  };
  /** Installs the channel's app five days ago, so the test's leads came after it. */
  const install = async (channel: "whatsapp" | "email", store = { id: storeId, sellerId }) => {
    const { lib, sql } = await load();
    await rows(sql`
      INSERT INTO store_app_installs (seller_id, store_id, app_key, pricing_model, price_usd_cents, price_piastres, usage_unit, installed_at)
      VALUES (${store.sellerId}, ${store.id}, ${lib.CART_REMINDER_APPS[channel]}, 'usage', 12, 600, 'message', now() - interval '5 days')`);
  };
  const settings = async (channel: "whatsapp" | "email", change: Record<string, unknown>) => {
    const { server, lib } = await load();
    expect(await server.saveCartReminderSettings(sellerId, storeId, channel, { ...lib.DEFAULT_CART_REMINDER_SETTINGS, ...change })).toBe(true);
  };
  const plan = async (channel: "whatsapp" | "email" = "whatsapp") => {
    const { run } = await load();
    const result = await run.planCartReminders(channel, { now: new Date(NOON) });
    if (result.status !== "done") throw new Error(`run: ${result.status}`);
    return result;
  };
  const message = async (id: string) => (await rows((await load()).sql`SELECT * FROM whatsapp_messages WHERE id = ${id}::uuid`))[0]!;
  const sends = async (leadId: string) => rows((await load()).sql`SELECT * FROM store_cart_reminder_sends WHERE lead_id = ${leadId}::uuid ORDER BY attempt`);
  /** What Twilio's webhook reports for a message the dispatcher sent. */
  const status = async (id: string, value: "sent" | "delivered" | "read" | "undelivered", errorCode: number | null = null) => {
    const { wa } = await load();
    const row = await message(id);
    return wa.handleTwilioStatusCallback({ messageSid: String(row.wamid), status: value, errorCode }, null, null);
  };

  beforeAll(async () => {
    for (const key of Object.keys(ENV)) savedEnv[key] = process.env[key];
    Object.assign(process.env, ENV);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string | URL, init?: RequestInit) => {
        sent.push(new URLSearchParams(String(init?.body)));
        sid += 1;
        return new Response(JSON.stringify({ sid: `SM${String(sid).padStart(6, "0")}${randomUUID().replace(/-/g, "").slice(0, 26)}` }), { status: 201 });
      }),
    );
    const { sql } = await load();
    storeId = await seller(sellerId);
    otherStoreId = await seller(otherSellerId);
    await rows(sql`INSERT INTO whatsapp_settings (id, enabled, provider, meta_rate_micros) VALUES (1, true, 'twilio', '{"utility": 3600, "marketing": 64400}'::jsonb)
      ON CONFLICT (id) DO UPDATE SET enabled = true, provider = 'twilio', meta_rate_micros = '{"utility": 3600, "marketing": 64400}'::jsonb`);
    for (const language of ["ar", "en"]) {
      await rows(sql`INSERT INTO whatsapp_templates (provider, name, language, status, content_sid) VALUES ('twilio', ${TEMPLATE}, ${language}, 'approved', ${`HX${"c".repeat(32)}`})
        ON CONFLICT (provider, name, language) DO UPDATE SET status = 'approved', content_sid = excluded.content_sid`);
    }
    await setSwitch("cart_reminders_whatsapp", true);
    await setSwitch("cart_reminders_email", true);
  }, 120_000);

  afterAll(async () => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    const { sql } = await load();
    await rows(sql`DELETE FROM platform_switches WHERE key IN ('cart_reminders_whatsapp', 'cart_reminders_email')`);
    await rows(sql`DELETE FROM whatsapp_templates WHERE name = ${TEMPLATE}`);
    await rows(sql`UPDATE whatsapp_settings SET enabled = false WHERE id = 1`);
    const list = sql.join(users.map((id) => sql`${id}::uuid`), sql`, `);
    await rows(sql`DELETE FROM whatsapp_messages WHERE seller_id IN (${list}) OR event = 'reply'`);
    await rows(sql`DELETE FROM orders WHERE user_id IN (${list})`);
    await rows(sql`DELETE FROM auth.users WHERE id IN (${list})`);
  }, 120_000);

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(NOON) });
    const { sql } = await load();
    sent = [];
    for (const table of ["whatsapp_messages", "store_cart_reminder_sends", "store_checkout_leads", "store_cart_reminder_settings", "store_app_installs"]) {
      await rows(sql`DELETE FROM ${sql.identifier(table)} WHERE seller_id IN (${sellerId}, ${otherSellerId})`);
    }
    // The ledger can't be deleted from, so results are compared with what earlier tests spent.
    const { server } = await load();
    spentBefore = (await server.getCartReminderResults(sellerId, storeId, "whatsapp")).spentPiastres;
    await setWallet("100.00");
  });

  it("reminds once, from the reminder number, and charges EGP 6 when WhatsApp delivers it", async () => {
    const { wa, link } = await load();
    await install("whatsapp");
    const due = await lead({ hoursAgo: 4 });
    await lead({ hoursAgo: 1 }); // not due: the default is 3 hours
    await lead({ hoursAgo: 40 }); // too late

    const first = await plan();
    expect(first).toMatchObject({ due: 1, planned: 1, stores: 1 });
    expect((await plan()).planned).toBe(0);
    const [send] = await sends(due.id);
    expect(send).toMatchObject({ attempt: 1, channel: "whatsapp", recipient: due.wa, locale: "en", message_id: first.ids[0], status: null });

    expect(await wa.dispatchWhatsAppMessages({ ids: first.ids })).toMatchObject({ sent: 1 });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.get("From")).toBe(`whatsapp:${REMINDER}`);
    expect(sent[0]!.get("MessagingServiceSid")).toBeNull();
    expect(sent[0]!.get("To")).toBe(`whatsapp:+${due.wa}`);
    const variables = JSON.parse(sent[0]!.get("ContentVariables")!) as Record<string, string>;
    expect(variables).toMatchObject({ "1": "Mona Ali", "2": "Rose Shop", "3": "Lamp ×2" });
    expect(link.readCartReminderToken(variables["4"])).toBe(send!.id);

    // Nothing is charged until it arrives, and a repeated webhook charges nothing more.
    expect(await wallet()).toBe(100);
    await status(first.ids[0]!, "sent");
    expect(await wallet()).toBe(100);
    await status(first.ids[0]!, "delivered");
    await status(first.ids[0]!, "delivered");
    await status(first.ids[0]!, "read");
    expect(await wallet()).toBe(100 - PRICE);
    expect(await message(first.ids[0]!)).toMatchObject({ status: "read", price_usd_cents: 12, meta_cost_micros: 64400, provider_fee_micros: 5000 });
  });

  it("charges nothing for a message WhatsApp can't deliver, and doesn't count it", async () => {
    const { wa, server } = await load();
    await install("whatsapp");
    await lead();
    const { ids } = await plan();
    await wa.dispatchWhatsAppMessages({ ids });
    await status(ids[0]!, "undelivered", 63049);
    expect((await message(ids[0]!)).status).toBe("failed");
    expect(await wallet()).toBe(100);
    expect(await server.getCartReminderResults(sellerId, storeId, "whatsapp")).toEqual({ today: 0, total: 0, sent: 0, orders: 0, spentPiastres: spentBefore });
  });

  it("repeats at the same interval up to the number chosen, and stops when the shopper orders", async () => {
    const { sql, wa, run, server } = await load();
    await install("whatsapp");
    await settings("whatsapp", { delayHours: 1, maxPerCart: 2 });
    const due = await lead({ hoursAgo: 2 });
    const first = await plan();
    await wa.dispatchWhatsAppMessages({ ids: first.ids });
    await status(first.ids[0]!, "delivered");
    expect((await plan()).planned).toBe(0);
    const later = async () => {
      await rows(sql`UPDATE store_cart_reminder_sends SET created_at = created_at - interval '61 minutes' WHERE lead_id = ${due.id}::uuid`);
      await rows(sql`UPDATE whatsapp_messages SET sent_at = sent_at - interval '61 minutes' WHERE seller_id = ${sellerId}`);
    };
    await later();
    const second = await plan();
    expect(second.planned).toBe(1);
    // The order comes while the second message waits: it never goes out.
    await rows(sql`INSERT INTO orders (user_id, order_number, subtotal, total_amount, store_id, cart_id, status)
      VALUES (${due.customer}, ${`CR-${randomUUID().slice(0, 10)}`}, 100, 100, ${storeId}, ${due.cartId}, 'pending')`);
    expect(await wa.dispatchWhatsAppMessages({ ids: second.ids })).toMatchObject({ skipped: 1, sent: 0 });
    expect((await message(second.ids[0]!)).error_title).toBe("cart_closed");
    await later();
    expect((await plan()).planned).toBe(0);
    expect(await wallet()).toBe(100 - PRICE);

    expect(await run.recordCartReminderOrders()).toBeGreaterThanOrEqual(1);
    // No `today`: the times above were moved back, maybe past midnight.
    expect(await server.getCartReminderResults(sellerId, storeId, "whatsapp")).toMatchObject({ total: 1, sent: 1, orders: 1, spentPiastres: spentBefore + 600 });
  });

  it("keeps to the daily limit, the overall limit and what the wallet can pay", async () => {
    await install("whatsapp");
    for (let i = 0; i < 6; i++) await lead({ hoursAgo: 5 + i });
    await settings("whatsapp", { dailyLimit: 2 });
    expect((await plan()).planned).toBe(2);
    expect((await plan()).planned).toBe(0);
    await settings("whatsapp", { dailyLimit: 20, totalLimit: 3 });
    expect((await plan()).planned).toBe(1);
    expect((await plan()).planned).toBe(0);
    // EGP 25 pays for 4, and 3 are on their way.
    await settings("whatsapp", { dailyLimit: 20 });
    await setWallet("25.00");
    expect((await plan()).planned).toBe(1);
    expect((await plan()).planned).toBe(0);
  });

  it("two runs at once never remind twice or go over the limit", async () => {
    await install("whatsapp");
    for (let i = 0; i < 8; i++) await lead({ hoursAgo: 5 });
    await settings("whatsapp", { dailyLimit: 5 });
    const results = await Promise.all([plan(), plan(), plan()]);
    expect(results.reduce((sum, r) => sum + r.planned, 0)).toBe(5);
    expect(new Set(results.flatMap((r) => r.ids)).size).toBe(5);
  });

  it("reminds the corrected number only, and counts the reminders of the cart, not of the number", async () => {
    const { wa } = await load();
    await install("whatsapp");
    await install("email");
    const wrong = await lead({ hoursAgo: 6, email: "mona@example.com" });
    const { ids } = await plan();
    expect(ids).toHaveLength(1);
    // The shopper corrects the number while the first message waits: it never reaches the wrong person.
    const right = await lead({ hoursAgo: 5, email: "mona@example.com", cartId: wrong.cartId });
    expect(await wa.dispatchWhatsAppMessages({ ids })).toMatchObject({ skipped: 1, sent: 0 });
    expect((await message(ids[0]!)).error_title).toBe("cart_closed");
    const next = await plan();
    expect(next.planned).toBe(1);
    expect((await sends(right.id))[0]).toMatchObject({ message_id: next.ids[0], recipient: right.wa });
    expect(await wa.dispatchWhatsAppMessages({ ids: next.ids })).toMatchObject({ sent: 1 });
    // One reminder per cart, so a third number of the same cart gets none.
    await lead({ hoursAgo: 4, email: "mona@example.com", cartId: wrong.cartId });
    expect((await plan()).planned).toBe(0);
    expect((await plan("email")).planned).toBe(1);
    expect((await plan("email")).planned).toBe(0);
  });

  it("a store that can't pay never holds back the others", async () => {
    const { sql, run, lib } = await load();
    const broke = { id: otherStoreId, sellerId: otherSellerId };
    await install("whatsapp", broke);
    await rows(sql`INSERT INTO store_cart_reminder_settings (store_id, seller_id, channel, daily_limit) VALUES (${broke.id}, ${broke.sellerId}, 'whatsapp', 500)`);
    const customer = randomUUID();
    users.push(customer);
    await user(customer, true);
    // More than one run takes, all waiting longer than the paying store's cart.
    await rows(sql`
      INSERT INTO store_checkout_leads (store_id, seller_id, user_id, full_name, phone, items, subtotal, created_at, updated_at)
      SELECT ${broke.id}, ${broke.sellerId}, ${customer}, 'Waiting', '011' || lpad(n::text, 8, '0'), '[]'::jsonb, 1, now() - interval '10 hours', now() - interval '10 hours'
        FROM generate_series(1, ${lib.CART_REMINDER_RUN_LIMIT + 5}::int) n`);
    await install("whatsapp");
    const due = await lead();
    const result = await run.planCartReminders("whatsapp", { now: new Date(NOON) });
    expect(result).toMatchObject({ status: "done", planned: 1, stores: 1 });
    expect(await sends(due.id)).toHaveLength(1);
  });

  it("the two apps never plan or send on the same last pounds", async () => {
    const { wa, send, sql } = await load();
    await install("whatsapp");
    await install("email");
    await setWallet("6.00");
    const due = await lead({ email: "last@example.com" });
    const { ids } = await plan();
    expect(ids).toHaveLength(1);
    expect((await plan("email")).planned).toBe(0);
    // Planned with money for both, then only one can be paid: the message on its way comes first.
    await setWallet("12.00");
    const [email] = (await plan("email")).ids;
    await wa.dispatchWhatsAppMessages({ ids });
    await setWallet("6.00");
    const ref = { sendId: email!, sellerId, storeId, channel: "email" as const };
    expect(await send.cartReminderSkip(ref)).toBe("insufficient_balance");
    await status(ids[0]!, "delivered");
    expect(await wallet()).toBe(0);
    expect(await rows(sql`SELECT 1 FROM store_cart_reminder_sends WHERE lead_id = ${due.id}::uuid`)).toHaveLength(2);
  });

  it("a reminder held back by the hour or the wallet doesn't use up the cart's turn, and an old one never goes out", async () => {
    const { sql, wa } = await load();
    await install("whatsapp");
    await lead();
    const night = await plan();
    vi.setSystemTime(new Date("2026-12-27T20:00:00Z"));
    expect(await wa.dispatchWhatsAppMessages({ ids: night.ids })).toMatchObject({ skipped: 1 });
    expect((await message(night.ids[0]!)).error_title).toBe("outside_hours");
    vi.setSystemTime(new Date(NOON));
    const morning = await plan();
    expect(morning.planned).toBe(1);
    await setWallet("0.00");
    expect(await wa.dispatchWhatsAppMessages({ ids: morning.ids })).toMatchObject({ skipped: 1 });
    await setWallet("100.00");
    const paid = await plan();
    expect(paid.planned).toBe(1);
    await rows(sql`UPDATE store_cart_reminder_sends SET created_at = now() - interval '25 hours' WHERE message_id = ${paid.ids[0]}::uuid`);
    expect(await wa.dispatchWhatsAppMessages({ ids: paid.ids })).toMatchObject({ skipped: 1, sent: 0 });
    expect((await message(paid.ids[0]!)).error_title).toBe("too_late");
  });

  it("drops emails that waited a day, and one whose address changed", async () => {
    const { sql, run, send } = await load();
    await install("email");
    const due = await lead({ email: "mona@exampel.com" });
    const [id] = (await plan("email")).ids;
    await rows(sql`UPDATE store_checkout_leads SET email = 'mona@example.com' WHERE id = ${due.id}::uuid`);
    expect(await send.cartReminderSkip({ sendId: id!, sellerId, storeId, channel: "email" })).toBe("contact_changed");
    await rows(sql`UPDATE store_cart_reminder_sends SET created_at = now() - interval '25 hours' WHERE id = ${id}::uuid`);
    expect(await run.dropLateCartReminderEmails()).toBeGreaterThanOrEqual(1);
    expect((await sends(due.id))[0]!.status).toBe("failed");
  });

  it("doesn't send when the wallet was spent in the meantime", async () => {
    const { wa } = await load();
    await install("whatsapp");
    await lead();
    await lead();
    const { ids } = await plan();
    expect(ids).toHaveLength(2);
    await setWallet("6.50");
    expect(await wa.dispatchWhatsAppMessages({ ids })).toMatchObject({ sent: 1, skipped: 1 });
    await setWallet("0.00");
    const [install_] = await rows((await load()).sql`SELECT grace_until FROM store_app_installs WHERE store_id = ${storeId}`);
    expect(install_!.grace_until).toBeNull();
    await lead();
    expect((await plan()).planned).toBe(0);
    const [grace] = await rows((await load()).sql`SELECT grace_until FROM store_app_installs WHERE store_id = ${storeId}`);
    expect(grace!.grace_until).not.toBeNull();
  });

  it("never reminds someone who opted out, was stopped or blocked by the seller, or has a foreign number", async () => {
    const { sql } = await load();
    await install("whatsapp");
    const stopped = await lead();
    const everything = await lead();
    const back = await lead();
    const muted = await lead();
    const blocked = await lead();
    await lead({ phone: "+966512345678" });
    await rows(sql`INSERT INTO whatsapp_contacts (phone, marketing_opted_out_at) VALUES (${stopped.wa}, now())`);
    await rows(sql`INSERT INTO whatsapp_contacts (phone, opted_out_at) VALUES (${everything.wa}, now())`);
    await rows(sql`INSERT INTO whatsapp_contacts (phone, opted_out_at, opted_in_at) VALUES (${back.wa}, now() - interval '1 day', now())`);
    await rows(sql`INSERT INTO store_message_mutes (store_id, customer_key) VALUES (${storeId}, ${`p:${muted.phone}`})`);
    await rows(sql`INSERT INTO store_blocked_phones (store_id, phone) VALUES (${storeId}, ${blocked.phone})`);
    await plan();
    expect((await rows(sql`SELECT recipient FROM store_cart_reminder_sends WHERE store_id = ${storeId}`)).map((r) => r.recipient)).toEqual([back.wa]);
  });

  it("STOP on the reminder number stops reminders only, and START brings them back", async () => {
    const { sql, wa } = await load();
    await install("whatsapp");
    const due = await lead();
    const { ids } = await plan();
    const config = wa.getTwilioConfig()!;
    const write = (body: string, to: string) =>
      wa.handleTwilioInbound(
        { MessageSid: `SM${randomUUID().replace(/-/g, "")}`, From: `whatsapp:+${due.wa}`, WaId: due.wa, To: `whatsapp:${to}`, Body: body, MessageType: "text" },
        config,
        {},
      );
    const reply = await write("STOP", REMINDER);
    const [contact] = await rows(sql`SELECT opted_out_at, marketing_opted_out_at FROM whatsapp_contacts WHERE phone = ${due.wa}`);
    expect(contact!.opted_out_at).toBeNull();
    expect(contact!.marketing_opted_out_at).not.toBeNull();
    // The answer goes back from the number they wrote to.
    expect(sent.at(-1)!.get("From")).toBe(`whatsapp:${REMINDER}`);
    expect((await message(reply.replyId!)).status).toBe("sent");
    await rows(sql`UPDATE whatsapp_messages SET sent_at = now() - interval '1 minute' WHERE to_phone = ${due.wa} AND sent_at IS NOT NULL`);
    expect(await wa.dispatchWhatsAppMessages({ ids })).toMatchObject({ skipped: 1 });
    expect((await message(ids[0]!)).error_title).toBe("opted_out");

    expect((await write("START", REMINDER)).replyId).not.toBeNull();
    expect((await write("START", REMINDER)).replyId).toBeNull();
    const [again] = await rows(sql`SELECT marketing_opted_out_at FROM whatsapp_contacts WHERE phone = ${due.wa}`);
    expect(again!.marketing_opted_out_at).toBeNull();
    // STOP on the main number still stops everything.
    await write("STOP", MAIN);
    const [all] = await rows(sql`SELECT opted_out_at, marketing_opted_out_at FROM whatsapp_contacts WHERE phone = ${due.wa}`);
    expect(all!.opted_out_at).not.toBeNull();
    expect(all!.marketing_opted_out_at).toBeNull();
  });

  it("stops at once when the switch, the app or the store goes off, and at night", async () => {
    const { sql, run, wa, send } = await load();
    await install("whatsapp");
    await lead();
    expect(await run.planCartReminders("whatsapp", { now: new Date("2026-12-27T20:00:00Z") })).toEqual({ status: "outside_hours" });
    const { ids } = await plan();
    const [row] = await rows(sql`SELECT id FROM store_cart_reminder_sends WHERE message_id = ${ids[0]}::uuid`);
    const ref = { sendId: String(row!.id), sellerId, storeId, channel: "whatsapp" as const };
    expect(await send.cartReminderSkip(ref)).toBeNull();
    expect(await send.cartReminderSkip(ref, new Date("2026-12-27T20:00:00Z"))).toBe("outside_hours");
    // Another seller's ids never match.
    expect(await send.cartReminderSkip({ ...ref, sellerId: otherSellerId })).toBe("not_found");
    await rows(sql`UPDATE stores SET site_status = 'unpublished' WHERE id = ${storeId}`);
    expect(await send.cartReminderSkip(ref)).toBe("store_offline");
    await rows(sql`UPDATE stores SET site_status = 'published' WHERE id = ${storeId}`);
    await rows(sql`UPDATE store_app_installs SET uninstalled_at = now() WHERE store_id = ${storeId}`);
    expect(await send.cartReminderSkip(ref)).toBe("app_removed");
    expect((await plan()).due).toBe(0);
    await rows(sql`UPDATE store_app_installs SET uninstalled_at = NULL WHERE store_id = ${storeId}`);
    await setSwitch("cart_reminders_whatsapp", false);
    expect(await run.planCartReminders("whatsapp", { now: new Date(NOON) })).toEqual({ status: "switched_off" });
    expect(await wa.dispatchWhatsAppMessages({ ids })).toMatchObject({ skipped: 1, sent: 0 });
    expect((await message(ids[0]!)).error_title).toBe("switched_off");
    await setSwitch("cart_reminders_whatsapp", true);
  });

  it("needs the reminder number, and never falls back to the main one", async () => {
    const { run, wa } = await load();
    await install("whatsapp");
    await lead();
    const { ids } = await plan();
    delete process.env.TWILIO_WHATSAPP_REMINDER_FROM;
    try {
      expect(await run.planCartReminders("whatsapp", { now: new Date(NOON) })).toEqual({ status: "no_reminder_number" });
      expect(await wa.dispatchWhatsAppMessages({ ids })).toMatchObject({ failed: 1, sent: 0 });
      expect(sent).toHaveLength(0);
    } finally {
      process.env.TWILIO_WHATSAPP_REMINDER_FROM = REMINDER;
    }
  });

  it("plans emails apart from WhatsApp, one per address, and skips who unsubscribed", async () => {
    const { sql, run } = await load();
    await install("email");
    // Turned marketing emails off in their account, and now checks out as a guest.
    const account = randomUUID();
    users.push(account);
    const accountEmail = await user(account, false);
    await rows(sql`UPDATE users SET receive_marketing_emails = false WHERE id = ${account}`);
    await lead({ email: accountEmail });
    await lead({ email: "Mona@Example.com" });
    await lead({ email: "mona@example.com" });
    await lead({ email: "gone@example.com" });
    await lead({ email: null });
    await rows(sql`INSERT INTO store_email_unsubscribes (store_id, email) VALUES (${storeId}, 'gone@example.com')`);
    expect((await run.planCartReminders("whatsapp", { now: new Date(NOON) })) as unknown).toMatchObject({ due: 0 });
    const { ids } = await plan("email");
    expect(ids).toHaveLength(1);
    const all = await rows(sql`SELECT * FROM store_cart_reminder_sends WHERE store_id = ${storeId}`);
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ id: ids[0], recipient: "mona@example.com", status: "pending", message_id: null });
    expect(String(all[0]!.unsubscribe_token)).toHaveLength(48);
    expect(await run.listPendingCartReminderEmails()).toContain(ids[0]);
  });

  it("keeps reminders out of the order messages app, and typed emails out of the ad audiences", async () => {
    const { getStoreWhatsAppOverview, listStoreWhatsAppMessages } = await import("../whatsapp/store.server");
    const { loadStoreAudience } = await import("../audiences/audiences.server");
    const { sql, wa } = await load();
    await install("whatsapp");
    const guest = await lead({ email: "typed@example.com" });
    const { ids } = await plan();
    await wa.dispatchWhatsAppMessages({ ids });
    await status(ids[0]!, "delivered");
    expect((await getStoreWhatsAppOverview(sellerId, storeId)).stats).toMatchObject({ sent: 0, delivered: 0, chargedMessages: 0 });
    expect((await listStoreWhatsAppMessages(sellerId, storeId)).total).toBe(0);

    const account = await lead();
    await rows(sql`UPDATE users SET is_guest = false WHERE id = ${account.customer}`);
    await rows(sql`UPDATE store_checkout_leads l SET email = u.email FROM users u WHERE u.id = l.user_id AND l.id = ${account.id}::uuid`);
    const audience = JSON.stringify(await loadStoreAudience(sellerId, storeId, "leads"));
    expect(audience).toContain(`cr-${account.customer.slice(0, 8)}@example.test`);
    expect(audience).toContain(guest.wa.slice(2));
    expect(audience).not.toContain("typed@example.com");
  });

  it("keeps each seller's settings and results to themselves", async () => {
    const { server, lib } = await load();
    await settings("email", { delayHours: 12, totalLimit: 50 });
    expect(await server.getCartReminderSettings(sellerId, storeId, "email")).toEqual({ delayHours: 12, maxPerCart: 1, dailyLimit: 20, totalLimit: 50 });
    expect(await server.getCartReminderSettings(sellerId, storeId, "whatsapp")).toEqual(lib.DEFAULT_CART_REMINDER_SETTINGS);
    await expect(server.getCartReminderSettings(otherSellerId, storeId, "email")).rejects.toThrow();
    await expect(server.getCartReminderResults(otherSellerId, storeId, "email")).rejects.toThrow();
    await expect(server.saveCartReminderSettings(otherSellerId, storeId, "email", lib.DEFAULT_CART_REMINDER_SETTINGS)).rejects.toThrow();
    expect(await server.saveCartReminderSettings(sellerId, storeId, "email", { ...lib.DEFAULT_CART_REMINDER_SETTINGS, delayHours: 5 })).toBe(false);
    expect(await server.saveCartReminderSettings(sellerId, storeId, "email", { ...lib.DEFAULT_CART_REMINDER_SETTINGS, sellerId: otherSellerId })).toBe(false);
  });

  it("brings the cart's products back on that store only, until they order", async () => {
    const { link, sql, db, products, categories } = await load();
    await install("whatsapp");
    const due = await lead();
    await plan();
    const sendId = String((await sends(due.id))[0]!.id);
    expect(await link.loadCartReminderLines(sendId, storeId)).toEqual([]);

    const [category] = await db.select({ id: categories.id }).from(categories).limit(1);
    const [product] = await db.insert(products).values({ sellerId, storeId, categoryId: category!.id, status: "active", quantity: "10", sku: `cr-${sendId.slice(0, 8)}` }).returning({ id: products.id });
    const variantId = randomUUID();
    const line = (extra: { saved?: boolean; inputs?: string | null; variant?: string | null }) =>
      rows(sql`INSERT INTO cart_items (cart_id, product_id, seller_id, price, quantity, saved_for_later, variant, customer_inputs)
        VALUES (${due.cartId}, ${product!.id}, ${sellerId}, 50, 2, ${extra.saved ?? false}, ${extra.variant ?? null}::jsonb, ${extra.inputs ?? null}::jsonb)`);
    await line({ variant: JSON.stringify({ id: variantId, title: "Red" }) });
    await line({ saved: true });
    await line({ inputs: JSON.stringify({ lines: [{ fieldId: "a", type: "text", value: "Mona" }] }) });
    expect(await link.loadCartReminderLines(sendId, storeId)).toEqual([{ productId: product!.id, variantId, quantity: 2 }]);
    expect(await link.loadCartReminderLines(sendId, randomUUID())).toEqual([]);

    await rows(sql`UPDATE store_checkout_leads SET order_id = (SELECT id FROM orders WHERE store_id = ${storeId} LIMIT 1), converted_at = now() WHERE id = ${due.id}::uuid`);
    const [closed] = await rows(sql`SELECT order_id FROM store_checkout_leads WHERE id = ${due.id}::uuid`);
    expect(closed!.order_id).not.toBeNull();
    expect(await link.loadCartReminderLines(sendId, storeId)).toEqual([]);
  });

  it("opens the store's own cart from the button, and nothing else", async () => {
    const { link, sql } = await load();
    const { signOrderAccess } = await import("../orders/order-access");
    await install("whatsapp");
    const due = await lead();
    await plan();
    const [send] = await sends(due.id);
    const token = link.signCartReminderToken(String(send!.id));
    const [store] = await rows(sql`SELECT subdomain FROM stores WHERE id = ${storeId}`);
    expect(await link.resolveCartReminderTarget(token)).toMatch(new RegExp(`${String(store!.subdomain)}.*/cart\\?restore=`));
    expect(await link.resolveCartReminderTarget(`${token}x`)).toBeNull();
    expect(await link.resolveCartReminderTarget(signOrderAccess(String(send!.id)))).toBeNull();
  });
});
