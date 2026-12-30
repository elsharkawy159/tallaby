import { pageKindOf, storedTheme, type ThemeFiles } from "@workspace/store-sections";
import { readStoreAddress } from "@workspace/lib/stores/address";
import { formatStoreAddress } from "@workspace/lib/stores/address-text";
import { and, asc, db, eq, isNull, sql, storeDesignSystems, storePages, stores } from "@workspace/db";
import { currencyLabelText, parseStoreCurrency, SAUDI_RIYAL_LABEL, saudiRiyalSvg } from "@workspace/lib";
import { storeProfilePaymentMethods } from "@workspace/lib/payments/store-methods";
import { getStorefrontGateway } from "@workspace/lib/payments/store-gateways/server";
import { storeBaseLocale, storeUrl } from "@workspace/lib/storefront";
import { findActiveCustomDomainForSubdomain } from "@workspace/lib/storefront/server";
import { publicStoreSocialLinks } from "@workspace/lib/stores";
import type { StoreCatalogScope } from "@workspace/lib/stores/scope/server";
import { resolveCanvasCatalog, resolveCanvasContent } from "@workspace/store-editor/lib/editor.lib";
import type { CodePreviewEnv } from "@workspace/store-sections/code-preview";
import { siteNavPages } from "@workspace/store-sections/config";
import type { CatalogQuery, ContentQuery, RenderContext } from "@workspace/store-sections/render";
import { readRenderSwitch as isSwitchOn } from "@/lib/stores/platform-switches.server";
import { loadEditorBrands, loadEditorCatalog, loadEditorPosts } from "./editor.data";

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
      supportedLocales: stores.supportedLocales,
      settings: stores.settings,
      colors: storeDesignSystems.colors,
      typography: storeDesignSystems.typography,
      spacing: storeDesignSystems.spacing,
      theme: storeDesignSystems.theme,
      pageKind: storePages.kind,
      pageName: storePages.name,
    })
    .from(stores)
    .leftJoin(storeDesignSystems, eq(storeDesignSystems.storeId, stores.id))
    .leftJoin(storePages, pageId ? and(eq(storePages.id, pageId), eq(storePages.storeId, stores.id)) : sql`false`)
    .where(and(eq(stores.id, storeId), eq(stores.sellerId, sellerId), isNull(stores.deletedAt)))
    .limit(1);
  return row ?? null;
}

/**
 * Liquid's `shop` contact, description and social links (F-119b) and payment methods (F-121), read from the store row
 * as the storefront reads them. `gateway`: the store's connected card gateway, for its card logos.
 */
export function codePreviewShop(
  row: { description?: string | null; contact?: unknown; settings?: unknown; defaultLocale?: string | null },
  gateway: Parameters<typeof storeProfilePaymentMethods>[1] = null,
): Pick<RenderContext["store"], "description" | "contact" | "social" | "paymentMethods"> {
  const contact = (row.contact ?? {}) as { phone?: string; email?: string; whatsapp?: string };
  return {
    description: row.description ?? null,
    contact: { phone: contact.phone ?? null, email: contact.email ?? null, whatsapp: contact.whatsapp ?? null, address: formatStoreAddress(readStoreAddress(row.contact), row.defaultLocale ?? "ar") },
    social: publicStoreSocialLinks(row.contact),
    paymentMethods: storeProfilePaymentMethods(row.settings, gateway),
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
    return { ...page, kind: pageKindOf(kind), name: (defaultLocale === "en" ? en : ar) ?? ar ?? en ?? page.slug, names: { ar, en } };
  });
  return siteNavPages({ pages }, locale);
}

/**
 * The rows a code node's picks and lists need, of this store only, answered by
 * the same rule as the canvas (`resolveCanvasCatalog`): picked products in one
 * query by id; a picked category or a list's source ("best sellers") loads the
 * store's categories and the products the canvas has (the newest it shows).
 * Ids of another store come back as nothing. `content`: the blog posts of
 * `codePreviewContentQueries`.
 */
export async function loadCodePreviewCatalog(
  sellerId: string,
  storeId: string,
  queries: Record<string, CatalogQuery>,
  locale: "ar" | "en",
  content: Record<string, ContentQuery> = {},
): Promise<CodePreviewEnv["catalog"]> {
  const list = Object.values(queries);
  const articles = Object.keys(content).length ? resolveCanvasContent(content, await loadEditorPosts(sellerId, storeId)).items : undefined;
  if (list.length === 0) return { products: {}, categories: [], ...(articles && { articles }) };
  // Picked products alone are read by id; anything else is picked from the whole list.
  const needsList = list.some((q) => q.kind !== "products" || q.source !== "selected");
  const ranked = list.some((q) => q.kind === "products" && (q.source === "best-sellers" || q.source === "trending"));
  const productIds = [...new Set(list.flatMap((q) => (q.kind === "products" && q.source === "selected" ? (q.productIds ?? []) : [])))];
  const scope: StoreCatalogScope = { storeId, catalogSplit: await isSwitchOn("stores_catalog_split") };
  const loaded = await loadEditorCatalog(sellerId, scope, needsList ? (ranked ? { salesStoreId: storeId } : {}) : { productIds });
  // Only a header or footer menu lists the brands.
  const brands = list.some((q) => q.kind === "brands") ? await loadEditorBrands(sellerId, scope) : undefined;
  const resolved = resolveCanvasCatalog(queries, { ...loaded, brands }, locale);
  return { products: resolved.products, categories: resolved.categories, ...(resolved.brands && { brands: resolved.brands }), ...(articles && { articles }) };
}

/** Stored image path or URL to a URL, as the editor canvas resolves it. */
function imageUrl(path: string): string | null {
  if (!path) return null;
  if (/^(https?:)?\/\//.test(path)) return path;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/sellers/${path}`;
}

/** The theme's files a preview draws with: the stored ones, with one unsaved file in them. Null for a store without a theme. */
export function previewTheme(row: { theme?: unknown }, unsaved?: { snippet?: { name: string; text: string }; css?: string; settings?: ThemeFiles["settings"]; words?: Partial<ThemeFiles["words"]> }): ThemeFiles | null {
  const theme = storedTheme(row.theme);
  const { snippet, css, settings, words } = unsaved ?? {};
  return (
    theme && {
      ...theme,
      ...(css !== undefined && { css }),
      ...(settings && { settings }),
      ...(words && { words: { ...theme.words, ...words } }),
      // Only a file the theme has: a preview adds none.
      ...(snippet && Object.hasOwn(theme.snippets, snippet.name) && { snippets: { ...theme.snippets, [snippet.name]: snippet.text } }),
    }
  );
}

/** Everything of the store a preview draws with, besides the page's kind and product. `row`: `loadCodePreviewStore`'s. */
export async function loadCodePreviewEnv(
  sellerId: string,
  storeId: string,
  row: NonNullable<Awaited<ReturnType<typeof loadCodePreviewStore>>>,
  queries: Record<string, CatalogQuery>,
  locale: "ar" | "en",
  content?: Record<string, ContentQuery>,
  /** The theme's files (`previewTheme`), with an unsaved one in them. */
  theme?: ThemeFiles | null,
): Promise<Omit<CodePreviewEnv, "pageType" | "product">> {
  const kind = pageKindOf(row.pageKind);
  const [catalog, customDomain, pages, gateway, post] = await Promise.all([
    // The page of all categories lists them itself, so no section asks for them.
    loadCodePreviewCatalog(sellerId, storeId, kind === "list-collections" ? { ...queries, "page-categories": { kind: "categories", limit: 1000 } } : queries, locale, content),
    findActiveCustomDomainForSubdomain(row.subdomain).catch(() => null),
    loadCodePreviewPages(sellerId, storeId, locale),
    getStorefrontGateway(storeId, sellerId).catch(() => null),
    kind === "article" ? loadEditorPosts(sellerId, storeId).then((posts) => posts[0], () => undefined) : undefined,
  ]);
  const names = (row.pageName ?? {}) as { ar?: string; en?: string };
  const { currency, label } = parseStoreCurrency(row.settings);
  return {
    locale,
    storeId,
    store: { name: row.name, url: storeUrl(row.subdomain, customDomain), logoUrl: row.logoUrl, ...codePreviewShop(row, gateway) },
    pages,
    currency,
    currencyLabel: currencyLabelText(label, locale),
    ...(label === SAUDI_RIYAL_LABEL && { currencyIcon: saudiRiyalSvg(locale) }),
    // Liquid's URLs follow the storefront's language rule for this store.
    defaultLocale: storeBaseLocale(row.defaultLocale),
    designSystem: { colors: row.colors, typography: row.typography, spacing: row.spacing },
    ...(theme && { theme }),
    // A shop page is about nothing yet here: the newest post, or the page's own name.
    ...(kind !== "page" && {
      templatePage: kind,
      pageInfo: { title: post?.title ?? (locale === "en" ? names.en || names.ar : names.ar || names.en) ?? "", description: post?.excerpt, image: post?.image, publishedAt: post?.publishedAt, tags: post?.tags, href: post?.href, ...(kind === "list-collections" && { categories: catalog.categories }) },
    }),
    catalog,
    imageUrl,
  };
}
