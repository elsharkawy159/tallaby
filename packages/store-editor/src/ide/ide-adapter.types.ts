/**
 * What the Code Editor needs from its host (ROADMAP F-119f, code-blocks design
 * §7.2). Like `EditorAdapter`, every method closes over the store, so none
 * takes a store id, and the host checks the store and the switches again on
 * every call. The editor reads and writes the store's one draft through it:
 * the same draft Drag & Drop and UI Blocks edit.
 */
import type { PageContent } from "@workspace/store-sections";
import type { CodeProps, SavedBlock, StorePart } from "@workspace/lib/store-sites/blocks";
import type { ThemeImportResult } from "@workspace/lib/store-sites/theme-package";
import type { CodeValues, SiteDraft, SiteFile, SiteVersions, SiteVersionsPatch } from "@workspace/lib/store-sites/site-files";
import type { CodeIssueView, CodePreviewInput, CodePreviewView, DraftVersions } from "../adapter.types";
import type { AiChatTransport } from "../ai-chat/ai-chat.types";
import type { EditorErrorKey, EditorResult } from "../editor.dto";

/**
 * One AI turn's answer about the open code section (ROADMAP F-142p), as the
 * host's `code_editor` route sends it. `file`: the proposed new text (shown as
 * a diff against `previousFile`, the saved text it was made from); null when
 * nothing changed (an explanation, or a change that applied nothing).
 */
export type IdeAiView = {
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

export type IdeAiMode = "change" | "explain" | "fix";

/**
 * What the editor adds to each turn (`AiChatTurnInput.extra`): the host sends
 * it with the turn's `message` and `history`. `message` is set only for a fix,
 * where the seller added nothing to the problem (the server writes the request).
 */
export type IdeAiExtra = {
  fileId: string;
  mode: IdeAiMode;
  issue?: { code: string; message: string; line?: number };
  message?: string;
  uiLocale: "ar" | "en";
  /** Fix only: the file's unsaved text, when the save refused it because of its problems (the AI fixes that text). */
  draft?: string;
  /** "Try with the stronger AI" (F-142i): the resent turn asks for it; the server decides and prices it. */
  escalate?: true;
};

/** The Code Editor's AI panel. Absent: no panel (the host gives it only when the AI is on for this seller). */
export type IdeAi = { transport: AiChatTransport<IdeAiView> };

/** The editor's own errors (`storeEditor.ide.errors`) besides the shared ones (`storeEditor.errors`). */
export const IDE_ERROR_KEYS = [
  "codeTooLarge",
  "blockTooLarge",
  "tooManySections",
  "tooManyBlocks",
  "noOriginal",
  "notCode",
  "noProductLists",
  "invalidName",
  /** This editor's own: the action writes into a file whose unsaved text can't be saved. */
  "saveFileFirst",
  // Shared theme files (F-148).
  "fileInUse",
  "fileNameTaken",
  "fileNameInvalid",
  // Theme ZIPs (F-148h).
  "zipInvalid",
  "zipTooBig",
  "zipEmpty",
] as const;
export type IdeErrorKey = EditorErrorKey | (typeof IDE_ERROR_KEYS)[number];

export type IdeResult<T> = { success: true; data: T } | { success: false; error: IdeErrorKey; issues?: CodeIssueView[] };

/** The draft and the versions its saves are checked against; the files are a view of it (`siteFiles`). A host may leave the theme's shared code out of the sections (`withoutSharedFiles`). */
export type IdeSite = { draft: SiteDraft; versions: SiteVersions };

export type ThemeFileType = "section" | "snippet";
export type IdePart = "header" | "footer" | "card";
/** A part's version as the client saw it: the header's and footer's shared number; the card's `cardVersion`, null for the original card. */
export type IdePartVersion = number | string | null;
export type IdePartState = StorePart<unknown>["state"];

/** The product card drawn for a list of products. */
export type CardPreviewInput = Omit<CodePreviewInput, "pageId" | "productId"> & {
  /** The products to draw; the host drops any the store doesn't show. None left = the demo product. */
  productIds: string[];
};
export type CardPreviewView = Omit<CodePreviewView, "html" | "tree"> & {
  /** Cleaned HTML by product id. */
  cards: Record<string, string>;
  /** By product id too, when the card has store elements (as `CodePreviewView.tree`). */
  trees?: Record<string, NonNullable<CodePreviewView["tree"]>>;
};

export type IdeAdapter = {
  load(): Promise<IdeResult<IdeSite>>;
  /** Only the version numbers, to notice a change made elsewhere. */
  versions(): Promise<EditorResult<DraftVersions>>;
  /**
   * Saves one file over `baseVersion` (`fileVersion`). `file`: the file as it
   * is now stored (a save tidies it); null when something else changed it at
   * the same moment.
   */
  saveFile(input: { fileId: string; text: string; baseVersion: number | string }): Promise<IdeResult<{ versions: SiteVersionsPatch; file: SiteFile | null }>>;
  /**
   * Saves what the seller filled in (settings and blocks) of one code file,
   * never its code. `values`: as they are now stored (a save cleans them);
   * null when something else changed the file at the same moment.
   */
  saveValues(input: { fileId: string; values: CodeValues; baseVersion: number | string }): Promise<IdeResult<{ versions: SiteVersionsPatch; values: CodeValues | null }>>;
  /** Adds, removes or (both at once) renames a shared section or snippet of the theme, over the design system's version. */
  changeThemeFile(input: { type: ThemeFileType; add?: { name: string; text: string }; remove?: string; version: number }): Promise<IdeResult<null>>;
  sections: {
    /** A new code section after `afterSectionId` (null = first). */
    add(input: { pageId: string; afterSectionId: string | null; code: CodeProps; version: number }): Promise<IdeResult<{ draftVersion: number; sectionId: string }>>;
    remove(input: { pageId: string; sectionId: string; version: number }): Promise<IdeResult<{ draftVersion: number }>>;
    move(input: { pageId: string; sectionId: string; toIndex: number; version: number }): Promise<IdeResult<{ draftVersion: number }>>;
    setHidden(input: { pageId: string; sectionId: string; hidden: boolean; version: number }): Promise<IdeResult<{ draftVersion: number }>>;
    /** The whole page, as Drag & Drop saves it: duplicate, rename, replace with code and undoing a delete. */
    savePage(input: { pageId: string; content: PageContent; version: number }): Promise<IdeResult<{ draftVersion: number }>>;
  };
  blocks: {
    save(input: { name: string; instance: unknown }): Promise<IdeResult<SavedBlock>>;
    rename(blockId: string, name: string): Promise<IdeResult<{ name: string }>>;
    remove(blockId: string): Promise<IdeResult<null>>;
  };
  parts: {
    /**
     * Both write only over `version` (`fileVersion` of the part), else `versionConflict`.
     * `converted`: the code is the header's or footer's own design, so the section's settings stay.
     */
    replace(part: IdePart, code: CodeProps, version: IdePartVersion, converted?: boolean): Promise<IdeResult<null>>;
    restore(part: IdePart, version: IdePartVersion): Promise<IdeResult<null>>;
  };
  /** The draft as a ZIP and back (F-148h). Absent: the host doesn't offer it. */
  theme?: {
    export(): Promise<IdeResult<Uint8Array>>;
    /** Without `apply` it only says what would happen. With problems nothing is written. */
    import(input: { zip: Uint8Array; apply: boolean }): Promise<IdeResult<ThemeImportResult>>;
    /** Puts back the draft the last import replaced. */
    undo(): Promise<IdeResult<null>>;
  };
  /** One code element, checked and cleaned by the host. The editor never renders Liquid itself. */
  previewCode(input: CodePreviewInput): Promise<EditorResult<CodePreviewView>>;
  previewCard(input: CardPreviewInput): Promise<EditorResult<CardPreviewView>>;
  previewLink(): Promise<EditorResult<{ url: string; expiresAt: number }>>;
  publish(): Promise<EditorResult<{ revisionId: string; revisionNumber: number }>>;
  /** The AI panel (F-142p); the host checks the store, the switches and the input again on every turn. */
  ai?: IdeAi;
};
