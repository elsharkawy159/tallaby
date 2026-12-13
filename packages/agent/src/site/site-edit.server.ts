import { aiErrorKind } from "@workspace/ai";
import {
  editorAgentModelOutputSchema,
  editorAgentModelOutputWithSuggestionsSchema,
  runEditorAgentTurn,
  type EditorAgentTurnRequest,
  type EditorAgentTurnResult,
} from "@workspace/store-sections/agent-server";
import type { AiMeter } from "./meter.server";

/**
 * The shared site-edit runner (ROADMAP F-142c): the section engine on the
 * shared AI meter. The caller opens the meter and charges it before calling
 * this (it decides the price and the order); this settles it on success and
 * refunds it when the engine throws. Logs carry counts only.
 */

export const SITE_EDIT_MAX_OUTPUT_TOKENS = 12_000;

export type SiteEditInput = Omit<EditorAgentTurnRequest, "maxModelCalls"> & {
  suggestions?: boolean;
  /** An answer-only turn (e.g. explain, `allowedOps: []`) keeps its point when the reply is not empty. */
  keepPointWithoutChange?: boolean;
};

export type SiteEditOutcome = { ok: true; result: EditorAgentTurnResult; pointsUsed: number } | { ok: false; error: "aiFailed"; kind: string };

export async function runSiteEdit(
  meter: AiMeter,
  remaining: number,
  input: SiteEditInput,
  deps: { runEditorAgentTurn: typeof runEditorAgentTurn } = { runEditorAgentTurn },
): Promise<SiteEditOutcome> {
  const { suggestions, keepPointWithoutChange, ...request } = input;
  const schema = suggestions ? editorAgentModelOutputWithSuggestionsSchema : editorAgentModelOutputSchema;
  try {
    const result = await deps.runEditorAgentTurn(
      { ...request, maxModelCalls: Math.max(1, remaining - meter.calls) },
      {
        callModel: ({ system, text }) =>
          meter.model({ schema: schema as never, system, text, maxOutputTokens: SITE_EDIT_MAX_OUTPUT_TOKENS }),
      },
    );
    const pointsUsed = await meter.settle({
      changed: result.applied.length > 0 || (keepPointWithoutChange === true && result.reply.trim().length > 0),
    });
    return { ok: true, result, pointsUsed };
  } catch (error) {
    console.error("[ai] site edit failed", error instanceof Error ? error.name : "error", { calls: meter.calls });
    await meter.refund();
    return { ok: false, error: "aiFailed", kind: aiErrorKind(error) };
  }
}
