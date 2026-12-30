/**
 * Theme ZIPs (ROADMAP.md F-148h): a store's website draft out as a ZIP, and a
 * ZIP into a draft. The package itself is `theme-package.lib.ts`.
 *
 * - Every function takes the session's sellerId and checks that the store is
 *   that seller's (rule 5); every query is filtered by `store_id`.
 * - An import writes only the DRAFT, never the live site, in one transaction,
 *   and keeps the draft it replaced in `template_installs.previous_draft`, the
 *   copy a template install makes. So `undoStoreTemplate` puts it back, and
 *   the template gallery's undo does too.
 * - A ZIP is untrusted: it is read in memory, never written to a disk, and
 *   stops being unpacked the moment it passes a limit, whatever sizes it claims.
 */
import { randomUUID } from "node:crypto";
import { Unzip, UnzipInflate, zipSync } from "fflate";
import { and, asc, db, eq, inArray, savedBlocks, sql, storeDesignSystems, storePages, stores, templateInstalls } from "@workspace/db";
import { designSystemSchema, pageContentSchema, sectionInstanceSchema, storedTheme, validatePageContent, type PageContent, type SectionInstance } from "@workspace/store-sections";
import { CODE_SERVER_CHECKS, codeNodeFromFile } from "@workspace/store-sections/code-server";
import { ORIGINAL_BLOCK_TYPES, stableJson } from "./blocks.lib";
import { designSystemColumns, withStoredMotion } from "./design-system.lib";
import { SiteError, getStoreForEditor, writableStore, type BuilderOptions, type SiteResult } from "./server";
import { isSwitchOn } from "../stores/platform-switches.server";
import { MAX_SITE_FILE_BYTES, MAX_THEME_ZIP_BYTES, withSharedFiles } from "./site-files.lib";
import { pagesInUse } from "./theme-files.server";
import type { PreviousDraft } from "./templates.server";
import { packageFileUse, packagePaths, planThemeImport, themePackageFiles, type FileProblem, type SkippedFile, type ThemeImportResult, type ThemeImportSummary } from "./theme-package.lib";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

/** Everything unpacked from it that is used. */
export const MAX_THEME_TEXT_BYTES = 3 * 1024 * 1024;
/** Files used, and names of any kind. */
export const MAX_THEME_FILES = 400;
const MAX_ZIP_ENTRIES = 2_000;
const MAX_PATH_LENGTH = 300;
/** Bytes unpacked between two checks of the limits. */
const ZIP_STEP = 1024;
/** Skipped files and files with problems named in an answer. */
const MAX_LISTED = 50;

const makeId = () => `n-${randomUUID().replace(/-/g, "").slice(0, 14)}`;
const pause = () => new Promise<void>((resolve) => setImmediate(resolve));

export type ZipError = "zip_invalid" | "zip_too_big";
type ReadZip = { files: Map<string, string>; skipped: SkippedFile[]; problems: FileProblem[] };

class ZipLimit extends Error {
  constructor(readonly code: ZipError) {
    super(code);
  }
}

/** The used files of a ZIP as texts, by package path. */
export function readThemeZip(zip: Uint8Array): SiteResult<ReadZip, ZipError> {
  if (zip.length > MAX_THEME_ZIP_BYTES) return { success: false, error: "zip_too_big" };
  try {
    const entries = unpack(zip);
    if (!entries.size) return { success: false, error: "zip_invalid" };
    const paths = packagePaths([...entries.keys()]);
    const out: ReadZip = { files: new Map(), skipped: [], problems: [] };
    for (const [name, path] of paths) {
      const use = packageFileUse(path);
      if (use === "silent") continue;
      if (use !== "used") {
        out.skipped.push({ path, reason: use });
        continue;
      }
      // Two names for one path ("a\b" and "a/b") would hide one of them.
      if (out.files.has(path) || out.files.size >= MAX_THEME_FILES) throw new ZipLimit(out.files.has(path) ? "zip_invalid" : "zip_too_big");
      const text = decode(entries.get(name)!);
      if (text === null) out.problems.push({ path, issues: [{ code: "zip_not_text", message: "This file isn't UTF-8 text." }] });
      else out.files.set(path, text);
    }
    return { success: true, data: out };
  } catch (error) {
    if (error instanceof ZipLimit) return { success: false, error: error.code };
    // fflate's own errors: a broken or encrypted ZIP, or a compression it doesn't know.
    return { success: false, error: "zip_invalid" };
  }
}

const TEXT_NAME = /\.(?:json|liquid|css)$/i;

/** Every name in the ZIP, with the bytes of those that can be package files. */
function unpack(zip: Uint8Array): Map<string, Uint8Array> {
  const entries = new Map<string, Uint8Array>();
  let count = 0;
  let total = 0;
  const unzip = new Unzip((file) => {
    if (++count > MAX_ZIP_ENTRIES || file.name.length > MAX_PATH_LENGTH) throw new ZipLimit("zip_too_big");
    if (file.name.endsWith("/")) return;
    if (entries.has(file.name)) throw new ZipLimit("zip_invalid");
    entries.set(file.name, new Uint8Array());
    // Pictures, scripts and system files are only named: nothing of them is unpacked.
    if (!TEXT_NAME.test(file.name) || file.name.includes("__MACOSX")) return;
    const chunks: Uint8Array[] = [];
    let size = 0;
    file.ondata = (error, chunk, final) => {
      if (error) throw error;
      size += chunk.length;
      total += chunk.length;
      if (size > MAX_SITE_FILE_BYTES || total > MAX_THEME_TEXT_BYTES) throw new ZipLimit("zip_too_big");
      chunks.push(chunk);
      if (final) entries.set(file.name, Buffer.concat(chunks));
    };
    file.start();
  });
  unzip.register(UnzipInflate);
  for (let at = 0; at < zip.length; at += ZIP_STEP) unzip.push(zip.subarray(at, at + ZIP_STEP), at + ZIP_STEP >= zip.length);
  return entries;
}

/** UTF-8 text the database can hold (no NUL, written or escaped); null for anything else. */
function decode(bytes: Uint8Array): string | null {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return text.includes("\0") || text.includes("\\u0000") ? null : text;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

const asInstance = (value: unknown): SectionInstance | null => {
  const parsed = sectionInstanceSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
};
const asContent = (value: unknown): PageContent => {
  const parsed = pageContentSchema.safeParse(value);
  return parsed.success ? parsed.data : { sections: [] };
};

/** The store's draft as a theme package, with the numbers that tell whether it changed since. */
async function loadPackageDraft(q: Queryable, sellerId: string, storeId: string) {
  const editor = await getStoreForEditor(sellerId, storeId, q);
  if (!editor) return null;
  const { version: designVersion, ...design } = editor.designSystem;
  const designSystem = designSystemSchema.safeParse(design);
  const filesOn = (await isSwitchOn("theme_files", q)) && (await isSwitchOn("code_sections", q));
  return {
    templatePages: filesOn,
    draft: withSharedFiles({
      defaultLocale: editor.store.defaultLocale === "en" ? ("en" as const) : ("ar" as const),
      designSystem: designSystem.success ? designSystem.data : { colors: {}, typography: {}, spacing: {} },
      header: asInstance(editor.store.sharedHeader),
      footer: asInstance(editor.store.sharedFooter),
      pages: editor.pages.map(({ id, slug, isHome, kind, name, showInNav, draftContent }) => ({
        id,
        slug,
        isHome,
        ...(kind && { kind }),
        name: (name ?? {}) as { ar?: string; en?: string },
        showInNav,
        content: asContent(draftContent),
      })),
      blocks: [],
      ...(editor.theme && { theme: editor.theme }),
    }),
    versions: stableJson({ designVersion, chrome: editor.store.chromeVersion, pages: Object.fromEntries(editor.pages.map((page) => [page.id, page.draftVersion])) }),
  };
}

export async function exportThemeZip(sellerId: string, storeId: string, q: Queryable = db): Promise<SiteResult<Uint8Array, "not_found">> {
  const loaded = await loadPackageDraft(q, sellerId, storeId);
  if (!loaded) return { success: false, error: "not_found" };
  const encoder = new TextEncoder();
  const files = Object.fromEntries(Object.entries(themePackageFiles(loaded.draft)).map(([path, text]) => [path, encoder.encode(text)]));
  return { success: true, data: zipSync(files, { level: 6 }) };
}

// ---------------------------------------------------------------------------
// Import
// ---------------------------------------------------------------------------

export type ThemeImportError = "not_found" | "store_read_only" | "version_conflict" | "zip_empty" | ZipError;

/**
 * Checks a theme ZIP against the store and, with `apply` and no problems, puts
 * it into the draft. `version_conflict`: the draft changed while the ZIP was
 * being read; nothing was written.
 */
export async function importThemeZip(
  sellerId: string,
  storeId: string,
  zip: Uint8Array,
  { apply, importedBy, ...options }: BuilderOptions & { apply: boolean; importedBy: string | null },
  q: Queryable = db,
): Promise<SiteResult<ThemeImportResult, ThemeImportError>> {
  const found = await writableStore(q, sellerId, storeId);
  if ("error" in found) return { success: false, error: found.error };
  const read = readThemeZip(zip);
  if (!read.success) return read;
  const loaded = await loadPackageDraft(q, sellerId, storeId);
  if (!loaded) return { success: false, error: "not_found" };

  const { writes, summary } = await planThemeImport(read.data.files, { ...loaded.draft, templatePages: loaded.templatePages }, {
    makeId,
    pause,
    codeFromFile: codeNodeFromFile,
    validate: (content, theme) => validatePageContent(content, { allowedSections: options.allowedSections, serverChecks: CODE_SERVER_CHECKS, ...(theme && { theme }) }),
  });
  summary.problems.unshift(...read.data.problems);
  summary.skipped.unshift(...read.data.skipped);
  if (!summary.problems.length && !writes.pages.length && !writes.designSystem && !writes.theme && !writes.header && !writes.footer) return { success: false, error: "zip_empty" };
  const answer: ThemeImportSummary = { ...summary, problems: summary.problems.slice(0, MAX_LISTED), skipped: summary.skipped.slice(0, MAX_LISTED) };
  if (!apply || summary.problems.length) return { success: true, data: { applied: false, summary: answer } };

  try {
    await q.transaction(async (tx) => {
      const locked = await writableStore(tx, sellerId, storeId, true);
      if ("error" in locked) throw new SiteError(locked.error);
      const { store } = locked;
      // A page save locks only its page: these rows wait for one that is running, and hold the next.
      const pages = await tx
        .select({ id: storePages.id, kind: storePages.kind, orderIndex: storePages.orderIndex, draftContent: storePages.draftContent, draftVersion: storePages.draftVersion })
        .from(storePages)
        .where(eq(storePages.storeId, storeId))
        .orderBy(asc(storePages.orderIndex), asc(storePages.createdAt))
        .for("update");
      const [design] = await tx.select().from(storeDesignSystems).where(eq(storeDesignSystems.storeId, storeId)).for("update");
      const now = stableJson({ designVersion: design?.version ?? 0, chrome: store.chromeVersion, pages: Object.fromEntries(pagesInUse(pages, storedTheme(design?.theme)).map((page) => [page.id, page.draftVersion])) });
      if (now !== loaded.versions) throw new SiteError("version_conflict");

      if (writes.designSystem || writes.theme) {
        await tx
          .update(storeDesignSystems)
          .set({ ...(writes.designSystem && designSystemColumns(writes.designSystem)), ...(writes.theme && { theme: writes.theme }), version: sql`${storeDesignSystems.version} + 1`, updatedAt: sql`now()` })
          .where(eq(storeDesignSystems.storeId, storeId));
      }
      if (writes.header || writes.footer) {
        await tx
          .update(stores)
          .set({
            ...(writes.header && { sharedHeader: writes.header }),
            ...(writes.footer && { sharedFooter: writes.footer }),
            chromeVersion: sql`${stores.chromeVersion} + 1`,
            updatedAt: sql`now()`,
          })
          .where(eq(stores.id, storeId));
      }
      let order = pages.reduce((max, page) => Math.max(max, page.orderIndex), 0);
      const createdPageIds: string[] = [];
      for (const page of writes.pages) {
        if (page.targetId) {
          // Only the content changes; the store keeps its page names, SEO and menu.
          await tx
            .update(storePages)
            .set({ draftContent: page.content, draftVersion: sql`${storePages.draftVersion} + 1`, updatedAt: sql`now()` })
            .where(and(eq(storePages.id, page.targetId), eq(storePages.storeId, storeId)));
          continue;
        }
        order += 1;
        const [row] = await tx
          .insert(storePages)
          .values({ storeId, slug: page.slug, isHome: false, kind: page.kind, name: page.name, showInNav: page.showInNav, orderIndex: order, draftContent: page.content })
          .onConflictDoNothing()
          .returning({ id: storePages.id });
        // Created by someone else since the check above.
        if (!row) throw new SiteError("version_conflict");
        createdPageIds.push(row.id);
      }

      // "Back to original" would bring back parts of the design this one replaced; an undo brings them back too.
      const replaced = [...(writes.header ? ["original_header"] : []), ...(writes.footer ? ["original_footer"] : []), ...(summary.card ? ["original_card"] : [])];
      const kept = await tx
        .select({ type: savedBlocks.blockType, content: savedBlocks.content })
        .from(savedBlocks)
        .where(and(eq(savedBlocks.storeId, storeId), inArray(savedBlocks.blockType, [...ORIGINAL_BLOCK_TYPES])));
      if (replaced.length) await tx.delete(savedBlocks).where(and(eq(savedBlocks.storeId, storeId), inArray(savedBlocks.blockType, replaced)));

      const [{ previousTemplateKey }] = (await tx.select({ previousTemplateKey: stores.previousTemplateKey }).from(stores).where(eq(stores.id, storeId))) as [{ previousTemplateKey: string | null }];
      const designBefore = designSystemSchema.safeParse(design ? withStoredMotion(design) : {});
      const previous: PreviousDraft = {
        templateKey: store.templateKey,
        previousTemplateKey,
        designSystem: designBefore.success ? designBefore.data : { colors: {}, typography: {}, spacing: {} },
        header: asInstance(store.sharedHeader),
        footer: asInstance(store.sharedFooter),
        pages: pages.map((page) => ({ id: page.id, content: asContent(page.draftContent) })),
        createdPageIds,
        ...(design?.theme != null && { theme: design.theme }),
        ...(kept.length && { originals: kept as PreviousDraft["originals"] }),
      };
      // The store's template stays the one it had: a ZIP is a change to it, not another template.
      await tx.insert(templateInstalls).values({ templateKey: store.templateKey, storeId, installedBy: importedBy, previousDraft: previous });
    });
    return { success: true, data: { applied: true, summary: answer } };
  } catch (error) {
    if (error instanceof SiteError) return { success: false, error: error.code as ThemeImportError };
    throw error;
  }
}
