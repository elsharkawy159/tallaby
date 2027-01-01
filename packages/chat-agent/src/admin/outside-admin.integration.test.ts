import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { adminAuditLog, chatAccounts, chatPayments, chatSiteReads, chatSites, db, eq, inArray, platformSwitches, sql, storeChatConversations, users } from "@workspace/db";
import { createIsolationWorld, type IsolationWorld } from "../../../lib/src/stores/isolation.fixtures";
import { ensureOutsideAccount } from "../accounts/chat-account.server";
import { deleteEndedData, deleteUnusedImages, type ImageStore } from "../cleanup-outside.server";
import { startDailyReadings, startReading } from "../sites/read-site-job.server";
import { addOutsideSite } from "../sites/outside-site.server";
import { tallabyScope } from "../sites/chat-scope";
import { ensureTallabySite } from "../sites/tallaby-site.server";
import { closeOutsideAccount, endOutsidePlan, listFailedReadings, listOutsideAccounts, listOutsidePayments, readOutsideOverview, setOutsideChatSwitch } from "./outside-admin.server";

const KEY = "tallaby_chat_external";
const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

describe.skipIf(!process.env.TEST_DATABASE_URL)("outside accounts: Admin and the daily job (integration)", () => {
  let world: IsolationWorld;
  const admin = randomUUID();
  let switchBefore: boolean | undefined;
  const reason = "asked by email";

  const setSwitch = (enabled: boolean) => db.insert(platformSwitches).values({ key: KEY, enabled }).onConflictDoUpdate({ target: platformSwitches.key, set: { enabled } });
  const person = async (userId: string, values: Partial<typeof chatAccounts.$inferInsert> = {}) => {
    const accountId = await ensureOutsideAccount(userId, "ar");
    const host = `q${randomUUID().slice(0, 12)}.com`;
    const site = await addOutsideSite(accountId, host);
    if (!site.ok) throw new Error(site.error);
    if (Object.keys(values).length) await db.update(chatAccounts).set(values).where(eq(chatAccounts.id, accountId));
    return { accountId, siteId: site.siteId, host };
  };
  const trial = (endedDaysAgo: number) => ({ trialStartedAt: ago(endedDaysAgo + 7), trialEndsAt: ago(endedDaysAgo) });
  const plan = (endedDaysAgo: number) => ({ plan: "grow", paidFrom: ago(endedDaysAgo + 31).slice(0, 10), paidUntil: ago(endedDaysAgo) });
  const sitesOf = async (accountId: string) => (await db.select().from(chatSites).where(eq(chatSites.accountId, accountId))).length;
  const wipe = () => db.delete(chatAccounts).where(inArray(chatAccounts.userId, [world.a.sellerId, world.b.sellerId]));

  beforeAll(async () => {
    world = await createIsolationWorld(db as never);
    await db.insert(users).values({ id: admin, email: `qa-${admin}@example.test`, fullName: "QA admin", role: "admin", isVerified: true });
    switchBefore = (await db.select().from(platformSwitches).where(eq(platformSwitches.key, KEY)))[0]?.enabled;
  }, 60_000);
  beforeEach(async () => {
    await wipe();
    await setSwitch(true);
  });
  afterAll(async () => {
    if (world) await wipe();
    if (switchBefore === undefined) await db.delete(platformSwitches).where(eq(platformSwitches.key, KEY));
    else await setSwitch(switchBefore);
    // The audit rows stay: nothing may delete them.
    await db.delete(users).where(eq(users.id, admin));
    await world?.cleanup();
  });

  it("deletes the websites of an account 30 days after it stopped, and nobody else's", async () => {
    await ensureTallabySite(db, tallabyScope(world.a.sellerId, world.a.a1));
    for (const [values, left] of [[trial(29), 1], [trial(31), 0], [plan(32), 1], [plan(34), 0], [{}, 1]] as const) {
      await wipe();
      const { accountId } = await person(world.a.sellerId, values);
      const other = await person(world.b.sellerId, plan(-5));
      await db.insert(storeChatConversations).values({ accountId, siteId: (await db.select().from(chatSites).where(eq(chatSites.accountId, accountId)))[0]!.id, visitorHash: "a".repeat(64), locale: "ar" });
      await deleteEndedData();
      expect([values, await sitesOf(accountId), await sitesOf(other.accountId)]).toEqual([values, left, 1]);
      // What was bought, and that the trial was used, stays.
      expect(await db.select().from(chatAccounts).where(eq(chatAccounts.id, accountId))).toHaveLength(1);
    }
    expect(await sitesOf(world.a.sellerId)).toBe(1);
  });

  it("waits while somebody is paying, and does nothing while the switch is off", async () => {
    const { accountId } = await person(world.a.sellerId, trial(31));
    await setSwitch(false);
    await deleteEndedData();
    expect(await sitesOf(accountId)).toBe(1);
    await setSwitch(true);
    const [payment] = await db.insert(chatPayments).values({ accountId, item: "start", price: "299.00", amount: "299.00" }).returning({ id: chatPayments.id });
    await deleteEndedData();
    expect(await sitesOf(accountId)).toBe(1);
    await db.delete(chatPayments).where(eq(chatPayments.id, payment!.id));
    await deleteEndedData();
    expect(await sitesOf(accountId)).toBe(0);
  });

  it("deletes only our own old images that nobody uses", async () => {
    const { siteId, accountId } = await person(world.a.sellerId);
    const image = () => `${randomUUID()}.png`;
    const [used, replaced, fresh, lost] = [image(), image(), image(), image()];
    const gone = randomUUID();
    await db.execute(sql`INSERT INTO store_chat_settings (site_id, account_id, config) VALUES (${siteId}, ${accountId}, ${JSON.stringify({ image: `chat/${siteId}/${used}` })}::jsonb) ON CONFLICT (site_id) DO UPDATE SET config = excluded.config`);
    const files: Record<string, { name: string; created_at?: string }[]> = {
      chat: [{ name: siteId }, { name: gone }, { name: "logos" }],
      [`chat/${siteId}`]: [{ name: used, created_at: ago(9) }, { name: replaced, created_at: ago(2) }, { name: fresh, created_at: ago(0.5) }, { name: "notes.txt", created_at: ago(9) }],
      [`chat/${gone}`]: [{ name: lost, created_at: ago(9) }],
    };
    const removed: string[] = [];
    const store: ImageStore = { list: async (folder) => ({ data: files[folder]!, error: null }), remove: async (paths) => (removed.push(...paths), { error: null }) };
    expect(await deleteUnusedImages(store)).toBe(2);
    expect(removed).toEqual([`chat/${siteId}/${replaced}`, `chat/${gone}/${lost}`]);
    await expect(deleteUnusedImages({ ...store, list: async () => ({ data: null, error: new Error("down") }) })).rejects.toThrow();
  });

  it("reads a website again once a day, only with our code on it and an open chat", async () => {
    const scope = await person(world.a.sellerId, trial(-3));
    const other = await person(world.b.sellerId, trial(-3));
    await startReading(scope);
    await startReading(other);
    const set = (values: object) => db.update(chatSiteReads).set({ state: "done", endedAt: ago(1.1), fromFile: false, ...values }).where(eq(chatSiteReads.siteId, scope.siteId));
    const state = async ({ siteId }: { siteId: string }) => (await db.select().from(chatSiteReads).where(eq(chatSiteReads.siteId, siteId)))[0]!.state;
    await db.update(chatSiteReads).set({ state: "done", endedAt: ago(5) }).where(eq(chatSiteReads.siteId, other.siteId));
    await set({});
    await startDailyReadings();
    expect([await state(scope), await state(other)]).toEqual(["done", "done"]);

    await db.update(chatSites).set({ verifiedAt: ago(1) }).where(eq(chatSites.id, scope.siteId));
    for (const no of [{ endedAt: ago(0.9) }, { fromFile: true }]) {
      await set(no);
      await startDailyReadings();
      expect(await state(scope)).toBe("done");
    }
    await set({});
    await db.update(chatAccounts).set(trial(1)).where(eq(chatAccounts.id, scope.accountId));
    await startDailyReadings();
    expect(await state(scope)).toBe("done");
    await db.update(chatAccounts).set(plan(-3)).where(eq(chatAccounts.id, scope.accountId));
    await startDailyReadings();
    expect([await state(scope), await state(other)]).toEqual(["waiting", "done"]);
  });

  it("finds accounts by website, and shows failed readings and payments that need a look", async () => {
    const scope = await person(world.a.sellerId, plan(-3));
    await startReading(scope);
    await db.update(chatSiteReads).set({ state: "stopped", reason: "blocked", endedAt: ago(0) }).where(eq(chatSiteReads.siteId, scope.siteId));
    const values = { accountId: scope.accountId, item: "start", price: "299.00", amount: "299.00" };
    const made = await db.insert(chatPayments).values([{ ...values, state: "paid", paidAt: ago(1), live: true }, { ...values, state: "failed", problem: "wrong_amount" }, values]).returning({ id: chatPayments.id });
    const mine = made.map(({ id }) => id);
    expect(await listOutsideAccounts({ q: scope.host })).toMatchObject({ total: 1, rows: [{ id: scope.accountId, state: "paying", plan: "grow", paid: 299, sites: [{ host: scope.host, verified: false, read: "stopped", reason: "blocked" }] }] });
    expect(await listOutsideAccounts({ q: "100%_no" })).toEqual({ total: 0, rows: [] });
    expect((await listFailedReadings()).rows[0]).toMatchObject({ siteId: scope.siteId, reason: "blocked", answering: false });
    const ids = async (problems: boolean) => (await listOutsidePayments({ problems })).rows.map(({ id }) => id).filter((id) => mine.includes(id)).sort();
    expect([await ids(false), await ids(true)]).toEqual([[mine[0], mine[1]].sort(), [mine[1]]]);
    expect(await readOutsideOverview()).toMatchObject({ on: true, accounts: expect.any(Number), aiUsd: expect.any(Number) });
    await db.delete(chatPayments).where(inArray(chatPayments.id, mine));
  });

  it("closes an account, ends a plan and turns the switch, for admins only and with a record", async () => {
    const { accountId, host } = await person(world.a.sellerId, plan(-10));
    const nobody = world.b.sellerId;
    expect([await closeOutsideAccount(nobody, { accountId, reason }), await endOutsidePlan(nobody, { accountId, reason }), await setOutsideChatSwitch(nobody, false)]).toEqual(Array(3).fill({ success: false, error: "not_admin" }));

    expect(await endOutsidePlan(admin, { accountId, reason })).toEqual({ success: true });
    expect(await endOutsidePlan(admin, { accountId, reason })).toEqual({ success: false, error: "no_plan" });
    expect((await listOutsideAccounts({ q: host })).rows[0]!.state).toBe("ended");
    await deleteEndedData();
    expect(await sitesOf(accountId)).toBe(1);

    expect(await closeOutsideAccount(admin, { accountId, reason })).toEqual({ success: true });
    expect(await closeOutsideAccount(admin, { accountId, reason })).toEqual({ success: false, error: "not_found" });
    // A Tallaby store's own row is never an outside account.
    await ensureTallabySite(db, tallabyScope(world.a.sellerId, world.a.a1));
    expect(await closeOutsideAccount(admin, { accountId: world.a.sellerId, reason })).toEqual({ success: false, error: "not_found" });

    expect(await setOutsideChatSwitch(admin, false)).toEqual({ success: true });
    expect((await readOutsideOverview()).on).toBe(false);
    const log = await db.select({ action: adminAuditLog.action, sellerId: adminAuditLog.sellerId, before: adminAuditLog.before }).from(adminAuditLog).where(eq(adminAuditLog.actorId, admin)).orderBy(adminAuditLog.createdAt);
    expect(log.map(({ action }) => action)).toEqual(["end_chat_plan", "close_chat_account", "set_outside_chat"]);
    expect(log[1]).toMatchObject({ sellerId: null, before: { plan: "grow", websites: [host] } });
  });
});
