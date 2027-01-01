/**
 * Every question through the whole path a shopper's message takes (F-206b): the
 * saved chat, the seller's own answers, one real reply counted, the real model
 * and the saved answer. Then 50 shoppers at once with 40 replies left.
 *
 * Skipped by default, with the same rules as chat-cost.live.test.ts:
 *
 *   CHAT_COST=live pnpm --filter @workspace/chat-agent exec vitest run chat-route.live
 */
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { mapLimit, spread } from "@workspace/agent/core/eval";
import { aiUsageLogs, and, db, eq, gte, inArray, ne, sellers, storeChatClaims, storeChatMessages, storeChatPeriods } from "@workspace/db";
import { answerShopper, type ChatContext } from "../chat/answer-message.server";
import { saveTurn } from "../conversations/conversations.server";
import { visitorHash } from "../conversations/visitor.server";
import { saveKnowledge } from "../knowledge/knowledge.server";
import { answerLanguage } from "../prompt/chat-prompt.lib";
import { replyAllowance } from "../quota/period.lib";
import { DEFAULT_CHAT_SETTINGS } from "../settings/settings.dto";
import { judge } from "./judge.lib";
import { canRunLive } from "./live.server";
import { OWN_ANSWERS, OWN_QUESTIONS } from "./own-answers.data";
import { FRESH_QUESTIONS, QUESTIONS } from "./questions.data";
import { seedStore, type SeededStore } from "./seed.server";
import { STORES } from "./stores.data";

const EGP_PER_USD = 50;

describe.skipIf(!canRunLive())("a shopper's message, the whole way", () => {
  type Stores = Record<keyof typeof STORES | "own" | "busy", SeededStore>;
  let seeded: Stores;
  const started = new Date();
  const context = (store: SeededStore, text: string): ChatContext => ({
    accountId: store.sellerId, siteId: store.storeId, visitorHash: visitorHash(randomUUID()),
    settings: { ...DEFAULT_CHAT_SETTINGS, dailyCap: 1000 }, locale: answerLanguage(text) === "Arabic" ? "ar" : "en",
  });
  const claims = (store: SeededStore) => db.select({ state: storeChatClaims.state }).from(storeChatClaims).where(and(eq(storeChatClaims.accountId, store.sellerId), ne(storeChatClaims.state, "returned")));
  const used = async (store: SeededStore) => (await db.select({ used: storeChatPeriods.used }).from(storeChatPeriods).where(eq(storeChatPeriods.accountId, store.sellerId)))[0]?.used ?? 0;

  beforeAll(async () => {
    const { candles, fashion, tech } = STORES;
    const [a, b, c, own, busy] = await Promise.all([candles, fashion, tech, candles, candles].map((fixture) => seedStore(fixture)));
    seeded = { candles: a!, fashion: b!, tech: c!, own: own!, busy: busy! };
    await db.update(sellers).set({ plan: "basic" }).where(inArray(sellers.id, Object.values(seeded).map(({ sellerId }) => sellerId)));
    for (const entry of OWN_ANSWERS) expect(await saveKnowledge(own!, { ...entry, isButton: false }, null)).toMatchObject({ ok: true });
  }, 120_000);

  it("answers every question, and counts exactly the replies that were given", { timeout: 300_000 }, async () => {
    const jobs = [...[...QUESTIONS, ...FRESH_QUESTIONS].map((question) => ({ question, store: seeded[question.store] })), ...OWN_QUESTIONS.map((question) => ({ question, store: seeded.own }))];
    const results = await mapLimit(jobs, 8, async ({ question, store }, index) => {
      const shopper = context(store, question.text);
      const earlier = question.history ?? [];
      if (earlier.length) {
        const productIds = (question.recent ?? []).map((key) => store.ids.get(key)!);
        const answer = { kind: "ai" as const, body: earlier[1]!.text, topic: "product", productIds, needsHuman: false };
        await saveTurn(shopper, { turnId: randomUUID(), question: earlier[0]!.text, answer, locale: shopper.locale, askedAt: new Date() }, new Date());
      }
      const at = performance.now();
      const reply = await answerShopper(shopper, { turnId: randomUUID(), text: question.text, locale: shopper.locale });
      const ms = performance.now() - at;
      const problems = reply.kind === "ai" ? judge(question, reply as never, (id) => store.keys.get(id)) : [`not an AI answer: ${reply.kind}`];
      return { no: index + 1, group: index >= jobs.length - OWN_QUESTIONS.length ? "own answers" : question.group, question: question.text, text: reply.kind === "ai" ? reply.text : null, cards: reply.kind === "ai" ? reply.products.map(({ id }) => store.keys.get(id)) : [], handoff: reply.kind === "ai" && reply.handoff, problems, ms };
    });
    const costs = await db.select({ usd: aiUsageLogs.costMicroUsd, model: aiUsageLogs.model, status: aiUsageLogs.status }).from(aiUsageLogs).where(and(gte(aiUsageLogs.createdAt, started.toISOString()), inArray(aiUsageLogs.sellerId, Object.values(seeded).map(({ sellerId }) => sellerId))));
    const summary = {
      asked: results.length,
      flagged: results.filter(({ problems }) => problems.length).length,
      egpPerQuestion: (costs.reduce((sum, { usd }) => sum + usd, 0) / 1e6 / results.length) * EGP_PER_USD,
      calls: Object.fromEntries([...new Set(costs.map(({ model, status }) => `${model}/${status}`))].map((name) => [name, costs.filter(({ model, status }) => `${model}/${status}` === name).length])),
      ms: spread(results.map(({ ms }) => ms)),
    };
    if (process.env.CHAT_COST_OUT) writeFileSync(process.env.CHAT_COST_OUT, JSON.stringify({ summary, results }, null, 1));
    console.info(JSON.stringify(summary, null, 1));
    for (const store of [seeded.candles, seeded.fashion, seeded.tech, seeded.own]) {
      const held = await claims(store);
      const saved = await db.select({ needsHuman: storeChatMessages.needsHuman }).from(storeChatMessages).innerJoin(storeChatClaims, and(eq(storeChatClaims.turnId, storeChatMessages.turnId), eq(storeChatClaims.siteId, storeChatMessages.siteId))).where(and(eq(storeChatMessages.accountId, store.sellerId), eq(storeChatMessages.kind, "ai")));
      expect(held.every(({ state }) => state === "spent")).toBe(true);
      expect(await used(store)).toBe(held.length);
      expect(held).toHaveLength(saved.filter(({ needsHuman }) => !needsHuman).length);
    }
  });

  it("50 shoppers at once with 40 replies left: none lost, none extra", { timeout: 120_000 }, async () => {
    const { period, limit } = replyAllowance("basic", new Date());
    await db.insert(storeChatPeriods).values({ accountId: seeded.busy.sellerId, period, used: limit - 40 });
    const texts = ["عندكم شمعة فانيليا؟", "عايز هدية تحت 300 جنيه", "do you have lavender candles?", "عندكم شمع كبير؟", "وريني ارخص شمعة"];
    const results = await Promise.all(
      Array.from({ length: 50 }, async (_, i) => {
        const text = texts[i % texts.length]!;
        const at = performance.now();
        const reply = await answerShopper(context(seeded.busy, text), { turnId: randomUUID(), text, locale: "ar" });
        return { kind: reply.kind, ms: performance.now() - at };
      }),
    );
    const count = (kind: string) => results.filter((result) => result.kind === kind).length;
    const held = await claims(seeded.busy);
    console.info(JSON.stringify({ ai: count("ai"), closed: count("closed"), failed: count("failed"), counted: held.length, used: await used(seeded.busy), ms: spread(results.filter(({ kind }) => kind === "ai").map(({ ms }) => ms)) }));
    expect(await used(seeded.busy)).toBe(limit - 40 + held.length);
    expect(held.every(({ state }) => state === "spent")).toBe(true);
    expect(held.length).toBeLessThanOrEqual(40);
    expect(count("ai")).toBeGreaterThanOrEqual(held.length);
    expect(count("ai") + count("closed") + count("failed")).toBe(50);
  });
});
