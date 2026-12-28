import { z } from "zod";
import { CODE_EDITOR_AI_MAX_DRAFT, CODE_EDITOR_AI_MAX_MESSAGE, fixMessage } from "./code-editor-ai.lib";

/**
 * The Code Editor's AI turn (ROADMAP F-142p): one question or change about the
 * open code section. The server reads the saved draft of the session's store;
 * the only file text the client sends is `draft`, for a fix on code that
 * can't be saved yet (shown to the model, never written or logged).
 */
export const codeEditorAiInputSchema = z
  .object({
    /** A Code Editor file id; only `page:<pageId>:<sectionId>` (pageFileId / parseFileId in packages/lib/src/store-sites/site-files.lib.ts) is accepted in this batch. */
    fileId: z.string().min(1).max(200),
    /** Required for `change` and `explain`; optional for `fix`, where the issue is the request. */
    message: z.string().trim().max(CODE_EDITOR_AI_MAX_MESSAGE).default(""),
    mode: z.enum(["change", "explain", "fix"]),
    /** Required for `fix`. */
    issue: z.object({ code: z.string().max(64), message: z.string().max(500), line: z.number().int().min(1).optional() }).optional(),
    uiLocale: z.enum(["ar", "en"]),
    history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(2000) })).max(6).default([]),
    /** `fix` only: the seller's unsaved text of the file, when the save refused it. The server also refuses one past `MAX_CODE_PROMPT_BYTES` bytes. */
    draft: z.string().max(CODE_EDITOR_AI_MAX_DRAFT).optional(),
    /** "Try with the stronger AI" (F-142i); change and fix only, ignored unless the smart tier is set up. */
    escalate: z.literal(true).optional(),
  })
  .superRefine((turn, ctx) => {
    if (turn.draft !== undefined && turn.mode !== "fix") ctx.addIssue({ code: "custom", path: ["draft"], message: "fix_only" });
    if (turn.mode !== "fix") {
      if (!turn.message) ctx.addIssue({ code: "custom", path: ["message"], message: "required" });
    } else if (!turn.issue) {
      ctx.addIssue({ code: "custom", path: ["issue"], message: "required" });
    } else if (fixMessage(turn.issue, turn.message).length > CODE_EDITOR_AI_MAX_MESSAGE) {
      // The engine would cut the request: refuse it instead.
      ctx.addIssue({ code: "custom", path: ["message"], message: "too_long" });
    }
  });

export type CodeEditorAiInput = z.input<typeof codeEditorAiInputSchema>;

/**
 * `file`: the proposed new text of the file (the IDE shows it as a diff against
 * `previousFile` and saves it through the normal save on Accept); null when
 * nothing applied. `previousFile`: the text the proposal was made from: the
 * sent `draft` when there was one (so the diff shows unsaved → fixed), else
 * the saved file.
 */
export type CodeEditorAiView = {
  reply: string;
  file: string | null;
  previousFile: string;
  creditsUsed: number;
  creditsRemaining: number | null;
  rejected: { code: string }[];
  /** Set when the code was refused and a retry with the stronger AI is offered, at this price in points (F-142i). */
  escalate?: { points: number };
  /** The AI message log's row (0225), for Like or Dislike. */
  messageId?: string;
};

/** `stopped`: the seller stopped the turn after the model answered; nothing is shown and the point is given back. */
export type CodeEditorAiError = "notFound" | "readOnly" | "aiUnavailable" | "rateLimited" | "invalidInput" | "aiDailyLimit" | "aiNoCredits" | "aiFailed" | "stopped" | "generic";

export type CodeEditorAiResult = { success: true; data: CodeEditorAiView } | { success: false; error: CodeEditorAiError };
