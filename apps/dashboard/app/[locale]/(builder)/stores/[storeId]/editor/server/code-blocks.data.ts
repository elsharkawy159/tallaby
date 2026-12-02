import { currencyLabelText, parseStoreCurrency } from "@workspace/lib";
import { and, db, desc, eq, inArray, products } from "@workspace/db";
import { productShownInStore, type StoreCatalogScope } from "@workspace/lib/stores/scope/server";
import { storeBaseLocale, storeUrl } from "@workspace/lib/storefront";
import { findActiveCustomDomainForSubdomain } from "@workspace/lib/storefront/server";
import type { SiteLocale } from "@workspace/store-sections";
import type { ImportedSection } from "@workspace/store-sections/code-import-types";
import { codePreviewContentQueries, codePreviewQueries, prepareCodePreview, renderPreparedCodePreview } from "@workspace/store-sections/code-preview";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { imageUrl } from "./agent-previews.server";
import { codePreviewShop, loadCodePreviewCatalog, loadCodePreviewPages, type loadCodePreviewStore } from "./code-preview.data";

/**
 * Data of the Paste code dialog (ROADMAP F-119e). The store must already be
 * checked against the session seller; every read is scoped to it again. Never
 * cached.
 */

/** Products offered to the page's grids when the seller picked none. */
const NEWEST_PRODUCTS = 12;

/**
 * Ids of this store's published products. With `wanted`: those ids, in that
 * order, that the store really shows (another store's id is dropped). Without:
 * the newest ones.
 */
export async function importProductIds(sellerId: string, storeId: string, wanted?: readonly string[]): Promise<string[]> {
  if (wanted && wanted.length === 0) return [];
  const scope: StoreCatalogScope = { storeId, catalogSplit: await isSwitchOn("stores_catalog_split") };
  const rows = await db
    .select({ id: products.id })
    .from(products)
    .where(
      and(eq(products.sellerId, sellerId), eq(products.status, "active"), productShownInStore(scope), wanted ? inArray(products.id, [...wanted]) : undefined),
    )
    .orderBy(desc(products.createdAt))
    .limit(wanted ? wanted.length : NEWEST_PRODUCTS);
  const found = new Set(rows.map((row) => row.id));
  return wanted ? [...new Set(wanted)].filter((id) => found.has(id)) : [...found];
}

type StoreRow = NonNullable<Awaited<ReturnType<typeof loadCodePreviewStore>>>;

/**
 * Every converted section drawn through the Code tab's own path: the same
 * checks, Liquid engine, cleaner and CSS scoper, so nothing of the pasted page
 * reaches the browser uncleaned. One catalog read for all of them.
 */
export async function renderImportPreviews(
  sellerId: string,
  storeId: string,
  row: StoreRow,
  locale: SiteLocale,
  sections: readonly { nodeId: string; section: ImportedSection }[],
) {
  const drafts = sections.map(({ nodeId, section: { file, props } }) => ({
    file,
    prepared: prepareCodePreview({ nodeId, file, name: props.name, settings: props.settings, blocks: props.blocks }),
  }));
  // Keyed by node id, so they never clash.
  const queries: ReturnType<typeof codePreviewQueries> = Object.assign({}, ...drafts.map(({ prepared }) => codePreviewQueries(prepared)));
  const content: ReturnType<typeof codePreviewContentQueries> = Object.assign({}, ...drafts.map(({ prepared }) => codePreviewContentQueries(prepared)));
  const [catalog, customDomain, pages] = await Promise.all([
    loadCodePreviewCatalog(sellerId, storeId, queries, locale, content),
    findActiveCustomDomainForSubdomain(row.subdomain).catch(() => null),
    loadCodePreviewPages(sellerId, storeId, locale),
  ]);
  const { currency, label } = parseStoreCurrency(row.settings);
  return drafts.map(({ file, prepared }) =>
    renderPreparedCodePreview(prepared, file, {
      locale,
      pageType: "page",
      storeId,
      store: { name: row.name, url: storeUrl(row.subdomain, customDomain), logoUrl: row.logoUrl, ...codePreviewShop(row) },
      pages,
      currency,
      currencyLabel: currencyLabelText(label, locale),
      defaultLocale: storeBaseLocale(row.defaultLocale),
      designSystem: { colors: row.colors, typography: row.typography, spacing: row.spacing },
      catalog,
      product: null,
      imageUrl,
    }),
  );
}
