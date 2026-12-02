/**
 * What the Code Editor needs from its host (ROADMAP F-119f, code-blocks design
 * §7.2). Like `EditorAdapter`, every method closes over the store, so none
 * takes a store id, and the host checks the store and the switches again on
 * every call. The editor reads and writes the store's one draft through it:
 * the same draft Drag & Drop and UI Blocks edit.
 */
import type { PageContent } from "@workspace/store-sections";
import type { CodeProps, SavedBlock, StorePart } from "@workspace/lib/store-sites/blocks";
import type { CodeValues, SiteDraft, SiteFile, SiteVersions, SiteVersionsPatch } from "@workspace/lib/store-sites/site-files";
import type { CodeIssueView, CodePreviewInput, CodePreviewView, DraftVersions } from "../adapter.types";
import type { EditorErrorKey, EditorResult } from "../editor.dto";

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
] as const;
export type IdeErrorKey = EditorErrorKey | (typeof IDE_ERROR_KEYS)[number];

export type IdeResult<T> = { success: true; data: T } | { success: false; error: IdeErrorKey; issues?: CodeIssueView[] };

/** The draft and the versions its saves are checked against; the files are a view of it (`siteFiles`). */
export type IdeSite = { draft: SiteDraft; versions: SiteVersions };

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
  /** One code element, checked and cleaned by the host. The editor never renders Liquid itself. */
  previewCode(input: CodePreviewInput): Promise<EditorResult<CodePreviewView>>;
  previewCard(input: CardPreviewInput): Promise<EditorResult<CardPreviewView>>;
  previewLink(): Promise<EditorResult<{ url: string; expiresAt: number }>>;
  publish(): Promise<EditorResult<{ revisionId: string; revisionNumber: number }>>;
};
