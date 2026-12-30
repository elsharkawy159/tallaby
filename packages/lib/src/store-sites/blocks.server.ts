/**
 * Server services behind UI Blocks and the Code Editor (ROADMAP.md F-119d,
 * code-blocks design §6 and §7): My Blocks, the store parts a seller replaces
 * with code, and the draft as files.
 *
 * - Every function takes the session's sellerId and checks that the store is
 *   that seller's (rule 5); every query is filtered by `store_id`.
 * - Only DRAFTS are written, through the same saves, validator, code checks
 *   and version checks as Drag & Drop. The live site changes on Publish only,
 *   so nothing on the storefront is invalidated.
 * - `saved_blocks` holds the seller's blocks (`section`) and the originals of
 *   replaced parts (`original_*`, one row per store and type, written under
 *   the store row lock). An original row is kept after "Back to original", so
 *   a restored or discarded draft that brings the code back can still go back.
 */
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { and, asc, count, db, desc, eq, savedBlocks, sql, storePages, stores } from "@workspace/db";
import {
  MAX_PAGE_CODE_BYTES,
  MAX_SECTIONS_PER_PAGE,
  chromeCodeNode,
  componentNodeSchema,
  designSystemSchema,
  drawsThemeFiles,
  isThemeFileName,
  sectionInstanceSchema,
  validatePageContent,
  type PageContent,
  type SectionInstance,
  type SiteConfig,
  type ThemeChange,
} from "@workspace/store-sections";
import { codeNodeFromFile, CODE_SERVER_CHECKS } from "@workspace/store-sections/code-server";
import type { CodeIssue } from "@workspace/store-sections/code-issues";
import { prepareTemplateForStore, templateFormNeeds } from "@workspace/store-sections/templates";
import { starterFormInput } from "../store-forms/starter-forms.lib";
import {
  SiteError,
  getStoreForEditor,
  saveStoreChrome,
  saveStoreDesignSystem,
  saveStorePageDraft,
  saveStoreThemeFiles,
  writableStore,
  type BuilderOptions,
  type SiteResult,
} from "./server";
import { storedTemplateConfig } from "./template-rows.server";
import { ensureTemplateForms } from "./templates.server";
import { loadTheme } from "./theme-files.server";
import {
  MAX_BLOCK_BYTES,
  MAX_SAVED_BLOCKS,
  blockKind,
  cardVersion,
  chromeFromOriginal,
  chromeWithCode,
  cleanBlockName,
  codeBytes,
  codeSection,
  fallbackCard,
  findCodeCard,
  isOriginalChrome,
  jsonBytes,
  productLists,
  replaceCards,
  restoreCards,
  sameChromeCode,
  type CardOriginals,
  type ChromePartKey,
  type CodeProps,
  type MakeId,
  type OriginalBlockType,
  type SavedBlock,
  type StoreParts,
} from "./blocks.lib";
import {
  applyCodeValues,
  applyFile,
  fileVersion,
  parseFileId,
  sectionFileId,
  siteFiles,
  siteVersions,
  snippetFileId,
  themeIssues,
  validatorIssues,
  withSectionHidden,
  withSharedFiles,
  type CodeValues,
  type SiteDraft,
  type SiteFile,
  type SiteFileChange,
  type SiteVersions,
  type SiteVersionsPatch,
} from "./site-files.lib";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

export type WriteError = "not_found" | "store_read_only" | "invalid_content" | "version_conflict";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** `updated_at` as Postgres writes it: what a client sends back as a block's version. */
const TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}(?::?\d{2})?)$/;

const makeId: MakeId = () => `n-${randomUUID().replace(/-/g, "").slice(0, 14)}`;

/** The failure of a `SiteError` thrown in a transaction, after the rollback. */
function failure<E extends string>(error: unknown): { success: false; error: E; issues?: SiteError["issues"] } {
  if (!(error instanceof SiteError)) throw error;
  return { success: false, error: error.code as E, ...(error.issues && { issues: error.issues }) };
}

/** The data of an inner save, or its error thrown so the whole transaction rolls back. */
function orThrow<T, E extends string>(result: SiteResult<T, E>): T {
  if (!result.success) throw new SiteError(result.error, result.issues);
  return result.data;
}

/** The store row, locked for the transaction. */
async function lockStore(tx: Tx, sellerId: string, storeId: string) {
  const found = await writableStore(tx, sellerId, storeId, true);
  if ("error" in found) throw new SiteError(found.error);
  return found.store;
}

const asInstance = (value: unknown): SectionInstance | null => {
  const parsed = sectionInstanceSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
};

/** Stored draft content; a page that holds none reads as empty. */
const asContent = (value: unknown): PageContent => {
  const content = value as PageContent | null;
  return content && Array.isArray(content.sections) ? content : { sections: [] };
};

const asLocale = (value: string) => (value === "en" ? ("en" as const) : ("ar" as const));

// ---------------------------------------------------------------------------
// My Blocks
// ---------------------------------------------------------------------------

/** The seller's saved blocks only: the `original_*` rows are never listed, read or changed as blocks. */
const isBlock = (storeId: string) => and(eq(savedBlocks.storeId, storeId), eq(savedBlocks.blockType, "section"));

const blockColumns = { id: savedBlocks.id, name: savedBlocks.name, content: savedBlocks.content, updatedAt: savedBlocks.updatedAt };

function toBlock(row: { id: string; name: string; content: unknown; updatedAt: string }): SavedBlock | null {
  const instance = asInstance(row.content);
  return instance && { id: row.id, name: row.name, kind: blockKind(instance), updatedAt: row.updatedAt, instance };
}

async function blocksOf(q: Queryable, storeId: string): Promise<SavedBlock[]> {
  const rows = await q.select(blockColumns).from(savedBlocks).where(isBlock(storeId)).orderBy(desc(savedBlocks.createdAt), asc(savedBlocks.id)).limit(MAX_SAVED_BLOCKS);
  return rows.map(toBlock).filter((block): block is SavedBlock => block !== null);
}

/** A block's content through the draft validator and the full code checks, as one section. */
async function validateBlock(instance: unknown, options: BuilderOptions, q: Queryable, storeId: string): Promise<SiteResult<SectionInstance, "invalid_content" | "block_too_large">> {
  if (!instance || typeof instance !== "object" || Array.isArray(instance)) return { success: false, error: "invalid_content" };
  if (jsonBytes(instance) > MAX_BLOCK_BYTES) return { success: false, error: "block_too_large" };
  const theme = drawsThemeFiles([instance as SectionInstance]) ? await loadTheme(q, storeId) : null;
  const validated = validatePageContent({ sections: [instance] }, { allowedSections: options.allowedSections, serverChecks: CODE_SERVER_CHECKS, ...(theme && { theme }) });
  if (!validated.success) return { success: false, error: "invalid_content", issues: validated.issues };
  const section = validated.data.sections[0]!;
  // Normalising can add defaults, so the stored form is measured too.
  return jsonBytes(section) > MAX_BLOCK_BYTES ? { success: false, error: "block_too_large" } : { success: true, data: section };
}

/** Newest first. Null for a store that isn't the seller's. An archived store's blocks can still be read. */
export async function listSavedBlocks(sellerId: string, storeId: string, q: Queryable = db): Promise<SavedBlock[] | null> {
  const found = await writableStore(q, sellerId, storeId);
  if ("error" in found && found.error === "not_found") return null;
  return blocksOf(q, storeId);
}

export async function getSavedBlock(sellerId: string, storeId: string, blockId: string, q: Queryable = db): Promise<SavedBlock | null> {
  if (!UUID_RE.test(blockId)) return null;
  const found = await writableStore(q, sellerId, storeId);
  if ("error" in found && found.error === "not_found") return null;
  const [row] = await q.select(blockColumns).from(savedBlocks).where(and(isBlock(storeId), eq(savedBlocks.id, blockId))).limit(1);
  return row ? toBlock(row) : null;
}

export type SaveBlockError = "not_found" | "store_read_only" | "invalid_content" | "invalid_name" | "block_too_large" | "too_many_blocks";

/** A new block from a section of the store (at most `MAX_SAVED_BLOCKS` per store). */
export async function saveBlock(
  sellerId: string,
  storeId: string,
  input: { name: unknown; instance: unknown },
  options: BuilderOptions = {},
  q: Queryable = db,
): Promise<SiteResult<SavedBlock, SaveBlockError>> {
  const name = cleanBlockName(input?.name);
  if (!name) return { success: false, error: "invalid_name" };
  const found = await writableStore(q, sellerId, storeId);
  if ("error" in found) return { success: false, error: found.error };
  const validated = await validateBlock(input.instance, options, q, storeId);
  if (!validated.success) return validated;
  try {
    const row = await q.transaction(async (tx) => {
      // The lock keeps two saves at the limit from both going in.
      await lockStore(tx, sellerId, storeId);
      const [stats] = await tx.select({ total: count() }).from(savedBlocks).where(isBlock(storeId));
      if ((stats?.total ?? 0) >= MAX_SAVED_BLOCKS) throw new SiteError("too_many_blocks");
      const [created] = await tx.insert(savedBlocks).values({ storeId, authorId: sellerId, name, blockType: "section", content: validated.data }).returning(blockColumns);
      return created!;
    });
    return { success: true, data: toBlock(row)! };
  } catch (error) {
    return failure(error);
  }
}

/** New content for a block. Applies only while its `updated_at` is still the one the client read. */
export async function updateSavedBlock(
  sellerId: string,
  storeId: string,
  blockId: string,
  instance: unknown,
  clientUpdatedAt: string,
  options: BuilderOptions = {},
  q: Queryable = db,
): Promise<SiteResult<{ updatedAt: string }, WriteError | "block_too_large">> {
  if (!UUID_RE.test(blockId)) return { success: false, error: "not_found" };
  const found = await writableStore(q, sellerId, storeId);
  if ("error" in found) return { success: false, error: found.error };
  const validated = await validateBlock(instance, options, q, storeId);
  if (!validated.success) return validated;
  const own = and(isBlock(storeId), eq(savedBlocks.id, blockId));
  if (typeof clientUpdatedAt === "string" && TIMESTAMP_RE.test(clientUpdatedAt)) {
    const [row] = await q
      .update(savedBlocks)
      .set({ content: validated.data, updatedAt: sql`now()` })
      .where(and(own, sql`${savedBlocks.updatedAt} = ${clientUpdatedAt}::timestamptz`))
      .returning({ updatedAt: savedBlocks.updatedAt });
    if (row) return { success: true, data: row };
  }
  const [exists] = await q.select({ id: savedBlocks.id }).from(savedBlocks).where(own).limit(1);
  return { success: false, error: exists ? "version_conflict" : "not_found" };
}

/** Renames a block. Its content version stays, so an open editor of the block can still save. */
export async function renameSavedBlock(
  sellerId: string,
  storeId: string,
  blockId: string,
  name: unknown,
  q: Queryable = db,
): Promise<SiteResult<{ name: string }, "not_found" | "store_read_only" | "invalid_name">> {
  const clean = cleanBlockName(name);
  if (!clean) return { success: false, error: "invalid_name" };
  if (!UUID_RE.test(blockId)) return { success: false, error: "not_found" };
  const found = await writableStore(q, sellerId, storeId);
  if ("error" in found) return { success: false, error: found.error };
  const [row] = await q.update(savedBlocks).set({ name: clean }).where(and(isBlock(storeId), eq(savedBlocks.id, blockId))).returning({ name: savedBlocks.name });
  return row ? { success: true, data: row } : { success: false, error: "not_found" };
}

/** Removes a block. Pages that used it keep their own copies. */
export async function removeSavedBlock(sellerId: string, storeId: string, blockId: string, q: Queryable = db): Promise<SiteResult<null, "not_found" | "store_read_only">> {
  if (!UUID_RE.test(blockId)) return { success: false, error: "not_found" };
  const found = await writableStore(q, sellerId, storeId);
  if ("error" in found) return { success: false, error: found.error };
  const [row] = await q.delete(savedBlocks).where(and(isBlock(storeId), eq(savedBlocks.id, blockId))).returning({ id: savedBlocks.id });
  return row ? { success: true, data: null } : { success: false, error: "not_found" };
}

// ---------------------------------------------------------------------------
// Store parts
// ---------------------------------------------------------------------------

type DraftPageRow = { id: string; isHome: boolean; draftVersion: number; content: PageContent };

/** The store's draft pages in menu order; `lock` holds them until the transaction ends. */
async function draftPages(q: Queryable, storeId: string, lock = false): Promise<DraftPageRow[]> {
  const query = q
    .select({ id: storePages.id, isHome: storePages.isHome, draftVersion: storePages.draftVersion, draftContent: storePages.draftContent })
    .from(storePages)
    .where(eq(storePages.storeId, storeId))
    .orderBy(asc(storePages.orderIndex), asc(storePages.createdAt));
  const rows = lock ? await query.for("update") : await query;
  return rows.map(({ draftContent, ...row }) => ({ ...row, content: asContent(draftContent) }));
}

async function readOriginal(q: Queryable, storeId: string, type: OriginalBlockType): Promise<unknown> {
  const [row] = await q
    .select({ content: savedBlocks.content })
    .from(savedBlocks)
    .where(and(eq(savedBlocks.storeId, storeId), eq(savedBlocks.blockType, type)))
    .limit(1);
  return row?.content ?? null;
}

/** Writes the store's one row of this type (null removes it). The caller holds the store row lock, so there is never a second. */
async function writeOriginal(tx: Tx, sellerId: string, storeId: string, type: OriginalBlockType, content: unknown): Promise<void> {
  const own = and(eq(savedBlocks.storeId, storeId), eq(savedBlocks.blockType, type));
  if (content === null) {
    await tx.delete(savedBlocks).where(own);
    return;
  }
  const updated = await tx.update(savedBlocks).set({ content, updatedAt: sql`now()` }).where(own).returning({ id: savedBlocks.id });
  if (!updated.length) await tx.insert(savedBlocks).values({ storeId, authorId: sellerId, name: type, blockType: type, content });
}

/**
 * Header, footer and product card: the store's original or the seller's code,
 * read from the drafts. Null for a store that isn't the seller's.
 */
export async function getStoreParts(sellerId: string, storeId: string, q: Queryable = db): Promise<StoreParts | null> {
  const found = await writableStore(q, sellerId, storeId);
  if ("error" in found && found.error === "not_found") return null;
  const [store] = await q
    .select({ header: stores.sharedHeader, footer: stores.sharedFooter, version: stores.chromeVersion })
    .from(stores)
    .where(and(eq(stores.id, storeId), eq(stores.sellerId, sellerId)));
  if (!store) return null;
  const chrome = (value: unknown) => {
    const node = chromeCodeNode(asInstance(value));
    return { state: node ? ("code" as const) : ("original" as const), nodeId: node?.id ?? null, code: node?.props ?? null, version: store.version };
  };
  const { node, lists } = findCodeCard(await draftPages(q, storeId));
  return {
    header: chrome(store.header),
    footer: chrome(store.footer),
    product_card: { state: node ? "code" : "original", nodeId: node?.id ?? null, code: node?.props ?? null, version: node ? cardVersion(node.props) : null, lists },
  };
}

/**
 * Whether the draft header and footer are the seller's own code. False for a
 * Liquid theme's own part: it is code too, but there is no original to go back to.
 */
export async function ownChromeCode(sellerId: string, storeId: string, q: Queryable = db): Promise<Record<ChromePartKey, boolean>> {
  const [store] = await q
    .select({ header: stores.sharedHeader, footer: stores.sharedFooter, templateKey: stores.templateKey })
    .from(stores)
    .where(and(eq(stores.id, storeId), eq(stores.sellerId, sellerId)));
  const own = async (part: ChromePartKey) => {
    const current = asInstance(store?.[part]);
    if (!store || !chromeCodeNode(current)) return false;
    return !isOriginalChrome(current, asInstance(await readOriginal(q, storeId, `original_${part}`)), storedTemplateConfig(store.templateKey)?.[part] ?? null);
  };
  const [header, footer] = await Promise.all([own("header"), own("footer")]);
  return { header, footer };
}

/** Publish counts the header and footer toward every page's code limit; a draft save doesn't. */
function checkPageCode(header: SectionInstance | null, footer: SectionInstance | null, pages: readonly { content: PageContent }[]): void {
  const shared = codeBytes([header, footer]);
  if (pages.some((page) => shared + codeBytes(page.content.sections) > MAX_PAGE_CODE_BYTES)) throw new SiteError("code_too_large");
}

/**
 * Keeps the header or footer that `next` takes the place of for "Back to
 * original", unless that was the seller's own code already or only its settings
 * changed. The caller holds the store row lock.
 */
async function keepOriginal(tx: Tx, sellerId: string, store: { id: string; templateKey: string }, part: ChromePartKey, current: SectionInstance | null, next: SectionInstance | null): Promise<void> {
  if (!chromeCodeNode(next) || sameChromeCode(current, next)) return;
  const type = `original_${part}` as const;
  if (isOriginalChrome(current, asInstance(await readOriginal(tx, store.id, type)), storedTemplateConfig(store.templateKey)?.[part] ?? null)) {
    await writeOriginal(tx, sellerId, store.id, type, current);
  }
}

/**
 * Puts the seller's code in place of the header or footer, keeping what it
 * replaced for "Back to original" (`keepOriginal`).
 * `code_too_large`: some page would go over `MAX_PAGE_CODE_BYTES` with it.
 * `converted`: the code is the part's own design (`chromeWithCode`).
 */
export async function replaceChromeWithCode(
  sellerId: string,
  storeId: string,
  part: ChromePartKey,
  codeProps: CodeProps,
  clientVersion: number,
  { converted = false, ...options }: BuilderOptions & { converted?: boolean } = {},
  q: Queryable = db,
): Promise<SiteResult<{ version: number }, WriteError | "code_too_large">> {
  if (part !== "header" && part !== "footer") return { success: false, error: "invalid_content" };
  try {
    const data = await q.transaction(async (tx) => {
      const store = await lockStore(tx, sellerId, storeId);
      if (store.chromeVersion !== clientVersion) throw new SiteError("version_conflict");
      const current = { header: asInstance(store.sharedHeader), footer: asInstance(store.sharedFooter) };
      const next = chromeWithCode(part, current[part], codeProps, makeId, converted);
      const saved = orThrow(await saveStoreChrome(sellerId, storeId, part, next, clientVersion, options, tx));
      checkPageCode(part === "header" ? next : current.header, part === "footer" ? next : current.footer, await draftPages(tx, storeId));
      await keepOriginal(tx, sellerId, store, part, current[part], next);
      return saved;
    });
    return { success: true, data };
  } catch (error) {
    return failure(error);
  }
}

/** The store's template, built for this store as "Use template" does, with only the parts `pick` keeps. */
async function templateParts(tx: Tx, sellerId: string, store: { id: string; templateKey: string; defaultLocale: string }, pick: (config: SiteConfig) => SiteConfig): Promise<SiteConfig | null> {
  const config = storedTemplateConfig(store.templateKey);
  if (!config) return null;
  const picked = pick(config);
  const locale = asLocale(store.defaultLocale);
  // A newsletter form in a footer must point at a form of the store, or the footer would not be drawn.
  const formIds = await ensureTemplateForms(tx, sellerId, store.id, templateFormNeeds({ ...picked, pages: [] }), (kind) => starterFormInput(kind, locale));
  const [row] = await tx.select({ name: stores.name }).from(stores).where(eq(stores.id, store.id));
  return prepareTemplateForStore(picked, { defaultLocale: locale, storeName: row?.name, formIds });
}

/**
 * The header or footer as it was before code replaced it. With nothing saved
 * (the code came with an older revision) the store's template gives its own;
 * `no_original` when that has none, `not_code` when the part isn't code.
 */
export async function restoreChrome(
  sellerId: string,
  storeId: string,
  part: ChromePartKey,
  clientVersion: number,
  options: BuilderOptions = {},
  q: Queryable = db,
): Promise<SiteResult<{ version: number }, WriteError | "not_code" | "no_original">> {
  if (part !== "header" && part !== "footer") return { success: false, error: "invalid_content" };
  try {
    const data = await q.transaction(async (tx) => {
      const store = await lockStore(tx, sellerId, storeId);
      if (store.chromeVersion !== clientVersion) throw new SiteError("version_conflict");
      const current = asInstance(part === "header" ? store.sharedHeader : store.sharedFooter);
      if (!current || !chromeCodeNode(current)) throw new SiteError("not_code");
      let original = asInstance(await readOriginal(tx, storeId, `original_${part}`));
      if (!original) {
        const template = await templateParts(tx, sellerId, store, (c) => ({ ...c, header: part === "header" ? c.header : null, footer: part === "footer" ? c.footer : null, pages: [] }));
        original = template?.[part] ?? null;
      }
      if (!original) throw new SiteError("no_original");
      return orThrow(await saveStoreChrome(sellerId, storeId, part, chromeFromOriginal(part, current, original), clientVersion, options, tx));
    });
    return { success: true, data };
  } catch (error) {
    return failure(error);
  }
}

export type CardResult = {
  /** New `draft_version` of every page that changed. */
  pages: Record<string, number>;
  /** The product lists that draw the card. */
  lists: number;
  /** The card's new version (`cardVersion`), null once it is the original again. */
  version: string | null;
};
export type CardError = WriteError | "code_too_large" | "no_product_lists";

/** Saves the pages `change` touched, in one transaction: each one's version goes up by one. */
async function saveCardPages(
  tx: Tx,
  sellerId: string,
  storeId: string,
  before: readonly DraftPageRow[],
  after: readonly DraftPageRow[],
  options: BuilderOptions,
): Promise<Record<string, number>> {
  const versions: Record<string, number> = {};
  for (const [i, page] of after.entries()) {
    if (page.content === before[i]!.content) continue;
    versions[page.id] = orThrow(await saveStorePageDraft(sellerId, storeId, page.id, page.content, page.draftVersion, options, tx)).draftVersion;
  }
  return versions;
}

const cardOriginalsSchema = z.record(z.string(), z.array(componentNodeSchema));
async function readCardOriginals(tx: Tx, storeId: string): Promise<CardOriginals> {
  const parsed = cardOriginalsSchema.safeParse(await readOriginal(tx, storeId, "original_card"));
  return parsed.success ? parsed.data : {};
}

/** The card under the store lock, still as the client saw it (`clientVersion`: null = the original). */
function checkCard(pages: readonly DraftPageRow[], clientVersion: string | null | undefined, mustBeCode: boolean): { lists: number } {
  const { node, lists } = findCodeCard(pages);
  if (mustBeCode && !node) throw new SiteError("not_code");
  if (clientVersion !== undefined && clientVersion !== (node ? cardVersion(node.props) : null)) throw new SiteError("version_conflict");
  return { lists };
}

async function writeCard(sellerId: string, storeId: string, codeProps: CodeProps, expected: { version: string | null | undefined; mustBeCode: boolean }, options: BuilderOptions, q: Queryable): Promise<CardResult> {
  return q.transaction(async (tx) => {
    const store = await lockStore(tx, sellerId, storeId);
    const before = await draftPages(tx, storeId, true);
    const { lists } = checkCard(before, expected.version, expected.mustBeCode);
    if (!lists) throw new SiteError("no_product_lists");

    const originals: CardOriginals = {};
    const after = before.map((page) => {
      const replaced = replaceCards(page.content, codeProps, makeId);
      Object.assign(originals, replaced.originals);
      return { ...page, content: replaced.content };
    });
    checkPageCode(asInstance(store.sharedHeader), asInstance(store.sharedFooter), after);
    const pages = await saveCardPages(tx, sellerId, storeId, before, after, options);
    if (Object.keys(originals).length) {
      // A list that drew its own card again since the last time gives its newer original.
      await writeOriginal(tx, sellerId, storeId, "original_card", { ...(await readCardOriginals(tx, storeId)), ...originals });
    }
    // The save normalises the code (defaults, unknown keys), so the version comes from what is stored.
    const stored = findCodeCard(await draftPages(tx, storeId)).node!;
    return { pages, lists, version: cardVersion(stored.props) };
  });
}

/**
 * Puts the seller's code card in every product list of every draft page (the
 * /products catalog draws the same card), all or nothing. The cards it
 * replaces are kept per list; a list that already has the code card only gets
 * the new code. Applies only while the card is still `clientVersion`, the one
 * the client saw (`cardVersion`; null = the original).
 */
export async function replaceProductCard(
  sellerId: string,
  storeId: string,
  codeProps: CodeProps,
  clientVersion: string | null,
  options: BuilderOptions = {},
  q: Queryable = db,
): Promise<SiteResult<CardResult, CardError>> {
  try {
    return { success: true, data: await writeCard(sellerId, storeId, codeProps, { version: clientVersion, mustBeCode: false }, options, q) };
  } catch (error) {
    return failure(error);
  }
}

/**
 * New code for the card that is already code, the same everywhere; lists added
 * since with their own card get it too. With `clientVersion` it applies only
 * while the card is still that version.
 */
export async function updateProductCard(
  sellerId: string,
  storeId: string,
  codeProps: CodeProps,
  clientVersion?: string,
  options: BuilderOptions = {},
  q: Queryable = db,
): Promise<SiteResult<CardResult, CardError | "not_code">> {
  try {
    return { success: true, data: await writeCard(sellerId, storeId, codeProps, { version: clientVersion, mustBeCode: true }, options, q) };
  } catch (error) {
    return failure(error);
  }
}

/**
 * Every product list gets its own card back. Lists with none saved (added or
 * copied since) get another list's original, else the template's card.
 * `clientVersion`: as in `replaceProductCard`.
 */
export async function restoreProductCard(
  sellerId: string,
  storeId: string,
  clientVersion: string | null,
  options: BuilderOptions = {},
  q: Queryable = db,
): Promise<SiteResult<CardResult, WriteError | "not_code" | "no_original">> {
  try {
    const data = await q.transaction(async (tx) => {
      const store = await lockStore(tx, sellerId, storeId);
      const before = await draftPages(tx, storeId, true);
      const { lists } = checkCard(before, clientVersion, true);
      const originals = await readCardOriginals(tx, storeId);
      let fallback = fallbackCard(before, originals);
      if (!fallback) {
        const template = await templateParts(tx, sellerId, store, (c) => ({ ...c, header: null, footer: null }));
        fallback = template?.pages.flatMap((page) => productLists(page.content))[0]?.children ?? null;
      }
      let missing = 0;
      const after = before.map((page) => {
        const restored = restoreCards(page.content, originals, fallback, makeId);
        missing += restored.missing;
        return { ...page, content: restored.content };
      });
      if (missing) throw new SiteError("no_original");
      return { pages: await saveCardPages(tx, sellerId, storeId, before, after, options), lists, version: null };
    });
    return { success: true, data };
  } catch (error) {
    return failure(error);
  }
}

// ---------------------------------------------------------------------------
// The draft as files (Code Editor)
// ---------------------------------------------------------------------------

async function loadDraft(q: Queryable, sellerId: string, storeId: string): Promise<{ draft: SiteDraft; versions: SiteVersions } | null> {
  const editor = await getStoreForEditor(sellerId, storeId, q);
  if (!editor) return null;
  const { version: designVersion, ...design } = editor.designSystem;
  const designSystem = designSystemSchema.safeParse(design);
  const draft: SiteDraft = withSharedFiles({
    defaultLocale: asLocale(editor.store.defaultLocale),
    designSystem: designSystem.success ? designSystem.data : { colors: {}, typography: {}, spacing: {} },
    header: asInstance(editor.store.sharedHeader),
    footer: asInstance(editor.store.sharedFooter),
    pages: editor.pages.map((page) => ({ id: page.id, slug: page.slug, isHome: page.isHome, ...(page.kind && { kind: page.kind }), content: asContent(page.draftContent) })),
    blocks: await blocksOf(q, storeId),
    ...(editor.theme && { theme: editor.theme }),
  });
  const pages = Object.fromEntries(editor.pages.map((page) => [page.id, page.draftVersion]));
  return { draft, versions: siteVersions(draft, { pages, chromeVersion: editor.store.chromeVersion, designVersion }) };
}

/**
 * Every file of the store's draft, with the versions its saves are checked
 * against. `draft`: what the files are a view of (the same read), for the
 * Code Editor's preview and for undoing a delete.
 */
export async function loadSiteFiles(sellerId: string, storeId: string, q: Queryable = db): Promise<SiteResult<{ files: SiteFile[]; versions: SiteVersions; draft: SiteDraft }, "not_found">> {
  const loaded = await loadDraft(q, sellerId, storeId);
  return loaded ? { success: true, data: { files: siteFiles(loaded.draft), versions: loaded.versions, draft: loaded.draft } } : { success: false, error: "not_found" };
}

export type SaveFileError = WriteError | "code_too_large" | "block_too_large";
export type SaveFileResult =
  | { success: true; data: { versions: SiteVersionsPatch } }
  /** `invalid_content` always says why, with the file's own lines and columns where they are known. */
  | { success: false; error: SaveFileError; issues?: CodeIssue[] };

/**
 * Saves one file into the draft it came from, through the same service Drag &
 * Drop saves it with. `baseVersion`: the file's version when it was loaded
 * (`fileVersion`); an older one is a `version_conflict` and nothing is written.
 */
export async function saveSiteFile(
  sellerId: string,
  storeId: string,
  fileId: string,
  text: string,
  baseVersion: number | string,
  options: BuilderOptions = {},
  q: Queryable = db,
): Promise<SaveFileResult> {
  if (typeof fileId !== "string" || typeof text !== "string" || !parseFileId(fileId)) return { success: false, error: "not_found" };
  const found = await writableStore(q, sellerId, storeId);
  if ("error" in found) return { success: false, error: found.error };
  const loaded = await loadDraft(q, sellerId, storeId);
  if (!loaded) return { success: false, error: "not_found" };
  const { draft, versions } = loaded;

  // Before reading the text: the file may have become another kind (code, or Drag & Drop) since it was opened.
  const version = fileVersion(fileId, versions);
  if (version !== baseVersion) return { success: false, error: version === null && parseFileId(fileId)?.type !== "card" ? "not_found" : "version_conflict" };

  // `codeNodeFromFile` finds everything a code file can get wrong (Liquid, CSS, schema, blocked constructs).
  const applied = applyFile(draft, fileId, text, { codeFromFile: codeNodeFromFile });
  if (!applied.success) return applied;
  const saved = await saveChange(sellerId, storeId, applied.change, baseVersion, options, q);
  if (saved.success) return saved;
  if (saved.issues && applied.change.type === "files") return { success: false, error: saved.error, issues: themeIssues(fileId, text, saved.issues) };
  const kind = siteFiles(draft).find((file) => file.id === fileId)?.kind ?? "json";
  const within = applied.change.type === "page" ? ["sections", applied.change.sectionIndex] : ["sections", 0];
  return { success: false, error: saved.error, ...(saved.issues && { issues: validatorIssues({ kind, text }, saved.issues, within) }) };
}

export type ThemeFileChange = {
  type: "section" | "snippet";
  /** A new file: never over one that is there. */
  add?: { name: string; text: string };
  /** Together with `add` it is a rename. */
  remove?: string;
};

/**
 * Adds, renames or removes one of the theme's shared sections or snippets
 * (F-148), over the design system's version it was read at. A file something
 * still draws can't go, and neither can the theme's header and footer.
 */
export async function changeThemeFile(
  sellerId: string,
  storeId: string,
  { type, add, remove }: ThemeFileChange,
  baseVersion: number,
  options: BuilderOptions = {},
  q: Queryable = db,
): Promise<SiteResult<{ version: number }, SaveFileError | "file_in_use" | "file_name_taken" | "file_name_invalid">> {
  const found = await writableStore(q, sellerId, storeId);
  if ("error" in found) return { success: false, error: found.error };
  const loaded = await loadDraft(q, sellerId, storeId);
  const theme = loaded?.draft.theme;
  if (!loaded || !theme || (!add && remove === undefined)) return { success: false, error: "not_found" };
  if (loaded.versions.designVersion !== baseVersion) return { success: false, error: "version_conflict" };
  const [group, files] = type === "section" ? (["sections", theme.sections] as const) : (["snippets", theme.snippets] as const);
  if (remove !== undefined && !Object.hasOwn(files, remove)) return { success: false, error: "not_found" };
  if (type === "section" && (remove === "header" || remove === "footer")) return { success: false, error: "file_in_use" };

  let change: ThemeChange = {};
  if (add) {
    if (!isThemeFileName(add.name)) return { success: false, error: "file_name_invalid" };
    if (Object.hasOwn(files, add.name)) return { success: false, error: "file_name_taken" };
    // Read as a file that is there already, so it gets every check of a save.
    const empty = type === "section" ? { ...theme, sections: { ...theme.sections, [add.name]: { source: "", schema: {} } } } : { ...theme, snippets: { ...theme.snippets, [add.name]: "" } };
    const applied = applyFile({ ...loaded.draft, theme: empty }, type === "section" ? sectionFileId(add.name) : snippetFileId(add.name), add.text, { codeFromFile: codeNodeFromFile });
    if (!applied.success) return { success: false, error: "invalid_content" };
    if (applied.change.type === "files") change = applied.change.files;
  }
  if (remove !== undefined) change = { ...change, [group]: { ...change[group], [remove]: null } };
  const saved = await saveStoreThemeFiles(sellerId, storeId, change, baseVersion, options, q);
  if (saved.success || !saved.issues) return saved;
  // Another file still names the snippet that would go.
  const inUse = type === "snippet" && remove !== undefined && saved.issues.some((issue) => issue.detail === "snippet_unknown");
  return { success: false, error: inUse ? "file_in_use" : saved.error };
}

/**
 * Saves what the seller filled in (settings and blocks) of one code file, over
 * the version it was read at. The code itself is the draft's own, so this can
 * never change it. The save cleans the values against the code's schema.
 */
export async function saveCodeValues(
  sellerId: string,
  storeId: string,
  fileId: string,
  values: CodeValues,
  baseVersion: number | string,
  options: BuilderOptions = {},
  q: Queryable = db,
): Promise<SiteResult<{ versions: SiteVersionsPatch }, SaveFileError | "not_code">> {
  if (typeof fileId !== "string" || !parseFileId(fileId)) return { success: false, error: "not_found" };
  const found = await writableStore(q, sellerId, storeId);
  if ("error" in found) return { success: false, error: found.error };
  const loaded = await loadDraft(q, sellerId, storeId);
  if (!loaded) return { success: false, error: "not_found" };
  const version = fileVersion(fileId, loaded.versions);
  if (version !== baseVersion) return { success: false, error: version === null && fileId !== "card" ? "not_found" : "version_conflict" };
  const change = applyCodeValues(loaded.draft, fileId, values);
  return change ? saveChange(sellerId, storeId, change, baseVersion, options, q) : { success: false, error: "not_code" };
}

/** The change through its own service, which checks the version again as it writes. */
async function saveChange(
  sellerId: string,
  storeId: string,
  change: SiteFileChange,
  baseVersion: number | string,
  options: BuilderOptions,
  q: Queryable,
): Promise<SiteResult<{ versions: SiteVersionsPatch }, SaveFileError>> {
  if (change.type === "card") {
    const saved = await updateProductCard(sellerId, storeId, change.code, String(baseVersion), options, q);
    if (saved.success) return { success: true, data: { versions: { pages: saved.data.pages, card: saved.data.version } } };
    // The card went back to the original, or its last list was removed, since the draft was read.
    return { ...saved, error: saved.error === "not_code" || saved.error === "no_product_lists" ? "version_conflict" : saved.error };
  }
  if (change.type === "block") {
    const saved = await updateSavedBlock(sellerId, storeId, change.blockId, change.instance, String(baseVersion), options, q);
    return saved.success ? { success: true, data: { versions: { blocks: { [change.blockId]: saved.data.updatedAt } } } } : saved;
  }
  const clientVersion = Number(baseVersion);
  if (change.type === "theme") {
    const saved = await saveStoreDesignSystem(sellerId, storeId, change.designSystem, clientVersion, q);
    return saved.success ? { success: true, data: { versions: { designVersion: saved.data.version } } } : saved;
  }
  if (change.type === "files") {
    const saved = await saveStoreThemeFiles(sellerId, storeId, change.files, clientVersion, options, q);
    if (saved.success) return { success: true, data: { versions: { designVersion: saved.data.version } } };
    // Nothing here removes a file, so none can be refused for being in use.
    return { ...saved, error: saved.error === "file_in_use" ? "invalid_content" : saved.error };
  }
  if (change.type === "chrome") {
    const { part, instance } = change;
    try {
      const { version } = await q.transaction(async (tx) => {
        const store = await lockStore(tx, sellerId, storeId);
        const saved = orThrow(await saveStoreChrome(sellerId, storeId, part, instance, clientVersion, options, tx));
        await keepOriginal(tx, sellerId, store, part, asInstance(part === "header" ? store.sharedHeader : store.sharedFooter), instance);
        return saved;
      });
      return { success: true, data: { versions: { chromeVersion: version } } };
    } catch (error) {
      return failure(error);
    }
  }
  const saved = await saveStorePageDraft(sellerId, storeId, change.pageId, change.content, clientVersion, options, q);
  return saved.success ? { success: true, data: { versions: { pages: { [change.pageId]: saved.data.draftVersion } } } } : saved;
}

// ---------------------------------------------------------------------------
// Sections of a page
// ---------------------------------------------------------------------------

type SectionsChange = (sections: SectionInstance[]) => SectionInstance[] | "not_found" | "too_many_sections";

/** One change to a page's section list, saved against the version the client had. */
async function changeSections<E extends string = never>(
  sellerId: string,
  storeId: string,
  pageId: string,
  clientVersion: number,
  change: SectionsChange,
  options: BuilderOptions,
  q: Queryable,
): Promise<SiteResult<{ draftVersion: number }, WriteError | E>> {
  if (!UUID_RE.test(pageId)) return { success: false, error: "not_found" };
  const found = await writableStore(q, sellerId, storeId);
  if ("error" in found) return { success: false, error: found.error };
  const [page] = await q
    .select({ draftContent: storePages.draftContent, draftVersion: storePages.draftVersion })
    .from(storePages)
    .where(and(eq(storePages.id, pageId), eq(storePages.storeId, storeId)))
    .limit(1);
  if (!page) return { success: false, error: "not_found" };
  if (page.draftVersion !== clientVersion) return { success: false, error: "version_conflict" };
  const content = asContent(page.draftContent);
  const sections = change(content.sections);
  if (typeof sections === "string") return { success: false, error: sections as WriteError | E };
  return saveStorePageDraft(sellerId, storeId, pageId, { ...content, sections }, clientVersion, options, q);
}

/** A new code section after `afterSectionId`, or first on the page when it is null. */
export async function addSiteSection(
  sellerId: string,
  storeId: string,
  pageId: string,
  afterSectionId: string | null,
  codeProps: CodeProps,
  clientVersion: number,
  options: BuilderOptions = {},
  q: Queryable = db,
): Promise<SiteResult<{ draftVersion: number; sectionId: string }, WriteError | "too_many_sections">> {
  const section = codeSection(codeProps, makeId);
  const add: SectionsChange = (sections) => {
    if (sections.length >= MAX_SECTIONS_PER_PAGE) return "too_many_sections";
    const at = afterSectionId === null ? 0 : sections.findIndex((s) => s.id === afterSectionId) + 1;
    return afterSectionId !== null && at === 0 ? "not_found" : [...sections.slice(0, at), section, ...sections.slice(at)];
  };
  const saved = await changeSections<"too_many_sections">(sellerId, storeId, pageId, clientVersion, add, options, q);
  return saved.success ? { success: true, data: { ...saved.data, sectionId: section.id } } : saved;
}

export async function deleteSiteSection(
  sellerId: string,
  storeId: string,
  pageId: string,
  sectionId: string,
  clientVersion: number,
  options: BuilderOptions = {},
  q: Queryable = db,
): Promise<SiteResult<{ draftVersion: number }, WriteError>> {
  const remove: SectionsChange = (sections) => (sections.some((s) => s.id === sectionId) ? sections.filter((s) => s.id !== sectionId) : "not_found");
  return changeSections(sellerId, storeId, pageId, clientVersion, remove, options, q);
}

/** Moves a section to `toIndex`, counted without it (0 = first; past the end = last). */
export async function moveSiteSection(
  sellerId: string,
  storeId: string,
  pageId: string,
  sectionId: string,
  toIndex: number,
  clientVersion: number,
  options: BuilderOptions = {},
  q: Queryable = db,
): Promise<SiteResult<{ draftVersion: number }, WriteError>> {
  if (!Number.isInteger(toIndex) || toIndex < 0) return { success: false, error: "invalid_content" };
  const move: SectionsChange = (sections) => {
    const section = sections.find((s) => s.id === sectionId);
    if (!section) return "not_found";
    const others = sections.filter((s) => s !== section);
    return [...others.slice(0, toIndex), section, ...others.slice(toIndex)];
  };
  return changeSections(sellerId, storeId, pageId, clientVersion, move, options, q);
}

/** Hides or shows a section on every device at once. */
export async function setSectionHidden(
  sellerId: string,
  storeId: string,
  pageId: string,
  sectionId: string,
  hidden: boolean,
  clientVersion: number,
  options: BuilderOptions = {},
  q: Queryable = db,
): Promise<SiteResult<{ draftVersion: number }, WriteError>> {
  const toggle: SectionsChange = (sections) =>
    sections.some((s) => s.id === sectionId) ? sections.map((s) => (s.id === sectionId ? withSectionHidden(s, hidden) : s)) : "not_found";
  return changeSections(sellerId, storeId, pageId, clientVersion, toggle, options, q);
}
