import { z } from "zod";
import { CODE_EDITOR_AI_MAX_MESSAGE, fixMessage } from "./code-editor-ai.lib";

/**
 * The Code Editor's AI turn (ROADMAP F-142p): one question or change about the
 * open code section. The file body is never sent: the server reads the saved
 * draft of the session's store.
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
  })
  .superRefine((turn, ctx) => {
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
 * nothing applied. `previousFile`: the saved text the proposal was made from.
 */
export type CodeEditorAiView = {
  reply: string;
  file: string | null;
  previousFile: string;
  creditsUsed: number;
  creditsRemaining: number | null;
  rejected: { code: string }[];
};

export type CodeEditorAiError = "notFound" | "readOnly" | "aiUnavailable" | "rateLimited" | "invalidInput" | "aiDailyLimit" | "aiNoCredits" | "aiFailed" | "generic";

export type CodeEditorAiResult = { success: true; data: CodeEditorAiView } | { success: false; error: CodeEditorAiError };
