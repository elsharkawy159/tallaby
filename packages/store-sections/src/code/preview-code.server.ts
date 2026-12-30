/**
 * The editor canvas's preview of one `code` node (ROADMAP F-101e,
 * code-sections design §5.2). Server only: it runs the same Liquid engine,
 * HTML cleaner and CSS scoper as the storefront (`render-code.server.tsx`),
 * with `request.design_mode = true`, on the draft file and values the Code tab
 * sends. The host (the dashboard action) checks the store against the session
 * seller and loads the catalog rows `codePreviewQueries` asks for, of that
 * store only (rule 5).
 *
 * - Never cached (rule 8, design §4.7): every call renders afresh.
 * - Never throws: on any problem `html` is '' and `issues` says why.
 * - Every issue position is in the joined file the Code tab shows.
 * - Logs nothing: the template and values are the seller's.
 */
import type { TemplatePageKind } from "../config/product-page.lib";
import type { ThemeFiles } from "../config/theme-files";
import type { CatalogQuery, ContentItemSummary, ContentQuery, ProductDetail, ProductSummary, TemplatePageInfo } from "../core/types";
import { DEMO_PRODUCT } from "../core/demo-product";
import { SITE_ROOT_CLASS } from "../core/theme";
import { nodeCodeCatalogQueries, nodeCodeContentQueries, type DataRecord } from "../elements/data";
import { codeKeyframePrefix } from "../elements/style";
import { chromeFileNodeId } from "../config/chrome-file";
import { drawChrome } from "../config/header";
import type { SectionInstance } from "../config/schema";
import { collectCatalogQueries } from "../core/registry";
import { storeSectionRegistry } from "../sections";
import type { ChromeSource } from "./chrome-liquid";
import type { CodeIssue, CodeIssueParams, CodeIssueReason } from "./code-issues";
import { cleanCodeOutput, type CodeOutput } from "./code-output";
import type { CodeNodeIssue, CodeNodeProps } from "./code-node";
import { codeNodeFromFile } from "./code-node.server";
import { readCodeProps } from "./code-props";
import { renderLiquid, type LiquidRenderError } from "./liquid.server";
import { buildCodeScope, linksToCart, themeWords, type CodeScopeContext } from "./render-code.server";
import { scopeCss } from "./scope-css";
import { sectionFilePositions } from "./section-file";
import { checkThemeCss, renderThemeCss } from "./theme-css.server";

const NODE_ID = /^[A-Za-z0-9_-]{1,64}$/;

export type CodePreviewDraft = {
  nodeId: string;
  /** The joined section file (Liquid, `{% stylesheet %}`, `{% schema %}`). */
  file: string;
  name?: unknown;
  settings: unknown;
  blocks: unknown;
  /** The theme's files the code is drawn with (F-148). */
  theme?: ThemeFiles | null;
};

/** The draft, normalised against its own schema, with every issue positioned in the file. */
export type PreparedCodePreview = {
  nodeId: string;
  props: CodeNodeProps;
  issues: CodeIssue[];
};

export type CodePreviewEnv = {
  locale: "ar" | "en";
  pageType: "page" | "product";
  /** The store (already checked by the host); only for the result's shape, never in a cache key. */
  storeId: string;
  store: CodeScopeContext["store"];
  /** The store's navigation pages in `locale`, as the storefront's menus list them (`siteNavPages`); Liquid's `menu`. */
  pages?: CodeScopeContext["pages"];
  currency: string;
  currencyLabel?: string;
  /** The language of the store's unprefixed address (absent = Arabic): Liquid's URLs follow the storefront's rule. */
  defaultLocale?: "ar" | "en";
  /** The store's design-system draft (`{ colors, typography, spacing }`); anything else is ignored. */
  designSystem?: unknown;
  /** The currency's drawing, as `CodeSectionsContext.currencyIcon`. */
  currencyIcon?: string;
  /** The rows `codePreviewQueries` and `codePreviewContentQueries` asked for, of this store only: an id of another store is simply absent. */
  catalog: CodeScopeContext["catalog"] & { articles?: Record<string, ContentItemSummary[]> };
  /** The theme's files, as `CodePreviewDraft.theme`: its settings, words, snippets and stylesheet. */
  theme?: ThemeFiles | null;
  /** One of the theme's shop pages is drawn, and what it is about (Liquid's `page`). */
  templatePage?: TemplatePageKind;
  pageInfo?: TemplatePageInfo;
  /** The product page canvas's product; on the product page without one, the demo product (as the canvas draws). */
  product?: ProductDetail | null;
  /** The header or footer this code draws (`previewChromeSource`): Liquid's `header` and `footer`. */
  chrome?: ChromeSource | null;
  /** A stored image path or URL to a URL. */
  imageUrl: (path: string) => string | null;
};

export type CodePreviewResult = {
  props: CodeNodeProps;
  issues: CodeIssue[];
  /** Cleaned HTML; '' when the node can't render. With store elements, `tree` holds them and `html` doesn't. */
  html: string;
  tree?: CodeOutput["tree"];
  /** The node's stylesheet scoped to `.sf-site [data-node-id="<nodeId>"]`; '' when none. */
  css: string;
};

const isPlainObject = (v: unknown): v is Record<string, unknown> => v != null && typeof v === "object" && !Array.isArray(v);

/** An issue without its field, positioned in the joined file. */
function inFile(issue: CodeNodeIssue, positions: ReturnType<typeof sectionFilePositions>): CodeIssue {
  const { field, line, column, ...rest } = issue;
  if (line == null || column == null) return rest;
  // Split issues carry no field and are already positioned in the file.
  if (field === undefined) return { ...rest, line, column };
  if (field === "source") return { ...rest, ...positions.fromSource(line, column) };
  if (field === "css") return { ...rest, ...positions.fromCss(line, column) };
  // Schema and name issues point at no text of the file.
  return rest;
}

/** Normalises the draft (`codeNodeFromFile`) and maps its issues into the file. Never throws. */
export function prepareCodePreview(draft: CodePreviewDraft): PreparedCodePreview {
  const file = typeof draft.file === "string" ? draft.file : "";
  const { props, issues } = codeNodeFromFile(file, { name: draft.name, settings: draft.settings, blocks: draft.blocks }, draft.theme ? new Set(Object.keys(draft.theme.snippets)) : undefined);
  const positions = sectionFilePositions(file);
  return { nodeId: draft.nodeId, props, issues: issues.map((issue) => inFile(issue, positions)) };
}

/** What is wrong with an unsaved snippet, positioned in its own text. `theme`: with this text in it. */
export function snippetIssues(theme: ThemeFiles, name: string): CodeIssue[] {
  const file = theme.snippets[name] ?? "";
  const { issues } = codeNodeFromFile(file, {}, new Set(Object.keys(theme.snippets)));
  return issues.map(({ field: _field, ...issue }) => issue);
}
/** The same for an unsaved theme stylesheet. */
export const stylesheetIssues = (theme: Pick<ThemeFiles, "css" | "settings">): CodeIssue[] => checkThemeCss(theme);

/**
 * The catalog queries the prepared node's picks need (picked products, picked
 * categories and their products), keyed as the renderer reads them. The host
 * resolves them for its own store, in one load. `product`: the product page's, for a list of related products.
 */
export function codePreviewQueries(prepared: PreparedCodePreview, product?: ProductDetail | null): Record<string, CatalogQuery> {
  if (!NODE_ID.test(prepared.nodeId)) return {};
  return nodeCodeCatalogQueries({ id: prepared.nodeId, type: "code", props: prepared.props, children: [] }, product ? { product } : undefined);
}

/** The draft header or footer a theme file is drawn with, as the store would draw it without the file; null when the code is no such file. */
export function previewChromeSource(nodeId: string, stored: SectionInstance | null, part: ChromeSource["part"], opts: Parameters<typeof drawChrome>[2]): ChromeSource | null {
  const drawn = nodeId === chromeFileNodeId(part) && stored ? drawChrome(stored, part, opts) : null;
  return stored && drawn ? { part, stored, drawn, defaultLocale: opts?.defaultLocale } : null;
}
/** What its menu lists: the store's categories and brands. */
export const chromePreviewQueries = (chrome: ChromeSource | null): Record<string, CatalogQuery> => (chrome ? collectCatalogQueries([chrome.drawn], storeSectionRegistry) : {});

/** The blog posts the prepared node's lists show, keyed the same way. */
export function codePreviewContentQueries(prepared: PreparedCodePreview): Record<string, ContentQuery> {
  if (!NODE_ID.test(prepared.nodeId)) return {};
  return nodeCodeContentQueries({ id: prepared.nodeId, type: "code", props: prepared.props, children: [] });
}

/** A post's date as the storefront writes it (`formatContentDate` in apps/ecommerce). */
function previewDate(iso: string, locale: "ar" | "en"): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "ar-EG", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

function designSystemOf(value: unknown): { colors?: Record<string, unknown>; typography?: Record<string, unknown>; spacing?: Record<string, unknown> } | null {
  if (!isPlainObject(value)) return null;
  const part = (key: string) => (isPlainObject(value[key]) ? (value[key] as Record<string, unknown>) : undefined);
  return { colors: part("colors"), typography: part("typography"), spacing: part("spacing") };
}

/** "(line 3, column 7)" that `renderLiquid` appends, relative to the stored source. */
const RENDER_POSITION = /\s*\(line (\d+), column (\d+)\)$/;

const LIMIT_REASONS: Record<string, CodeIssueReason> = {
  memory_limit: "memory",
  time_limit: "time",
  source_too_large: "size",
  range_too_large: "range",
  list_too_large: "list",
  output_too_large: "output",
  output_too_many_tags: "tags",
  output_too_deep: "depth",
  too_many_elements: "elements",
};

/** A render error's params for the editor: the limit hit (`reason` and its numbers), else liquidjs's English detail. */
function renderParams(error: LiquidRenderError): CodeIssueParams {
  if (error.kind === "limit") return { ...error.params, reason: LIMIT_REASONS[error.code] ?? "memory" };
  const detail = error.params?.detail ?? error.message.replace(RENDER_POSITION, "");
  return { detail: String(detail) };
}

/**
 * Renders a prepared draft for the canvas. `card`: the product of the list
 * item the node repeats in (a product card), instead of the page's. Never
 * caches, never throws.
 */
export function renderPreparedCodePreview(prepared: PreparedCodePreview, file: string, env: CodePreviewEnv, card?: ProductSummary): CodePreviewResult {
  const { nodeId, props } = prepared;
  const issues = [...prepared.issues];
  const empty = { props, issues, html: "", css: "" };
  if (!NODE_ID.test(nodeId)) return { ...empty, issues: [...issues, { code: "invalid_node", message: "The section id is invalid." }] };
  try {
    const code = readCodeProps(props);
    let output: CodeOutput = { html: "" };
    if (code) {
      const product = env.pageType === "product" ? (env.product ?? DEMO_PRODUCT) : null;
      const scope: DataRecord | undefined = card ? { kind: "productList", record: card } : product ? { kind: "product", record: product } : undefined;
      const ctx: CodeScopeContext = {
        locale: env.locale,
        dir: env.locale === "ar" ? "rtl" : "ltr",
        imageUrl: (src) => (typeof src === "string" && src ? env.imageUrl(src) : null),
        store: env.store,
        pages: env.pages ?? [],
        catalog: env.catalog,
        content: { items: env.catalog.articles ?? {} },
        formatDate: (iso) => previewDate(iso, env.locale),
        ...(env.templatePage && { templatePage: env.templatePage }),
        ...(env.pageInfo && { pageInfo: env.pageInfo }),
        ...(env.chrome && { chrome: env.chrome }),
      };
      const cs = { pageType: env.pageType, currency: env.currency, designSystem: designSystemOf(env.designSystem), defaultLocale: env.defaultLocale, theme: env.theme ?? undefined };
      const data = buildCodeScope({ id: nodeId }, code, ctx, cs, scope, { designMode: true });
      const run = () => renderLiquid(code.source, data, { locale: env.locale, currency: env.currency, currencyLabel: env.currencyLabel, currencyIcon: env.currencyIcon, words: themeWords(cs, env.locale) }, env.theme ? new Map(Object.entries(env.theme.snippets)) : undefined);
      let result = run();
      // Once more, as the live store does: the first draw after a server start can pass the time limit.
      if (result.error?.code === "time_limit") result = run();
      if (result.error) {
        // A parse error is already an issue from the check; limits and render errors are new.
        if (result.error.kind !== "parse") {
          const match = RENDER_POSITION.exec(result.error.message);
          const message = result.error.message.replace(RENDER_POSITION, "");
          const at = match ? sectionFilePositions(file).fromSource(Number(match[1]), Number(match[2])) : {};
          issues.push({ code: result.error.kind === "limit" ? "render_limit" : "render_failed", message, params: renderParams(result.error), ...at });
        }
      } else {
        const cleaned = cleanCodeOutput(result, nodeId, undefined, code);
        output = cleaned.output;
        if (cleaned.issue) issues.push(cleaned.issue);
        // The store draws its standard header in place of one with no way to the cart (`chromeFileDraws`).
        else if (env.chrome?.part === "header" && !linksToCart(output)) issues.push({ code: "header_no_cart", message: "Add a link to the cart ({{ routes.cart_url }}). Without it the store shows its standard header." });
      }
    }
    const scoped = (css: string | undefined, keyframePrefix: string) => {
      try {
        return css ? scopeCss(css, { scope: `.${SITE_ROOT_CLASS} [data-node-id="${nodeId}"]`, keyframePrefix }).css : "";
      } catch {
        return "";
      }
    };
    // The theme's stylesheet first, as on the store, so the section's own wins.
    const css = scoped(env.theme ? renderThemeCss(env.theme, designSystemOf(env.designSystem)) : undefined, "theme-") + scoped(props.css, codeKeyframePrefix(nodeId));
    return { props, issues, ...output, css };
  } catch {
    return { ...empty, issues: [...issues, { code: "render_failed", message: "The section couldn't be drawn." }] };
  }
}

/**
 * The product card drawn for each of `products` (ROADMAP F-119f): the HTML by
 * product id, and one stylesheet and one list of issues for all of them (the
 * first product the code can't draw is reported once). With no products, the
 * demo product shows what the card looks like.
 */
export function renderPreparedCardPreview(
  prepared: PreparedCodePreview,
  file: string,
  env: CodePreviewEnv,
  products: readonly ProductSummary[],
): Omit<CodePreviewResult, "html" | "tree"> & { cards: Record<string, string>; trees?: Record<string, NonNullable<CodeOutput["tree"]>> } {
  const cards: Record<string, string> = {};
  const trees: Record<string, NonNullable<CodeOutput["tree"]>> = {};
  let shown: CodePreviewResult | null = null;
  for (const product of products.length ? products : [DEMO_PRODUCT]) {
    const result = renderPreparedCodePreview(prepared, file, env, product);
    cards[product.id] = result.html;
    if (result.tree) trees[product.id] = result.tree;
    if (!shown || result.issues.length > shown.issues.length) shown = result;
    // Every card would fail the same way.
    if (result.issues.length) break;
  }
  const { html: _html, tree, ...rest } = shown!;
  return { ...rest, cards, ...(tree && { trees }) };
}

/** `prepareCodePreview` then `renderPreparedCodePreview`: the whole preview of one draft. Never caches, never throws. */
export function renderCodePreview(input: CodePreviewDraft & CodePreviewEnv): CodePreviewResult {
  let prepared: PreparedCodePreview;
  try {
    prepared = prepareCodePreview(input);
  } catch {
    const { props } = codeNodeFromFile("");
    return { props, issues: [{ code: "render_failed", message: "The section couldn't be drawn." }], html: "", css: "" };
  }
  return renderPreparedCodePreview(prepared, typeof input.file === "string" ? input.file : "", input);
}
