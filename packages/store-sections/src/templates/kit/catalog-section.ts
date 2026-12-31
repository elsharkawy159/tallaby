/**
 * The theme's own product card on the store's /products page (ROADMAP F-154d).
 * A Liquid theme's card lives inside its kit products grid, so the page reuses
 * a copy of that grid: no heading, links or section style, the columns asked
 * for, and the page's rows (`catalogRows`) in place of its own list. Tree
 * themes repeat their item template instead (`productCatalogSection`).
 *
 * Stores hold copies of older kit files, and sellers edit theirs: the grid is
 * known by its schema, and only settings that schema has are set.
 */
import { readCodeProps, type RenderableCodeProps } from "../../code/code-props";
import { MAX_CODE_CSS_BYTES, utf8Length } from "../../code/code-node";
import { LIQUID_API_VERSION } from "../../code/liquid-objects";
import { normalizeSettings } from "../../code/section-schema";
import type { ComponentNode, SectionInstance, SitePage } from "../../config/schema";
import type { ThemeFiles } from "../../config/theme-files";
import { CATALOG_LIST_ID, CATALOG_ROWS_SOURCE, MAX_LIST_LIMIT, isRowList, productCatalogSection, walkNodes } from "../../elements/data";
import { isLiquidConfig } from "../_liquid";
import { kitSections } from "./compose";
import { productsGrid } from "./sections/products-grid";

export type CatalogColumns = 3 | 4;

const EMPTY = { ar: "", en: "" };

/** Every setting that shows something other than the cards; ones a schema lacks are dropped. */
const PLAIN_LIST = {
  heading: EMPTY,
  line: EMPTY,
  button: EMPTY,
  eyebrow: EMPTY,
  link: undefined,
  layout: "grid",
  tone: "page",
  links: "none",
  categories: [],
  title_from: "text",
  section_tone: "default",
  section_space: "default",
  section_width: "default",
  items: CATALOG_ROWS_SOURCE,
};

/**
 * The page brings the width and side padding, and the empty heading keeps no
 * space. A short list keeps the card size of a full one (the kit would grow
 * it), so cards don't change size with the filters.
 */
const catalogCss = (columns: CatalogColumns) => `
.pg__wrap { display: none; }
.pg.pg .pg__list { max-inline-size: none; padding: 0; }
@media (min-width: 900px) { .pg.pg .pg__list { grid-template-columns: repeat(${columns}, minmax(0, 1fr)); } }`;

const homeNodes = (pages: readonly SitePage[]): ComponentNode[] => {
  const nodes: ComponentNode[] = [];
  for (const section of pages.find((page) => page.isHome)?.content.sections ?? []) walkNodes(section.componentTree, (node) => void nodes.push(node));
  return nodes;
};

/** The kit products grid of a code node, by its schema: a product list, a card look and a grid layout. */
function kitGrid(node: ComponentNode): RenderableCodeProps | null {
  const code = node.type === "code" ? readCodeProps(node.props) : null;
  if (!code) return null;
  const def = (id: string) => code.schema.settings.find((setting) => setting.id === id);
  const layout = def("layout");
  const isGrid = def("items")?.type === "product_list" && def("card_style")?.type === "select" && layout?.type === "select" && layout.options.some(({ value }) => value === "grid");
  return isGrid ? code : null;
}

/** The home page's product list whose card the shop pages repeat: the first one, a one-column row list only as a last resort. */
function homeList(pages: readonly SitePage[]): ComponentNode | undefined {
  const lists = homeNodes(pages).filter((node) => (node.type === "productList" ? node.children.length > 0 : kitGrid(node) !== null));
  return lists.find((node) => !isRowList(node)) ?? lists[0];
}

/** Whether that list is a kit products grid. */
export const hasKitGrid = (pages: readonly SitePage[]): boolean => homeList(pages)?.type === "code";

let plainGrid: RenderableCodeProps | null = null;
/** The kit's `plain` grid, for a Liquid site that has none of its own; composed once. */
const defaultGrid = () => (plainGrid ??= readCodeProps(kitSections("catalog")("grid", productsGrid()).componentTree![0]!.children[0]!.props)!);

/** The kit products grid of a Liquid site's home page as a plain catalog grid; null for a site built from element trees. */
export function liquidCatalogSection(pages: readonly SitePage[], opts: { columns: CatalogColumns }): SectionInstance | null {
  if (!isLiquidConfig({ pages: [...pages] })) return null;
  let code: RenderableCodeProps | null = null;
  let customCss: string | undefined;
  for (const node of homeNodes(pages)) {
    code = kitGrid(node);
    if (!code) continue;
    customCss = node.customCss;
    break;
  }
  const { source, css: ownCss, schema: ownSchema, settings: ownSettings } = code ?? defaultGrid();
  // A page of products is longer than the kit's lists.
  const schema = { ...ownSchema, settings: ownSchema.settings.map((def) => (def.id === "items" && def.type === "product_list" ? { ...def, limit: MAX_LIST_LIMIT } : def)) };
  // An over-long stylesheet is dropped whole at render, so a seller's very long one goes without ours.
  const css = `${ownCss}${catalogCss(opts.columns)}`;
  return {
    id: "products-catalog",
    sectionId: "custom-section",
    version: 1,
    props: {},
    componentTree: [
      {
        id: "products-catalog-root",
        type: "section",
        props: {},
        style: { paddingTop: 0, paddingBottom: 0 },
        children: [
          {
            id: CATALOG_LIST_ID,
            type: "code",
            props: {
              apiVersion: LIQUID_API_VERSION,
              source,
              css: utf8Length(css) > MAX_CODE_CSS_BYTES ? ownCss : css,
              schema,
              settings: normalizeSettings(schema.settings, { ...ownSettings, ...PLAIN_LIST, columns: opts.columns }),
              blocks: [],
            },
            ...(customCss && { customCss }),
            children: [],
          },
        ],
      },
    ],
  };
}

/** The snippet a theme draws every product card with. */
const CARD_SNIPPET = "product-card";

/** The products of a page in the theme's own card, `snippets/product-card.liquid` (F-148): what a developer changes there shows on the shop pages too. */
function themeCatalogSection(columns: CatalogColumns): SectionInstance {
  const schema = {
    name: { ar: "المنتجات", en: "Products" },
    settings: [
      { type: "product_list" as const, id: "items", label: { ar: "المنتجات", en: "Products" }, limit: MAX_LIST_LIMIT },
      { type: "text" as const, id: "add_to_cart", label: { ar: "نص زر السلة", en: "Cart button text" }, default: { ar: "أضف إلى السلة", en: "Add to Cart" } },
    ],
    blocks: [],
  };
  const source = `<div class="shop-cards">{% for product in section.settings.items %}{% render '${CARD_SNIPPET}', product: product, step: 0, add_label: section.settings.add_to_cart, mark_sold: true %}{% endfor %}</div>`;
  const css = `.shop-cards { display: grid; min-width: 0; gap: 28px; grid-template-columns: repeat(${columns}, minmax(0, 1fr)); }
@media (max-width: 1023px) { .shop-cards { gap: 20px; grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .shop-cards { gap: 12px; grid-template-columns: repeat(2, minmax(0, 1fr)); } }`;
  return {
    id: "products-catalog",
    sectionId: "custom-section",
    version: 1,
    props: {},
    componentTree: [
      {
        id: "products-catalog-root",
        type: "section",
        props: {},
        style: { paddingTop: 0, paddingBottom: 0 },
        children: [
          {
            id: CATALOG_LIST_ID,
            type: "code",
            props: { apiVersion: LIQUID_API_VERSION, source, css, schema, settings: { items: CATALOG_ROWS_SOURCE, columns }, blocks: [] },
            children: [],
          },
        ],
      },
    ],
  };
}

/**
 * The site's own product card for the /products page: the card snippet of a
 * theme made of files (`theme`, given while theme files are on), or its home
 * page's kit grid when its setting `shop_card` is "home"; else the first product list
 * of the home page wins, a tree list or a kit grid. Other Liquid lists (hand
 * written, a panel) are skipped: their card can't be reused. With neither, a
 * Liquid site gets the kit's plain grid. `code`: whether code sections are
 * on; off, only a tree card can draw. Null: the site has no card of its own.
 */
export function catalogSection(pages: readonly SitePage[], opts: { columns: CatalogColumns; code: boolean; theme?: ThemeFiles | null }): SectionInstance | null {
  const tree = () => productCatalogSection(pages, opts);
  if (!opts.code) return tree();
  if (opts.theme && Object.hasOwn(opts.theme.snippets, CARD_SNIPPET)) {
    const home = opts.theme.settings.values.shop_card === "home" && hasKitGrid(pages);
    return (home && liquidCatalogSection(pages, opts)) || themeCatalogSection(opts.columns);
  }
  return homeList(pages)?.type === "productList" ? tree() : (liquidCatalogSection(pages, opts) ?? tree());
}
