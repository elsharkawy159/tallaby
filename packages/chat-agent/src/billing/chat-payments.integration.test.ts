import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { chatAccounts, chatPayments, db, eq, inArray, users as people } from "@workspace/db";
import type { PaymobTransactionObj } from "@workspace/lib/paymob";
import { createIsolationWorld, type IsolationWorld } from "../../../lib/src/stores/isolation.fixtures";
import { cairoDay, startOfDay } from "../accounts/paid-month.lib";
import { deleteOutsideAccount, ensureOutsideAccount } from "../accounts/chat-account.server";
import { addOutsideSite } from "../sites/outside-site.server";
import { applyChatPayment, checkOpenChatPayments, dueAccountEmails, readChatBilling, readChatPayment, startChatPayment, type ChatPaymentItem } from "./chat-payments.server";

describe.skipIf(!process.env.TEST_DATABASE_URL)("plans and packs paid with Paymob (integration)", () => {
  let world: IsolationWorld;
  let a = "";
  let orders = Math.floor(Math.random() * 1e12);
  let transactions = Math.floor(Math.random() * 1e12);
  const made: string[] = [];
  /** What Paymob was asked for, and what it says about a reference. */
  const asked: { amount: number; special_reference: string; notification_url: string }[] = [];
  const answers = new Map<string, PaymobTransactionObj>();
  const users = () => [world.a.sellerId, world.b.sellerId];

  beforeAll(async () => {
    world = await createIsolationWorld(db as never);
    for (const [name, value] of Object.entries({ PAYMOB_SECRET_KEY: "egy_sk_test_x", PAYMOB_PUBLIC_KEY: "egy_pk_test_x", PAYMOB_WEBHOOK_URL: "https://api.example.test/api/paymob/webhook", PAYMOB_CARD_INTEGRATION_ID: "7", PAYMOB_TOP_UP_INTEGRATION_IDS: "", PAYMOB_API_KEY: "key" })) vi.stubEnv(name, value);
    vi.stubGlobal("fetch", async (url: string, init: { body: string }) => {
      const body = JSON.parse(init.body);
      if (url.endsWith("/v1/intention/")) {
        asked.push(body);
        return Response.json({ id: "pi", client_secret: "cs", intention_order_id: ++orders });
      }
      if (url.endsWith("/api/auth/tokens")) return Response.json({ token: "t" });
      const answer = answers.get(body.merchant_order_id);
      return answer ? Response.json(answer) : new Response("{}", { status: 404 });
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
  }, 60_000);
  afterAll(async () => {
    if (made.length) await db.delete(chatPayments).where(inArray(chatPayments.id, made));
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    await world?.cleanup();
  });
  beforeEach(async () => {
    await db.delete(chatAccounts).where(inArray(chatAccounts.userId, users()));
    a = await ensureOutsideAccount(world.a.sellerId, "en");
    asked.length = 0;
    answers.clear();
  });

  const start = async (item: ChatPaymentItem, now?: Date) => {
    const started = await startChatPayment({ accountId: a, item, returnUrl: "https://chat.example.test/plan", now });
    if (!started.ok) throw new Error(started.error);
    made.push(started.paymentId);
    return started.paymentId;
  };
  const row = async (id: string) => (await db.select().from(chatPayments).where(eq(chatPayments.id, id)))[0]!;
  const event = async (id: string, more: Partial<PaymobTransactionObj> = {}) => {
    const payment = await row(id);
    return { id: ++transactions, amount_cents: Math.round(Number(payment.amount) * 100), currency: "EGP", success: true, pending: false, is_live: false, order: { id: Number(payment.paymobOrder), merchant_order_id: `chatpay_${id}` }, ...more } as PaymobTransactionObj;
  };
  const billing = async (now?: Date) => (await readChatBilling(world.a.sellerId, now))!;
  const until = async () => cairoDay((await billing()).paidUntil!);

  it("asks Paymob for our own price, with the address that is told about it", async () => {
    await start("grow");
    expect(asked).toEqual([expect.objectContaining({ amount: 699_00, currency: "EGP", notification_url: "https://api.example.test/api/paymob/webhook", special_reference: expect.stringMatching(/^chatpay_/), redirection_url: expect.stringContaining("/plan?payment=") })]);
    expect(await billing()).toMatchObject({ plan: null, active: false, payments: [] });
  });

  it("gives one month for the same callback ten times at once", async () => {
    const now = new Date("2027-01-31T10:00:00Z");
    const id = await start("start", now);
    const paid = await event(id);
    const outcomes = await Promise.all(Array.from({ length: 10 }, () => applyChatPayment(id, paid, now)));
    expect(outcomes.filter((outcome) => outcome === "paid")).toHaveLength(1);
    expect(outcomes.filter((outcome) => outcome === "duplicate")).toHaveLength(9);
    expect(await until()).toBe("2027-02-28");
    expect(await readChatPayment(a, id)).toEqual({ state: "paid", item: "start" });
    // Paid once more on the same page: it is not lost from sight.
    expect(await applyChatPayment(id, await event(id), now)).toBe("duplicate");
    expect((await row(id)).problem).toBe("paid_again");
  });

  it("gives nothing for a wrong amount, currency or mode, and shows it in Admin", async () => {
    for (const [wrong, problem] of [[{ amount_cents: 100 }, "wrong_amount"], [{ currency: "USD" }, "wrong_amount"], [{ is_live: true }, "wrong_mode"]] as const) {
      const id = await start("start");
      expect(await applyChatPayment(id, await event(id, wrong))).toBe("mismatch");
      expect(await row(id)).toMatchObject({ problem, paidAt: null });
    }
    expect(await billing()).toMatchObject({ plan: null, credit: 0 });
  });

  it("gives nothing for a signed payment of something else sent with our reference", async () => {
    const id = await start("start");
    expect(await applyChatPayment(id, await event(id, { order: { id: 99, merchant_order_id: `chatpay_${id}` } }))).toBe("ignored");
    // Refunds and voids are children of a payment, and change nothing.
    expect(await applyChatPayment(id, await event(id, { has_parent_transaction: true }))).toBe("ignored");
    expect(await applyChatPayment(randomUUID(), await event(id))).toBe("ignored");
    expect(await billing()).toMatchObject({ plan: null });
  });

  it("counts a payment after a declined one on the same page", async () => {
    const id = await start("start");
    expect(await applyChatPayment(id, await event(id, { success: false }))).toBe("failed");
    expect(await readChatPayment(a, id)).toMatchObject({ state: "failed" });
    expect(await applyChatPayment(id, await event(id, { success: false, pending: true }))).toBe("processing");
    expect(await applyChatPayment(id, await event(id))).toBe("paid");
    expect(await billing()).toMatchObject({ plan: "start", active: true });
  });

  it("loses neither of two plans paid at the same time", async () => {
    const now = new Date("2027-04-01T10:00:00Z");
    for (const pair of [["start", "start"], ["start", "grow"], ["grow", "start"]] as const) {
      await db.update(chatAccounts).set({ plan: null, paidFrom: null, paidUntil: null, credit: "0" }).where(eq(chatAccounts.id, a));
      const ids = [await start(pair[0], now), await start(pair[1], now)];
      await Promise.all(ids.map(async (id) => applyChatPayment(id, await event(id), now)));
      const after = await billing(now);
      if (pair[0] === pair[1]) expect(await until()).toBe("2027-06-01");
      else expect(after).toMatchObject({ plan: "grow", credit: 299_00 });
    }
  });

  it("uses credit for a whole month without a payment page", async () => {
    await db.update(chatAccounts).set({ credit: "300.00" }).where(eq(chatAccounts.id, a));
    expect(await startChatPayment({ accountId: a, item: "start", returnUrl: "https://chat.example.test/plan" })).toMatchObject({ ok: true, checkoutUrl: null });
    expect(asked).toHaveLength(0);
    expect(await billing()).toMatchObject({ plan: "start", active: true, credit: 1_00 });
  });

  it("sells packs only beside a plan, and adds them once", async () => {
    expect(await startChatPayment({ accountId: a, item: "replies_1000", returnUrl: "https://x.test" })).toEqual({ ok: false, error: "no_plan" });
    const plan = await start("start");
    await applyChatPayment(plan, await event(plan));
    expect(await startChatPayment({ accountId: a, item: "replies_1000", returnUrl: "https://x.test" })).toMatchObject({ ok: true });
    const pack = await start("replies_5000");
    const paid = await event(pack);
    await Promise.all([applyChatPayment(pack, paid), applyChatPayment(pack, paid)]);
    expect(await billing()).toMatchObject({ packRepliesLeft: 5_000 });
  });

  it("asks Paymob about a payment whose callback was lost, and closes an old page", async () => {
    const [lost, left] = [await start("start"), await start("grow")];
    const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
    await db.update(chatPayments).set({ createdAt: ago(1) }).where(eq(chatPayments.id, lost));
    await db.update(chatPayments).set({ createdAt: ago(26) }).where(eq(chatPayments.id, left));
    answers.set(`chatpay_${lost}`, await event(lost));
    await checkOpenChatPayments();
    expect(await row(lost)).toMatchObject({ state: "paid" });
    expect(await row(left)).toMatchObject({ state: "expired" });
  });

  it("shows nobody else's payment, and keeps the record of a deleted account", async () => {
    const id = await start("start");
    const b = await ensureOutsideAccount(world.b.sellerId, "ar");
    expect(await readChatPayment(b, id)).toBeNull();
    expect(await readChatPayment(a, "' or 1=1")).toBeNull();
    const paid = await event(id);
    await deleteOutsideAccount(a);
    expect(await applyChatPayment(id, paid)).toBe("paid");
    expect(await row(id)).toMatchObject({ accountId: null, state: "paid", problem: "no_account" });
  });

  it("writes before a plan ends, when the chat stops and before the data goes", async () => {
    await db.update(people).set({ email: `qa-${randomUUID()}@example.test` }).where(eq(people.id, world.a.sellerId));
    await addOutsideSite(a, `q${randomUUID().slice(0, 12)}.com`);
    const end = startOfDay("2027-06-01");
    const due = async (days: number) => (await dueAccountEmails(new Date(end.getTime() + days * 86_400_000))).filter(({ key }) => key.startsWith(a)).map(({ kind, key }) => `${kind} ${key.split(":")[2]}`);
    await db.update(chatAccounts).set({ plan: "start", paidFrom: "2027-05-01", paidUntil: end.toISOString() }).where(eq(chatAccounts.id, a));
    expect(await Promise.all([-8, -6.5, -2.5, -0.5, 1, 3.5, 12, 26, 34].map(due))).toEqual([[], ["plan_ends 7"], ["plan_ends 3"], ["plan_ends 1"], [], ["stopped 1"], [], ["data_deleted 1"], []]);
    await db.update(chatAccounts).set({ plan: null, paidFrom: null, paidUntil: null, trialStartedAt: startOfDay("2027-05-25").toISOString(), trialEndsAt: end.toISOString() }).where(eq(chatAccounts.id, a));
    expect(await Promise.all([-1, 0.5, 23].map(due))).toEqual([[], ["stopped 1"], ["data_deleted 1"]]);
  });
});
