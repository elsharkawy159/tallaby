/**
 * Edit with AI (`/editor/ai`): a simple page of its own, the chat on one side
 * and the store preview on the other. On again by owner decision (2026-12-25,
 * ROADMAP F-153): the chooser's "Edit website with AI" card and the top bar's
 * switch open it. The `editor_agent` switch and an AI provider still apply on
 * top. Set to `false` to hide it: /editor/ai and `?mode=ai` then open the
 * manual editor, the card opens the Drag & Drop chat instead, and every
 * Edit-with-AI server action refuses before any AI call, upload or credit.
 */
export const EDIT_WITH_AI_AVAILABLE: boolean = true;

/**
 * AI inside the Drag & Drop editor (the assistant and "translate with AI").
 * Off from 2026-12-02; on again by owner decision (2026-12-15, ROADMAP
 * F-146g), beside the Edit with AI page (F-153). `?ai=1` opens the editor with
 * the chat open (`aiChatEditorHref`). The `editor_agent` switch and an AI provider still
 * apply on top. Set to `false` to hide both again: both server actions then
 * refuse before any AI call or credit.
 */
export const DRAG_DROP_AI_AVAILABLE: boolean = true;

/**
 * UI Blocks (`/editor/blocks`, F-119g) is hidden for now by owner decision
 * (2026-12-15, ROADMAP F-146g): one central editor (Drag & Drop with AI)
 * comes first. While `false` the chooser has no UI Blocks card, no link or
 * button leads there, and /editor/blocks opens Drag & Drop. Its code stays;
 * Paste code, My Blocks and the Code Editor keep working. Flip to `true` to
 * bring it back (the `code_blocks` switch still applies on top).
 */
export const UI_BLOCKS_AVAILABLE: boolean = false;

/**
 * AI inside the Code Editor (change, fix or explain the open code section) is
 * off in code until its eval passes (ROADMAP F-142u): the server action refuses
 * before any AI call or credit. Flip to `true` to turn it on (the
 * `editor_agent` and `code_sections` switches and an AI provider still apply on top).
 */
export const CODE_EDITOR_AI_AVAILABLE: boolean = false;

/** What /stores/[storeId]/editor shows: the (Drag & Drop) editor, a redirect to the AI editor, or the choice of ways to edit. */
export type EditorEntry = "editor" | "ai" | "choose";

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value);

/**
 * Where the chooser's "Edit website with AI" card goes: the Edit with AI page
 * (F-153), else Drag & Drop with its chat open (F-146g), or null for no card. Pure.
 */
export function aiCardHref(
  storeId: string,
  { aiEnabled, aiAvailable = EDIT_WITH_AI_AVAILABLE, chatAvailable = DRAG_DROP_AI_AVAILABLE }: { aiEnabled: boolean; aiAvailable?: boolean; chatAvailable?: boolean },
): string | null {
  if (!aiEnabled) return null;
  if (aiAvailable) return aiEditorHref(storeId);
  return chatAvailable ? aiChatEditorHref(storeId) : null;
}

/** Whether AI is on and the Drag & Drop editor has its chat (F-146g). Pure. */
export function showAiChatCard({ aiEnabled, chatAvailable = DRAG_DROP_AI_AVAILABLE }: { aiEnabled: boolean; chatAvailable?: boolean }): boolean {
  return aiEnabled && chatAvailable;
}

/** Whether the editor link asks to open with the AI chat open (`?ai=1`, `aiChatEditorHref`). Pure. */
export const opensAiChat = (searchParams: SearchParams): boolean => first(searchParams.ai) === "1";

/**
 * Which entry `?mode=` asks for (owner, 2026-11-26). The choice shows only
 * while there is more than one way to edit: AI is on (`aiEnabled`: the
 * `editor_agent` switch and an AI provider) with either the Drag & Drop chat
 * (`chatAvailable`, default `DRAG_DROP_AI_AVAILABLE`; F-146g) or the AI editor
 * (`aiAvailable`, default `EDIT_WITH_AI_AVAILABLE`) on in code, or the Code
 * Editor is on (`codeBlocks`, F-119f). Otherwise the editor opens as before.
 * `?mode=manual` opens the editor, and `?mode=ai` the AI editor only while
 * that is on. Any other param is a deep link into the editor (`?ai=1`, a page,
 * section or part link must never stop at the choice), so it opens the editor
 * too. No param, or only an unknown `mode`, is the choice. Pure.
 */
export function resolveEditorEntry(
  searchParams: SearchParams,
  {
    aiEnabled,
    aiAvailable = EDIT_WITH_AI_AVAILABLE,
    chatAvailable = DRAG_DROP_AI_AVAILABLE,
    codeBlocks = false,
  }: { aiEnabled: boolean; aiAvailable?: boolean; chatAvailable?: boolean; codeBlocks?: boolean },
): EditorEntry {
  const aiEditor = aiEnabled && aiAvailable;
  if (!aiEditor && !showAiChatCard({ aiEnabled, chatAvailable }) && !codeBlocks) return "editor";
  const mode = first(searchParams.mode);
  if (mode === "manual") return "editor";
  if (mode === "ai") return aiEditor ? "ai" : "editor";
  const deepLink = Object.entries(searchParams).some(([key, value]) => key !== "mode" && value !== undefined);
  return deepLink ? "editor" : "choose";
}

/** The manual (Drag & Drop) editor, past the choice. */
export const manualEditorHref = (storeId: string) => `/stores/${encodeURIComponent(storeId)}/editor?mode=manual`;

/** Drag & Drop with its AI chat open (F-146g). */
export const aiChatEditorHref = (storeId: string) => `${manualEditorHref(storeId)}&ai=1`;

/** The Edit with AI page (F-153). */
export const aiEditorHref = (storeId: string) => `/stores/${encodeURIComponent(storeId)}/editor/ai`;

/** UI Blocks and the Code Editor (F-119), on the same draft. */
export const blocksEditorHref = (storeId: string) => `/stores/${encodeURIComponent(storeId)}/editor/blocks`;
export const codeEditorHref = (storeId: string) => `/stores/${encodeURIComponent(storeId)}/editor/code`;

/** The Code Editor with one file open (`header`, `footer`, `theme`, `card` or any file id). `convert`: also asks to turn a Drag & Drop header or footer into code. */
export const codeFileHref = (storeId: string, file: string, { convert = false }: { convert?: boolean } = {}) =>
  `${codeEditorHref(storeId)}?file=${encodeURIComponent(file)}${convert ? "&convert=1" : ""}`;

/** File ids are short: "header", "page:<page id>:<section id>". */
const MAX_FILE_ID = 200;

/** What a `codeFileHref` link asks for. The editor ignores a file the store doesn't have. Pure. */
export function codeFileLink(searchParams: SearchParams): { openFile?: string; askConvert?: true } {
  const file = first(searchParams.file);
  if (!file || file.length > MAX_FILE_ID) return {};
  return { openFile: file, ...(first(searchParams.convert) === "1" && { askConvert: true }) };
}

/** What those two pages do: 404 without the website builder, the editor with their switches off, else the page. */
export function codeModeGate({ builderEnabled, codeBlocks }: { builderEnabled: boolean; codeBlocks: boolean }): "notFound" | "editor" | "show" {
  if (!builderEnabled) return "notFound";
  return codeBlocks ? "show" : "editor";
}
