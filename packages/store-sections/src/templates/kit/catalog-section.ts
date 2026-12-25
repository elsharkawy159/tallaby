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
import { isListSource } from "../../code/list-source";
import { normalizeSettings } from "../../code/section-schema";
import type { ComponentNode, SectionInstance, SitePage } from "../../config/schema";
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

/** A code node that lists products: more than one (a hero's featured product is no list). */
function listsProducts(node: ComponentNode): boolean {
  const code = node.type === "code" ? readCodeProps(node.props) : null;
  return Boolean(
    code?.schema.settings.some((def) => {
      if (def.type !== "product_list") return false;
      const value = code.settings[def.id];
      return Array.isArray(value) ? value.length > 1 : isListSource(value) && value.limit > 1;
    }),
  );
}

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

/**
 * The site's own product card for the /products page: the first product list
 * of the home page wins, tree or Liquid. `code`: whether code sections are on;
 * off, only a tree card can draw. Null: the site has no card of its own.
 */
export function catalogSection(pages: readonly SitePage[], opts: { columns: CatalogColumns; code: boolean }): SectionInstance | null {
  const tree = () => productCatalogSection(pages, opts);
  if (!opts.code) return tree();
  const lists = homeNodes(pages).filter((node) => (node.type === "productList" ? node.children.length > 0 : listsProducts(node)));
  // A one-column row list is a last resort, as for tree sites.
  const first = lists.find((node) => !isRowList(node)) ?? lists[0];
  return first?.type === "productList" ? tree() : (liquidCatalogSection(pages, opts) ?? tree());
}
