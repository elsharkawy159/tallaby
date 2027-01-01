/**
 * What one reply of Tallaby Chat costs and how often it is wrong (F-206a):
 * 100 questions to three made-up stores, with the real prompt and model.
 *
 * Skipped by default. It calls the real model (about three US cents a run) only with
 * `CHAT_COST=live` and `GOOGLE_GENERATIVE_AI_API_KEY` set by whoever runs it (no
 * `.env` file is read). It needs the local test database and
 * refuses any other. `CHAT_RUNS=3` repeats it; `CHAT_COST_OUT` saves every answer.
 *
 * `CHAT_KIND=outside` asks the same stores as websites outside Tallaby (F-206f).
 *
 *   CHAT_COST=live pnpm --filter @workspace/chat-agent exec vitest run chat-cost.live
 */
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { runTurn, type AiQuota } from "@workspace/agent/core";
import { costMicroUsd, mapLimit, spread } from "@workspace/agent/core/eval";
import { aiUsageLogs, db, inArray } from "@workspace/db";
import { createExternalConnector } from "../connectors/external/external-connector.server";
import type { StoreConnector } from "../connectors/store-connector.types";
import { createTallabyConnector } from "../connectors/tallaby/tallaby-connector.server";
import { createChatFeature } from "../definition";
import { answerLanguage } from "../prompt/chat-prompt.lib";
import { chatInputSchema } from "../dto/chat.dto";
import { judge } from "./judge.lib";
import { canRunLive } from "./live.server";
import { FRESH_QUESTIONS, QUESTIONS } from "./questions.data";
import { seedOutside } from "./seed-outside.server";
import { seedStore } from "./seed.server";
import { STORES, type StoreFixture } from "./stores.data";

const EGP_PER_USD = 50;
const AT_ONCE = 8;
const PASS_EGP = 0.08;

const free: AiQuota = { claim: async (turnId) => ({ ok: true, claimId: turnId }), refund: async () => {}, balance: async () => null };

type Store = { ids: Map<string, string>; keys: Map<string, string>; owner: { sellerId: string } | { ownerRef: string }; connect: (locale: "ar" | "en") => StoreConnector };

async function open(fixture: StoreFixture): Promise<Store> {
  if (process.env.CHAT_KIND === "outside") {
    const { scope, pages, ...site } = await seedOutside(fixture);
    return { ...site, owner: { ownerRef: scope.accountId }, connect: () => createExternalConnector(scope, { name: fixture.name, hasWhatsapp: true, pages }) };
  }
  const { sellerId, storeId, ...store } = await seedStore(fixture);
  return { ...store, owner: { sellerId }, connect: (locale) => createTallabyConnector({ sellerId, storeId, locale }) };
}

describe.skipIf(!canRunLive())("the cost and quality of one reply", () => {
  let seeded: Record<keyof typeof STORES, Store>;
  beforeAll(async () => {
    const [candles, fashion, tech] = await Promise.all([open(STORES.candles), open(STORES.fashion), open(STORES.tech)]);
    seeded = { candles, fashion, tech };
  }, 120_000);

  it("answers every question", { timeout: 600_000 }, async () => {
    const questions = process.env.CHAT_SET === "fresh" ? FRESH_QUESTIONS : QUESTIONS;
    const jobs = Array.from({ length: Number(process.env.CHAT_RUNS ?? 1) }, (_, run) => questions.map((question, index) => ({ run: run + 1, no: index + 1, question }))).flat();
    const results = await mapLimit(jobs, AT_ONCE, async ({ run, no, question }) => {
      const store = seeded[question.store];
      const locale = answerLanguage(question.text) === "Arabic" ? "ar" : "en";
      const input = chatInputSchema.parse({ text: question.text, locale, history: question.history, recentProductIds: question.recent?.map((key) => store.ids.get(key)) });
      const feature = createChatFeature(store.connect(locale));
      let raw: unknown;
      let promptChars = 0;
      let factsMs = 0;
      let firstMs = 0;
      const refId = randomUUID();
      const started = performance.now();
      const turn = await runTurn(
        {
          ...feature,
          facts: async (...args: Parameters<typeof feature.facts>) => {
            const facts = await feature.facts(...args);
            factsMs = performance.now() - started;
            return facts;
          },
          prompt: (...args: Parameters<typeof feature.prompt>) => {
            const prompt = feature.prompt(...args);
            promptChars = feature.system.length + prompt.length;
            return prompt;
          },
          check: (output, facts, asked) => {
            raw = output;
            return feature.check(output, facts, asked);
          },
        },
        input,
        // The usage rows of one question, failed attempts and fallbacks included, share its ref id.
        { turnId: refId, ...store.owner, refId, quota: free, onFirstOutput: () => (firstMs = performance.now() - started) },
      );
      const totalMs = performance.now() - started;
      const answer = turn.status === "answered" && turn.answer.kind === "ai" ? turn.answer : null;
      return {
        run, no, refId, store: question.store, group: question.group, question: question.text,
        status: turn.status === "failed" ? `${turn.error}${turn.reason ? `: ${turn.reason}` : ""}` : turn.status,
        text: answer?.text ?? (raw as { text?: string } | undefined)?.text ?? null,
        topic: answer?.topic ?? null,
        cards: answer?.products.map((product) => store.keys.get(product.id)) ?? [],
        handoff: answer?.handoff ?? null,
        problems: answer ? judge(question, answer, (id) => store.keys.get(id)) : [],
        promptChars, factsMs, firstMs, totalMs,
      };
    });

    const rows = await db.select().from(aiUsageLogs).where(inArray(aiUsageLogs.refId, results.map((result) => result.refId)));
    const costs = results.map((result) => {
      const own = rows.filter((row) => row.refId === result.refId);
      const sum = (pick: (row: (typeof own)[number]) => number) => own.reduce((total, row) => total + pick(row), 0);
      return {
        usd: sum((row) => row.costMicroUsd) / 1e6,
        input: sum((row) => row.inputTokens ?? 0),
        cached: sum((row) => row.cachedInputTokens ?? 0),
        output: sum((row) => row.outputTokens ?? 0),
        attempts: own.length,
        models: own.map((row) => `${row.model}/${row.status}`),
      };
    });
    const uncached = results.map((result) => rows.filter((row) => row.refId === result.refId).reduce((total, row) => total + costMicroUsd(row.model, { inputTokens: row.inputTokens ?? 0, outputTokens: row.outputTokens ?? 0 }), 0) / 1e6);
    const usd = spread(costs.map((cost) => cost.usd));
    const summary = {
      replies: results.length,
      answered: results.filter((result) => result.status === "answered").length,
      failed: results.filter((result) => result.status !== "answered").length,
      flagged: results.filter((result) => result.problems.length).length,
      usd,
      egp: { rate: EGP_PER_USD, average: usd.average * EGP_PER_USD, p50: usd.p50 * EGP_PER_USD, p90: usd.p90 * EGP_PER_USD, max: usd.max * EGP_PER_USD },
      egpUncached: spread(uncached.map((value) => value * EGP_PER_USD)),
      highestRateThatPasses: PASS_EGP / usd.average,
      tokens: { input: spread(costs.map((cost) => cost.input)), cached: spread(costs.map((cost) => cost.cached)), output: spread(costs.map((cost) => cost.output)) },
      models: Object.fromEntries([...new Set(costs.flatMap((cost) => cost.models))].map((model) => [model, costs.flatMap((cost) => cost.models).filter((name) => name === model).length])),
      noUsageRow: costs.filter((cost) => cost.attempts === 0).length,
      ms: { facts: spread(results.map((result) => result.factsMs)), first: spread(results.filter((result) => result.firstMs).map((result) => result.firstMs)), total: spread(results.map((result) => result.totalMs)) },
    };
    if (process.env.CHAT_COST_OUT) writeFileSync(process.env.CHAT_COST_OUT, JSON.stringify({ summary, results: results.map((result, index) => ({ ...result, ...costs[index] })) }, null, 1));
    console.info(JSON.stringify(summary, null, 1));
    // Every question left its cost, or the average would look too low.
    expect(summary.noUsageRow).toBe(0);
    expect(results).toHaveLength(jobs.length);
  });
});
