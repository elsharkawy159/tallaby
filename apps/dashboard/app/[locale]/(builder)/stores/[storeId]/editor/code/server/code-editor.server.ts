"use server";

import { z } from "zod";
import {
  addSiteSection,
  changeThemeFile,
  deleteSiteSection,
  loadSiteFiles,
  moveSiteSection,
  replaceChromeWithCode,
  replaceProductCard,
  restoreChrome,
  restoreProductCard,
  saveCodeValues,
  saveSiteFile,
  setSectionHidden,
} from "@workspace/lib/store-sites/blocks/server";
import type { CodeProps } from "@workspace/lib/store-sites/blocks";
import { codeNodeOfFile, codeValuesOf, fileVersion, mergeVersions, withoutSharedFiles } from "@workspace/lib/store-sites/site-files";
import { saveStorePageDraft, undoStoreTemplate } from "@workspace/lib/store-sites/server";
import type { ThemeImportResult } from "@workspace/lib/store-sites/theme-package";
import { exportThemeZip, importThemeZip } from "@workspace/lib/store-sites/theme-package/server";
import type { EditorResult } from "@workspace/store-editor/editor.dto";
import type { CardPreviewInput, CardPreviewView, IdeAdapter, IdeErrorKey, IdePart, IdePartVersion, IdeResult, IdeSite } from "@workspace/store-editor/ide/ide-adapter.types";
import { codePreviewContentQueries, codePreviewQueries, prepareCodePreview, renderPreparedCardPreview } from "@workspace/store-sections/code-preview";
import { storeSectionRegistry, type CatalogQuery } from "@workspace/store-sections/render";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { createRateLimiter, type RateLimiter } from "@/lib/rate-limit.lib";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { loadCodePreviewEnv, loadCodePreviewStore, previewTheme } from "../../server/code-preview.data";
import {
  addSectionSchema,
  hideSectionSchema,
  ideErrorOf,
  importThemeSchema,
  moveSectionSchema,
  previewCardSchema,
  removeSectionSchema,
  replacePartSchema,
  restorePartSchema,
  saveFileSchema,
  savePageSchema,
  saveValuesSchema,
  themeFileSchema,
} from "./code-editor.dto";

/**
 * The Code Editor's actions (ROADMAP F-119f, code-blocks design §7.2). Every
 * action, in order: the store belongs to the session seller, `code_sections`
 * and `code_blocks` are on, the per-seller limit, the input. The services
 * check the store again and write only the draft, through the same validator,
 * cleaner and version checks as Drag & Drop. Never cached; a file's text is
 * never logged, only ids.
 */

const ALLOWED = { allowedSections: storeSectionRegistry.allowedSections() };

const readLimiter = createRateLimiter({ limit: 120, windowMs: 10 * 60_000 });
const writeLimiter = createRateLimiter({ limit: 240, windowMs: 10 * 60_000 });
/** A theme ZIP is read, checked and packed whole. */
const themeLimiter = createRateLimiter({ limit: 20, windowMs: 10 * 60_000 });
/** Typing pauses before each one, like the canvas's code preview. */
const cardLimiter = createRateLimiter({ limit: 60, windowMs: 60_000 });

type Access = Awaited<ReturnType<typeof requireStoreOrStaff>>;
type Failure<E extends string = IdeErrorKey> = { success: false; error: E };
const fail = <E extends IdeErrorKey>(error: E): Failure<E> => ({ success: false, error });

/** What a service answers: `data`, or an error code and, for a file, its problems. */
type ServiceResult<T> = { success: true; data: T } | { success: false; error: string; issues?: unknown };
const answer = <T>(result: ServiceResult<T>): IdeResult<T> => (result.success ? { success: true, data: result.data } : fail(ideErrorOf(result.error)));

async function withCodeEditor<S extends z.ZodType, R>(
  storeId: string,
  { action, limiter = writeLimiter, forWrite = true }: { action: string; limiter?: RateLimiter; forWrite?: boolean },
  schema: S,
  input: unknown,
  run: (access: Access, input: z.output<S>) => Promise<R>,
): Promise<R | Failure<"readOnly" | "notFound" | "rateLimited" | "invalidInput" | "generic">> {
  try {
    const access = await requireStoreOrStaff(String(storeId), "website.manage", { forWrite });
    const [codeSections, codeBlocks] = await Promise.all([isSwitchOn("code_sections"), isSwitchOn("code_blocks")]);
    if (!codeSections || !codeBlocks) return fail("notFound");
    if (!limiter.check(`code-editor:${access.seller.sellerId}`)) return fail("rateLimited");
    const parsed = schema.safeParse(input);
    if (!parsed.success) return fail("invalidInput");
    return await run(access, parsed.data);
  } catch (error) {
    if (isAccessError(error)) return fail(error.code === "store_read_only" ? "readOnly" : "notFound");
    console.error("[code-editor] failed", { action, storeId: String(storeId) });
    return fail("generic");
  }
}

type SectionsApi = IdeAdapter["sections"];

/** The draft as it is now, with its versions; the browser makes the files from it (`siteFiles`). */
export async function loadFiles(storeId: string): Promise<IdeResult<IdeSite>> {
  return withCodeEditor<z.ZodUndefined, IdeResult<IdeSite>>(storeId, { action: "load", limiter: readLimiter, forWrite: false }, z.undefined(), undefined, async ({ seller, store }) => {
    const result = await loadSiteFiles(seller.sellerId, store.id);
    return result.success ? { success: true, data: { draft: withoutSharedFiles(result.data.draft), versions: result.data.versions } } : fail("notFound");
  });
}

/** Saves one file over the version it was opened at, and returns it as stored, unless something else changed it at once. */
export async function saveFile(storeId: string, input: Parameters<IdeAdapter["saveFile"]>[0]): ReturnType<IdeAdapter["saveFile"]> {
  return withCodeEditor<typeof saveFileSchema, Awaited<ReturnType<IdeAdapter["saveFile"]>>>(storeId, { action: "save" }, saveFileSchema, input, async ({ seller, store }, { fileId, text, baseVersion }) => {
    const saved = await saveSiteFile(seller.sellerId, store.id, fileId, text, baseVersion, ALLOWED);
    if (!saved.success) return { ...fail(ideErrorOf(saved.error)), ...(saved.issues?.length && { issues: saved.issues }) };
    const { versions } = saved.data;
    const now = await loadSiteFiles(seller.sellerId, store.id).catch(() => null);
    const unchanged = now?.success && fileVersion(fileId, now.data.versions) === fileVersion(fileId, mergeVersions(now.data.versions, versions));
    return { success: true, data: { versions, file: (unchanged && now.data.files.find((file) => file.id === fileId)) || null } };
  });
}

/** UI Blocks: saves the fields the seller filled in (settings and blocks) of one code file, never its code. */
export async function saveValues(storeId: string, input: Parameters<IdeAdapter["saveValues"]>[0]): ReturnType<IdeAdapter["saveValues"]> {
  return withCodeEditor<typeof saveValuesSchema, Awaited<ReturnType<IdeAdapter["saveValues"]>>>(storeId, { action: "values" }, saveValuesSchema, input, async ({ seller, store }, { fileId, values, baseVersion }) => {
    const saved = await saveCodeValues(seller.sellerId, store.id, fileId, values, baseVersion, ALLOWED);
    if (!saved.success) return fail(ideErrorOf(saved.error));
    const { versions } = saved.data;
    const now = await loadSiteFiles(seller.sellerId, store.id).catch(() => null);
    const unchanged = now?.success && fileVersion(fileId, now.data.versions) === fileVersion(fileId, mergeVersions(now.data.versions, versions));
    const node = unchanged ? codeNodeOfFile(now.data.draft, fileId) : null;
    return { success: true, data: { versions, values: node && codeValuesOf(node) } };
  });
}

/** A new code section on a page. */
export async function addSection(storeId: string, input: Parameters<SectionsApi["add"]>[0]): ReturnType<SectionsApi["add"]> {
  return withCodeEditor<typeof addSectionSchema, Awaited<ReturnType<SectionsApi["add"]>>>(storeId, { action: "add" }, addSectionSchema, input, async ({ seller, store }, { pageId, afterSectionId, code, version }) =>
    answer(await addSiteSection(seller.sellerId, store.id, pageId, afterSectionId, code, version, ALLOWED)),
  );
}

type SectionResult = IdeResult<{ draftVersion: number }>;

export async function removeSection(storeId: string, input: Parameters<SectionsApi["remove"]>[0]): Promise<SectionResult> {
  return withCodeEditor<typeof removeSectionSchema, SectionResult>(storeId, { action: "remove" }, removeSectionSchema, input, async ({ seller, store }, { pageId, sectionId, version }) =>
    answer(await deleteSiteSection(seller.sellerId, store.id, pageId, sectionId, version, ALLOWED)),
  );
}

export async function moveSection(storeId: string, input: Parameters<SectionsApi["move"]>[0]): Promise<SectionResult> {
  return withCodeEditor<typeof moveSectionSchema, SectionResult>(storeId, { action: "move" }, moveSectionSchema, input, async ({ seller, store }, { pageId, sectionId, toIndex, version }) =>
    answer(await moveSiteSection(seller.sellerId, store.id, pageId, sectionId, toIndex, version, ALLOWED)),
  );
}

export async function hideSection(storeId: string, input: Parameters<SectionsApi["setHidden"]>[0]): Promise<SectionResult> {
  return withCodeEditor<typeof hideSectionSchema, SectionResult>(storeId, { action: "hide" }, hideSectionSchema, input, async ({ seller, store }, { pageId, sectionId, hidden, version }) =>
    answer(await setSectionHidden(seller.sellerId, store.id, pageId, sectionId, hidden, version, ALLOWED)),
  );
}

/** A page's whole draft, the way Drag & Drop saves it (duplicate, rename, replace with code, undo of a delete). */
export async function savePage(storeId: string, input: Parameters<SectionsApi["savePage"]>[0]): Promise<SectionResult> {
  return withCodeEditor<typeof savePageSchema, SectionResult>(storeId, { action: "page" }, savePageSchema, input, async ({ seller, store }, { pageId, content, version }) =>
    answer(await saveStorePageDraft(seller.sellerId, store.id, pageId, content, version, ALLOWED)),
  );
}

/** The seller's code in place of the header, the footer or every product card; what it replaces is kept. */
export async function replacePart(storeId: string, input: { part: IdePart; code: CodeProps; version: IdePartVersion; converted?: boolean }): Promise<IdeResult<null>> {
  return withCodeEditor<typeof replacePartSchema, IdeResult<null>>(storeId, { action: "replace" }, replacePartSchema, input, async ({ seller, store }, { code, converted, ...at }) => {
    const result: ServiceResult<unknown> =
      at.part === "card"
        ? await replaceProductCard(seller.sellerId, store.id, code, at.version, ALLOWED)
        : await replaceChromeWithCode(seller.sellerId, store.id, at.part, code, at.version, { ...ALLOWED, converted });
    return result.success ? { success: true, data: null } : answer(result) as IdeResult<null>;
  });
}

/** Back to original. */
export async function restorePart(storeId: string, input: { part: IdePart; version: IdePartVersion }): Promise<IdeResult<null>> {
  return withCodeEditor<typeof restorePartSchema, IdeResult<null>>(storeId, { action: "restore" }, restorePartSchema, input, async ({ seller, store }, at) => {
    const result: ServiceResult<unknown> =
      at.part === "card" ? await restoreProductCard(seller.sellerId, store.id, at.version, ALLOWED) : await restoreChrome(seller.sellerId, store.id, at.part, at.version, ALLOWED);
    return result.success ? { success: true, data: null } : answer(result) as IdeResult<null>;
  });
}

/** A new, renamed or removed shared section or snippet of the theme (F-148). */
export async function changeFile(storeId: string, input: Parameters<IdeAdapter["changeThemeFile"]>[0]): Promise<IdeResult<null>> {
  return withCodeEditor<typeof themeFileSchema, IdeResult<null>>(storeId, { action: "theme file" }, themeFileSchema, input, async ({ seller, store }, { version, ...change }) => {
    const result = await changeThemeFile(seller.sellerId, store.id, change, version, ALLOWED);
    return result.success ? { success: true, data: null } : fail(ideErrorOf(result.error));
  });
}

/** The draft as a theme ZIP (F-148h). */
export async function exportTheme(storeId: string): Promise<IdeResult<Uint8Array>> {
  return withCodeEditor<z.ZodUndefined, IdeResult<Uint8Array>>(storeId, { action: "export", limiter: themeLimiter, forWrite: false }, z.undefined(), undefined, async ({ seller, store }) =>
    answer(await exportThemeZip(seller.sellerId, store.id)),
  );
}

/** A theme ZIP into the draft, or only what it would do. Never the live store. */
export async function importTheme(storeId: string, input: { zip: Uint8Array; apply: boolean }): Promise<IdeResult<ThemeImportResult>> {
  return withCodeEditor<typeof importThemeSchema, IdeResult<ThemeImportResult>>(storeId, { action: "import", limiter: themeLimiter }, importThemeSchema, input, async ({ actor, seller, store }, { zip, apply }) =>
    answer(await importThemeZip(seller.sellerId, store.id, zip, { ...ALLOWED, apply, importedBy: actor.userId })),
  );
}

/** Puts back the draft the last import replaced, as the template gallery's undo does. */
export async function undoImport(storeId: string): Promise<IdeResult<null>> {
  return withCodeEditor<z.ZodUndefined, IdeResult<null>>(storeId, { action: "undo import" }, z.undefined(), undefined, async ({ seller, store }) => {
    const undone = await undoStoreTemplate(seller.sellerId, store.id);
    return undone.success ? { success: true, data: null } : fail(ideErrorOf(undone.error));
  });
}

const CARDS = "cards";

/**
 * The product card's unsaved code drawn for the wanted products this store
 * really shows, else for the demo product. Cleaned HTML only, as
 * `previewCodeNode`.
 */
export async function previewCard(storeId: string, input: CardPreviewInput): Promise<EditorResult<CardPreviewView>> {
  return withCodeEditor<typeof previewCardSchema, EditorResult<CardPreviewView>>(
    storeId,
    { action: "preview", limiter: cardLimiter },
    previewCardSchema,
    input,
    async ({ seller, store }, { nodeId, file, settings, blocks, locale, productIds }) => {
      const row = await loadCodePreviewStore(seller.sellerId, store.id, undefined);
      if (!row) return { success: false, error: "notFound" };
      const theme = previewTheme(row);
      const prepared = prepareCodePreview({ nodeId, file, settings, blocks, theme });
      const cards: CatalogQuery = { kind: "products", source: "selected", productIds, sort: "default", limit: Math.max(productIds.length, 1) };
      const env = await loadCodePreviewEnv(seller.sellerId, store.id, row, { ...codePreviewQueries(prepared), [CARDS]: cards }, locale, codePreviewContentQueries(prepared), theme);
      const result = renderPreparedCardPreview(prepared, file, { ...env, pageType: "page" }, env.catalog.products[CARDS] ?? []);
      return { success: true, data: { props: { ...result.props }, issues: result.issues, css: result.css, cards: result.cards, ...(result.trees && { trees: result.trees }) } };
    },
  );
}
