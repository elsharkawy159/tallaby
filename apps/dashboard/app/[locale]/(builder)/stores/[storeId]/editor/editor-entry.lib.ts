/**
 * Edit with AI (`/editor/ai`) is off in code by owner decision (2026-12-01):
 * the chooser has no card for it (2026-12-03), /editor/ai and `?mode=ai` open the
 * manual editor, and every Edit-with-AI server action refuses before any AI
 * call, upload or credit. Flip to `true` to bring it back (the `editor_agent`
 * switch and an AI provider still apply on top).
 */
export const EDIT_WITH_AI_AVAILABLE: boolean = false;

/**
 * AI inside the Drag & Drop editor (the assistant and "translate with AI") is
 * off in code by owner decision (2026-12-02): nothing shows, and both server
 * actions refuse before any AI call or credit. Filling translations from the
 * code's own texts still works. Flip to `true` to bring both back (the
 * `editor_agent` switch and an AI provider still apply on top).
 */
export const DRAG_DROP_AI_AVAILABLE: boolean = false;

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
 * Which entry `?mode=` asks for (owner, 2026-11-26). With AI off (the
 * `editor_agent` switch, no AI provider, or Edit with AI off in code:
 * `aiAvailable`, default `EDIT_WITH_AI_AVAILABLE`) and UI Blocks and the Code Editor
 * off (`codeBlocks`, F-119f) there is no choice: the editor opens as before. `?mode=manual` opens the editor and `?mode=ai` the AI
 * editor. Any other param is a deep link into the editor (none exists today,
 * but a page, section or part link must never stop at the choice), so it opens
 * the editor too. No param, or only an unknown `mode`, is the choice. Pure.
 */
export function resolveEditorEntry(
  searchParams: SearchParams,
  { aiEnabled, aiAvailable = EDIT_WITH_AI_AVAILABLE, codeBlocks = false }: { aiEnabled: boolean; aiAvailable?: boolean; codeBlocks?: boolean },
): EditorEntry {
  const ai = aiEnabled && aiAvailable;
  if (!ai && !codeBlocks) return "editor";
  const mode = first(searchParams.mode);
  if (mode === "manual") return "editor";
  if (mode === "ai") return ai ? "ai" : "editor";
  const deepLink = Object.entries(searchParams).some(([key, value]) => key !== "mode" && value !== undefined);
  return deepLink ? "editor" : "choose";
}

/** The manual (Drag & Drop) editor, past the choice. */
export const manualEditorHref = (storeId: string) => `/stores/${encodeURIComponent(storeId)}/editor?mode=manual`;

/** The AI editor. */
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
