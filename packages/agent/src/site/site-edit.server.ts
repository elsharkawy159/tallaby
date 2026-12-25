import { aiErrorKind } from "@workspace/ai";
import {
  editorAgentModelOutputSchema,
  editorAgentModelOutputWithSuggestionsSchema,
  type EditorAgentModelOutput,
  runEditorAgentTurn,
  type EditorAgentTurnRequest,
  type EditorAgentTurnResult,
} from "@workspace/store-sections/agent-server";
import { SITE_EDIT_SMART_FEATURE } from "./escalation";
import { createReplyDeltas, noEmit, type Emit } from "./events";
import type { AiMeter, AiMeterImage } from "./meter.server";

/**
 * The shared site-edit runner (ROADMAP F-142c): the section engine on the
 * shared AI meter. The caller opens the meter and charges it before calling
 * this (it decides the price and the order); this settles it on success and
 * refunds it when the engine throws. Logs carry counts only.
 */

export const SITE_EDIT_MAX_OUTPUT_TOKENS = 12_000;

/** The most photos one turn shows the model. */
export const MAX_SITE_EDIT_PICTURES = 3;

/** A photo of the turn's `images` with its bytes, for the model to look at. */
export type SiteEditPicture = AiMeterImage & { src: string };

export type SiteEditInput = Omit<EditorAgentTurnRequest, "maxModelCalls" | "seenImages"> & {
  /** Photos the model looks at (at most `MAX_SITE_EDIT_PICTURES`), each one of `images` by its src; both attempts get them. */
  pictures?: readonly SiteEditPicture[];
  suggestions?: boolean;
  /** An answer-only turn (e.g. explain, `allowedOps: []`) keeps its point when the reply is not empty. */
  keepPointWithoutChange?: boolean;
  /**
   * Default `fast`. `smart` is the priced "Try with the stronger AI" turn (F-142i); its call is logged as `site_edit_smart`.
   * A smart turn makes exactly one model call (no engine retry), so its fixed price covers its worst case.
   */
  tier?: "fast" | "smart";
  /** Default `SITE_EDIT_MAX_OUTPUT_TOKENS`. */
  maxOutputTokens?: number;
};

export type SiteEditOutcome = { ok: true; result: EditorAgentTurnResult; pointsUsed: number } | { ok: false; error: "aiFailed"; kind: string };

export async function runSiteEdit(
  meter: AiMeter,
  remaining: number,
  input: SiteEditInput,
  deps: { runEditorAgentTurn: typeof runEditorAgentTurn } = { runEditorAgentTurn },
  emit: Emit = noEmit,
): Promise<SiteEditOutcome> {
  const { suggestions, keepPointWithoutChange, pictures: given = [], tier = "fast", maxOutputTokens = SITE_EDIT_MAX_OUTPUT_TOKENS, ...request } = input;
  const pictures = given.filter((p) => request.images?.some((i) => i.src === p.src)).slice(0, MAX_SITE_EDIT_PICTURES);
  const schema = suggestions ? editorAgentModelOutputWithSuggestionsSchema : editorAgentModelOutputSchema;
  try {
    emit({ type: "step", key: "writing" });
    const result = await deps.runEditorAgentTurn(
      { ...request, ...(pictures.length ? { seenImages: pictures.map((p) => p.src) } : {}), maxModelCalls: tier === "smart" ? 1 : Math.max(1, remaining - meter.calls) },
      {
        callModel: async ({ system, text, attempt }) => {
          if (attempt === 2) emit({ type: "step", key: "fixing" });
          const nextDelta = createReplyDeltas();
          const answer = await meter.model<EditorAgentModelOutput>({
            schema: schema as never,
            system,
            text,
            ...(pictures.length ? { images: pictures.map(({ data, mediaType }) => ({ data, mediaType })) } : {}),
            maxOutputTokens,
            ...(tier === "smart" ? { tier, feature: SITE_EDIT_SMART_FEATURE } : {}),
            onPartial: (partial) => {
              const reply = (partial as { reply?: unknown } | null)?.reply;
              const delta = nextDelta(typeof reply === "string" ? reply : undefined);
              if (delta) emit({ type: "reply_delta", text: delta });
            },
          });
          emit({ type: "step", key: "checking" });
          return answer;
        },
      },
    );
    const pointsUsed = await meter.settle({
      // Photos to pick are an answer the seller uses, like a change.
      changed: result.applied.length > 0 || result.photoAsks.length > 0 || (keepPointWithoutChange === true && result.reply.trim().length > 0),
    });
    return { ok: true, result, pointsUsed };
  } catch (error) {
    console.error("[ai] site edit failed", error instanceof Error ? error.name : "error", { calls: meter.calls });
    await meter.refund();
    return { ok: false, error: "aiFailed", kind: aiErrorKind(error) };
  }
}
