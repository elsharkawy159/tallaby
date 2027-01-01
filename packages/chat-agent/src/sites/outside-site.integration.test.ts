import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { aiUsageLogs, chatAccounts, chatSites, chatTrials, db, eq, inArray, sql, storeChatClaims, storeChatPeriods } from "@workspace/db";
import { checkDailySpend, logAiUsage } from "../../../ai/src/usage.server";
import { createIsolationWorld, type IsolationWorld } from "../../../lib/src/stores/isolation.fixtures";
import { ensureOutsideAccount, startTrial } from "../accounts/chat-account.server";
import { createReplyQuota } from "../quota/reply-quota.server";
import { tallabyScope, type ChatScope } from "./chat-scope";
import { addOutsideSite, verifyOutsideSite } from "./outside-site.server";
import { ensureTallabySite } from "./tallaby-site.server";

describe.skipIf(!process.env.TEST_DATABASE_URL)("outside accounts, trial and quota (integration)", () => {
  let world: IsolationWorld;
  let now = new Date("2027-02-10T10:00:00Z");
  const quota = (scope: ChatScope, more: { dailyCap?: number; allTrialsDaily?: number } = {}) => createReplyQuota({ ...scope, dailyCap: null, now: () => now, ...more });
  const claims = async (scope: ChatScope, times: number, more = {}) => (await Promise.all(Array.from({ length: times }, () => quota(scope, more).claim(randomUUID())))).filter(({ ok }) => ok).length;
  const website = () => `s${randomUUID().slice(0, 12)}.com`;

  /** An outside account with one website. Both people of the world are also Tallaby sellers. */
  const person = async (userId: string, host = website()): Promise<ChatScope> => {
    const accountId = await ensureOutsideAccount(userId, "ar");
    const site = await addOutsideSite(accountId, host, now);
    if (!site.ok) throw new Error(site.error);
    return { accountId, siteId: site.siteId };
  };
  const pay = (accountId: string, more: Partial<typeof chatAccounts.$inferInsert> = {}) => db.update(chatAccounts).set({ plan: "start", paidFrom: "2027-02-01", paidUntil: "2027-02-28T22:00:00Z", ...more }).where(eq(chatAccounts.id, accountId));

  beforeAll(async () => {
    world = await createIsolationWorld(db as never);
  }, 60_000);
  beforeEach(async () => {
    now = new Date("2027-02-10T10:00:00Z");
    await db.delete(chatAccounts).where(inArray(chatAccounts.userId, [world.a.sellerId, world.b.sellerId]));
    await db.delete(chatTrials);
  });
  afterAll(async () => {
    await db.delete(chatTrials);
    await world?.cleanup();
  });

  it("adds one website in a trial, more with a plan, and never the same twice", async () => {
    const host = website();
    const { accountId } = await person(world.a.sellerId, host);
    expect(await ensureOutsideAccount(world.a.sellerId, "en")).toBe(accountId);
    expect(await addOutsideSite(accountId, `https://www.${host}/shop`, now)).toEqual({ ok: false, error: "exists" });
    expect(await addOutsideSite(accountId, website(), now)).toEqual({ ok: false, error: "too_many" });
    await pay(accountId, { plan: "grow" });
    const added = await Promise.all(Array.from({ length: 5 }, () => addOutsideSite(accountId, website(), now)));
    expect(added.filter(({ ok }) => ok)).toHaveLength(1);
    // Not for a Tallaby seller's own row.
    await ensureTallabySite(db, tallabyScope(world.a.sellerId, world.a.a1));
    expect(await addOutsideSite(world.a.sellerId, website(), now)).toEqual({ ok: false, error: "not_found" });
  });

  it("stops the trial at 100 replies, and after 7 days with replies left", async () => {
    const scope = await person(world.a.sellerId);
    expect(await claims(scope, 3)).toBe(0);
    expect([await startTrial(scope.accountId, now), await startTrial(scope.accountId, now)]).toEqual([true, false]);
    expect(await verifyOutsideSite(scope, now)).toBe("verified");
    await db.insert(storeChatPeriods).values({ accountId: scope.accountId, period: "trial", used: 95 });
    expect(await claims(scope, 20)).toBe(5);
    expect(await quota(scope).status()).toMatchObject({ used: 100, limit: 100, left: 0, closed: "no_replies" });
    await db.update(storeChatPeriods).set({ used: 10 }).where(eq(storeChatPeriods.accountId, scope.accountId));
    now = new Date("2027-02-17T09:59:59Z");
    expect(await claims(scope, 1)).toBe(1);
    now = new Date("2027-02-17T10:00:00Z");
    expect(await claims(scope, 1)).toBe(0);
  });

  it("gives an unverified website 20 replies, and the rest when our code is found", async () => {
    const scope = await person(world.a.sellerId);
    await startTrial(scope.accountId, now);
    expect(await claims(scope, 30)).toBe(20);
    await verifyOutsideSite(scope, now);
    expect(await quota(scope).status()).toMatchObject({ limit: 100, left: 80, closed: null });
  }, 30_000);

  it("gives a website one trial, whoever asks and after its account is gone", async () => {
    const host = website();
    // Someone else added it first. Only the owner can put our code on it.
    const stranger = await person(world.b.sellerId, host);
    await startTrial(stranger.accountId, now);
    const owner = await person(world.a.sellerId, host);
    await startTrial(owner.accountId, now);
    expect(await verifyOutsideSite(owner, now)).toBe("verified");
    await db.delete(chatAccounts).where(eq(chatAccounts.id, owner.accountId));
    expect(await verifyOutsideSite(stranger, now)).toBe("trial_used");
    expect(await claims(stranger, 2)).toBe(0);
    await pay(stranger.accountId);
    expect(await verifyOutsideSite(stranger, now)).toBe("verified");
    expect(await claims(stranger, 2)).toBe(2);
  });

  it("uses the month, then the packs: 50 messages at once with 1 and 2 left get exactly 3", async () => {
    const scope = await person(world.a.sellerId);
    await pay(scope.accountId, { boughtReplies: 1000 });
    await db.insert(storeChatPeriods).values([{ accountId: scope.accountId, period: "p-2027-02-01", used: 999 }, { accountId: scope.accountId, period: "packs", used: 998 }]);
    expect(await claims(scope, 50)).toBe(3);
    const used = await db.select({ period: storeChatPeriods.period, used: storeChatPeriods.used }).from(storeChatPeriods).where(eq(storeChatPeriods.accountId, scope.accountId)).orderBy(storeChatPeriods.period);
    expect(used).toEqual([{ period: "p-2027-02-01", used: 1000 }, { period: "packs", used: 1000 }]);
    // Given back to the period it came from.
    const [pack] = await db.select({ id: storeChatClaims.id }).from(storeChatClaims).where(sql`${storeChatClaims.accountId} = ${scope.accountId} AND ${storeChatClaims.period} = 'packs'`).limit(1);
    await quota(scope).refund(pack!.id);
    expect(await quota(scope).status()).toMatchObject({ used: 1999, limit: 2000, left: 1 });
  }, 30_000);

  it("holds all trials together to one number a day, with both at once", async () => {
    const [one, two] = [await person(world.a.sellerId), await person(world.b.sellerId)];
    for (const scope of [one, two]) await startTrial(scope.accountId, now);
    const made = await Promise.all([claims(one, 15, { allTrialsDaily: 7 }), claims(two, 15, { allTrialsDaily: 7 })]);
    expect(made[0]! + made[1]!).toBe(7);
    expect((await quota(one, { allTrialsDaily: 7 }).status()).closed).toBe("daily_cap");
    // A paid account doesn't wait for the trials.
    await pay(one.accountId);
    expect(await claims(one, 1, { allTrialsDaily: 7 })).toBe(1);
    now = new Date("2027-02-10T22:00:00Z");
    expect(await claims(two, 1, { allTrialsDaily: 7 })).toBe(1);
  }, 30_000);

  it("keeps a seller's own replies and another account's site apart", async () => {
    await ensureTallabySite(db, tallabyScope(world.a.sellerId, world.a.a1));
    const [mine, theirs] = [await person(world.a.sellerId), await person(world.b.sellerId)];
    await pay(mine.accountId);
    await claims(mine, 2);
    expect((await createReplyQuota({ ...tallabyScope(world.a.sellerId, world.a.a1), dailyCap: null, now: () => now }).status()).used).toBe(0);
    await expect(quota({ accountId: mine.accountId, siteId: theirs.siteId }).claim(randomUUID())).rejects.toThrow();
    expect(await verifyOutsideSite({ accountId: mine.accountId, siteId: theirs.siteId }, now)).toBe("not_found");
  });

  it("logs AI calls for an outside account, away from every seller's numbers", async () => {
    const { accountId } = await person(world.a.sellerId);
    const spent = async () => (await checkDailySpend(world.a.sellerId, 1_000_000)).spentMicroUsd;
    await logAiUsage({ sellerId: world.a.sellerId, feature: "product_autofill", model: "m", status: "ok", costMicroUsd: 40 });
    const before = await spent();
    await logAiUsage({ ownerRef: accountId, feature: "product_autofill", model: "m", status: "ok", costMicroUsd: 500 });
    expect([before, await spent()]).toEqual([before, before]);
    expect(await db.select({ sellerId: aiUsageLogs.sellerId, cost: aiUsageLogs.costMicroUsd }).from(aiUsageLogs).where(eq(aiUsageLogs.ownerRef, accountId))).toEqual([{ sellerId: null, cost: 500 }]);
    await expect(db.insert(aiUsageLogs).values({ sellerId: world.a.sellerId, ownerRef: accountId, feature: "x", model: "m", status: "ok" })).rejects.toThrow();
    await expect(db.insert(aiUsageLogs).values({ feature: "x", model: "m", status: "ok" })).rejects.toThrow();
  });

  it("has a migration that can run again, and keeps a seller's row without a trial or plan", async () => {
    const file = readFileSync(path.resolve(__dirname, "../../../db/migrations/0259_chat_external.sql"), "utf8");
    for (let run = 0; run < 2; run++) await db.transaction((tx) => tx.execute(sql.raw(file)));
    await ensureTallabySite(db, tallabyScope(world.a.sellerId, world.a.a1));
    expect(await startTrial(world.a.sellerId, now)).toBe(false);
    await expect(db.update(chatAccounts).set({ boughtReplies: 5 }).where(eq(chatAccounts.id, world.a.sellerId))).rejects.toThrow();
    await expect(db.insert(chatSites).values({ accountId: world.a.sellerId })).rejects.toThrow();
    const [table] = await db.execute(sql`SELECT relrowsecurity FROM pg_class WHERE relname = 'chat_trials'`);
    expect(table!.relrowsecurity).toBe(true);
  });
});
