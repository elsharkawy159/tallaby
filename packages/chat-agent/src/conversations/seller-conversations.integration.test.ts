import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { tallabyScope, type ChatScope } from "../sites/chat-scope";
import { ensureTallabySite } from "../sites/tallaby-site.server";
import { and, db, eq, products, productTranslations, storeChatClaims } from "@workspace/db";
import { createIsolationWorld, type IsolationWorld } from "../../../lib/src/stores/isolation.fixtures";
import { seedStore } from "../eval/seed.server";
import { STORES } from "../eval/stores.data";
import { readUsageDays, USAGE_DAYS } from "../quota/usage-days.server";
import { saveTurn, type SavedAnswer } from "./conversations.server";
import { clearUnanswered, countUnanswered, listConversations, listUnanswered, readConversation } from "./seller-conversations.server";
import { visitorHash } from "./visitor.server";

const NOW = new Date("2026-12-31T10:00:00Z");
const minutes = (count: number) => new Date(NOW.getTime() - count * 60_000);

describe.skipIf(!process.env.TEST_DATABASE_URL)("the chats as the seller reads them (integration)", () => {
  let world: IsolationWorld;
  const a1 = (): ChatScope => (tallabyScope(world.a.sellerId, world.a.a1));
  const others = (): ChatScope[] => [
    tallabyScope(world.a.sellerId, world.a.a2),
    tallabyScope(world.b.sellerId, world.b.b1),
    tallabyScope(world.b.sellerId, world.a.a1),
  ];
  beforeAll(async () => {
    world = await createIsolationWorld(db as never);
    for (const [seller, store] of [[world.a.sellerId, world.a.a1], [world.a.sellerId, world.a.a2], [world.b.sellerId, world.b.b1]] as const) await ensureTallabySite(db, tallabyScope(seller, store));
  }, 60_000);
  afterAll(async () => world?.cleanup());

  const say = async (scope: ChatScope, visitor: string, question: string, answer: Partial<SavedAnswer>, at: Date) => {
    const turnId = randomUUID();
    await saveTurn({ ...scope, visitorHash: visitorHash(visitor) }, { turnId, question, answer: { kind: "ai", body: "رد", topic: null, productIds: [], needsHuman: false, ...answer }, locale: "ar", askedAt: at }, at);
    return turnId;
  };

  it("lists, opens and clears only this store's chats", async () => {
    const [product] = await db.select({ id: products.id }).from(products).limit(1);
    const visitor = randomUUID();
    await say(a1(), visitor, "عندكم شمع؟", { productIds: product ? [product.id] : [] }, minutes(3));
    const unknown = await say(a1(), visitor, "بتفتحوا الجمعة؟", { needsHuman: true, topic: "unknown" }, minutes(2));
    await say(a1(), visitor, "عايز أكلم حد", { kind: "ready", body: "", topic: "human", needsHuman: true }, minutes(1));

    const { items, next } = await listConversations(a1());
    expect(next).toBeNull();
    expect(items).toMatchObject([{ firstQuestion: "عندكم شمع؟", questions: 3, needsHuman: true, locale: "ar" }]);
    expect(JSON.stringify(items)).not.toContain(visitorHash(visitor));
    const messages = await readConversation(a1(), items[0]!.id, "ar");
    expect(messages!.map(({ role, body }) => [role, body])).toEqual([["user", "عندكم شمع؟"], ["assistant", "رد"], ["user", "بتفتحوا الجمعة؟"], ["assistant", "رد"], ["user", "عايز أكلم حد"], ["assistant", ""]]);

    // Asking for a person is not a missing answer.
    expect((await listUnanswered(a1())).items).toMatchObject([{ turnId: unknown, question: "بتفتحوا الجمعة؟" }]);
    for (const other of others()) {
      expect((await listConversations(other)).items).toEqual([]);
      expect(await readConversation(other, items[0]!.id, "ar")).toBeNull();
      expect([(await listUnanswered(other)).items, await countUnanswered(other)]).toEqual([[], 0]);
      expect(await clearUnanswered(other, unknown)).toBe(false);
    }
    expect(await countUnanswered(a1())).toBe(1);
    expect([await clearUnanswered(a1(), unknown), await clearUnanswered(a1(), unknown)]).toEqual([true, false]);
    expect(await countUnanswered(a1())).toBe(0);
    // The shopper still wants a person.
    expect((await listConversations(a1())).items[0]!.needsHuman).toBe(true);
  });

  it("names a shown product only when it is this store's own", async () => {
    const [candles, fashion] = await Promise.all([seedStore(STORES.candles), seedStore(STORES.fashion)]);
    const mine = [...candles.ids.values()][0]!;
    const foreign = [...fashion.ids.values()][0]!;
    await say(candles, randomUUID(), "وريني", { productIds: [foreign, mine] }, minutes(5));
    const [chat] = (await listConversations(candles)).items;
    const [title] = await db.select({ title: productTranslations.title }).from(productTranslations).where(and(eq(productTranslations.productId, mine), eq(productTranslations.locale, "ar")));
    expect(title!.title).toBeTruthy();
    expect((await readConversation(candles, chat!.id, "ar"))!.at(-1)!.products).toEqual([title!.title]);
  });

  it("pages without losing or repeating a chat, also when two end at the same moment", async () => {
    const scope = tallabyScope(world.a.sellerId, world.a.a2);
    await Promise.all(Array.from({ length: 23 }, (_, i) => say(scope, randomUUID(), `سؤال ${i}`, { needsHuman: true }, minutes(Math.floor(i / 4)))));
    for (const list of [listConversations, listUnanswered]) {
      const first = await list(scope);
      const second = await list(scope, first.next);
      expect([first.items.length, second.items.length, second.next]).toEqual([20, 3, null]);
      const keys = [...first.items, ...second.items].map((item) => ("id" in item ? item.id : item.turnId));
      expect(new Set(keys).size).toBe(23);
      expect((await list(scope, "' OR 1=1|x")).items).toEqual(first.items);
    }
  });

  it("counts the store's own replies by Cairo day, without the ones given back", async () => {
    const claim = (scope: ChatScope, at: string, state = "spent") => ({ ...scope, turnId: randomUUID(), period: "2026-12", state, createdAt: at });
    await db.insert(storeChatClaims).values([
      claim(a1(), "2026-12-31T08:00:00Z"),
      claim(a1(), "2026-12-31T08:01:00Z", "returned"),
      // 00:30 on the 31st in Cairo.
      claim(a1(), "2026-12-30T22:30:00Z"),
      claim(a1(), "2026-12-30T12:00:00Z"),
      claim(others()[0]!, "2026-12-31T08:00:00Z"),
    ]);
    const days = await readUsageDays(a1(), NOW);
    expect(days).toHaveLength(USAGE_DAYS);
    expect(days.slice(-3)).toEqual([{ day: "2026-12-29", replies: 0 }, { day: "2026-12-30", replies: 1 }, { day: "2026-12-31", replies: 2 }]);
  });
});
