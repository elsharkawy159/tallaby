"use server";

import { noEmit } from "@workspace/agent/site";
import type { CodeEditorAiResult } from "./code-editor-ai.dto";
import { runCodeEditorAiSurface } from "./code-editor-ai-turn.server";

/** The Code Editor's AI (ROADMAP F-142p). The body is `runCodeEditorAiSurface` (`code-editor-ai-turn.server.ts`); the action runs it without events. */
export async function codeEditorAiTurn(storeId: string, input: unknown): Promise<CodeEditorAiResult> {
  return runCodeEditorAiSurface(storeId, input, noEmit);
}
