import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { tallabyScope } from "./sites/chat-scope";
import { ensureTallabySite } from "./sites/tallaby-site.server";
import { db, eq, storeChatClaims, storeChatConversations, storeChatMessages, storeChatPeriods } from "@workspace/db";
import { createIsolationWorld, type IsolationWorld } from "../../lib/src/stores/isolation.fixtures";
import { cleanUpStoreChat } from "./cleanup.server";

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const DAY = 24 * 60;

describe.skipIf(!process.env.TEST_DATABASE_URL)("the daily chat job (integration)", () => {
  let world: IsolationWorld;
  beforeAll(async () => {
    world = await createIsolationWorld(db as never);
    for (const [seller, store] of [[world.a.sellerId, world.a.a1], [world.a.sellerId, world.a.a2], [world.b.sellerId, world.b.b1]] as const) await ensureTallabySite(db, tallabyScope(seller, store));
  }, 60_000);
  afterAll(async () => world?.cleanup());

  const stateOf = async (sellerId: string) => (await db.select({ state: storeChatClaims.state }).from(storeChatClaims).where(eq(storeChatClaims.accountId, sellerId))).map(({ state }) => state).sort();
  const usedBy = async (sellerId: string) => (await db.select({ period: storeChatPeriods.period, used: storeChatPeriods.used }).from(storeChatPeriods).where(eq(storeChatPeriods.accountId, sellerId))).sort((a, b) => a.period.localeCompare(b.period));

  it("gives a lost reply back once, to its own account and month, and leaves one being answered", async () => {
    const { a, b } = world;
    await db.insert(storeChatPeriods).values([
      { accountId: a.sellerId, period: "2027-01", used: 5 },
      { accountId: a.sellerId, period: "2027-02", used: 5 },
      { accountId: b.sellerId, period: "2027-02", used: 1 },
    ]);
    const claim = (seller: { sellerId: string }, storeId: string, period: string, state: string, minutes: number) => ({ accountId: seller.sellerId, siteId: storeId, turnId: randomUUID(), period, state, createdAt: ago(minutes) });
    await db.insert(storeChatClaims).values([
      claim(a, a.a1, "2027-01", "open", 30),
      claim(a, a.a1, "2027-02", "open", 11),
      claim(a, a.a2, "2027-02", "open", 11),
      claim(a, a.a1, "2027-02", "open", 5),
      claim(a, a.a1, "2027-02", "spent", 60),
      claim(b, b.b1, "2027-02", "spent", 60),
    ]);
    // Two runs at once, then a third.
    await Promise.all([cleanUpStoreChat(), cleanUpStoreChat()]);
    await cleanUpStoreChat();
    expect(await stateOf(a.sellerId)).toEqual(["open", "returned", "returned", "returned", "spent"]);
    expect(await usedBy(a.sellerId)).toEqual([
      { period: "2027-01", used: 4 },
      { period: "2027-02", used: 3 },
    ]);
    expect([await stateOf(b.sellerId), await usedBy(b.sellerId)]).toEqual([["spent"], [{ period: "2027-02", used: 1 }]]);
  });

  it("deletes a chat with its messages 90 days after the last one, and keeps a newer one", async () => {
    const scope = tallabyScope(world.a.sellerId, world.a.a1);
    const chat = async (minutes: number) => {
      const [row] = await db.insert(storeChatConversations).values({ ...scope, visitorHash: "a".repeat(64), locale: "ar", createdAt: ago(200 * DAY), lastMessageAt: ago(minutes) }).returning({ id: storeChatConversations.id });
      await db.insert(storeChatMessages).values({ ...scope, conversationId: row!.id, turnId: randomUUID(), role: "user", kind: "user", body: "?" });
      return row!.id;
    };
    const [, recent] = [await chat(91 * DAY), await chat(89 * DAY)];
    await db.insert(storeChatClaims).values({ ...scope, turnId: randomUUID(), period: "2026-09", state: "spent", createdAt: ago(91 * DAY) });
    const before = (await stateOf(scope.accountId)).length;
    await cleanUpStoreChat();
    const kept = (table: typeof storeChatConversations | typeof storeChatMessages) => db.select().from(table).where(eq(table.accountId, scope.accountId));
    expect((await kept(storeChatConversations)).map(({ id }) => id)).toEqual([recent]);
    expect(await kept(storeChatMessages)).toHaveLength(1);
    expect(await stateOf(scope.accountId)).toHaveLength(before - 1);
  });
});
