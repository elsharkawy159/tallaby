import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { tallabyScope, type ChatScope } from "../sites/chat-scope";
import { ensureTallabySite } from "../sites/tallaby-site.server";
import { db, eq, inArray, sellers, sql, storeChatClaims, storeChatPeriods, storeChatSettings } from "@workspace/db";
import { createIsolationWorld, type IsolationWorld } from "../../../lib/src/stores/isolation.fixtures";
import { readChatSettings, saveChatSettings, setChatPaused } from "../settings/settings.server";
import { DEFAULT_CHAT_SETTINGS } from "../settings/settings.dto";
import { createReplyQuota } from "./reply-quota.server";

describe.skipIf(!process.env.TEST_DATABASE_URL)("reply quota and settings (integration)", () => {
  let world: IsolationWorld;
  let now = new Date("2027-02-10T10:00:00Z");
  const a1 = () => (tallabyScope(world.a.sellerId, world.a.a1));
  const a2 = () => (tallabyScope(world.a.sellerId, world.a.a2));
  const b1 = () => (tallabyScope(world.b.sellerId, world.b.b1));
  const quota = (scope: ChatScope, dailyCap: number | null = 1000) => createReplyQuota({ ...scope, dailyCap, now: () => now });
  const plan = (sellerId: string, id: string, planExpiresAt: string | null = null) => db.update(sellers).set({ plan: id, planExpiresAt, planGraceUntil: null }).where(eq(sellers.id, sellerId));
  const use = (sellerId: string, used: number, period = "2027-02") => db.insert(storeChatPeriods).values({ accountId: sellerId, period, used }).onConflictDoUpdate({ target: [storeChatPeriods.accountId, storeChatPeriods.period], set: { used } });
  const used = async (scope = a1()) => (await quota(scope).status()).used;

  beforeAll(async () => {
    world = await createIsolationWorld(db as never);
    for (const [seller, store] of [[world.a.sellerId, world.a.a1], [world.a.sellerId, world.a.a2], [world.b.sellerId, world.b.b1]] as const) await ensureTallabySite(db, tallabyScope(seller, store));
  }, 60_000);
  afterAll(async () => world?.cleanup());
  beforeEach(async () => {
    now = new Date("2027-02-10T10:00:00Z");
    const both = [world.a.sellerId, world.b.sellerId];
    await db.delete(storeChatClaims).where(inArray(storeChatClaims.accountId, both));
    await db.delete(storeChatPeriods).where(inArray(storeChatPeriods.accountId, both));
    await Promise.all(both.map((id) => plan(id, "basic")));
  });

  it("gives the last reply to exactly one of 50 messages at once", async () => {
    await use(world.a.sellerId, 999);
    const results = await Promise.all(Array.from({ length: 50 }, (_, i) => quota(i % 2 ? a1() : a2()).claim(randomUUID())));
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(await quota(a1()).status()).toMatchObject({ used: 1000, left: 0, closed: "no_replies" });
    expect(await db.select().from(storeChatClaims).where(eq(storeChatClaims.accountId, world.a.sellerId))).toHaveLength(1);
  }, 30_000);

  it("takes one reply for the same message, however often it is sent", async () => {
    const turn = randomUUID();
    const results = await Promise.all(Array.from({ length: 10 }, () => quota(a1()).claim(turn)));
    expect(new Set(results.map((result) => result.ok && result.claimId)).size).toBe(1);
    expect(await used()).toBe(1);
  });

  it("gives a reply back once, and never a used one", async () => {
    await use(world.a.sellerId, 5);
    const [turn, spent] = [randomUUID(), randomUUID()];
    const claim = await quota(a1()).claim(turn);
    if (!claim.ok) throw new Error("no claim");
    await Promise.all([quota(a1()).refund(claim.claimId), quota(a1()).refund(claim.claimId), quota(a1()).giveBack(turn)]);
    expect(await used()).toBe(5);
    await quota(a1()).claim(spent);
    await quota(a1()).settle(spent);
    await quota(a1()).giveBack(spent);
    expect(await used()).toBe(6);
    // Sent again after a failure: it can be answered, and counts.
    expect((await quota(a1()).claim(turn)).ok).toBe(true);
    expect(await used()).toBe(7);
  });

  it("is shared by a seller's stores and never by two sellers", async () => {
    await quota(a1()).claim(randomUUID());
    await quota(a2()).claim(randomUUID());
    expect([await used(a1()), await used(a2()), await used(b1())]).toEqual([2, 2, 0]);
    const turn = randomUUID();
    const claim = await quota(a1()).claim(turn);
    if (!claim.ok) throw new Error("no claim");
    await quota(b1()).refund(claim.claimId);
    await quota(a2()).giveBack(turn);
    expect(await used()).toBe(3);
  });

  it("follows the plan at once: an upgrade adds the difference, a lapsed plan stops", async () => {
    await use(world.a.sellerId, 1000);
    expect((await quota(a1()).claim(randomUUID())).ok).toBe(false);
    await plan(world.a.sellerId, "pro");
    expect(await quota(a1()).status()).toMatchObject({ limit: 4000, left: 3000 });
    expect((await quota(a1()).claim(randomUUID())).ok).toBe(true);
    await plan(world.a.sellerId, "pro", "2027-01-01T00:00:00Z");
    expect(await quota(a1()).status()).toMatchObject({ limit: 0, closed: "no_replies" });
    expect((await quota(a1()).claim(randomUUID())).ok).toBe(false);
  });

  it("starts again at 00:00 Cairo, and gives an old month's reply back to that month", async () => {
    now = new Date("2027-02-28T21:59:00Z");
    const turn = randomUUID();
    await quota(a1()).claim(turn);
    now = new Date("2027-02-28T22:00:00Z");
    expect(await used()).toBe(0);
    await quota(a1()).claim(randomUUID());
    await quota(a1()).giveBack(turn);
    expect(await used()).toBe(1);
    now = new Date("2027-02-28T21:59:00Z");
    expect(await used()).toBe(0);
  });

  it("holds one store to its own cap a day, also with 20 messages at once", async () => {
    const results = await Promise.all(Array.from({ length: 20 }, () => quota(a1(), 3).claim(randomUUID())));
    expect(results.filter((result) => result.ok)).toHaveLength(3);
    expect(await quota(a1(), 3).status()).toMatchObject({ used: 3, usedToday: 3, closed: "daily_cap" });
    expect((await quota(a2(), 3).claim(randomUUID())).ok).toBe(true);
    now = new Date("2027-02-10T22:00:00Z");
    expect((await quota(a1(), 3).claim(randomUUID())).ok).toBe(true);
  });

  it("keeps settings per store, and writes nothing for another seller's store", async () => {
    expect(await readChatSettings(a1())).toEqual({ pilot: false, paused: false, settings: DEFAULT_CHAT_SETTINGS });
    expect(await saveChatSettings(a1(), { ...DEFAULT_CHAT_SETTINGS, name: "نور", showCredit: false })).toBe(true);
    // As Admin leaves it (settings/pilot-admin.integration.test.ts).
    await db.update(storeChatSettings).set({ pilot: true }).where(eq(storeChatSettings.siteId, world.a.a1));
    await setChatPaused(a1(), true);
    // Plus can't hide the credit.
    expect(await readChatSettings(a1())).toMatchObject({ pilot: true, paused: true, settings: { name: "نور", showCredit: true } });
    await plan(world.a.sellerId, "pro");
    await saveChatSettings(a1(), { ...DEFAULT_CHAT_SETTINGS, showCredit: false });
    expect((await readChatSettings(a1())).settings.showCredit).toBe(false);

    const wrong = tallabyScope(world.b.sellerId, world.a.a1);
    expect(await saveChatSettings(wrong, DEFAULT_CHAT_SETTINGS)).toBe(false);
    expect(await setChatPaused(wrong, false)).toBe(false);
    expect((await readChatSettings(wrong)).pilot).toBe(false);
    expect((await readChatSettings(a1())).pilot).toBe(true);
    expect((await readChatSettings(a2())).pilot).toBe(false);
  });

  it("has a migration that can run again, with row security on every table", async () => {
    const file = readFileSync(path.resolve(__dirname, "../../../db/migrations/0256_store_chat.sql"), "utf8");
    for (let run = 0; run < 2; run++) await db.transaction((tx) => tx.execute(sql.raw(file)));
    const tables = await db.execute(sql`SELECT relname, relrowsecurity FROM pg_class WHERE (relname LIKE 'store_chat_%' OR relname IN ('chat_accounts', 'chat_sites')) AND relkind = 'r'`);
    expect(tables).toHaveLength(8);
    expect([...tables].every((table) => table.relrowsecurity)).toBe(true);
    const [reserved] = await db.execute(sql`SELECT is_reserved_subdomain('chat') AS chat, is_reserved_subdomain('careers') AS careers, is_reserved_subdomain('noor') AS noor`);
    expect(reserved).toEqual({ chat: true, careers: true, noor: false });
  });
});
