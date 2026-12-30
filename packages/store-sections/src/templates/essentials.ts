/**
 * What "Use template" puts in a store's drafts (owner, 2026-10-23): the
 * template's look, with only the sections that show the seller's own data,
 * so a store never starts with a template's demo copy and photos.
 *
 * - Home page: its hero (the first `hero` section, else the page's first
 *   section) and every section that lists store records (products,
 *   categories, blog posts). The home's real grid shows 12 products per page
 *   with page links (`paginate`): the first product list of a products
 *   section that is not a carousel (`rail`) and shows at least 3 across on
 *   desktop (2026-11-25). With none, the first product section's list, else
 *   the first product list after the hero. Every category carousel (a
 *   `source: "category"` list with `rail`) shows up to
 *   `HOME_CATEGORY_RAIL_LIMIT` of the store's own products of that category,
 *   not the few the template's demo catalog fits (owner, 2026-11-25); a
 *   store with no such category or no products in it gets no row (the
 *   catalog returns none and the renderer hides the section).
 * - Other pages: their page header and every section with store records or a
 *   store form (a contact page keeps its form; a Liquid section's `form`
 *   setting counts when it holds one).
 * - The product page (`kind: "product"`): every section with a product element
 *   (gallery, buy box, content, reviews, ...) or a record list (related products),
 *   because the page is useless without them; template copy such as the
 *   `product-perks` and `product-shipping` extras is dropped.
 * - Header and footer stay as they are.
 * - Liquid templates (ROADMAP F-130) follow the same rules: a Liquid section
 *   with a list setting that holds a value lists store records (an empty
 *   optional list, such as the finder's, does not), and a page's first Liquid section
 *   is its header (its copy is true for any store of the niche).
 *
 * The gallery still previews the whole template; the seller adds the rest
 * from Add › Sections, where the template's own designs come first
 * (`preferTemplatePresets`). Pure, no React here.
 */
import type { ComponentNode, SectionInstance, SiteConfig } from "../config/schema";
import { themeFileOf } from "../config/theme-files";
import { isProductPage, isTemplatePage } from "../config/product-page.lib";
import { getDesign } from "../designs";
import type { LibraryCategoryId } from "../library/types";
import { isLiquidSection, liquidListsRecords } from "./_liquid";
import { getTemplateDesign } from "./catalog";
import { CLASSIC_KEY } from "./classic";

/** Products per page of the home page's main product grid. */
export const HOME_GRID_PAGE_SIZE = 12;

/** Products a home category carousel shows in a store (a template's demo may set fewer). */
export const HOME_CATEGORY_RAIL_LIMIT = 12;

const RECORD_LISTS = new Set(["productList", "categoryList", "postList"]);

/** The product page's elements: they show the product being viewed. */
export const PRODUCT_ELEMENT_TYPES: ReadonlySet<string> = new Set([
  "productBreadcrumbs",
  "productGallery",
  "productPrice",
  "productStock",
  "productStockBadge",
  "productRating",
  "productVariants",
  "productBuyBox",
  "productDetails",
  "productContent",
  "productSeller",
  "productReviews",
]);

/** The design id in an instance's `source` (`<design>@<version>`). */
export function sourceDesignId(section: SectionInstance): string | null {
  return section.source?.replace(/@\d+$/, "") ?? null;
}

/** The library category of a template section: its template design's, else the library design's. */
export function sectionCategory(section: SectionInstance): LibraryCategoryId | null {
  const id = sourceDesignId(section);
  if (!id) return null;
  return (getTemplateDesign(id) ?? getDesign(id))?.category ?? null;
}

function hasNode(nodes: readonly ComponentNode[] | undefined, match: (node: ComponentNode) => boolean): boolean {
  return (nodes ?? []).some((node) => match(node) || hasNode(node.children, match));
}

const listsRecords = (section: SectionInstance) => hasNode(section.componentTree, (node) => RECORD_LISTS.has(node.type)) || liquidListsRecords(section);
/** A store form: a `storeForm` element, or a Liquid section whose `form` setting holds one (Tallaby Classic's contact section). */
const hasForm = (section: SectionInstance) =>
  hasNode(section.componentTree, (node) => node.type === "storeForm") ||
  (isLiquidSection(section) && hasNode(section.componentTree, (node) => node.type === "code" && codeFormSet(node)));

/** A section with a store form, as `templateEssentials` reads it (tree `storeForm` or a Liquid `form` setting). */
export const sectionHasStoreForm = (section: SectionInstance): boolean => hasForm(section);

/** A code element with a `form` setting that holds a value (a form kind or the store's form id). */
function codeFormSet(node: ComponentNode): boolean {
  const props = node.props as { schema?: { settings?: { id?: unknown; type?: unknown }[] }; settings?: Record<string, unknown> };
  return (props.schema?.settings ?? []).some((def) => def.type === "form" && typeof def.id === "string" && typeof props.settings?.[def.id] === "string" && props.settings[def.id] !== "");
}

const isProductList = (node: ComponentNode) => node.type === "productList";

/** A grid list: a product list that is not a carousel and shows at least 3 across on desktop. */
export const isGridProductList = (node: ComponentNode) =>
  isProductList(node) && node.props?.rail !== true && Number(node.style?.columns) >= 3;

/** The section with its first list that `match`es paginated, or null when it has none. */
function paginateFirstList(section: SectionInstance, match: (node: ComponentNode) => boolean): SectionInstance | null {
  let done = false;
  const visit = (node: ComponentNode): ComponentNode => {
    if (done) return node;
    if (match(node)) {
      done = true;
      const { offset: _offset, ...props } = node.props ?? {};
      return { ...node, props: { ...props, limit: HOME_GRID_PAGE_SIZE, paginate: true } };
    }
    return { ...node, children: node.children.map(visit) };
  };
  const componentTree = section.componentTree?.map(visit);
  return done ? { ...section, componentTree } : null;
}

const isCategoryRail = (node: ComponentNode) => isProductList(node) && node.props?.source === "category" && node.props?.rail === true;

/**
 * The section with its category carousels at the store's limit. Their
 * desktop `columns` stay: a carousel sizes its cards four in view whatever
 * they say (`RAIL_CLASS`, elements/render.tsx).
 */
function widenCategoryRails(section: SectionInstance): SectionInstance {
  if (!hasNode(section.componentTree, isCategoryRail)) return section;
  const visit = (node: ComponentNode): ComponentNode =>
    isCategoryRail(node) && node.props?.paginate !== true
      ? { ...node, props: { ...node.props, limit: HOME_CATEGORY_RAIL_LIMIT } }
      : { ...node, children: node.children.map(visit) };
  return { ...section, componentTree: section.componentTree?.map(visit) };
}

function homeSections(sections: readonly SectionInstance[], keepAll = false): SectionInstance[] {
  const hero = sections.find((s) => sectionCategory(s) === "hero") ?? sections[0];
  const kept = keepAll ? [...sections] : sections.filter((s) => s === hero || listsRecords(s));
  const others = kept.filter((s) => s !== hero);
  const isProducts = (s: SectionInstance) => sectionCategory(s) === "products";
  // The home's real grid; else the first product section's list; else the first list after the hero.
  const grid = others.find((s) => isProducts(s) && hasNode(s.componentTree, isGridProductList));
  const fallback = others.find((s) => isProducts(s) && hasNode(s.componentTree, isProductList))
    ?? others.find((s) => hasNode(s.componentTree, isProductList));
  const target = grid ?? fallback;
  const match = grid ? isGridProductList : isProductList;
  return kept.map((s) => widenCategoryRails(s === target ? (paginateFirstList(s, match) ?? s) : s));
}

function pageSections(sections: readonly SectionInstance[]): SectionInstance[] {
  return sections.filter((s, index) => sectionCategory(s) === "page-header" || (index === 0 && isLiquidSection(s)) || listsRecords(s) || hasForm(s));
}

function productPageSections(sections: readonly SectionInstance[]): SectionInstance[] {
  return sections.filter((s) => listsRecords(s) || hasNode(s.componentTree, (node) => PRODUCT_ELEMENT_TYPES.has(node.type)));
}

function essentialSections(page: SiteConfig["pages"][number], theme: boolean): SectionInstance[] {
  // A theme's shop pages are made of the store's own parts and records.
  if (theme && isTemplatePage(page)) return page.content.sections;
  if (isProductPage(page)) return productPageSections(page.content.sections);
  return page.isHome ? homeSections(page.content.sections) : pageSections(page.content.sections);
}

/** A theme file's product lists that show the store's own best sellers or a category, at the store's limits (`widenCategoryRails`, `paginateFirstList`). */
function widenFileLists(section: SectionInstance): SectionInstance {
  const visit = (node: ComponentNode): ComponentNode => {
    if (themeFileOf(node) === null) return node.children.length ? { ...node, children: node.children.map(visit) } : node;
    const { schema, settings } = node.props as { schema?: { settings?: { id?: string; type?: string; default?: { source?: string } }[] }; settings?: Record<string, unknown> };
    const wide = (schema?.settings ?? []).filter((def) => def.type === "product_list" && def.id && !settings?.[def.id] && (def.default?.source === "best-sellers" || def.default?.source === "category"));
    if (!wide.length) return node;
    return { ...node, props: { ...node.props, settings: { ...settings, ...Object.fromEntries(wide.map((def) => [def.id, { ...def.default, limit: HOME_GRID_PAGE_SIZE }])) } } };
  };
  return section.componentTree ? { ...section, componentTree: section.componentTree.map(visit) } : section;
}

/** Whether every section's copy is true for any store, so none is left out: only the default template's. */
const startsWhole = (config: SiteConfig): boolean => config.pages.some((page) => page.content.sections[0]?.id.startsWith(`${CLASSIC_KEY}-`));

/** Such a theme of files starts whole: its copy is true for any store, and a page draws only what the store has. */
const themeStarter = (config: SiteConfig): SiteConfig => ({
  ...config,
  pages: config.pages.map((page) => (page.isHome ? { ...page, content: { ...page.content, sections: page.content.sections.map(widenFileLists) } } : page)),
});

/** The template with only the sections a store starts with (see the file comment). A theme's files must be in its nodes (`withThemeFiles`). */
export function templateEssentials(config: SiteConfig): SiteConfig {
  if (config.theme && startsWhole(config)) return themeStarter(config);
  return {
    ...config,
    pages: config.pages.map((page) => ({
      ...page,
      content: { ...page.content, sections: essentialSections(page, Boolean(config.theme)) },
    })),
  };
}

/**
 * The default template as a new store starts with it, and goes live with it
 * (owner, 2026-12-04): every section stays, since its copy is true for any
 * store, and the home's product lists are set up as in `templateEssentials`.
 */
export function templateStarter(config: SiteConfig): SiteConfig {
  if (config.theme) return themeStarter(config);
  return {
    ...config,
    pages: config.pages.map((page) => (page.isHome ? { ...page, content: { ...page.content, sections: homeSections(page.content.sections, true) } } : page)),
  };
}
