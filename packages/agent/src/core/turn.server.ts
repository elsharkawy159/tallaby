import { streamStructured, type AiOwner } from "@workspace/ai";
import type { AiFeature } from "./feature.types";
import type { AiQuota } from "./quota.types";

/**
 * One AI turn, the same for every product: ready answer, facts, claim, one
 * model call, check, and the claim given back when there is no answer.
 * Ids come from the caller's session or request host, never from the client.
 * Prompts and answers are never logged here: usage rows hold ids and counts.
 */

export type TurnContext = AiOwner & {
  /** One per message. The quota uses it so a retry is never charged twice. */
  turnId: string;
  /** `ai_usage_logs.ref_id`, for example the store id. */
  refId: string;
  quota: AiQuota;
  /** Aborted when the person closes the chat: the model call stops and nothing is charged. */
  signal?: AbortSignal;
  /** The model has started to answer. The text itself isn't checked yet, so it isn't passed on. */
  onFirstOutput?: () => void;
};

export type TurnUsage = { model: string; inputTokens: number; cachedInputTokens: number; outputTokens: number; ms: number };

export type TurnError = "no_quota" | "too_long" | "ai_failed" | "rejected" | "aborted";

export type TurnResult<TAnswer> =
  | { status: "ready"; answer: TAnswer }
  | { status: "answered"; answer: TAnswer; usage: TurnUsage }
  | { status: "failed"; error: TurnError; reason?: string; usage?: TurnUsage };

export type TurnDeps = {
  generate: typeof streamStructured;
  now: () => number;
};

/** A failed facts read or claim throws: nothing was answered, and the caller shows its own error. */
export async function runTurn<TInput, TFacts, TOutput, TAnswer>(
  feature: AiFeature<TInput, TFacts, TOutput, TAnswer>,
  input: TInput,
  context: TurnContext,
  overrides: Partial<TurnDeps> = {},
): Promise<TurnResult<TAnswer>> {
  const { generate = streamStructured, now = Date.now } = overrides;
  const { signal, quota } = context;

  const ready = feature.ready(input);
  if (ready !== null) return { status: "ready", answer: ready };

  const facts = await feature.facts(input, signal);
  const prompt = feature.prompt(input, facts);
  if (feature.system.length + prompt.length > feature.limits.maxPromptChars) return { status: "failed", error: "too_long" };
  if (signal?.aborted) return { status: "failed", error: "aborted" };

  const claim = await quota.claim(context.turnId);
  if (!claim.ok) return { status: "failed", error: "no_quota" };

  const fail = async (error: TurnError, more: { reason?: string; usage?: TurnUsage } = {}): Promise<TurnResult<TAnswer>> => {
    try {
      await quota.refund(claim.claimId);
    } catch {
      // The person still gets the real error; the row to repair is found by its claim id.
      console.error(`[agent] ${feature.id}: claim ${claim.claimId} was not given back`);
    }
    return { status: "failed", error, ...more };
  };

  const started = now();
  let output: TOutput;
  let usage: TurnUsage;
  try {
    let seen = false;
    const result = await generate({
      feature: feature.id,
      ...(context.ownerRef === undefined ? { sellerId: context.sellerId } : { ownerRef: context.ownerRef }),
      refId: context.refId,
      // The product logs its own conversation; the text log must never hold a shopper's words.
      messageLog: false,
      tier: "fast",
      choice: feature.choice,
      thinkingLevel: "minimal",
      schema: feature.output,
      system: feature.system,
      content: [{ type: "text", text: prompt }],
      maxOutputTokens: feature.limits.maxOutputTokens,
      budgetMs: feature.limits.budgetMs,
      abortSignal: signal,
      onPartial: () => {
        if (seen) return;
        seen = true;
        context.onFirstOutput?.();
      },
    });
    output = result.object;
    usage = {
      model: result.modelId,
      inputTokens: result.usage.inputTokens ?? 0,
      cachedInputTokens: result.usage.cachedInputTokens ?? 0,
      outputTokens: result.usage.outputTokens ?? 0,
      ms: now() - started,
    };
  } catch {
    // @workspace/ai has already logged the provider error.
    return fail(signal?.aborted ? "aborted" : "ai_failed");
  }

  let checked: ReturnType<typeof feature.check>;
  try {
    checked = feature.check(output, facts, input);
  } catch {
    return fail("rejected", { reason: "check_failed", usage });
  }
  return checked.ok ? { status: "answered", answer: checked.answer, usage } : fail("rejected", { reason: checked.reason, usage });
}
