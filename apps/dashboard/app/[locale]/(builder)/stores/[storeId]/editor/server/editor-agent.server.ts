"use server";

import { noEmit } from "@workspace/agent/site";
import type { EditorAdapter, EditorAgentTurnView } from "@workspace/store-editor";
import type { EditorResult } from "@workspace/store-editor/editor.dto";
import { runEditorAgentSurface } from "./editor-agent-turn.server";

type EditorAgentTurnInput = Parameters<NonNullable<EditorAdapter["agent"]>["turn"]>[0];

/** The website editor's AI agent (ROADMAP F-83c). The body is `runEditorAgentSurface` (`editor-agent-turn.server.ts`); the action runs it without events. */
export async function editorAgentTurn(storeId: string, input: EditorAgentTurnInput): Promise<EditorResult<EditorAgentTurnView>> {
  return runEditorAgentSurface(storeId, input, noEmit);
}
