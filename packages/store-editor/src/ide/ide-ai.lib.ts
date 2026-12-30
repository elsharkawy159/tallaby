/**
 * The Code Editor's AI panel without React (ROADMAP F-142p): which files it
 * works on, what a fix sends, and Accept on the editor's store. Accept only
 * puts the proposed text in the file's buffer (unsaved); the normal save then
 * saves it over the draft version, like any typed change.
 */
import { parseFileId } from "@workspace/lib/store-sites/site-files";
import type { CodeIssueView } from "../adapter.types";
import type { AiChatTransport } from "../ai-chat/ai-chat.types";
import type { IdeAi, IdeAiExtra, IdeAiMode, IdeAiView } from "./ide-adapter.types";
import { isDirty, type IdeBuffer } from "./ide-sync.lib";
import type { IdeStore } from "./ide.store";

/** What the panel keeps of a turn: the answer, and the file and its text when it was asked. */
export type IdeAiTurnView = IdeAiView & { turnId: string; fileId: string; baseText: string };

/** The server's caps (`codeEditorAiInputSchema`). */
const ISSUE_CODE_MAX = 64;
const ISSUE_MESSAGE_MAX = 500;

/** The AI works on a page's code section and on a theme's shared section, not its header or footer: those show the store's own menus. */
export function aiFileSupported(buffer: Pick<IdeBuffer, "id" | "kind"> | null | undefined): boolean {
  const ref = buffer?.kind === "liquid" ? parseFileId(buffer.id) : null;
  return ref?.type === "page" || (ref?.type === "section" && ref.name !== "header" && ref.name !== "footer");
}

/** The problems a fix can be asked for: real ones, not the "and N more" line. */
export function fixableIssues(issues: readonly CodeIssueView[]): CodeIssueView[] {
  return issues.filter((issue) => issue.code !== "more_issues" && issue.message.trim() !== "");
}

/** A problem as a fix turn sends it, within the server's caps. */
export function aiFixIssue(issue: CodeIssueView): NonNullable<IdeAiExtra["issue"]> {
  return {
    code: issue.code.slice(0, ISSUE_CODE_MAX),
    message: issue.message.slice(0, ISSUE_MESSAGE_MAX),
    ...(issue.line !== undefined && issue.line >= 1 && { line: Math.floor(issue.line) }),
  };
}

/** What a turn adds to its message: the open file, the mode, and for a fix the problem. */
export function aiTurnExtra(input: { fileId: string; mode: IdeAiMode; uiLocale: string; issue?: CodeIssueView }): IdeAiExtra {
  const uiLocale = input.uiLocale === "en" ? "en" : "ar";
  if (input.mode === "fix" && input.issue) return { fileId: input.fileId, mode: "fix", issue: aiFixIssue(input.issue), message: "", uiLocale };
  return { fileId: input.fileId, mode: input.mode === "fix" ? "change" : input.mode, uiLocale };
}

/**
 * The chat's transport over the host's: each turn goes for the file open when
 * it is sent (a file the AI can't work on fails with `aiCodeFileOnly`), and its
 * answer keeps that file's id and its text at that moment, for Accept.
 */
export function ideAiTransport(ai: IdeAi, ide: IdeStore, current: () => { mode: IdeAiMode; uiLocale: string }): AiChatTransport<IdeAiTurnView> {
  let turns = 0;
  return async (input, handlers, signal) => {
    const { tabs, buffers } = ide.getState();
    const buffer = tabs.active ? buffers[tabs.active] : undefined;
    if (!buffer || !aiFileSupported(buffer)) return handlers.onError("aiCodeFileOnly");
    const { mode, uiLocale } = current();
    const given = (input.extra ?? null) as Partial<IdeAiExtra> | null;
    let extra: Partial<IdeAiExtra> = aiTurnExtra({ fileId: buffer.id, mode, uiLocale });
    if (given?.mode === "fix" && given.issue) {
      // An unsaved text belongs to the file it was read from: dropped if another file is open now.
      const { draft, ...fix } = given;
      extra = { ...fix, fileId: buffer.id, ...(draft !== undefined && given.fileId === buffer.id && { draft }) };
    }
    if (given?.escalate === true) extra = { ...extra, escalate: true };
    const baseText = buffer.text;
    const turnId = `t${++turns}`;
    await ai.transport(
      { ...input, extra },
      {
        onStep: handlers.onStep,
        onDelta: handlers.onDelta,
        onError: handlers.onError,
        onResult: (view) => handlers.onResult({ ...view, turnId, fileId: buffer.id, baseText }),
      },
      signal,
    );
  };
}

/** The chat's errors when the open file can't be saved before a turn (`storeEditor.ide.ai.errors`). */
export const IDE_AI_SAVE_ERRORS = ["aiSaveIssues", "aiSaveConflict", "aiSaveFailed", "aiFixTooLong"] as const;

/** The server's cap on a fix's unsaved text: the prompt's 24 KB for a code file (`MAX_CODE_PROMPT_BYTES`, `CODE_EDITOR_AI_MAX_DRAFT`). */
const DRAFT_MAX_BYTES = 24 * 1024;

/**
 * Before each turn (as Edit with AI flushes its draft): unsaved edits of the
 * open file go through the editor's normal save, so the AI reads exactly what
 * the seller sees. A file that can't be saved ends the turn with an error key
 * and nothing is sent, except a fix whose save was refused for the code's
 * problems: that turn is sent with the unsaved text as `draft`, so the AI
 * fixes what the seller sees (the server still checks the fixed file). A file
 * the AI can't work on is left to the transport.
 */
export function ideAiBeforeTurn(ide: IdeStore): (turn?: { extra?: unknown }) => Promise<void | { extra: IdeAiExtra }> {
  return async (turn) => {
    const { tabs, buffers } = ide.getState();
    const buffer = tabs.active ? buffers[tabs.active] : undefined;
    if (!buffer || !aiFileSupported(buffer) || !isDirty(buffer)) return;
    const text = buffer.text;
    const outcome = await ide.save(buffer.id);
    if (outcome.ok) return;
    const given = (turn?.extra ?? null) as IdeAiExtra | null;
    if (outcome.reason === "issues" && given?.mode === "fix" && given.issue && given.fileId === buffer.id) {
      // Too long to send: the same stop as a save with problems, with its own hint.
      if (!draftFits(text)) throw "aiFixTooLong";
      return { extra: { ...given, draft: text } };
    }
    throw outcome.reason === "issues" ? "aiSaveIssues" : outcome.reason === "conflict" ? "aiSaveConflict" : "aiSaveFailed";
  };
}

function draftFits(text: string): boolean {
  return text.length <= DRAFT_MAX_BYTES && new TextEncoder().encode(text).length <= DRAFT_MAX_BYTES;
}

/** True when the file's text changed since the turn was asked, so Accept would replace those edits. */
export function aiEditStale(ide: IdeStore, view: IdeAiTurnView): boolean {
  const buffer = ide.getState().buffers[view.fileId];
  return buffer !== undefined && buffer.text !== view.baseText;
}

/**
 * Accept: opens the file and puts the proposed text in its buffer, unsaved.
 * `gone`: the file isn't in the store any more; `nothing`: no proposed text.
 */
export function acceptAiFile(ide: IdeStore, view: IdeAiTurnView): "applied" | "gone" | "nothing" {
  if (view.file === null) return "nothing";
  if (!ide.open(view.fileId)) return "gone";
  ide.setText(view.fileId, view.file);
  return "applied";
}
