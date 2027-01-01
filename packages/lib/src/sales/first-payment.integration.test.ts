import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { eq, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import * as schema from "@workspace/db/schema";
import { createPartners } from "../../../db/src/testing/auth-users";
import { addCalendarDays, cairoDate } from "../emails/seller-insights.lib";
import { SUPPORT_ACCOUNT_EMAILS } from "../support/support-accounts.lib";
import { cairoMonth } from "./month.lib";
import { salesFixtures } from "./testing";

/** Merchants' first payments and the credit they make (F-202d, 0249). Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
/** When this started, for these tests. */
const SINCE = "2026-01-01T00:00:00Z";
const MIGRATION = readFileSync(path.resolve(__dirname, "../../../db/migrations/0249_first_payments.sql"), "utf8");

const closed = vi.hoisted(() => ({ months: new Set<string>() }));
vi.mock("./closed-months.server", () => ({ closedMonths: async () => closed.months }));

describe.skipIf(!TEST_DATABASE_URL)("first payments (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let f: typeof import("./first-payment.server");
  let o: typeof import("./origin.server");
  let s: typeof import("./settings.server");
  let applyWebhook: typeof import("../store-wallet/top-up.server").applyStoreTopUpWebhook;
  let review: typeof import("../admin/top-ups.server").reviewManualStoreTopUp;
  const { makeLogin, makeAdmin, makeEmployee, loadSignUp, makeMerchant, makePayment, setMinimum, clearMinimums, cleanUp } = salesFixtures(() => d);
  const today = cairoDate(new Date());
  let admin: string;
  let started: string;
  let logged: unknown[][] = [];

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    await loadSignUp();
    f = await import("./first-payment.server");
    o = await import("./origin.server");
    s = await import("./settings.server");
    ({ applyStoreTopUpWebhook: applyWebhook } = await import("../store-wallet/top-up.server"));
    ({ reviewManualStoreTopUp: review } = await import("../admin/top-ups.server"));
    admin = (await makeAdmin("sales.manage")).id;
    started = (await d.db.select().from(d.salesSettings))[0]!.firstPaymentsSince;
    await d.db.update(d.salesSettings).set({ firstPaymentsSince: SINCE });
    vi.spyOn(console, "error").mockImplementation((...args) => void logged.push(args));
  }, 120_000);
  afterEach(async () => {
    closed.months = new Set();
    logged = [];
    vi.unstubAllEnvs();
    await clearMinimums();
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    if (started) await d.db.update(d.salesSettings).set({ firstPaymentsSince: started, firstPaymentMin: "300.00", validationDays: 14 });
    await cleanUp();
  }, 120_000);

  const firstPayment = async (id: string) => (await d.db.select().from(d.merchantFirstPayments).where(eq(d.merchantFirstPayments.merchantAccountId, id)))[0];
  const paying = async (id: string) => (await d.db.select().from(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, id))).filter((row) => row.kind === "paying");
  const record = (id: string) => d.db.transaction((tx) => f.recordFirstPayment(tx, id));
  const balance = async (id: string) => (await d.db.select().from(d.sellerWallet).where(eq(d.sellerWallet.sellerId, id)))[0]?.balance ?? "0.00";
  const commissions = (id: string) => d.db.select().from(d.referralCommissions).where(eq(d.referralCommissions.referredSellerId, id));
  const statusOf = async (id: string) => (await d.db.select().from(d.sellerWalletTopUps).where(eq(d.sellerWalletTopUps.id, id)))[0]!.status;

  async function makePartner() {
    const login = await makeLogin();
    await createPartners(login.id);
    const [row] = await d.db.select().from(d.partners).where(eq(d.partners.id, login.id));
    return { id: login.id, code: row!.referralCode };
  }
  /** A top-up waiting for its payment, and the event that confirms it. */
  async function waiting(sellerId: string, amount = "300.00", metadata?: object) {
    const [row] = await d.db.insert(d.sellerWalletTopUps).values({ sellerId, amount, provider: "kashier", ...(metadata && { metadata }) }).returning();
    return { topUpId: row!.id, status: "SUCCESS", amount, currency: "EGP", transactionId: randomUUID() };
  }
  const pay = async (sellerId: string, amount?: string, metadata?: object) => {
    const event = await waiting(sellerId, amount, metadata);
    expect(await applyWebhook(event)).toBe("credited");
    return event;
  };
  async function transfer(sellerId: string, createdAt?: string) {
    const [row] = await d.db.insert(d.sellerWalletTopUps).values({ sellerId, amount: "350.00", provider: "instapay", createdAt }).returning();
    return row!.id;
  }

  describe("what counts", () => {
    it("the first payment credits the employee who owns the merchant, pending", async () => {
      const employee = await makeEmployee();
      const id = await makeMerchant({ emp: employee.referralCode });
      const { topUpId } = await pay(id);
      const row = await firstPayment(id);
      expect(row).toMatchObject({ amount: "300.00", kind: "top_up", topUpId, rewardable: true, merchantName: expect.any(String) });
      expect(await paying(id)).toEqual([
        expect.objectContaining({ memberId: employee.id, state: "pending", flag: null, month: cairoMonth(new Date()), eventAt: row!.creditedAt, decidedBy: null, note: null }),
      ]);
      expect(logged).toEqual([]);
    });

    it("an old customer's next top-up gives no credit", async () => {
      const employee = await makeEmployee();
      const [big, small] = [await makeMerchant({ emp: employee.referralCode }), await makeMerchant({ emp: employee.referralCode })];
      const first = await makePayment(big, { at: "2025-06-01T10:00:00Z", amount: "500.00" });
      // Before this started they paid less than the threshold: still an old customer.
      await makePayment(small, { at: "2025-06-01T10:00:00Z", amount: "200.00" });
      await pay(big);
      await pay(small);
      expect(await firstPayment(big)).toMatchObject({ topUpId: first, rewardable: false });
      expect(await firstPayment(small)).toMatchObject({ rewardable: false });
      expect([...(await paying(big)), ...(await paying(small))]).toEqual([]);
    });

    it("EGP 300 counts, 299.99 doesn't", async () => {
      const employee = await makeEmployee();
      const id = await makeMerchant({ emp: employee.referralCode });
      await pay(id, "299.99");
      expect(await firstPayment(id)).toBeUndefined();
      const { topUpId } = await pay(id, "300.00");
      expect(await firstPayment(id)).toMatchObject({ topUpId, rewardable: true });
      expect(await paying(id)).toHaveLength(1);
    });

    it("buying Plus at 499 counts as a subscription", async () => {
      const employee = await makeEmployee();
      const id = await makeMerchant({ emp: employee.referralCode });
      const { topUpId } = await pay(id, "499.00", { plan: { plan: "basic", interval: "monthly" } });
      const [topUp] = await d.db.select().from(d.sellerWalletTopUps).where(eq(d.sellerWalletTopUps.id, topUpId));
      expect(topUp!.metadata, "the plan starts as before").toMatchObject({ plan: { result: "started" } });
      expect(await firstPayment(id)).toMatchObject({ kind: "subscription", amount: "499.00" });
      expect(await paying(id)).toHaveLength(1);
    });

    it("a plan paid from a gift doesn't count", async () => {
      const { postStoreWalletEntry } = await import("@workspace/db/wallet");
      const employee = await makeEmployee();
      const id = await makeMerchant({ emp: employee.referralCode });
      await d.db.transaction(async (tx) => {
        const entry = { sellerId: id, currency: "EGP" as const, referenceType: "gift", description: "Gift" };
        await postStoreWalletEntry(tx, { ...entry, type: "adjustment", amount: "499.00", referenceId: randomUUID() });
        await postStoreWalletEntry(tx, { ...entry, type: "adjustment", amount: "-499.00", referenceId: randomUUID() });
        await f.recordFirstPayment(tx, id);
      });
      await f.repairFirstPayments();
      expect(await firstPayment(id)).toBeUndefined();
      expect(await paying(id)).toEqual([]);
    });

    it("Tallaby's own and test accounts don't count, now or in the repair", async () => {
      const employee = await makeEmployee();
      const [own, test] = [await makeMerchant({ emp: employee.referralCode }), await makeMerchant({ emp: employee.referralCode })];
      vi.stubEnv("TOP_UP_TEST_ACCOUNTS", `other@example.test, TRY-${test}@Example.test`);
      await d.db.update(d.users).set({ email: `try-${test}@example.test` }).where(eq(d.users.id, test));
      await d.db.update(d.users).set({ email: SUPPORT_ACCOUNT_EMAILS[0] }).where(eq(d.users.id, own));
      try {
        for (const id of [own, test]) {
          await pay(id);
          await f.repairFirstPayments();
          expect(await firstPayment(id)).toBeUndefined();
          expect(await paying(id)).toEqual([]);
        }
      } finally {
        await d.db.update(d.users).set({ email: `own-${own}@example.test` }).where(eq(d.users.id, own));
      }
    });

    it("a changed threshold never changes a row", async () => {
      const id = await makeMerchant();
      const { topUpId } = await pay(id);
      const before = await firstPayment(id);
      await setMinimum(sql`now()`, "500.00");
      await pay(id, "600.00");
      const next = await makeMerchant();
      await pay(next, "499.99");
      expect(await firstPayment(next)).toBeUndefined();
      expect(await firstPayment(id)).toEqual(before);
      expect(before!.topUpId).toBe(topUpId);
    });
  });

  describe("a payment is judged by the smallest one of its own time, for good", () => {
    it("300 paid while it was 500 never counts, also after it is 300 again; the next 300 does", async () => {
      const save = async (firstPaymentMin: number) => expect(await s.saveSalesSettings(admin, { firstPaymentMin, validationDays: 14 })).toMatchObject({ ok: true });
      const employee = await makeEmployee({ joinedOn: "2026-01-01" });
      const id = await makeMerchant({ emp: employee.referralCode });
      await save(50_000);
      await pay(id);
      await save(30_000);
      await record(id);
      await f.repairFirstPayments();
      expect(await firstPayment(id)).toBeUndefined();
      const { topUpId } = await pay(id);
      expect(await firstPayment(id)).toMatchObject({ topUpId, rewardable: true });
      expect(await paying(id)).toHaveLength(1);
    });

    it("300 that failed to save counts in the repair, though it is 500 by then: same month, same owner", async () => {
      const [before, now] = [await makeEmployee(), await makeEmployee()];
      const id = await makeMerchant({ emp: before.referralCode });
      const first = await makePayment(id, { at: "2026-02-02T10:00:00Z" });
      await makePayment(id, { at: "2026-03-02T10:00:00Z", amount: "600.00" });
      expect(await o.moveMerchant(admin, { merchantAccountId: id, memberId: now.id, credit: { registered: false, paying: false }, reason: "Moved" })).toMatchObject({ ok: true });
      await setMinimum("2026-02-10T10:00:00Z", "500.00");
      await f.repairFirstPayments();
      expect(await firstPayment(id)).toMatchObject({ topUpId: first, amount: "300.00" });
      expect(await paying(id)).toEqual([expect.objectContaining({ month: "2026-02", memberId: before.id })]);
    });

    it("two changes in one day", async () => {
      const [early, late] = [await makeMerchant(), await makeMerchant()];
      await setMinimum("2026-02-02T11:00:00Z", "500.00");
      await setMinimum("2026-02-02T15:00:00Z", "300.00");
      const morning = await makePayment(early, { at: "2026-02-02T10:59:59Z" });
      await makePayment(late, { at: "2026-02-02T11:00:00Z" });
      const evening = await makePayment(late, { at: "2026-02-02T15:00:00Z" });
      await f.repairFirstPayments();
      expect([(await firstPayment(early))?.topUpId, (await firstPayment(late))?.topUpId]).toEqual([morning, evening]);
    });

    it("the migration and the repair save the same rows for everybody who paid before", async () => {
      await setMinimum("2025-06-01T00:00:00Z", "500.00");
      const [reached, small, plan, changed, noEntry] = [await makeMerchant(), await makeMerchant(), await makeMerchant(), await makeMerchant(), await makeMerchant()];
      await makePayment(reached, { at: "2025-01-01T10:00:00Z", amount: "299.99" });
      await makePayment(reached, { at: "2025-02-01T10:00:00Z" });
      await makePayment(small, { at: "2025-01-01T10:00:00Z", amount: "150.00" });
      await makePayment(small, { at: "2025-02-01T10:00:00Z", amount: "250.00" });
      await makePayment(plan, { at: "2025-01-01T10:00:00Z", amount: "499.00", plan: "pro" });
      await makePayment(changed, { at: "2025-07-01T10:00:00Z", amount: "400.00" });
      const met = await makePayment(changed, { at: "2025-08-01T10:00:00Z", amount: "500.00" });
      // Without its wallet entry a top-up counts by the day it was made.
      const bare = await makePayment(noEntry, { at: "2025-01-01T10:00:00Z" });
      await d.db.update(d.sellerWalletTopUps).set({ transactionId: null, updatedAt: "2026-06-01T10:00:00Z" }).where(eq(d.sellerWalletTopUps.id, bare));
      const ids = [reached, small, plan, changed, noEntry];
      const rows = () => d.db.select().from(d.merchantFirstPayments).where(inArray(d.merchantFirstPayments.merchantAccountId, ids)).orderBy(d.merchantFirstPayments.merchantAccountId);
      const facts = async () => (await rows()).map(({ createdAt: _, ...row }) => row);

      await f.repairFirstPayments();
      const repaired = await facts();
      expect(repaired).toHaveLength(5);
      expect(repaired.some((row) => row.rewardable)).toBe(false);
      expect(await firstPayment(changed)).toMatchObject({ topUpId: met });
      expect(await firstPayment(noEntry)).toMatchObject({ topUpId: bare, rewardable: false });

      await d.db.delete(d.merchantFirstPayments).where(inArray(d.merchantFirstPayments.merchantAccountId, ids));
      await d.db.transaction((tx) => tx.execute(sql.raw(MIGRATION)));
      expect(await facts()).toEqual(repaired);
    });
  });

  describe("once", () => {
    it("the same event twice gives one row and one credit", async () => {
      const employee = await makeEmployee();
      const id = await makeMerchant({ emp: employee.referralCode });
      const event = await waiting(id);
      expect((await Promise.all([applyWebhook(event), applyWebhook(event)])).sort()).toEqual(["credited", "duplicate"]);
      expect(await applyWebhook(event)).toBe("duplicate");
      await record(id);
      await f.repairFirstPayments();
      expect(await firstPayment(id)).toMatchObject({ topUpId: event.topUpId });
      expect(await paying(id)).toHaveLength(1);
      expect(await balance(id)).toBe("300.00");
    });

    it("two top-ups at once give one", async () => {
      const employee = await makeEmployee();
      const id = await makeMerchant({ emp: employee.referralCode });
      const events = [await waiting(id, "300.00"), await waiting(id, "400.00")];
      expect(await Promise.all(events.map((event) => applyWebhook(event)))).toEqual(["credited", "credited"]);
      expect(await firstPayment(id)).toBeDefined();
      expect(await paying(id)).toHaveLength(1);
      expect(await balance(id)).toBe("700.00");
      expect(logged).toEqual([]);
    });
  });

  describe("time and month", () => {
    it("registered on 31 January 23:59 Cairo and paid on 2 February: January and February", async () => {
      const employee = await makeEmployee();
      const id = await makeMerchant();
      await d.db.update(d.sellers).set({ createdAt: "2026-01-31T21:59:00Z", signupOrigin: { emp: employee.referralCode } }).where(eq(d.sellers.id, id));
      await d.db.delete(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, id));
      await d.db.transaction((tx) => o.recordAcquisition(tx, id));
      await makePayment(id, { at: "2026-02-02T09:00:00Z" });
      await record(id);
      const rows = await d.db.select().from(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, id));
      expect(Object.fromEntries(rows.map((row) => [row.kind, row.month]))).toEqual({ registered: "2026-01", paying: "2026-02" });
    });

    it("a transfer approved in February is a February payment", async () => {
      const employee = await makeEmployee();
      const id = await makeMerchant({ emp: employee.referralCode });
      // Sent on 31 January, credited one minute after midnight in Cairo.
      await makePayment(id, { startedAt: "2026-01-31T10:00:00Z", at: "2026-01-31T22:01:00Z" });
      await record(id);
      expect(await paying(id)).toEqual([expect.objectContaining({ month: "2026-02" })]);
    });

    it("a transfer approved in Admin counts from the approval, not from when it was sent", async () => {
      const employee = await makeEmployee();
      const id = await makeMerchant({ emp: employee.referralCode });
      const topUpId = await transfer(id, "2026-02-01T10:00:00Z");
      expect(await review(admin, { topUpId, decision: "approve" })).toMatchObject({ success: true });
      const row = await firstPayment(id);
      expect(row).toMatchObject({ topUpId, amount: "350.00", rewardable: true });
      expect(cairoDate(new Date(row!.creditedAt))).toBe(today);
      expect(await paying(id)).toEqual([expect.objectContaining({ month: cairoMonth(new Date()), memberId: employee.id })]);
    });

    it("a closed month sends the credit to the next open one, with a note", async () => {
      const employee = await makeEmployee();
      const id = await makeMerchant({ emp: employee.referralCode });
      await makePayment(id, { at: "2026-02-10T09:00:00Z" });
      closed.months = new Set(["2026-02"]);
      await record(id);
      expect(await paying(id)).toEqual([expect.objectContaining({ month: "2026-03", note: expect.stringContaining("2026-02") })]);
    });

    it("a payment on the owner's last day counts, the day after gives them no credit", async () => {
      const employee = await makeEmployee({ joinedOn: "2026-01-01" });
      const [last, after] = [await makeMerchant({ emp: employee.referralCode }), await makeMerchant({ emp: employee.referralCode })];
      await d.db.update(d.salesMembers).set({ status: "ended", endedOn: "2026-03-10" }).where(eq(d.salesMembers.id, employee.id));
      // Cairo is two hours ahead in winter.
      await makePayment(last, { at: "2026-03-10T21:59:59Z" });
      await makePayment(after, { at: "2026-03-10T22:00:00Z" });
      await record(last);
      await record(after);
      expect(await paying(last)).toEqual([expect.objectContaining({ memberId: employee.id })]);
      expect(await firstPayment(after)).toMatchObject({ rewardable: true });
      expect(await paying(after)).toEqual([]);
    });
  });

  describe("who is credited", () => {
    it("nobody while a partner earns, and the partner's commission is the same", async () => {
      const partner = await makePartner();
      const employee = await makeEmployee();
      const id = await makeMerchant({ ref: partner.code, emp: employee.referralCode });
      await pay(id);
      expect(await firstPayment(id)).toMatchObject({ rewardable: true });
      expect(await paying(id)).toEqual([]);
      expect(await commissions(id)).toEqual([expect.objectContaining({ referrerSellerId: partner.id, amount: "60.00", topUpAmount: "300.00" })]);
    });

    it("both, when the double reward was approved for this employee before the payment", async () => {
      const partner = await makePartner();
      const [first, second] = [await makeEmployee(), await makeEmployee()];
      const move = (merchantAccountId: string, memberId: string, doubleReward?: { reason: string }) =>
        o.moveMerchant(admin, { merchantAccountId, memberId, credit: { registered: false, paying: false }, reason: "Worked on it", doubleReward });
      const [both, moved] = [await makeMerchant({ ref: partner.code }), await makeMerchant({ ref: partner.code })];
      expect(await move(both, first.id, { reason: "Both worked on it" })).toMatchObject({ ok: true });
      expect(await move(moved, first.id, { reason: "Both worked on it" })).toMatchObject({ ok: true });
      expect(await move(moved, second.id)).toMatchObject({ ok: true });
      await pay(both);
      await pay(moved);
      expect(await paying(both)).toEqual([expect.objectContaining({ memberId: first.id })]);
      expect(await paying(moved), "the approval was for the other employee").toEqual([]);
      expect(await commissions(both)).toHaveLength(1);
    });

    it.each([
      ["was closed before the payment", { status: "closed", closedAt: "2026-02-01T00:00:00Z" }, 1],
      ["closed after the payment", { status: "closed", closedAt: "2026-04-01T00:00:00Z" }, 0],
      ["was closed at the payment and is open again", { closedAt: "2026-02-01T00:00:00Z", reopenedAt: "2026-04-01T00:00:00Z" }, 1],
    ])("the repair asks whether the partner earned on the day itself: %s", async (_, change, credited) => {
      const partner = await makePartner();
      const employee = await makeEmployee();
      const id = await makeMerchant({ ref: partner.code });
      await o.moveMerchant(admin, { merchantAccountId: id, memberId: employee.id, credit: { registered: false, paying: false }, reason: "Worked on it" });
      await d.db.update(d.merchantAcquisitionEvents).set({ createdAt: "2026-01-10T00:00:00Z" }).where(eq(d.merchantAcquisitionEvents.merchantAccountId, id));
      await d.db.update(d.sellers).set({ referredAt: "2026-01-05T00:00:00Z" }).where(eq(d.sellers.id, id));
      await d.db.update(d.partners).set(change).where(eq(d.partners.id, partner.id));
      await makePayment(id, { at: "2026-03-01T10:00:00Z" });
      await f.repairFirstPayments();
      expect(await firstPayment(id)).toBeDefined();
      expect(await paying(id)).toHaveLength(credited);
    });

    it("never for the employee's own shop", async () => {
      const employee = await makeEmployee({ phone: "01055512121" });
      const id = await makeMerchant({ emp: employee.referralCode });
      await d.db.update(d.sellers).set({ supportPhone: "+201055512121" }).where(eq(d.sellers.id, id));
      await pay(id);
      expect(await firstPayment(id)).toBeDefined();
      expect(await paying(id)).toEqual([]);
    });

    it("an origin that failed at sign-up is saved with the payment, so its owner is credited", async () => {
      const employee = await makeEmployee();
      const id = await makeMerchant({ emp: employee.referralCode });
      await d.db.delete(d.salesCredits).where(eq(d.salesCredits.merchantAccountId, id));
      await d.db.delete(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, id));
      await pay(id);
      expect(await paying(id)).toEqual([expect.objectContaining({ memberId: employee.id })]);
    });
  });

  describe("the repair", () => {
    it("a missed first payment is repaired with the first, not the second, top-up", async () => {
      const employee = await makeEmployee();
      const id = await makeMerchant({ emp: employee.referralCode });
      const first = await makePayment(id, { at: "2026-02-02T10:00:00Z" });
      await makePayment(id, { at: "2026-03-02T10:00:00Z", amount: "900.00" });
      expect(await f.repairFirstPayments()).toBeGreaterThanOrEqual(1);
      expect(await firstPayment(id)).toMatchObject({ topUpId: first, amount: "300.00", rewardable: true });
      expect(await paying(id)).toEqual([expect.objectContaining({ month: "2026-02", state: "pending" })]);
      expect(await f.repairFirstPayments(), "a second run").toBe(0);
    });

    it("credits who owned the merchant when they paid, not who owns them now", async () => {
      const [before, now] = [await makeEmployee(), await makeEmployee()];
      const move = async (id: string, to: string, at: string) => {
        expect(await o.moveMerchant(admin, { merchantAccountId: id, memberId: to, credit: { registered: false, paying: false }, reason: "Moved" })).toMatchObject({ ok: true });
        await d.db.execute(sql`UPDATE merchant_acquisition_events SET created_at = ${at} WHERE merchant_account_id = ${id} AND to_member_id = ${to}`);
      };
      const ids = [await makeMerchant({ emp: before.referralCode }), await makeMerchant({ emp: before.referralCode }), await makeMerchant()];
      for (const id of ids) await makePayment(id, { at: "2026-02-02T10:00:00Z" });
      await move(ids[0]!, now.id, "2026-02-03T10:00:00Z");
      await move(ids[1]!, now.id, "2026-02-01T10:00:00Z");
      await move(ids[2]!, now.id, "2026-02-03T10:00:00Z");
      await f.repairFirstPayments();
      expect(await Promise.all(ids.map(async (id) => (await paying(id))[0]?.memberId))).toEqual([before.id, now.id, undefined]);
    });

    it("a top-up that was on its way while the migration ran makes an old customer, not a new one", async () => {
      const employee = await makeEmployee();
      const id = await makeMerchant({ emp: employee.referralCode });
      await makePayment(id, { at: "2025-12-31T23:59:59Z" });
      await f.repairFirstPayments();
      expect(await firstPayment(id)).toMatchObject({ rewardable: false });
      expect(await paying(id)).toEqual([]);
    });

    it("one bad row stops nobody, and the limit holds", async () => {
      const [bad, good] = [await makeMerchant(), await makeMerchant()];
      await makePayment(bad, { at: "2026-02-01T10:00:00Z" });
      await makePayment(good, { at: "2026-02-02T10:00:00Z" });
      await d.db.execute(sql.raw(`ALTER TABLE merchant_first_payments ADD CONSTRAINT not_this CHECK (merchant_account_id <> '${bad}') NOT VALID`));
      try {
        await f.repairFirstPayments();
      } finally {
        await d.db.execute(sql`ALTER TABLE merchant_first_payments DROP CONSTRAINT not_this`);
      }
      expect(await firstPayment(good)).toBeDefined();
      expect(JSON.stringify(logged)).toContain("23514");
      expect(await f.repairFirstPayments(0)).toBe(0);
      expect(await f.repairFirstPayments(1)).toBe(1);
      expect(await firstPayment(bad)).toBeDefined();
    });

    it("payments that always fail don't keep newer ones waiting, up to the limit", async () => {
      const ids = [await makeMerchant(), await makeMerchant(), await makeMerchant()];
      for (const [index, id] of ids.entries()) await makePayment(id, { at: `2026-02-0${index + 1}T10:00:00Z` });
      const bad = ids.slice(0, 2);
      await d.db.execute(sql.raw(`ALTER TABLE merchant_first_payments ADD CONSTRAINT not_these CHECK (merchant_account_id NOT IN ('${bad.join("', '")}')) NOT VALID`));
      try {
        expect(await f.repairFirstPayments(2, 1)).toBe(0);
        expect(logged, "each tried once in a run").toHaveLength(2);
        expect(await f.repairFirstPayments(3, 1)).toBe(1);
      } finally {
        await d.db.execute(sql`ALTER TABLE merchant_first_payments DROP CONSTRAINT not_these`);
      }
      expect(await firstPayment(ids[2]!)).toBeDefined();
      expect(await f.repairFirstPayments()).toBe(2);
    });

    it("never credits again what an admin rejected", async () => {
      const { decideCredit } = await import("./credits.server");
      const id = await makeMerchant({ emp: (await makeEmployee()).referralCode });
      await pay(id);
      expect(await decideCredit(admin, { creditId: (await paying(id))[0]!.id, decision: "reject", reason: "Fake account" })).toMatchObject({ ok: true });
      await pay(id);
      await record(id);
      await f.repairFirstPayments();
      expect(await paying(id)).toEqual([expect.objectContaining({ state: "rejected" })]);
    });
  });

  describe("a failure inside never stops the top-up or the commission", () => {
    /** Two payments of one partner's merchant, a card and a transfer, while something is broken. */
    async function payWhile(broken: () => Promise<() => Promise<unknown>>, code: string) {
      const partner = await makePartner();
      const id = await makeMerchant({ ref: partner.code });
      const event = await waiting(id);
      const topUpId = await transfer(id);
      const mend = await broken();
      let took = 0;
      try {
        const start = Date.now();
        expect(await applyWebhook(event)).toBe("credited");
        expect(await review(admin, { topUpId, decision: "approve" })).toMatchObject({ success: true, data: { balanceAfter: "650.00" } });
        took = Date.now() - start;
      } finally {
        await mend();
      }
      expect([await statusOf(event.topUpId), await statusOf(topUpId)]).toEqual(["succeeded", "succeeded"]);
      expect(await balance(id)).toBe("650.00");
      expect((await commissions(id)).map((row) => row.amount).sort()).toEqual(["60.00", "70.00"]);
      expect(await firstPayment(id)).toBeUndefined();
      const lines = logged.filter(([line]) => String(line).startsWith("[sales]"));
      expect(lines).toHaveLength(2);
      expect(JSON.stringify(lines)).toContain(code);
      expect(JSON.stringify(lines).replaceAll(id, "id"), "no values in the log").not.toMatch(/300|350|@|sm-/);
      await f.repairFirstPayments();
      expect(await firstPayment(id), "repaired with the first of the two").toMatchObject({ topUpId: event.topUpId, rewardable: true });
      return took;
    }
    const run = (query: string) => d.db.execute(sql.raw(query));

    it.each(["merchant_first_payments", "sales_payment_minimums", "sales_settings"])("%s is missing", async (table) => {
      await payWhile(async () => {
        await run(`ALTER TABLE ${table} RENAME TO gone`);
        return () => run(`ALTER TABLE gone RENAME TO ${table}`);
      }, "42P01");
    });

    it("the table is locked", async () => {
      const took = await payWhile(async () => {
        const other = postgres(TEST_DATABASE_URL!, { max: 1 });
        let release = () => {};
        const held = new Promise<void>((resolve) => (release = resolve));
        let holding: Promise<unknown> = Promise.resolve();
        await new Promise<void>((ready) => {
          holding = other.begin(async (tx) => {
            await tx`LOCK TABLE merchant_first_payments IN ACCESS EXCLUSIVE MODE`;
            ready();
            await held;
          });
        });
        return async () => {
          release();
          await holding;
          await other.end();
        };
      }, "55P03");
      expect(took, "two payments").toBeLessThan(2500);
    });

    it("the query never ends", async () => {
      const took = await payWhile(async () => {
        await run("CREATE FUNCTION wait_forever() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN PERFORM pg_sleep(30); RETURN NEW; END $$");
        await run("CREATE TRIGGER wait_forever BEFORE INSERT ON merchant_first_payments FOR EACH ROW EXECUTE FUNCTION wait_forever()");
        return () => run("DROP FUNCTION wait_forever() CASCADE");
      }, "57014");
      expect(took, "two payments").toBeLessThan(7000);
    });

    it("slow queries don't add up past 3 seconds", async () => {
      const employee = await makeEmployee();
      const id = await makeMerchant({ emp: employee.referralCode });
      await run("CREATE FUNCTION slow() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN PERFORM pg_sleep(1.8); RETURN NEW; END $$");
      let took = 0;
      try {
        for (const table of ["merchant_first_payments", "sales_credits"]) await run(`CREATE TRIGGER slow BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION slow()`);
        const event = await waiting(id);
        const start = Date.now();
        expect(await applyWebhook(event)).toBe("credited");
        took = Date.now() - start;
      } finally {
        await run("DROP FUNCTION slow() CASCADE");
      }
      expect(took).toBeLessThan(3500);
      expect(await balance(id)).toBe("300.00");
      expect(await firstPayment(id)).toBeUndefined();
      await f.repairFirstPayments();
      expect(await paying(id)).toHaveLength(1);
    });

    it("the credit is refused: the payment's row goes too, so the repair makes both", async () => {
      const employee = await makeEmployee();
      const id = await makeMerchant({ emp: employee.referralCode });
      await run("ALTER TABLE sales_credits ADD CONSTRAINT never CHECK (kind <> 'paying') NOT VALID");
      try {
        await pay(id);
      } finally {
        await run("ALTER TABLE sales_credits DROP CONSTRAINT never");
      }
      expect(await balance(id)).toBe("300.00");
      expect(await firstPayment(id)).toBeUndefined();
      await f.repairFirstPayments();
      expect(await firstPayment(id)).toBeDefined();
      expect(await paying(id)).toHaveLength(1);
    });

    it("waits for nobody who edits the team, and gives the transaction's limits back", async () => {
      const employee = await makeEmployee();
      const id = await makeMerchant({ emp: employee.referralCode });
      const other = postgres(TEST_DATABASE_URL!, { max: 1 });
      await other.begin(async (tx) => {
        await tx`SELECT pg_advisory_xact_lock(hashtextextended('sales-team', 0))`;
        await tx`SELECT 1 FROM sales_members WHERE id = ${employee.id} FOR UPDATE`;
        await tx`SELECT 1 FROM sales_settings FOR UPDATE`;
        await pay(id);
      });
      await other.end();
      expect(await paying(id)).toHaveLength(1);
      expect(logged).toEqual([]);
      await d.db.transaction(async (tx) => {
        await tx.execute(sql`SELECT set_config('lock_timeout', '7s', true), set_config('statement_timeout', '9s', true)`);
        await f.recordFirstPayment(tx, id);
        expect((await tx.execute(sql`SELECT current_setting('lock_timeout') AS lock, current_setting('statement_timeout') AS statement`))[0]).toEqual({ lock: "7s", statement: "9s" });
      });
    });
  });

  it("adds few queries to a top-up", async () => {
    const seen: string[] = [];
    const client = postgres(TEST_DATABASE_URL!, { max: 1, prepare: false, debug: (_connection, query) => void seen.push(query) });
    const counted = drizzle(client, { schema });
    const count = async (id: string) => {
      let queries = 0;
      await counted.transaction(async (tx) => {
        seen.length = 0;
        await f.recordFirstPayment(tx, id);
        queries = seen.length;
      });
      return queries;
    };
    const employee = await makeEmployee();
    const [owned, nobodys] = [await makeMerchant({ emp: employee.referralCode }), await makeMerchant()];
    for (const id of [owned, nobodys]) await makePayment(id, { at: "2026-02-02T10:00:00Z" });
    const numbers = { owned: await count(owned), nobodys: await count(nobodys), again: await count(owned) };
    await client.end();
    // Three of each are the savepoint and its limits.
    expect(numbers).toEqual({ owned: 10, nobodys: 5, again: 4 });
  });

  describe("moveMerchant with the payment", () => {
    const move = (merchantAccountId: string, memberId: string, extra: object = {}) =>
      o.moveMerchant(admin, { merchantAccountId, memberId, credit: { registered: false, paying: true }, reason: "Brought by phone", ...extra });
    const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

    it("credits the payment, with the event and the audit row", async () => {
      const employee = await makeEmployee();
      const id = await makeMerchant();
      await pay(id);
      expect(await move(id, employee.id, { credit: { registered: true, paying: true } })).toEqual({ ok: true, credited: ["registered", "paying"] });
      expect(await paying(id)).toEqual([expect.objectContaining({ memberId: employee.id, state: "pending", reason: "Brought by phone", decidedBy: null, eventAt: (await firstPayment(id))!.creditedAt })]);
      const [event] = await d.db.select().from(d.merchantAcquisitionEvents).where(eq(d.merchantAcquisitionEvents.merchantAccountId, id));
      expect(event!.credited).toEqual(["registered", "paying"]);
      const audit = await d.db.select().from(d.adminAuditLog).where(eq(d.adminAuditLog.targetId, id));
      expect(audit).toEqual([expect.objectContaining({ action: "sales_merchant_moved", after: expect.objectContaining({ credited: ["registered", "paying"] }) })]);
    });

    it("starts approved when the waiting time is over, pending and flagged when the merchant is leaving", async () => {
      const employee = await makeEmployee();
      const [over, almost, leaving] = [await makeMerchant(), await makeMerchant(), await makeMerchant()];
      await makePayment(over, { at: daysAgo(14.01) });
      await makePayment(almost, { at: daysAgo(13.99) });
      await makePayment(leaving, { at: daysAgo(20) });
      for (const id of [over, almost, leaving]) await record(id);
      await d.db.insert(d.sellerAccountDeletions).values({ sellerId: leaving, email: "x@example.test", purgeAfter: daysAgo(-30) });
      for (const id of [over, almost, leaving]) expect(await move(id, employee.id)).toEqual({ ok: true, credited: ["paying"] });
      expect((await paying(over))[0]).toMatchObject({ state: "approved", decidedBy: admin });
      expect((await paying(almost))[0]).toMatchObject({ state: "pending", flag: null });
      expect((await paying(leaving))[0]).toMatchObject({ state: "pending", flag: "account_deletion" });
      await d.db.delete(d.sellerAccountDeletions).where(eq(d.sellerAccountDeletions.sellerId, leaving));
    });

    it("refuses what can't be credited, and changes nothing then", async () => {
      const employee = await makeEmployee();
      const none = await makeMerchant();
      expect(await move(none, employee.id)).toMatchObject({ error: "no_payment" });
      const old = await makeMerchant();
      await makePayment(old, { at: "2025-06-01T10:00:00Z" });
      await record(old);
      expect(await move(old, employee.id)).toMatchObject({ error: "paid_before_start" });
      const late = await makeEmployee({ joinedOn: addCalendarDays(today, -1) });
      const early = await makeMerchant();
      await makePayment(early, { at: daysAgo(5) });
      await record(early);
      expect(await move(early, late.id)).toMatchObject({ error: "not_employed" });
      const partner = await makePartner();
      const partners = await makeMerchant({ ref: partner.code });
      await pay(partners);
      expect(await move(partners, employee.id)).toMatchObject({ error: "partner_earns" });
      expect(await move(partners, employee.id, { doubleReward: { reason: "Both worked on it" } })).toMatchObject({ ok: true, credited: ["paying"] });
      expect(await move(partners, (await makeEmployee()).id, { doubleReward: { reason: "Both worked on it" } })).toMatchObject({ error: "credit_exists" });
      for (const id of [none, old, early]) expect(await d.db.select().from(d.merchantAcquisitionEvents).where(eq(d.merchantAcquisitionEvents.merchantAccountId, id))).toEqual([]);
      expect(await paying(partners)).toEqual([expect.objectContaining({ memberId: employee.id })]);
    });

    it("credits an owner who got the merchant before without a credit", async () => {
      const employee = await makeEmployee();
      const id = await makeMerchant();
      await pay(id);
      expect(await move(id, employee.id, { credit: { registered: false, paying: false } })).toMatchObject({ ok: true });
      expect(await move(id, employee.id)).toEqual({ ok: true, credited: ["paying"] });
    });
  });

  it("deleting the merchant keeps the payment", async () => {
    const id = await makeMerchant();
    await pay(id);
    const before = await firstPayment(id);
    expect(before).toBeDefined();
    await d.db.execute(sql`DELETE FROM auth.users WHERE id = ${id}`);
    expect(await d.db.select().from(d.sellers).where(inArray(d.sellers.id, [id]))).toEqual([]);
    expect(await firstPayment(id)).toEqual(before);
  });
});
