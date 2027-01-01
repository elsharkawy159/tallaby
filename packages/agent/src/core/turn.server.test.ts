import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { AiFeature } from "./feature.types";
import type { AiQuota } from "./quota.types";
import { runTurn, type TurnContext, type TurnDeps } from "./turn.server";

const steps: string[] = [];

/** Holds `left` units; the claim is one synchronous step, as one guarded UPDATE is in a database. */
function memoryQuota(left: number) {
  const claims = new Map<string, boolean>();
  const quota: AiQuota = {
    async claim(turnId) {
      steps.push("claim");
      if (claims.get(turnId)) return { ok: true, claimId: turnId };
      if (left <= 0) return { ok: false };
      left -= 1;
      claims.set(turnId, true);
      return { ok: true, claimId: turnId };
    },
    refund: vi.fn(async (claimId: string) => {
      if (!claims.get(claimId)) return;
      claims.set(claimId, false);
      left += 1;
    }),
    balance: async () => left,
  };
  return quota;
}

const feature: AiFeature<string, { word: string }, { text: string }, string> = {
  id: "test_feature",
  system: "rules",
  output: z.object({ text: z.string() }),
  limits: { maxPromptChars: 100, maxOutputTokens: 50, budgetMs: 1000 },
  ready: (input) => (input === "hi" ? "hello" : null),
  facts: vi.fn(async () => {
    steps.push("facts");
    return { word: "blue" };
  }),
  prompt: (input, facts) => `${facts.word} ${input}`,
  check: (output, facts) => (output.text.includes(facts.word) ? { ok: true, answer: output.text } : { ok: false, reason: "no_fact" }),
};

const answers = (text: string) =>
  vi.fn(async (options: { onPartial?: (partial: unknown) => void }) => {
    steps.push("model");
    options.onPartial?.({});
    options.onPartial?.({ text });
    return { object: { text }, usage: { inputTokens: 10, outputTokens: 2 }, modelId: "m" };
  }) as unknown as TurnDeps["generate"] & ReturnType<typeof vi.fn>;

const context = (quota: AiQuota, more: Partial<Omit<TurnContext, "sellerId" | "ownerRef">> = {}): TurnContext => ({ turnId: "t1", sellerId: "s", refId: "store", quota, ...more });

describe("runTurn", () => {
  it("gives a ready answer without facts, a claim or a model call", async () => {
    steps.length = 0;
    const generate = answers("blue");
    expect(await runTurn(feature, "hi", context(memoryQuota(1)), { generate })).toEqual({ status: "ready", answer: "hello" });
    expect(steps).toEqual([]);
  });

  it("reads facts, claims, calls the model once and keeps the claim", async () => {
    steps.length = 0;
    const quota = memoryQuota(1);
    const generate = answers("it is blue");
    const onFirstOutput = vi.fn();
    const result = await runTurn(feature, "color?", context(quota, { onFirstOutput }), { generate, now: () => 5 });
    expect(result).toEqual({ status: "answered", answer: "it is blue", usage: { model: "m", inputTokens: 10, cachedInputTokens: 0, outputTokens: 2, ms: 0 } });
    expect(steps).toEqual(["facts", "claim", "model"]);
    expect(quota.refund).not.toHaveBeenCalled();
    expect(onFirstOutput).toHaveBeenCalledTimes(1);
    expect(generate.mock.calls[0]![0]).toMatchObject({ messageLog: false, tier: "fast", thinkingLevel: "minimal", sellerId: "s", refId: "store" });
  });

  it("calls no model when nothing is left", async () => {
    const generate = answers("blue");
    expect(await runTurn(feature, "x", context(memoryQuota(0)), { generate })).toEqual({ status: "failed", error: "no_quota" });
    expect(generate).not.toHaveBeenCalled();
  });

  it("answers one of two messages sent at once with one reply left", async () => {
    const quota = memoryQuota(1);
    const generate = answers("blue");
    const results = await Promise.all(["a", "b"].map((turnId) => runTurn(feature, "x", context(quota, { turnId }), { generate })));
    expect(results.map((r) => r.status).sort()).toEqual(["answered", "failed"]);
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("gives the claim back once when the model fails or the answer is refused", async () => {
    const failing = vi.fn(async () => Promise.reject(new Error("busy"))) as unknown as TurnDeps["generate"];
    const quota = memoryQuota(1);
    expect(await runTurn(feature, "x", context(quota), { generate: failing })).toEqual({ status: "failed", error: "ai_failed" });
    expect(await runTurn(feature, "x", context(quota, { turnId: "t2" }), { generate: answers("red") })).toMatchObject({ status: "failed", error: "rejected", reason: "no_fact", usage: { model: "m" } });
    expect(quota.refund).toHaveBeenCalledTimes(2);
    expect(await quota.balance()).toBe(1);
  });

  it("refuses and refunds when the check itself throws", async () => {
    const quota = memoryQuota(1);
    const broken = { ...feature, check: () => { throw new Error("bug"); } };
    expect(await runTurn(broken, "x", context(quota), { generate: answers("blue") })).toMatchObject({ error: "rejected", reason: "check_failed" });
    expect(await quota.balance()).toBe(1);
  });

  it("charges nothing when the person leaves", async () => {
    const quota = memoryQuota(1);
    const controller = new AbortController();
    const generate = vi.fn(async () => {
      controller.abort();
      throw new DOMException("stopped", "AbortError");
    }) as unknown as TurnDeps["generate"];
    expect(await runTurn(feature, "x", context(quota, { signal: controller.signal }), { generate })).toEqual({ status: "failed", error: "aborted" });
    expect(await quota.balance()).toBe(1);
  });

  it("keeps the first error when giving back fails", async () => {
    const quota = memoryQuota(1);
    quota.refund = async () => Promise.reject(new Error("db down"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await runTurn(feature, "x", context(quota), { generate: answers("red") })).toMatchObject({ error: "rejected", reason: "no_fact" });
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  it("refuses a prompt that is too long before claiming", async () => {
    steps.length = 0;
    expect(await runTurn(feature, "x".repeat(200), context(memoryQuota(1)), { generate: answers("blue") })).toEqual({ status: "failed", error: "too_long" });
    expect(steps).toEqual(["facts"]);
  });
});
