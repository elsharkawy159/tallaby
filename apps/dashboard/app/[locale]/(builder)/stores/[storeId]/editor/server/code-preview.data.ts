import { and, asc, db, eq, isNull, sql, storeDesignSystems, storePages, stores } from "@workspace/db";
import { currencyLabelText, parseStoreCurrency } from "@workspace/lib";
import { storeBaseLocale, storeUrl } from "@workspace/lib/storefront";
import { findActiveCustomDomainForSubdomain } from "@workspace/lib/storefront/server";
import { publicStoreSocialLinks } from "@workspace/lib/stores";
import type { StoreCatalogScope } from "@workspace/lib/stores/scope/server";
import { resolveCanvasCatalog } from "@workspace/store-editor/lib/editor.lib";
import type { CodePreviewEnv } from "@workspace/store-sections/code-preview";
import { siteNavPages } from "@workspace/store-sections/config";
import type { CatalogQuery, RenderContext } from "@workspace/store-sections/render";
import { readRenderSwitch as isSwitchOn } from "@/lib/stores/platform-switches.server";
import { loadEditorCatalog } from "./editor.data";

/**
 * Data of the code-section preview (ROADMAP F-101e). The store must already be
 * checked against the session seller; every read is scoped to it again. Never cached.
 */

/** The store row, its design-system draft and the edited page's kind, in one read. */
export async function loadCodePreviewStore(sellerId: string, storeId: string, pageId: string | undefined) {
  const [row] = await db
    .select({
      name: stores.name,
      subdomain: stores.subdomain,
      description: stores.description,
      contact: stores.contact,
      logoUrl: stores.logoUrl,
      defaultLocale: stores.defaultLocale,
      settings: stores.settings,
      colors: storeDesignSystems.colors,
      typography: storeDesignSystems.typography,
      spacing: storeDesignSystems.spacing,
      pageKind: storePages.kind,
    })
    .from(stores)
    .leftJoin(storeDesignSystems, eq(storeDesignSystems.storeId, stores.id))
    .leftJoin(storePages, pageId ? and(eq(storePages.id, pageId), eq(storePages.storeId, stores.id)) : sql`false`)
    .where(and(eq(stores.id, storeId), eq(stores.sellerId, sellerId), isNull(stores.deletedAt)))
    .limit(1);
  return row ?? null;
}

/** Liquid's `shop` contact, description and social links (F-119b), read from the store row as the storefront reads them. */
export function codePreviewShop(row: { description?: string | null; contact?: unknown }): Pick<RenderContext["store"], "description" | "contact" | "social"> {
  const contact = (row.contact ?? {}) as { phone?: string; email?: string; whatsapp?: string };
  return {
    description: row.description ?? null,
    contact: { phone: contact.phone ?? null, email: contact.email ?? null, whatsapp: contact.whatsapp ?? null },
    social: publicStoreSocialLinks(row.contact),
  };
}

/**
 * Liquid's `menu` (F-119b): the draft's navigation pages, by the storefront's
 * rule (`siteNavPages`) and in its order, of this seller's store only.
 */
export async function loadCodePreviewPages(sellerId: string, storeId: string, locale: "ar" | "en"): Promise<RenderContext["pages"]> {
  const rows = await db
    .select({ slug: storePages.slug, isHome: storePages.isHome, name: storePages.name, showInNav: storePages.showInNav, kind: storePages.kind, defaultLocale: stores.defaultLocale })
    .from(storePages)
    .innerJoin(stores, eq(stores.id, storePages.storeId))
    .where(and(eq(storePages.storeId, storeId), eq(stores.sellerId, sellerId), isNull(stores.deletedAt)))
    .orderBy(asc(storePages.orderIndex), asc(storePages.createdAt));
  const pages = rows.map(({ name: stored, kind, defaultLocale, ...page }) => {
    const names = (stored ?? {}) as { ar?: string; en?: string };
    const ar = names.ar?.trim() || undefined;
    const en = names.en?.trim() || undefined;
    // As a published site names its pages: both languages, else the store's first one.
    return { ...page, kind: kind === "product" ? ("product" as const) : ("page" as const), name: (defaultLocale === "en" ? en : ar) ?? ar ?? en ?? page.slug, names: { ar, en } };
  });
  return siteNavPages({ pages }, locale);
}

/**
 * The rows a code node's picks need, of this store only, answered by the same
 * rule as the canvas (`resolveCanvasCatalog`): picked products in one query by
 * id; a picked category loads the store's categories and the products the
 * canvas has (the newest it shows). Ids of another store come back as nothing.
 */
export async function loadCodePreviewCatalog(
  sellerId: string,
  storeId: string,
  queries: Record<string, CatalogQuery>,
  locale: "ar" | "en",
): Promise<Pick<RenderContext["catalog"], "products" | "categories">> {
  const list = Object.values(queries);
  if (list.length === 0) return { products: {}, categories: [] };
  const needsCategories = list.some((q) => q.kind === "categories" || (q.kind === "products" && q.source === "category"));
  const productIds = [...new Set(list.flatMap((q) => (q.kind === "products" && q.source === "selected" ? (q.productIds ?? []) : [])))];
  const scope: StoreCatalogScope = { storeId, catalogSplit: await isSwitchOn("stores_catalog_split") };
  const loaded = await loadEditorCatalog(sellerId, scope, needsCategories ? {} : { productIds });
  const resolved = resolveCanvasCatalog(queries, loaded, locale);
  return { products: resolved.products, categories: resolved.categories };
}

/** Stored image path or URL to a URL, as the editor canvas resolves it. */
function imageUrl(path: string): string | null {
  if (!path) return null;
  if (/^(https?:)?\/\//.test(path)) return path;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/sellers/${path}`;
}

/** Everything of the store a preview draws with, besides the page's kind and product. `row`: `loadCodePreviewStore`'s. */
export async function loadCodePreviewEnv(
  sellerId: string,
  storeId: string,
  row: NonNullable<Awaited<ReturnType<typeof loadCodePreviewStore>>>,
  queries: Record<string, CatalogQuery>,
  locale: "ar" | "en",
): Promise<Omit<CodePreviewEnv, "pageType" | "product">> {
  const [catalog, customDomain, pages] = await Promise.all([
    loadCodePreviewCatalog(sellerId, storeId, queries, locale),
    findActiveCustomDomainForSubdomain(row.subdomain).catch(() => null),
    loadCodePreviewPages(sellerId, storeId, locale),
  ]);
  const { currency, label } = parseStoreCurrency(row.settings);
  return {
    locale,
    storeId,
    store: { name: row.name, url: storeUrl(row.subdomain, customDomain), logoUrl: row.logoUrl, ...codePreviewShop(row) },
    pages,
    currency,
    currencyLabel: currencyLabelText(label, locale),
    // Liquid's URLs follow the storefront's language rule for this store.
    defaultLocale: storeBaseLocale(row.defaultLocale),
    designSystem: { colors: row.colors, typography: row.typography, spacing: row.spacing },
    catalog,
    imageUrl,
  };
}
