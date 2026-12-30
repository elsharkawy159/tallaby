/**
 * Draws `code` nodes and scopes seller CSS on the storefront (ROADMAP F-101,
 * code-sections design §4 and §6). Server only: it runs the Liquid engine
 * (`node:crypto`) and postcss, so it is reached through its own package entry
 * (`@workspace/store-sections/code-render`) and injected into the shared
 * renderer as `ctx.renderCodeNode`; the editor canvas never imports it.
 *
 * - Liquid reads only data the page already loaded (`collectCatalogQueries`
 *   with `codeSections`), of the request's store only (rule 5).
 * - Every result is cleaned by `sanitizeCodeHtml` (the security boundary) and
 *   drawn in one `<div data-node-id class="code-node">`. No script is emitted.
 * - Nothing is drawn when the switch is off, on a pass-through route (§4.8),
 *   or for a page type other than `CODE_PAGE_TYPES` ("page", "product",
 *   "catalog"). The storefront draws builder pages as "page" and the product
 *   page as "product", and the shared header and footer as "page" on every
 *   route that isn't pass-through (the catalog, blog and search pages too), so
 *   code in them shows site-wide; the /products catalog's product cards are
 *   "catalog" (F-119b: a code card shows there as on the home page).
 * - Output is cached in-process for 60 s per store, revision, node, locale and
 *   data hash (rule 8); never in a preview.
 */
import { createHash } from "node:crypto";
import type { ReactNode } from "react";
import type { ComponentNode, SectionInstance } from "../config/schema";
import { drawsThemeFiles } from "../config/theme-files";
import { CODE_PAGE_TYPES, type CategorySummary, type CodeSectionsContext, type ContentItemSummary, type ProductDetail, type ProductSummary, type RenderContext, type TemplatePageInfo } from "../core/types";
import { categoryListRecords, codeArticlesKey, codeCollectionKey, codeProductsKey, type DataRecord } from "../elements/data";
import { codeCssTargets } from "../elements/style";
import { SITE_ROOT_CLASS } from "../core/theme";
import { readThemeSettings } from "./theme-settings";
import { cleanCodeOutput, type CodeOutput, type PhotoPriority } from "./code-output";
import { blockSettingDefs, readCodeProps, type RenderableCodeProps } from "./code-props";
import { isListSource, productSourceKey, sourceListNode, type ArticleListSource, type CollectionListSource, type ProductListSource } from "./list-source";
import type { CodePiece } from "./code-pieces";
import { drawCodePieces } from "./draw-store-elements";
import { isPageElementType, type PageElementType } from "./store-elements";
import { renderLiquid } from "./liquid.server";
import {
  LiquidHtml,
  toLiquidBlock,
  toLiquidProduct,
  type LiquidArticle,
  type LiquidCollection,
  type LiquidImage,
  type LiquidMenu,
  type LiquidProduct,
  type LiquidProductInput,
  type LiquidScope,
} from "./liquid-objects";
import { scopeCss } from "./scope-css";
import { chromeLiquid, type ChromeLiquidContext } from "./chrome-liquid";
import { shopLinks } from "./shop-links";
import { hasValue, type SettingDef } from "./section-schema";
import { fallbackChain, isStoreLanguage, languageName, type StoreLanguage } from "../config/store-languages";
import { firstText, languageOf } from "../core/language";
import { chromeFileNodeId } from "../config/chrome-file";
import { findFirst } from "../config/chrome-tree";
import { resolveSectionForLocale } from "../core/locale";

const NODE_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** True when code nodes may draw for this request (switch on, a page type of `CODE_PAGE_TYPES`, not a pass-through route). */
export function codeSectionsAllowed(cs: CodeSectionsContext | undefined): cs is CodeSectionsContext {
  return Boolean(cs?.enabled && !cs.passThrough && (CODE_PAGE_TYPES as readonly string[]).includes(cs.pageType));
}

// ---------------------------------------------------------------------------
// In-process cache (a small LRU on a Map)
// ---------------------------------------------------------------------------

export const CODE_CACHE_TTL_MS = 60_000;
const CODE_CACHE_SIZE = 1000;

class TtlLru<T> {
  private readonly map = new Map<string, { value: T; expires: number }>();
  constructor(private readonly size: number) {}
  get(key: string): T | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    this.map.delete(key);
    if (entry.expires <= Date.now()) return undefined;
    this.map.set(key, entry);
    return entry.value;
  }
  set(key: string, value: T): void {
    this.map.delete(key);
    this.map.set(key, { value, expires: Date.now() + CODE_CACHE_TTL_MS });
    while (this.map.size > this.size) this.map.delete(this.map.keys().next().value as string);
  }
  clear(): void {
    this.map.clear();
  }
  get count(): number {
    return this.map.size;
  }
}

/** The cleaned HTML and the store elements asked for; the elements themselves are drawn on every request. */
const outputCache = new TtlLru<CodeOutput>(CODE_CACHE_SIZE);
const cssCache = new TtlLru<string>(CODE_CACHE_SIZE);

/** For tests. */
export function clearCodeRenderCache(): void {
  outputCache.clear();
  cssCache.clear();
}

/** For tests. */
export function codeRenderCacheSize(): number {
  return outputCache.count;
}

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

// ---------------------------------------------------------------------------
// Scope
// ---------------------------------------------------------------------------

const isPlainObject = (v: unknown): v is Record<string, unknown> => v != null && typeof v === "object" && !Array.isArray(v);

/**
 * A stored `{ ar, en, … }` (or plain) text in the page language: the first
 * non-empty one along `chain` (`fallbackChain`), else "". A language code
 * stands for its own chain (`"ar"`: Arabic, then English; `"en"`: English,
 * then Arabic), so Arabic and English read as they always did.
 */
export function localText(value: unknown, chain: readonly StoreLanguage[] | StoreLanguage): string {
  if (typeof value === "string") return value;
  if (!isPlainObject(value)) return "";
  return firstText(value, typeof chain === "string" ? fallbackChain(chain, chain) : chain);
}

const image = (src: string | null | undefined, alt = ""): LiquidImage | null => (src ? { src, alt, width: null, height: null } : null);

/**
 * The path prefix of the page's language on the store, by the storefront's own
 * link rule (`storeLocalePrefix` in `@workspace/lib/storefront`, which the
 * storefront's `Link` follows): "" in the language of the store's unprefixed
 * address, else "/<language>" ("/ar", "/en", any store language since F-144a).
 */
export function codeLocalePrefix(locale: string, defaultLocale: string | null | undefined): string {
  const base = isStoreLanguage(defaultLocale) ? defaultLocale : "ar";
  return locale === base ? "" : `/${locale}`;
}

/**
 * A storefront path ("/", "/products/x", "/products?category=y") in the page's
 * language, as the storefront's `Link` writes it. Links to other sites,
 * `mailto:`/`tel:`, "#…" and paths that already start with a language stay
 * as they are.
 */
export function localizeCodePath(url: string, prefix: string): string {
  if (!prefix || !url.startsWith("/") || url.startsWith("//") || url.startsWith("/\\")) return url;
  if (/^\/(?:ar|en)(?=$|[/?#])/.test(url) || (url.startsWith(prefix) && /^(?:$|[/?#])/.test(url.slice(prefix.length)))) return url;
  return url === "/" ? prefix : `${prefix}${url}`;
}

/** The slug of a storefront product link (`/products/<slug>`), else the id. */
function slugOf(p: ProductSummary): string {
  const match = /^\/products\/([^/?#]+)/.exec(p.href);
  if (!match?.[1]) return p.id;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

function summaryInput(p: ProductSummary, prefix: string): LiquidProductInput {
  return {
    id: p.id,
    title: p.title,
    slug: slugOf(p),
    url: localizeCodePath(p.href, prefix),
    price: p.price ?? 0,
    compareAtPrice: p.compareAtPrice ?? null,
    available: p.inStock !== false,
    images: [p.image, p.secondImage].filter((src): src is string => typeof src === "string" && src !== "").map((url) => ({ url })),
    rating: p.rating ?? null,
    hasOptions: p.hasOptions === true,
    trending: p.trending,
    seasonal: p.seasonal,
  };
}

function detailInput(p: ProductDetail, prefix: string): LiquidProductInput {
  return {
    ...summaryInput(p, prefix),
    slug: p.slug || slugOf(p),
    images: (p.images.length ? p.images : [p.image]).filter((src): src is string => typeof src === "string" && src !== "").map((url) => ({ url })),
    brandName: p.brand,
    categoryName: p.category?.name ?? null,
    reviewCount: p.reviewCount,
    variants: p.variants.map((v) => ({ id: v.id, title: v.label, price: v.price ?? p.price ?? 0, available: v.quantity > 0 })),
    hasOptions: p.hasOptions === true || p.variants.length > 0,
  };
}

/** The product around the node: the list card it repeats in, or the product page's product. */
function scopeProduct(scope: DataRecord | undefined, prefix: string): LiquidProduct | null {
  if (scope?.kind === "productList") return toLiquidProduct(summaryInput(scope.record, prefix));
  if (scope?.kind === "product") return toLiquidProduct(detailInput(scope.record, prefix));
  return null;
}

function toLiquidCollection(category: CategorySummary, prefix: string, products: LiquidProduct[]): LiquidCollection {
  return {
    id: category.id,
    title: category.name,
    handle: category.key,
    url: localizeCodePath(category.href, prefix),
    image: image(category.image, category.name),
    products,
    products_count: category.productCount ?? products.length,
  };
}

function toLiquidArticle(post: ContentItemSummary, ctx: CodeScopeContext, prefix: string): LiquidArticle {
  return {
    id: post.id,
    title: post.title,
    url: localizeCodePath(post.href, prefix),
    excerpt: post.excerpt ?? null,
    image: image(ctx.imageUrl(post.image), post.title),
    published_at: post.publishedAt ?? null,
    date: post.publishedAt ? (ctx.formatDate?.(post.publishedAt) ?? post.publishedAt.slice(0, 10)) : null,
    author: post.authorName ?? null,
    tags: post.tags ?? [],
  };
}

/**
 * Resolves picked products and categories, and the sources of list settings,
 * from what the page already loaded: only records the host returned for this store.
 */
function catalogLookup(nodeId: string, ctx: CodeScopeContext, prefix: string) {
  const picked = new Map((ctx.catalog.products[codeProductsKey(nodeId)] ?? []).map((p) => [p.id, p]));
  const products = new Map<string, LiquidProduct | null>();
  const collections = new Map<string, LiquidCollection | null>();
  const product = (id: unknown): LiquidProduct | null => {
    if (typeof id !== "string") return null;
    if (!products.has(id)) {
      const row = picked.get(id);
      products.set(id, row ? toLiquidProduct(summaryInput(row, prefix)) : null);
    }
    return products.get(id) ?? null;
  };
  const collection = (id: unknown): LiquidCollection | null => {
    if (typeof id !== "string") return null;
    if (!collections.has(id)) {
      const category: CategorySummary | undefined = ctx.catalog.categories.find((c) => c.id === id);
      if (!category) collections.set(id, null);
      else {
        const list = (ctx.catalog.products[codeCollectionKey(nodeId, id)] ?? []).map((p) => toLiquidProduct(summaryInput(p, prefix)));
        collections.set(id, toLiquidCollection(category, prefix, list));
      }
    }
    return collections.get(id) ?? null;
  };
  /** The records of a source, cut as a Drag & Drop list cuts them (`listRecords`). */
  const cut = <T,>(list: readonly T[] | undefined, { offset = 0, limit }: { offset?: number; limit: number }) => (list ?? []).slice(offset, offset + limit);
  const sourceProducts = (value: ProductListSource) => cut(ctx.catalog.products[productSourceKey(nodeId, value)], value).map((p) => toLiquidProduct(summaryInput(p, prefix)));
  // Their own products aren't loaded: a list of categories would cost a query each.
  const sourceCollections = (value: CollectionListSource) =>
    categoryListRecords(sourceListNode("collection_list", value).props, ctx.catalog.categories).map((c) => toLiquidCollection(c, prefix, []));
  const articles = (value: ArticleListSource) => cut(ctx.content?.items[codeArticlesKey(nodeId)], value).map((post) => toLiquidArticle(post, ctx, prefix));
  return { product, collection, sourceProducts, sourceCollections, articles };
}

type Lookup = ReturnType<typeof catalogLookup> & { prefix: string; chain: StoreLanguage[] };

/** Setting values in the request locale, with picks resolved; only the defined settings. */
function localizeSettings(defs: readonly SettingDef[], values: Record<string, unknown>, ctx: CodeScopeContext, lookup: Lookup): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const chain = lookup.chain;
  for (const def of defs) {
    if (!hasValue(def) || !Object.hasOwn(values, def.id)) continue;
    const value = values[def.id];
    switch (def.type) {
      case "text":
      case "textarea":
        out[def.id] = localText(value, chain);
        break;
      case "richtext":
      case "inline_richtext":
        // Cleaned on save; the whole output is cleaned again after Liquid runs.
        out[def.id] = new LiquidHtml(localText(value, chain));
        break;
      case "image_picker":
        out[def.id] = typeof value === "string" ? image(ctx.imageUrl(value)) : null;
        break;
      case "product":
        out[def.id] = lookup.product(value);
        break;
      case "product_list":
        if (isListSource(value)) out[def.id] = lookup.sourceProducts(value as ProductListSource);
        else out[def.id] = Array.isArray(value) ? value.map(lookup.product).filter((p): p is LiquidProduct => p !== null) : [];
        break;
      case "collection":
        out[def.id] = lookup.collection(value);
        break;
      case "collection_list":
        if (isListSource(value)) out[def.id] = lookup.sourceCollections(value as CollectionListSource);
        else out[def.id] = Array.isArray(value) ? value.map(lookup.collection).filter((c): c is LiquidCollection => c !== null) : [];
        break;
      case "article_list":
        out[def.id] = isListSource(value) ? lookup.articles(value as ArticleListSource) : [];
        break;
      case "form":
        // Its id, while this store shows it: the storefront loads only its own active forms; the editor knows its own.
        out[def.id] = !ctx.forms || (typeof value === "string" && Object.hasOwn(ctx.forms, value)) ? value : null;
        break;
      case "url":
        // A store page link follows the page's language, as a link element's does.
        out[def.id] = typeof value === "string" ? localizeCodePath(value, lookup.prefix) : value;
        break;
      default:
        // number, range, checkbox, select, radio, text_alignment, color(s), video_url: already plain values.
        out[def.id] = value;
    }
  }
  return out;
}

/** Plain string and number values only, for Liquid's `settings` (the design system). */
function plainValues(source: Record<string, unknown> | undefined): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(source ?? {})) {
    if (typeof value === "string" || (typeof value === "number" && Number.isFinite(value))) out[key] = value;
  }
  return out;
}

function designSettings(ds: CodeSectionsContext["designSystem"], locale: string): Record<string, unknown> {
  const typography = plainValues(ds?.typography);
  const spacing = plainValues(ds?.spacing);
  // English pages: the English fonts when the seller set them (owner, 2026-11-28).
  const en = locale === "en";
  return {
    colors: plainValues(ds?.colors),
    font_heading: (en ? typography.headingFontEn : undefined) ?? typography.headingFont ?? "",
    font_body: (en ? typography.bodyFontEn : undefined) ?? typography.bodyFont ?? "",
    font_arabic: typography.arabicFont ?? "",
    border_radius: spacing.borderRadius ?? null,
    container_max_width: spacing.containerMaxWidth ?? null,
    section_padding_y: spacing.sectionPaddingY ?? null,
  };
}

const parsedSettings = new WeakMap<object, ReturnType<typeof readThemeSettings>>();
/** The theme's own settings in the page's language; read once per loaded site. */
function themeSettings({ settings }: NonNullable<CodeSectionsContext["theme"]>, ctx: CodeScopeContext, lookup: Lookup): Record<string, unknown> {
  let read = parsedSettings.get(settings);
  if (!read) parsedSettings.set(settings, (read = readThemeSettings(settings)));
  return localizeSettings(read.defs, read.values, ctx, lookup);
}

/** The theme's words for a page: its language's, and the store's main one for any that is missing. */
export function themeWords(cs: Pick<CodeSectionsContext, "theme" | "defaultLocale">, language: StoreLanguage): Record<string, string> | undefined {
  if (!cs.theme) return undefined;
  const { words } = cs.theme;
  const out: Record<string, string> = {};
  for (const code of [...fallbackChain(language, cs.defaultLocale ?? language)].reverse()) {
    if (code === "ar" || code === "en") for (const [key, word] of Object.entries(words[code])) if (word) out[key] = word;
  }
  return out;
}

const textOrNull = (value: string | null | undefined): string | null => value?.trim() || null;

/** `page`: a shop page's own title, text and photo; a post's date, author and tags too. */
function liquidPage(info: TemplatePageInfo, ctx: CodeScopeContext, path: (p: string) => string, prefix: string) {
  const collections = (list: readonly CategorySummary[] = []) => list.map((category) => toLiquidCollection(category, prefix, []));
  return {
    title: info.title,
    description: textOrNull(info.description),
    image: image(info.image && ctx.imageUrl(info.image), info.title),
    published_at: info.publishedAt ?? null,
    date: info.publishedAt ? (ctx.formatDate?.(info.publishedAt) ?? info.publishedAt.slice(0, 10)) : null,
    author: textOrNull(info.author),
    tags: [...(info.tags ?? [])],
    url: info.href ? path(info.href) : null,
    category: info.category ? { title: info.category.name, url: path(info.category.href) } : null,
    reading_minutes: info.readingMinutes ?? null,
    collections: collections(info.categories?.filter((category) => !category.parentKey)),
    all_collections: collections(info.categories),
  };
}

/** `menu`: the context's navigation pages (`ctx.pages`), home first, with the page language's URLs. */
function storeMenu(pages: CodeScopeContext["pages"], path: (p: string) => string): LiquidMenu {
  const ordered = [...pages.filter((p) => p.isHome), ...pages.filter((p) => !p.isHome)];
  return { links: ordered.map((p) => ({ title: p.name, url: path(p.href), active: false })) };
}

/**
 * What building a code node's Liquid data reads from the render context: the
 * storefront passes its `RenderContext`, the editor preview (`preview-code.server.ts`)
 * a context of the seller's own store.
 */
export type CodeScopeContext = Pick<RenderContext, "locale" | "language" | "dir" | "imageUrl" | "pages" | "forms" | "content" | "formatDate" | "templatePage" | "pageInfo" | "chrome" | "uiText"> & {
  store: Pick<RenderContext["store"], "name" | "url" | "logoUrl" | "description" | "contact" | "social" | "paymentMethods">;
  catalog: Pick<RenderContext["catalog"], "products" | "categories" | "brands">;
};

/**
 * The Liquid data of one code node (design §4.3, §11.4). `designMode`: the
 * editor canvas draws it (`request.design_mode`); false on the storefront.
 */
export function buildCodeScope(
  node: Pick<ComponentNode, "id">,
  code: RenderableCodeProps,
  ctx: CodeScopeContext,
  cs: Pick<CodeSectionsContext, "pageType" | "currency" | "designSystem" | "defaultLocale" | "theme">,
  scope: DataRecord | undefined,
  options: { designMode?: boolean } = {},
): LiquidScope {
  const language = languageOf(ctx);
  const prefix = codeLocalePrefix(language, cs.defaultLocale);
  const lookup: Lookup = { ...catalogLookup(node.id, ctx, prefix), prefix, chain: fallbackChain(language, cs.defaultLocale ?? language) };
  const path = (p: string) => localizeCodePath(p, prefix);
  const shop = {
    name: ctx.store.name,
    url: ctx.store.url,
    // A logo can be stored as a path of the seller's media; the store's own header resolves it the same way.
    logo: image(ctx.store.logoUrl && ctx.imageUrl(ctx.store.logoUrl), ctx.store.name),
    currency: cs.currency,
    locale: ctx.locale,
    dir: ctx.dir,
    description: textOrNull(ctx.store.description),
    phone: textOrNull(ctx.store.contact?.phone),
    email: textOrNull(ctx.store.contact?.email),
    whatsapp: textOrNull(ctx.store.contact?.whatsapp),
    address: textOrNull(ctx.store.contact?.address),
    ...shopLinks(ctx),
  };
  return {
    section: {
      id: node.id,
      settings: localizeSettings(code.schema.settings, code.settings, ctx, lookup),
      blocks: code.blocks.map((block) =>
        toLiquidBlock({ id: block.id, type: block.type, settings: localizeSettings(blockSettingDefs(code.schema, block.type), block.settings, ctx, lookup) }),
      ),
    },
    product: scopeProduct(scope, prefix),
    shop,
    store: shop,
    menu: storeMenu(ctx.pages, path),
    ...(ctx.pageInfo && { page: liquidPage(ctx.pageInfo, ctx, path, prefix) }),
    ...(ctx.chrome && chromeLiquid(ctx.chrome, ctx as ChromeLiquidContext, path)),
    request: { locale: ctx.locale, page_type: ctx.templatePage ?? cs.pageType, design_mode: options.designMode === true },
    routes: { root_url: path("/"), collections_url: path("/products"), cart_url: path("/cart"), search_url: path("/products"), blog_url: path("/blog") },
    settings: { ...(cs.theme && themeSettings(cs.theme, ctx, lookup)), ...designSettings(cs.designSystem, ctx.locale) },
    localization: {
      language: { iso_code: language, name: language === "ar" ? "العربية" : language === "en" ? "English" : languageName(language) },
      direction: ctx.dir,
    },
  };
}

// ---------------------------------------------------------------------------
// Render
// ---------------------------------------------------------------------------

const NOTHING: CodeOutput = { html: "" };

/** The snippets and words a render used are part of its cache key; one map is hashed once per loaded site. */
const snippetKeys = new WeakMap<object, string>();
function snippetsKey(snippets: ReadonlyMap<string, string>, words: unknown): string {
  let key = snippetKeys.get(snippets);
  if (key === undefined) snippetKeys.set(snippets, (key = sha256(JSON.stringify([[...snippets], words ?? null]))));
  return key;
}

const retried = new Map<string, number>();
function mayRetry(key: string, now = Date.now()): boolean {
  const last = retried.get(key);
  if (last !== undefined && now - last < 60_000) return false;
  retried.delete(key);
  if (retried.size >= 500) retried.delete(retried.keys().next().value!);
  retried.set(key, now);
  return true;
}

/** The cleaned HTML of one code node without its store elements, or "" (nothing to draw). Never throws. */
export function renderCodeHtml(node: ComponentNode, ctx: RenderContext, scope?: DataRecord): string {
  return renderCodeOutput(node, ctx, scope).html;
}

function renderCodeOutput(node: ComponentNode, ctx: RenderContext, scope?: DataRecord): CodeOutput {
  const cs = ctx.codeSections;
  if (!codeSectionsAllowed(cs) || node.type !== "code" || !NODE_ID.test(node.id)) return NOTHING;
  const code = readCodeProps(node.props);
  if (!code) return NOTHING;
  const data = buildCodeScope(node, code, ctx, cs, scope);
  // Only a section's own node: a code card inside a list is drawn many times.
  const priority: PhotoPriority | undefined = scope ? undefined : ctx.aboveFold ? "hero" : ctx.firstCardsEager ? "cards" : undefined;
  const cacheable = !cs.preview && ctx.mode === "public";
  const key = cacheable
    ? [cs.storeId, cs.revisionId || "live", node.id, priority ?? "", languageOf(ctx), sha256(JSON.stringify([code.source, data, cs.currency, cs.currencyLabel ?? "", cs.currencyIcon ?? "", ...(cs.snippets ? [snippetsKey(cs.snippets, cs.theme?.words)] : [])]))].join("\u0000")
    : "";
  if (cacheable) {
    const hit = outputCache.get(key);
    if (hit !== undefined) return hit;
  }
  let output = NOTHING;
  try {
    const run = () => renderLiquid(code.source, data, { locale: ctx.locale, currency: cs.currency, currencyLabel: cs.currencyLabel, currencyIcon: cs.currencyIcon, uiText: ctx.uiText, words: themeWords(cs, languageOf(ctx)) }, cs.snippets);
    let result = run();
    // The time limit is wall-clock: a template's first render on a busy server can pass it with a long list, and the
    // section would be missing for a minute. Parsed by now, the second try is fast; a really slow template fails again.
    // Once a minute per template, so a slow one in 24 product cards doesn't take its time twice for each.
    if (result.error?.code === "time_limit" && mayRetry(sha256(`${cs.storeId}\u0000${code.source}`))) result = run();
    if (result.error) {
      // One line: never the template or the message (it can quote the seller's code).
      console.warn(`[code-section] render failed store=${cs.storeId} node=${node.id} kind=${result.error.kind}`);
    } else {
      const cleaned = cleanCodeOutput(result, node.id, ctx.optimizeImage, code, priority);
      output = cleaned.output;
      if (cleaned.issue) console.warn(`[code-section] store elements left out store=${cs.storeId} node=${node.id} reason=${cleaned.issue.code}`);
    }
  } catch {
    console.warn(`[code-section] render failed store=${cs.storeId} node=${node.id} kind=render`);
    output = NOTHING;
  }
  // Errors are cached too, so a broken node logs once a minute, not on every request.
  if (cacheable) outputCache.set(key, output);
  return output;
}

/** `ctx.renderCodeNode` for the storefront's server render. */
export function renderCodeNode(node: ComponentNode, ctx: RenderContext, scope: DataRecord | undefined): ReactNode {
  return drawCodeOutput(renderCodeOutput(node, ctx, scope), node, ctx, scope);
}

const showsSomething = ({ html }: CodeOutput): boolean => /<img\b/.test(html) || html.replace(/<[^>]*>/g, "").trim() !== "";

const hiddenSomewhere = ({ style, breakpointStyles }: Pick<ComponentNode, "style" | "breakpointStyles">): boolean =>
  [style, ...Object.values(breakpointStyles ?? {})].some((own) => (own as { hidden?: unknown } | undefined)?.hidden === true);

/**
 * The parts of a shop page its sections really place (theme files, F-148),
 * read from their finished output: a section that fails, or an `if` that
 * leaves the buy box out, counts as not placing it, so the host can draw its
 * own page instead. One hidden on any device doesn't count either: a phone
 * must never get a product page without its buy box. The output is cached, so
 * the page's render reuses it. `visible`: some section has a word, a picture
 * or a part.
 */
export function readThemePage(sections: readonly SectionInstance[], ctx: RenderContext, defaultLocale: string): { parts: Set<PageElementType>; visible: boolean } {
  const parts = new Set<PageElementType>();
  let visible = false;
  const scope: DataRecord | undefined = ctx.product ? { kind: "product", record: ctx.product } : undefined;
  const read = (pieces: readonly CodePiece[]) => {
    for (const piece of pieces) {
      if (typeof piece === "string") continue;
      if ("element" in piece) {
        if (isPageElementType(piece.element.type)) parts.add(piece.element.type);
      } else if (piece.kids) read(piece.kids);
    }
  };
  const visit = (nodes: readonly ComponentNode[] | undefined, own: RenderContext) => {
    for (const node of nodes ?? []) {
      if (hiddenSomewhere(node)) continue;
      if (node.type === "code") {
        const output = renderCodeOutput(node, own, scope);
        visible ||= Boolean(output.tree) || showsSomething(output);
        read(output.tree ?? []);
      }
      else visit(node.children, own);
    }
  };
  sections.forEach((section, index) => {
    if (!hiddenSomewhere(section)) visit(resolveSectionForLocale(section, languageOf(ctx), defaultLocale).componentTree, index === 0 ? { ...ctx, aboveFold: true } : ctx);
  });
  return { parts, visible };
}

/** A header must always lead to the cart: with a link, on every device. */
const CART_LINK = /<a\b[^>]*\shref="(?:\/[a-z-]{2,7})?\/cart(?:[?#][^"]*)?"/;

/**
 * Whether the theme's header or footer file (`chromeFromFile`) can stand in
 * for the part: it draws something, and a header links to the cart. Otherwise
 * the host draws the store's own part, so a broken file never leaves a store
 * without a header. The output is cached, so the page's render reuses it.
 */
export function chromeFileDraws(instance: SectionInstance, ctx: RenderContext): boolean {
  // By its id: `drawChrome` adds rows of its own after a footer's code.
  const code = ctx.chrome && findFirst(instance.componentTree ?? [], ({ id }) => id === chromeFileNodeId(ctx.chrome!.part));
  if (!code || !ctx.chrome) return false;
  const output = renderCodeOutput(code, ctx);
  if (!output.tree && !showsSomething(output)) return false;
  return ctx.chrome.part === "footer" || linksToCart(output);
}

export const linksToCart = (output: CodeOutput): boolean => CART_LINK.test(output.tree ? treeHtml(output.tree) : output.html);

/** The tags and texts of a tree, only to look for a link in it. */
const treeHtml = (pieces: readonly CodePiece[]): string =>
  pieces.map((piece) => (typeof piece === "string" || "element" in piece ? "" : `<${piece.tag} href="${String(piece.props.href ?? "")}">${piece.html ?? ""}${treeHtml(piece.kids ?? [])}`)).join("");

/**
 * `renderCodeNode` for a node that must show something (the /products grid):
 * null too when its output has no words and no picture, so the caller can
 * draw something else. One render: the caller reuses what this returns.
 */
export function renderVisibleCodeNode(node: ComponentNode, ctx: RenderContext, scope?: DataRecord): ReactNode {
  const output = renderCodeOutput(node, ctx, scope);
  return showsSomething(output) ? drawCodeOutput(output, node, ctx, scope) : null;
}

/**
 * A `ctx.renderCodeNode` like `renderCodeNode`, store elements included, whose
 * site-relative links (`href="/…"`) go through `href` first: the template
 * gallery's preview keeps its visitors inside the preview. Store elements link
 * through `ctx.Link`, which the caller rewrites itself.
 */
export function codeNodeRenderer({ href }: { href: (path: string) => string }): NonNullable<RenderContext["renderCodeNode"]> {
  return (node, ctx, scope) => {
    const { html, tree } = renderCodeOutput(node, ctx, scope);
    return drawCodeOutput({ html: rewriteHtmlLinks(html, href), ...(tree && { tree: rewriteTreeLinks(tree, href) }) }, node, ctx, scope);
  };
}

/** The cleaner writes attributes double-quoted, `&` as `&amp;`. */
function rewriteHtmlLinks(html: string, href: (path: string) => string): string {
  return html.replace(/ href="(\/[^"]*)"/g, (_, path: string) => ` href="${href(path.replaceAll("&amp;", "&")).replaceAll("&", "&amp;").replaceAll('"', "&quot;")}"`);
}

/** A tag's `props` hold decoded values (React escapes them); whole-HTML pieces are cleaned HTML. */
function rewriteTreeLinks(pieces: readonly CodePiece[], href: (path: string) => string): CodePiece[] {
  return pieces.map((piece) => {
    if (typeof piece === "string" || "element" in piece) return piece;
    const link = piece.props.href;
    return {
      ...piece,
      ...(typeof link === "string" && link.startsWith("/") && { props: { ...piece.props, href: href(link) } }),
      ...(piece.html !== undefined && { html: rewriteHtmlLinks(piece.html, href) }),
      ...(piece.kids && { kids: rewriteTreeLinks(piece.kids, href) }),
    };
  });
}

function drawCodeOutput({ html, tree }: CodeOutput, node: ComponentNode, ctx: RenderContext, scope: DataRecord | undefined): ReactNode {
  if (tree) {
    return (
      <div data-node-id={node.id} className="code-node">
        {drawCodePieces(tree, node.id, ctx, scope)}
      </div>
    );
  }
  if (!html) return null;
  return <div data-node-id={node.id} className="code-node" dangerouslySetInnerHTML={{ __html: html }} />;
}

// ---------------------------------------------------------------------------
// CSS
// ---------------------------------------------------------------------------

/**
 * The page's seller CSS, scoped (design §6): each section's and node's
 * `customCss` and, on pages that draw code, each code node's `css`. Empty when
 * code sections are off, on pass-through routes, or when the page has none.
 * Pass it to `PageStyles` as `extraCss`; it is escaped there with the page's CSS.
 */
export function codePageCss(sections: readonly (SectionInstance | null | undefined)[], cs: CodeSectionsContext | undefined): string {
  if (!cs?.enabled || cs.passThrough) return "";
  const targets = codeCssTargets(sections, { codeNodes: codeSectionsAllowed(cs) });
  // The theme's stylesheet comes first, so a section's own CSS wins. It reaches code sections only.
  if (cs.theme?.css && drawsThemeFiles(sections)) targets.unshift({ scope: `.${SITE_ROOT_CLASS} .code-node`, keyframePrefix: "theme-", css: cs.theme.css });
  let out = "";
  for (const target of targets) {
    const key = [cs.storeId, sha256(`${target.scope}\u0000${target.keyframePrefix}\u0000${target.css}`)].join("\u0000");
    let css = cssCache.get(key);
    if (css === undefined) {
      try {
        css = scopeCss(target.css, { scope: target.scope, keyframePrefix: target.keyframePrefix }).css;
      } catch {
        css = "";
      }
      cssCache.set(key, css);
    }
    out += css;
  }
  return out;
}
