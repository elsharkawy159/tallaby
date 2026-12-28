import { logAiMessage } from "@workspace/ai";

/**
 * One row in the AI message log (0225, ROADMAP.md F-187) per turn of an
 * editor chat: the seller's message and the final reply, whatever number of
 * model calls it took (the shared meter logs none of them). The surface fills
 * `turn` once it has checked the store; nothing is logged before that.
 */
export type LoggedTurn = {
  sellerId?: string;
  storeId?: string;
  /** The model that answered, read after the turn. */
  model?: () => string | null;
  /** Photos and files sent with the message. */
  mediaCount?: number;
};

type TurnResult<TView, TError extends string> = { success: true; data: TView } | { success: false; error: TError };

/** Failures of the AI itself. A limit, a bad input or Stop has no answer to read. */
const LOGGED_ERRORS = new Set<string>(["aiFailed", "generic"]);

const messageOf = (input: unknown): string => {
  const message = (input as { message?: unknown } | null)?.message;
  return typeof message === "string" ? message.trim() : "";
};

/** Runs the turn, logs it, and adds the row's id to the view (for Like/Dislike). */
export async function withTurnLog<TView extends { messageId?: string }, TError extends string>(
  feature: string,
  input: unknown,
  run: (turn: LoggedTurn) => Promise<TurnResult<TView, TError>>,
  /** The answer as text: the reply and what it changed. */
  describe: (view: TView) => string,
): Promise<TurnResult<TView, TError>> {
  const turn: LoggedTurn = {};
  const result = await run(turn);
  const message = messageOf(input);
  if (!turn.sellerId || !message) return result;
  if (!result.success && !LOGGED_ERRORS.has(result.error)) return result;
  const messageId = await logAiMessage({
    sellerId: turn.sellerId,
    storeId: turn.storeId ?? null,
    feature,
    refId: turn.storeId ?? null,
    model: turn.model?.() ?? null,
    status: result.success ? "ok" : "error",
    errorCode: result.success ? null : result.error,
    request: message,
    response: result.success ? describe(result.data) : null,
    mediaCount: turn.mediaCount ?? 0,
  });
  return result.success && messageId ? { success: true, data: { ...result.data, messageId } } : result;
}

/** "Reply" then "- change" lines, as Admin shows them. */
export function turnText(reply: string, changes: readonly string[]): string {
  const lines = [...new Set(changes.filter(Boolean))].map((line) => `- ${line}`);
  return [reply.trim(), lines.join("\n")].filter(Boolean).join("\n\n");
}
