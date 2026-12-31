import type { StreamStructuredOptions } from "@workspace/ai";
import type { ZodType } from "zod";

/** Everything a product gives the core to run one turn (docs/plans/tallaby-chat.md §8). */
export type AiFeature<TInput, TFacts, TOutput, TAnswer> = {
  /** The usage-log key (`ai_usage_logs.feature`). */
  id: string;
  /** The fixed rules. They go first in the request, so the provider can reuse them. */
  system: string;
  output: ZodType<TOutput>;
  /** Keeps the feature on the AI it was priced and tested with. Without it, Admin's choice decides. */
  choice?: StreamStructuredOptions<ZodType>["choice"];
  limits: {
    /** Rules and prompt together. A longer turn is refused before anything is claimed. */
    maxPromptChars: number;
    maxOutputTokens: number;
    /** Time for every model attempt together. */
    budgetMs: number;
  };
  /** An answer that needs no AI, or null. Free. */
  ready(input: TInput): TAnswer | null;
  /** What the model may use. Must be limited to the caller's own tenant. */
  facts(input: TInput, signal?: AbortSignal): Promise<TFacts>;
  prompt(input: TInput, facts: TFacts): string;
  /** Turns the model's output into the answer people see, or refuses it (`reason`: a short code, never text). */
  check(output: TOutput, facts: TFacts, input: TInput): { ok: true; answer: TAnswer } | { ok: false; reason: string };
};
