import { randomUUID } from "node:crypto";
import { desc, eq, sql } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createPartners } from "../../../db/src/testing/auth-users";
import { salesFixtures } from "./testing";

/** Approving, deciding and the settings of bonus credits (F-202d, 0249). Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const DAY = 86_400_000;

const closed = vi.hoisted(() => ({ months: new Set<string>() }));
vi.mock("./closed-months.server", () => ({ closedMonths: async () => closed.months }));

describe.skipIf(!TEST_DATABASE_URL)("bonus credits (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let c: typeof import("./credits.server");
  let settings: typeof import("./settings.server");
  const { makeAdmin, makeEmployee, makeLogin, loadSignUp, makeMerchant, cleanUp } = salesFixtures(() => d);
  const paidAt = new Date("2026-12-10T10:00:00.000Z");
  const after = (days: number, ms = 0) => new Date(paidAt.getTime() + days * DAY + ms);
  let admin: string;
  let logged: unknown[][] = [];

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    await loadSignUp();
    c = await import("./credits.server");
    settings = await import("./settings.server");
    admin = (await makeAdmin("sales.manage")).id;
    vi.spyOn(console, "error").mockImplementation((...args) => void logged.push(args));
  }, 120_000);
  afterEach(async () => {
    closed.months = new Set();
    logged = [];
    await d.db.update(d.salesSettings).set({ firstPaymentMin: "300.00", validationDays: 14 });
  });
  afterAll(async () => {
    vi.restoreAllMocks();
    await cleanUp();
  }, 120_000);

  type Values = Partial<typeof import("@workspace/db")["salesCredits"]["$inferInsert"]>;
  async function makeCredit(values: Values = {}) {
    const merchantAccountId = values.merchantAccountId ?? (await makeMerchant());
    const [row] = await d.db
      .insert(d.salesCredits)
      .values({ memberId: values.memberId ?? (await makeEmployee()).id, kind: "paying", merchantAccountId, eventAt: paidAt.toISOString(), month: "2026-12", state: "pending", ...(values.state === "approved" && { approvedAt: paidAt.toISOString() }), ...values })
      .returning();
    return row!.id;
  }
  const credit = async (id: string) => (await d.db.select().from(d.salesCredits).where(eq(d.salesCredits.id, id)))[0]!;
  const audits = (id: string) => d.db.select().from(d.adminAuditLog).where(eq(d.adminAuditLog.targetId, id));
  const decide = (creditId: string, decision: "approve" | "reject" | "reopen", reason?: string, actor = admin) => c.decideCredit(actor, { creditId, decision, reason });

  describe("the daily approval", () => {
    it("approved on day 14, not before", async () => {
      const id = await makeCredit();
      await c.approveDueCredits(after(14, -1));
      expect(await credit(id)).toMatchObject({ state: "pending", flag: null });
      expect(await c.approveDueCredits(after(14))).toBeGreaterThanOrEqual(1);
      expect(await credit(id)).toMatchObject({ state: "approved", flag: null, decidedBy: null, month: "2026-12", approvedAt: expect.any(String) });
      expect(await c.approveDueCredits(after(14)), "a second run").toBe(0);
    });

    it("a changed waiting time applies to credits still pending", async () => {
      const id = await makeCredit();
      await d.db.update(d.salesSettings).set({ validationDays: 30 });
      await c.approveDueCredits(after(20));
      expect((await credit(id)).state).toBe("pending");
      await d.db.update(d.salesSettings).set({ validationDays: 0 });
      await c.approveDueCredits(after(0));
      expect((await credit(id)).state).toBe("approved");
    });

    it("a merchant who deleted the account is flagged, not approved", async () => {
      const [gone, asked, cancelled] = [await makeMerchant(), await makeMerchant(), await makeMerchant()];
      const ids = [await makeCredit({ merchantAccountId: gone }), await makeCredit({ merchantAccountId: asked }), await makeCredit({ merchantAccountId: cancelled })];
      await d.db.execute(sql`DELETE FROM auth.users WHERE id = ${gone}`);
      const request = { email: "x@example.test", purgeAfter: after(400).toISOString() };
      await d.db.insert(d.sellerAccountDeletions).values([{ ...request, sellerId: asked }, { ...request, sellerId: cancelled, status: "cancelled" }]);
      // Long before the waiting time is over, and it stays so after it.
      await c.approveDueCredits(after(1));
      const states = async () => Promise.all(ids.map(async (id) => { const { state, flag } = await credit(id); return { state, flag }; }));
      const waiting = { state: "pending", flag: "account_deletion" };
      expect(await states()).toEqual([waiting, waiting, { state: "pending", flag: null }]);
      await d.db.delete(d.sellerAccountDeletions).where(eq(d.sellerAccountDeletions.sellerId, asked));
      await c.approveDueCredits(after(15));
      expect(await states(), "also after the merchant came back").toEqual([waiting, waiting, { state: "approved", flag: null }]);
      await d.db.delete(d.sellerAccountDeletions).where(eq(d.sellerAccountDeletions.sellerId, cancelled));
    });

    it("one bad row stops nobody, and a row an admin holds is left alone", async () => {
      const [bad, held, good] = [await makeCredit(), await makeCredit(), await makeCredit()];
      await d.db.execute(sql.raw(`ALTER TABLE sales_credits ADD CONSTRAINT not_this CHECK (id <> '${bad}' OR state = 'pending') NOT VALID`));
      const other = postgres(TEST_DATABASE_URL!, { max: 1 });
      try {
        await other.begin(async (tx) => {
          await tx`UPDATE sales_credits SET state = 'rejected', reason = 'Fake account' WHERE id = ${held}`;
          await c.approveDueCredits(after(15));
        });
      } finally {
        await d.db.execute(sql`ALTER TABLE sales_credits DROP CONSTRAINT not_this`);
        await other.end();
      }
      expect([(await credit(bad)).state, (await credit(held)).state, (await credit(good)).state]).toEqual(["pending", "rejected", "approved"]);
      expect(JSON.stringify(logged)).toContain("23514");
    });

    it("never changes a closed month", async () => {
      const id = await makeCredit();
      closed.months = new Set(["2026-12"]);
      await c.approveDueCredits(after(15));
      expect((await credit(id)).state).toBe("pending");
    });
  });

  describe("an admin's decision", () => {
    it("approves early, rejects with a reason, and writes who and why", async () => {
      const id = await makeCredit();
      expect(await decide(id, "approve")).toEqual({ ok: true, state: "approved" });
      expect(await credit(id)).toMatchObject({ state: "approved", decidedBy: admin, approvedAt: expect.any(String) });
      expect(await decide(id, "reject")).toMatchObject({ ok: false, error: "reason_missing" });
      expect(await decide(id, "reject", "  ")).toMatchObject({ ok: false, error: "reason_missing" });
      expect(await decide(id, "reject", "Fake account")).toEqual({ ok: true, state: "rejected" });
      expect(await credit(id)).toMatchObject({ state: "rejected", reason: "Fake account", decidedBy: admin, approvedAt: null });
      const rows = (await audits(id)).sort((a, b) => a.createdAt!.localeCompare(b.createdAt!));
      expect(rows).toEqual([
        expect.objectContaining({ action: "sales_credit_decided", actorId: admin, before: { state: "pending", flag: null }, after: expect.objectContaining({ state: "approved" }) }),
        expect.objectContaining({ action: "sales_credit_decided", before: { state: "approved", flag: null }, reason: "Fake account" }),
      ]);
    });

    it("a reopened credit waits for an admin, never for the daily run", async () => {
      const id = await makeCredit();
      await decide(id, "reject", "Fake account");
      expect(await decide(id, "approve"), "a rejection is taken back first").toMatchObject({ ok: false, error: "credit_rejected" });
      expect(await decide(id, "reopen")).toMatchObject({ ok: false, error: "reason_missing" });
      expect(await decide(id, "reopen", "The account is real")).toEqual({ ok: true, state: "pending" });
      await c.approveDueCredits(after(60));
      expect(await credit(id)).toMatchObject({ state: "pending", flag: "reopened", reason: "The account is real" });
      expect(await decide(id, "approve")).toMatchObject({ ok: true });
      expect(await credit(id)).toMatchObject({ state: "approved", flag: null });
      await decide(id, "reopen", "Look again");
      expect(await credit(id)).toMatchObject({ state: "pending", approvedAt: null });
    });

    it.each([
      ["approve", { state: "approved" }],
      ["reject", { state: "rejected", reason: "Fake account" }],
      ["reopen", { state: "pending" }],
    ] as const)("%s twice changes nothing", async (decision, values) => {
      const id = await makeCredit(values);
      expect(await decide(id, decision, "Once more")).toMatchObject({ ok: false, error: "no_change" });
      expect(await audits(id)).toEqual([]);
    });

    it("nobody approves or rejects their own credit", async () => {
      const me = await makeAdmin("sales.manage");
      const mine = await makeEmployee({ userId: me.id, linkedAt: new Date().toISOString() });
      const invited = await makeEmployee({ email: me.email.toUpperCase(), userId: null, status: "invited" });
      for (const memberId of [mine.id, invited.id]) {
        const id = await makeCredit({ memberId });
        for (const decision of ["approve", "reject"] as const) expect(await decide(id, decision, "My own", me.id)).toMatchObject({ ok: false, error: "own_account" });
        await d.db.update(d.salesCredits).set({ state: "approved", approvedAt: paidAt.toISOString() }).where(eq(d.salesCredits.id, id));
        expect(await decide(id, "reopen", "My own", me.id)).toMatchObject({ ok: false, error: "own_account" });
        expect(await audits(id)).toEqual([]);
        expect(await decide(id, "reject", "Fake account")).toMatchObject({ ok: true });
      }
    });

    it("needs sales.manage, an open month and a credit that exists", async () => {
      const id = await makeCredit();
      expect(await decide(id, "approve", undefined, (await makeAdmin()).id)).toMatchObject({ error: "not_allowed" });
      expect(await decide(randomUUID(), "approve")).toMatchObject({ error: "not_found" });
      expect(await decide("x", "approve")).toMatchObject({ error: "invalid" });
      expect(await decide(id, "reject", "x".repeat(501))).toMatchObject({ error: "invalid" });
      closed.months = new Set(["2026-12"]);
      expect(await decide(id, "reject", "Fake account")).toMatchObject({ error: "month_closed" });
      expect(await credit(id)).toMatchObject({ state: "pending" });
    });

    describe("taking a rejection back while a partner is rewarded for the merchant", () => {
      const WHY = "The account is real";
      const yes = { doubleReward: { reason: "Both worked on it" } };
      const takeBack = (creditId: string, extra: object = {}, actor = admin) => c.decideCredit(actor, { creditId, decision: "reopen", reason: WHY, ...extra });
      const origin = async (id: string) => (await d.db.select().from(d.merchantAcquisitions).where(eq(d.merchantAcquisitions.merchantAccountId, id)))[0]!;
      const refused = { ok: false, error: "partner_earns" };
      const taken = { ok: true, state: "pending" };

      /** A merchant of a partner, whom this employee has, with a rejected credit of theirs. */
      async function rejected(memberId: string, daysAgo = 30, kind: "paying" | "registered" = "paying") {
        const partner = (await makeLogin()).id;
        await createPartners(partner);
        const merchant = await makeMerchant();
        await d.db.update(d.sellers).set({ referredBySellerId: partner, referredAt: new Date(Date.now() - daysAgo * DAY).toISOString() }).where(eq(d.sellers.id, merchant));
        await d.db.update(d.merchantAcquisitions).set({ ownerKind: "employee", ownerMemberId: memberId }).where(eq(d.merchantAcquisitions.merchantAccountId, merchant));
        return { partner, merchant, id: await makeCredit({ memberId, merchantAccountId: merchant, kind, state: "rejected", reason: "Fake account" }) };
      }

      it.each(["paying", "registered"] as const)("is refused while the partner earns, until the admin approves both (%s)", async (kind) => {
        const { id, merchant } = await rejected((await makeEmployee()).id, 30, kind);
        expect(await takeBack(id)).toEqual(refused);
        expect(await takeBack(id, { doubleReward: { reason: " " } })).toMatchObject({ ok: false, error: "invalid" });
        expect([(await credit(id)).state, await audits(id), (await origin(merchant)).doubleRewardAt]).toEqual(["rejected", [], null]);

        expect(await takeBack(id, yes)).toEqual(taken);
        expect(await credit(id)).toMatchObject({ state: "pending", flag: "reopened", reason: WHY });
        expect(await origin(merchant)).toMatchObject({ doubleRewardBy: admin, doubleRewardReason: "Both worked on it", doubleRewardAt: expect.any(String) });
        expect(await audits(id)).toEqual([expect.objectContaining({ reason: WHY, after: expect.objectContaining({ state: "pending", alsoRewardsPartner: true, doubleRewardReason: "Both worked on it" }) })]);
        // Approved for this employee already: not asked again.
        await decide(id, "reject", "Wait");
        expect(await takeBack(id)).toEqual(taken);
      });

      it("is refused too when the partner's time is over and they were paid for the merchant", async () => {
        const { id, merchant, partner } = await rejected((await makeEmployee()).id, 500);
        const [paid] = await d.db.insert(d.referralCommissions).values({ referrerSellerId: partner, referredSellerId: merchant, merchantAccountId: merchant, topUpAmount: "300.00", amount: "60.00" }).returning();
        try {
          expect(await takeBack(id)).toEqual(refused);
          // The merchant's account is gone, and the commission stays.
          await d.db.update(d.referralCommissions).set({ referredSellerId: null }).where(eq(d.referralCommissions.id, paid!.id));
          expect(await takeBack(id)).toEqual(refused);
          await d.db.update(d.referralCommissions).set({ status: "reversed", reversedAt: new Date().toISOString() }).where(eq(d.referralCommissions.id, paid!.id));
          expect(await takeBack(id), "the commission was taken back").toEqual(taken);
        } finally {
          await d.db.delete(d.referralCommissions).where(eq(d.referralCommissions.id, paid!.id));
        }
      });

      it("asks nothing when no partner was or is rewarded, and for a credit that wasn't rejected", async () => {
        const over = await rejected((await makeEmployee()).id, 500);
        expect(await takeBack(over.id)).toEqual(taken);
        expect((await audits(over.id))[0]!.after).not.toHaveProperty("alsoRewardsPartner");
        // An approved credit was there all along: looking again adds no reward.
        const live = await rejected((await makeEmployee()).id);
        await d.db.update(d.salesCredits).set({ state: "approved", approvedAt: paidAt.toISOString() }).where(eq(d.salesCredits.id, live.id));
        expect(await takeBack(live.id)).toEqual(taken);
      });

      it("the yes is for who has the credit, not for who has the merchant now", async () => {
        const [first, now] = [await makeEmployee(), await makeEmployee()];
        const { id, merchant } = await rejected(first.id);
        await d.db.update(d.merchantAcquisitions).set({ ownerMemberId: now.id, doubleRewardAt: paidAt.toISOString(), doubleRewardBy: admin, doubleRewardReason: "For the second" }).where(eq(d.merchantAcquisitions.merchantAccountId, merchant));
        expect(await takeBack(id), "approved for somebody else").toEqual(refused);
        await d.db.update(d.merchantAcquisitions).set({ doubleRewardAt: null, doubleRewardBy: null, doubleRewardReason: null }).where(eq(d.merchantAcquisitions.merchantAccountId, merchant));
        expect(await takeBack(id, yes)).toEqual(taken);
        expect(await origin(merchant)).toMatchObject({ ownerMemberId: now.id, doubleRewardAt: null });
        expect((await audits(id))[0]!.after).toMatchObject({ alsoRewardsPartner: true, doubleRewardReason: "Both worked on it" });
      });

      it("no admin approves it for somebody in their own team", async () => {
        const boss = await makeAdmin("sales.manage");
        const manager = await makeEmployee({ userId: boss.id, linkedAt: "2026-01-01", role: "manager" });
        const { id } = await rejected((await makeEmployee({ managerId: manager.id })).id);
        expect(await takeBack(id, yes, boss.id)).toEqual({ ok: false, error: "own_team" });
        expect((await credit(id)).state).toBe("rejected");
        expect(await takeBack(id, yes)).toEqual(taken);
      });

      it("waits for a change of the partner's terms being saved, and sees it", async () => {
        const { lockTeam } = await import("./access.server");
        const { id, partner } = await rejected((await makeEmployee()).id, 500);
        let answer!: ReturnType<typeof takeBack>;
        await d.db.transaction(async (tx) => {
          await lockTeam(tx);
          answer = takeBack(id);
          await new Promise((resolve) => setTimeout(resolve, 400));
          await tx.insert(d.partnerTerms).values({ partnerId: partner, percent: 20, months: 24, appliesTo: "all", adminId: admin, note: "Agreed", effectiveFrom: sql`clock_timestamp()` });
        });
        expect(await answer).toEqual(refused);
      });
    });

    it("beside the daily run, the decision stands", async () => {
      const ids = await Promise.all(Array.from({ length: 6 }, () => makeCredit()));
      const [, ...answers] = await Promise.all([c.approveDueCredits(after(15)), ...ids.map((id) => decide(id, "reject", "Fake account"))]);
      expect(answers).toEqual(ids.map(() => ({ ok: true, state: "rejected" })));
      for (const id of ids) expect((await credit(id)).state).toBe("rejected");
    });
  });

  describe("the settings", () => {
    const rows = () => d.db.select().from(d.salesSettings);

    it("saves both, with an audit row, and never the start", async () => {
      const [before] = await rows();
      const [{ from }] = (await d.db.execute<{ from: string }>(sql`SELECT now()::text AS from`)) as unknown as [{ from: string }];
      expect(await settings.saveSalesSettings(admin, { firstPaymentMin: 45_050, validationDays: 7 })).toEqual({ ok: true, firstPaymentMin: 45_050, validationDays: 7 });
      expect(await rows()).toEqual([expect.objectContaining({ firstPaymentMin: "450.50", validationDays: 7, updatedBy: admin, firstPaymentsSince: before!.firstPaymentsSince })]);
      const audit = (await d.db.select().from(d.adminAuditLog).where(eq(d.adminAuditLog.actorId, admin))).filter((row) => row.action === "sales_settings_saved" && row.createdAt! >= from);
      expect(audit).toEqual([expect.objectContaining({ before: { firstPaymentMin: "300.00", validationDays: 14 }, after: { firstPaymentMin: "450.50", validationDays: 7 } })]);
      expect(await settings.saveSalesSettings(admin, { firstPaymentMin: 45_050, validationDays: 7 })).toMatchObject({ error: "no_change" });
    });

    it("keeps every smallest payment with its start, and only when it changes", async () => {
      const kept = async () => (await d.db.select().from(d.salesPaymentMinimums).orderBy(d.salesPaymentMinimums.startsAt)).map(({ amount, setBy }) => ({ amount, setBy }));
      const before = await kept();
      const from = Date.now();
      expect(await settings.saveSalesSettings(admin, { firstPaymentMin: 50_000, validationDays: 14 })).toMatchObject({ ok: true });
      expect(await settings.saveSalesSettings(admin, { firstPaymentMin: 50_000, validationDays: 9 })).toMatchObject({ ok: true });
      expect(await settings.saveSalesSettings(admin, { firstPaymentMin: 30_000, validationDays: 9 })).toMatchObject({ ok: true });
      expect(await kept()).toEqual([...before, { amount: "500.00", setBy: admin }, { amount: "300.00", setBy: admin }]);
      const [last] = await d.db.select().from(d.salesPaymentMinimums).orderBy(desc(d.salesPaymentMinimums.startsAt)).limit(1);
      expect(Math.abs(new Date(last!.startsAt).getTime() - from)).toBeLessThan(30_000);
      // The change and its history are one: without the one there is no other.
      await d.db.execute(sql`ALTER TABLE sales_payment_minimums ADD CONSTRAINT never CHECK (amount <> 777) NOT VALID`);
      try {
        await expect(settings.saveSalesSettings(admin, { firstPaymentMin: 77_700, validationDays: 9 })).rejects.toThrow();
      } finally {
        await d.db.execute(sql`ALTER TABLE sales_payment_minimums DROP CONSTRAINT never`);
      }
      expect((await rows())[0]!.firstPaymentMin).toBe("300.00");
    });

    it.each([
      { firstPaymentMin: 0, validationDays: 14 },
      { firstPaymentMin: 300.5, validationDays: 14 },
      { firstPaymentMin: 30_000, validationDays: -1 },
      { firstPaymentMin: 30_000, validationDays: 91 },
      { firstPaymentMin: 1e12, validationDays: 14 },
      { firstPaymentMin: 30_000 },
    ])("refuses %j", async (input) => {
      expect(await settings.saveSalesSettings(admin, input as never)).toMatchObject({ ok: false, error: "invalid" });
    });

    it("takes the limits, and needs sales.manage", async () => {
      expect(await settings.saveSalesSettings(admin, { firstPaymentMin: 1, validationDays: 0 })).toMatchObject({ ok: true });
      expect(await settings.saveSalesSettings(admin, { firstPaymentMin: 1, validationDays: 90 })).toMatchObject({ ok: true });
      expect(await settings.saveSalesSettings((await makeAdmin()).id, { firstPaymentMin: 1, validationDays: 9 })).toMatchObject({ error: "not_allowed" });
    });
  });

});
