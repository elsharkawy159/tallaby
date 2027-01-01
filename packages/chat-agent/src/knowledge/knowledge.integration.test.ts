import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { tallabyScope, type ChatScope } from "../sites/chat-scope";
import { db, eq, products, sellerProductCategories, sellers } from "@workspace/db";
import { createIsolationWorld, type IsolationWorld } from "../../../lib/src/stores/isolation.fixtures";
import { createTallabyConnector } from "../connectors/tallaby/tallaby-connector.server";
import { seedStore, type SeededStore } from "../eval/seed.server";
import { STORES } from "../eval/stores.data";
import { findFacts } from "../facts/find-facts";
import { chatPrompt } from "../prompt/chat-prompt.lib";
import { deleteKnowledge, readKnowledge, saveKnowledge } from "./knowledge.server";

const entry = (question: string, isButton = false) => ({ question, answer: "نعم", isButton });

describe.skipIf(!process.env.TEST_DATABASE_URL)("the seller's own answers (integration)", () => {
  let world: IsolationWorld, fashion: SeededStore;
  const a1 = () => (tallabyScope(world.a.sellerId, world.a.a1));
  const a2 = () => (tallabyScope(world.a.sellerId, world.a.a2));
  const b1 = () => (tallabyScope(world.b.sellerId, world.b.b1));
  beforeAll(async () => {
    [world, fashion] = await Promise.all([createIsolationWorld(db as never), seedStore(STORES.fashion)]);
  }, 60_000);
  afterAll(async () => world?.cleanup());

  it("belongs to one store: no other reads, changes or deletes it", async () => {
    const saved = await saveKnowledge(a1(), entry("بتغلفوا هدايا؟"));
    if (!saved.ok) throw new Error(saved.error);
    const ask = (scope: ChatScope) => createTallabyConnector({ sellerId: scope.accountId, storeId: scope.siteId, locale: "ar" }).knowledge("تغليف هدايا");
    expect(await ask(a1())).toHaveLength(1);
    expect([await ask(a2()), await ask(b1())]).toEqual([[], []]);
    for (const other of [a2(), b1(), tallabyScope(world.b.sellerId, world.a.a1)]) {
      expect(await saveKnowledge(other, entry("x"), saved.id)).toEqual({ ok: false, error: "not_found" });
      expect(await deleteKnowledge(other, saved.id)).toBe(false);
    }
    expect(await readKnowledge(a1())).toMatchObject([{ question: "بتغلفوا هدايا؟" }]);
    expect(await deleteKnowledge(a1(), saved.id)).toBe(true);
    expect(await saveKnowledge(a1(), entry("x"), randomUUID())).toEqual({ ok: false, error: "not_found" });
  });

  it("holds the plan's limit with many saves at once, and four buttons", async () => {
    // The Free plan: 20.
    await db.update(sellers).set({ plan: "free" }).where(eq(sellers.id, world.a.sellerId));
    const results = await Promise.all(Array.from({ length: 25 }, (_, i) => saveKnowledge(a2(), entry(`سؤال ${i}`, i < 6))));
    const rows = await readKnowledge(a2());
    expect(rows).toHaveLength(20);
    expect(rows.filter((row) => row.isButton)).toHaveLength(4);
    expect(results.filter((result) => !result.ok && result.error === "too_many_buttons").length).toBeGreaterThanOrEqual(1);
    // At the limit an entry can still be changed.
    expect((await saveKnowledge(a2(), entry("جديد", rows[0]!.isButton), rows[0]!.id)).ok).toBe(true);
    expect(await saveKnowledge(a2(), entry("زيادة"))).toEqual({ ok: false, error: "limit" });
  }, 30_000);

  it("never sends a hidden product or category to the AI, not even as a recent product", async () => {
    const scope = { sellerId: fashion.sellerId, storeId: fashion.storeId, locale: "ar" as const };
    const [bag, tee, sneaker] = ["bag", "tee", "sneaker"].map((key) => fashion.ids.get(key)!) as [string, string, string];
    const [bags] = await db.select({ id: products.sellerCategoryId }).from(products).where(eq(products.id, bag));
    // A category inside the hidden one is hidden too.
    const [inside] = await db.insert(sellerProductCategories).values({ sellerId: fashion.sellerId, storeId: fashion.storeId, name: "Inner", nameAr: "داخلي", parentId: bags!.id }).returning({ id: sellerProductCategories.id });
    await db.update(products).set({ sellerCategoryId: inside!.id }).where(eq(products.id, sneaker));
    const chat = createTallabyConnector(scope, { hiddenProductIds: [tee], hiddenCategoryIds: [bags!.id!] });
    expect(await chat.productsByIds([bag, tee, sneaker])).toEqual([]);
    const facts = await findFacts(chat, { text: "الشنطة الكروس دي موجودة؟", history: [{ role: "user", text: "شنطة" }], recentProductIds: [bag] });
    expect(chatPrompt({ text: "x", history: [] }, facts)).not.toContain("شنطة كروس");
    expect((await createTallabyConnector(scope).productsByIds([bag, tee, sneaker])).length).toBe(3);
  });

  it("answers from what the seller allows only", async () => {
    const scope = { sellerId: fashion.sellerId, storeId: fashion.storeId, locale: "ar" as const };
    const off = createTallabyConnector(scope, { use: { returns: false, delivery: false, payment: false, about: false } });
    expect(await off.info()).toMatchObject({ about: null, returnPolicy: null, shippingPolicy: null, payment: { methods: [] } });
    expect(await off.delivery("الشحن للقاهرة")).toBeNull();
    const facts = await findFacts(off, { text: "الشحن للقاهرة بكام", history: [], recentProductIds: [] }, false);
    expect(facts.products).toEqual([]);
    expect(chatPrompt({ text: "x", history: [] }, facts)).toContain("Delivery: not written by the store");
  });
});
