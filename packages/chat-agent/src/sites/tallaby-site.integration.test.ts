import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chatAccounts, chatSites, db, eq, sql, storeChatClaims, storeChatPeriods, stores } from "@workspace/db";
import { createIsolationWorld, type IsolationWorld } from "../../../lib/src/stores/isolation.fixtures";
import { saveKnowledge } from "../knowledge/knowledge.server";
import { saveChatSettings } from "../settings/settings.server";
import { DEFAULT_CHAT_SETTINGS } from "../settings/settings.dto";
import { tallabyScope } from "./chat-scope";
import { ensureTallabySite } from "./tallaby-site.server";

describe.skipIf(!process.env.TEST_DATABASE_URL)("chat accounts and sites (integration)", () => {
  let world: IsolationWorld;
  const a1 = () => tallabyScope(world.a.sellerId, world.a.a1);
  const a2 = () => tallabyScope(world.a.sellerId, world.a.a2);
  beforeAll(async () => {
    world = await createIsolationWorld(db as never);
  }, 60_000);
  afterAll(async () => world?.cleanup());

  it("makes one account and one site, however often and at once it is asked", async () => {
    const made = await Promise.all(Array.from({ length: 10 }, (_, i) => ensureTallabySite(db, i % 2 ? a1() : a2())));
    expect(made.every(Boolean)).toBe(true);
    expect(await db.select({ id: chatSites.id }).from(chatSites).where(eq(chatSites.accountId, world.a.sellerId))).toHaveLength(2);
    expect(await db.select().from(chatAccounts).where(eq(chatAccounts.id, world.a.sellerId))).toMatchObject([{ sellerId: world.a.sellerId, userId: null }]);
  });

  it("writes nothing for another seller's store", async () => {
    const wrong = tallabyScope(world.b.sellerId, world.a.a1);
    expect(await ensureTallabySite(db, wrong)).toBe(false);
    expect(await saveChatSettings(wrong, DEFAULT_CHAT_SETTINGS)).toBe(false);
    expect(await saveKnowledge(wrong, { question: "س", answer: "ج", isButton: false })).toEqual({ ok: false, error: "not_found" });
  });

  it("refuses a row whose site belongs to another account, in the database itself", async () => {
    await ensureTallabySite(db, a1());
    await ensureTallabySite(db, tallabyScope(world.b.sellerId, world.b.b1));
    const insert = db.insert(storeChatClaims).values({ accountId: world.b.sellerId, siteId: world.a.a1, turnId: randomUUID(), period: "2027-01" });
    await expect(insert).rejects.toMatchObject({ cause: { constraint_name: "store_chat_claims_site_fkey" } });
  });

  it("keeps an outside account of the same person apart, and only one", async () => {
    await ensureTallabySite(db, a1());
    const [outside] = await db.insert(chatAccounts).values({ userId: world.a.sellerId }).returning({ id: chatAccounts.id });
    expect(outside!.id).not.toBe(world.a.sellerId);
    await db.insert(storeChatPeriods).values([{ accountId: outside!.id, period: "trial", used: 7 }, { accountId: world.a.sellerId, period: "p-2027-01-31", used: 1 }]);
    await expect(db.insert(chatAccounts).values({ userId: world.a.sellerId })).rejects.toThrow();
    await expect(db.insert(chatAccounts).values({})).rejects.toThrow();
    await expect(db.insert(chatAccounts).values({ sellerId: world.b.sellerId })).rejects.toThrow();
    await db.delete(chatAccounts).where(eq(chatAccounts.id, outside!.id));
    expect(await db.select().from(storeChatPeriods).where(eq(storeChatPeriods.accountId, outside!.id))).toEqual([]);
  });

  it("loses a deleted store's chat, and only that store's", async () => {
    await saveChatSettings(a1(), DEFAULT_CHAT_SETTINGS);
    await saveChatSettings(a2(), DEFAULT_CHAT_SETTINGS);
    await db.delete(stores).where(eq(stores.id, world.a.a2));
    const left = await db.execute<{ site_id: string }>(sql`SELECT site_id FROM store_chat_settings WHERE account_id = ${world.a.sellerId}`);
    expect(left.map((row) => row.site_id)).toEqual([world.a.a1]);
  });
});
