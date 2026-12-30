/**
 * A store draft's theme files (ROADMAP F-148; `store_design_systems.theme`,
 * 0238), shared by saving, publishing, templates and theme ZIPs. Callers have
 * checked that the store is the session seller's.
 */
import { and, db, eq, savedBlocks, sql, storeDesignSystems, storePages } from "@workspace/db";
import { isTemplatePage, storedTheme, themeFilesUsed, type SectionInstance } from "@workspace/store-sections";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

/** The store's draft theme files (0238), or null. */
export async function loadTheme(q: Queryable, storeId: string) {
  const [row] = await q.select({ theme: storeDesignSystems.theme }).from(storeDesignSystems).where(eq(storeDesignSystems.storeId, storeId));
  return storedTheme(row?.theme);
}

/**
 * The pages the site is made of. Shop pages (cart, blog…) belong to a theme of
 * files: without one, or once another template emptied them all, the shop draws
 * its fixed pages and the rows only wait for an undo. The product page always counts.
 */
export function pagesInUse<T extends { kind: string; draftContent: unknown }>(pages: readonly T[], theme: unknown): T[] {
  const isShopPage = (page: T) => page.kind !== "product" && isTemplatePage(page);
  const drawn = theme != null && pages.some((page) => isShopPage(page) && (page.draftContent as { sections?: unknown[] } | null)?.sections?.length);
  return drawn ? [...pages] : pages.filter((page) => !isShopPage(page));
}

type KeptPage = { kind: string; content: unknown };

/** The current theme files when one of these pages (that a new design leaves as they are) or a saved block draws them, with only the section files it needs, else null. */
export async function themeKeptFor(tx: Queryable, storeId: string, kept: readonly KeptPage[]) {
  const sections = kept.filter((page) => !isTemplatePage(page)).flatMap((page) => (page.content as { sections?: SectionInstance[] } | null)?.sections ?? []);
  const theme = await loadTheme(tx, storeId);
  if (!theme) return null;
  const blocks = await tx.select({ content: savedBlocks.content }).from(savedBlocks).where(eq(savedBlocks.storeId, storeId));
  const used = themeFilesUsed([...sections, ...blocks.map(({ content }) => content as SectionInstance | null)]);
  return used.size ? { ...theme, sections: Object.fromEntries(Object.entries(theme.sections).filter(([name]) => used.has(name))) } : null;
}

/** Takes a shop page's sections away: the shop then draws its fixed page there. */
export async function emptyShopPage(tx: Queryable, storeId: string, pageId: string) {
  await tx
    .update(storePages)
    .set({ draftContent: { sections: [] }, draftVersion: sql`${storePages.draftVersion} + 1`, updatedAt: sql`now()` })
    .where(and(eq(storePages.id, pageId), eq(storePages.storeId, storeId)));
}
