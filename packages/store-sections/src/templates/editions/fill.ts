/**
 * Two checks of a pack built on a look, moved from `validate.ts` unchanged
 * for F-139: the links that go nowhere and the lists its catalog does not
 * fill. `validateEdition` runs them with the store's section registry, and
 * `isIndustryLook` (`index.ts`) at run time with an empty one, so request
 * paths never load the section components (edition looks hold tree sections
 * only, whose lists need no registry). No React here.
 */
import type { ComponentNode, SectionInstance, SiteConfig } from "../../config/schema";
import { collectCatalogQueries, createSectionRegistry, type SectionRegistry } from "../../core/registry";
import type { RenderContext } from "../../core/types";
import { isPaginated, listRecords } from "../../elements/data";
import { resolveDemoCatalog } from "../demo-catalog";
import { templateDemoProduct } from "../demo-product";
import type { TemplateDefinition } from "../types";
import { categoryListFit } from "./apply";

const walk = (nodes: readonly ComponentNode[] | undefined): ComponentNode[] => (nodes ?? []).flatMap((n) => [n, ...walk(n.children)]);

/** No coded sections: enough for edition looks, which hold tree sections only. */
export const TREE_ONLY_REGISTRY: SectionRegistry = createSectionRegistry([]);

/**
 * What the pack's catalog does not fill on the built site. `lists`: the rule
 * of `demo-fill.test.ts`, as `section > list: shown/limit`. `rows`: a
 * category row whose category has less than one full row (a category row is
 * already limited to what its category holds, `categoryListFit`, so it is
 * never short of its limit).
 */
export function shortLists(template: TemplateDefinition, config: SiteConfig, registry: SectionRegistry = TREE_ONLY_REGISTRY): { lists: string[]; rows: string[] } {
  const product = templateDemoProduct(template.demo, { locale: "en" });
  const problems: string[] = [];
  const rows: string[] = [];
  const check = (sections: readonly SectionInstance[], withProduct: boolean, chrome = false) => {
    const queries = collectCatalogQueries(sections, registry, withProduct ? { product } : undefined);
    const ctx = { catalog: resolveDemoCatalog(queries, template.demo, "en"), mode: "view" } as unknown as RenderContext;
    for (const section of sections) {
      for (const node of walk(section.componentTree)) {
        if (node.type !== "productList" && node.type !== "categoryList") continue;
        if (isPaginated(node) || (Array.isArray(node.props?.categoryIds) && node.props.categoryIds.length)) continue;
        const limit = typeof node.props?.limit === "number" ? node.props.limit : 8;
        const columns = typeof (node.style as { columns?: unknown } | undefined)?.columns === "number" ? ((node.style as { columns: number }).columns) : 1;
        const fit = categoryListFit(node, template.demo);
        if (fit && fit.count < fit.columns) {
          rows.push(`category ${fit.categoryId} has ${fit.count} products, and its row (${section.id}) shows ${fit.columns} across: it needs at least ${fit.columns} for one full row`);
          continue;
        }
        const shown = listRecords(node, ctx).length;
        // A category list that shows every category is full; a product list must reach its limit.
        const offset = typeof node.props?.offset === "number" ? node.props.offset : 0;
        const target =
          node.type === "categoryList" ? Math.min(limit, Math.max(0, (template.demo?.categories.length ?? limit + offset) - offset)) : limit;
        // A header or footer category row is a strip of chips or links, not a grid: it needs no full rows.
        const grid = !(chrome && node.type === "categoryList");
        if (shown < target || (grid && columns > 1 && shown % columns !== 0)) problems.push(`${section.id} > ${node.type}: ${shown}/${limit} (${columns} columns)`);
      }
    }
  };
  check(
    [config.header, config.footer].filter((section): section is SectionInstance => section != null),
    false,
    true,
  );
  for (const page of config.pages) check(page.content.sections, page.kind === "product");
  return { lists: problems, rows };
}

/**
 * Catalog and account routes, the platform's own pages and the outside links
 * the templates use today (docs/template-rules.md §5; social, WhatsApp and
 * map links are replaced by the store's contact data on install).
 */
const ROUTE =
  /^(\/|\/products(\?(category=[\w-]+|search=[^&]+|sort=(newest|popularity|rating|price-low|price-high)))?|\/(cart|profile|profile\/wishlist|profile\/orders)|\/(privacy|terms|shipping|returns|blog)|https:\/\/(www\.facebook\.com|www\.instagram\.com|www\.youtube\.com|www\.tiktok\.com|wa\.me|maps\.google\.com)\/\S*|https:\/\/(www\.)?tallaby\.com|tel:\+\d+|mailto:[^\s]+)$/;

type SettingDefs = readonly { id?: string; type?: string }[] | undefined;
type CodeLinks = { schema?: { settings?: SettingDefs; blocks?: { type?: string; settings?: SettingDefs }[] }; settings?: Record<string, unknown>; blocks?: { type?: string; settings?: Record<string, unknown> }[] };

/** The `url` settings of a Liquid code element (section settings and block settings): a Liquid theme's links (`kit/theme.ts` binds). */
function codeLinks(node: ComponentNode): unknown[] {
  if (node.type !== "code") return [];
  const props = node.props as CodeLinks;
  const urls = (defs: SettingDefs, values: Record<string, unknown> | undefined) => (defs ?? []).filter((def) => def.type === "url" && def.id).map((def) => values?.[def.id!]);
  return [
    ...urls(props.schema?.settings, props.settings),
    ...(props.blocks ?? []).flatMap((block) => urls(props.schema?.blocks?.find((def) => def.type === block.type)?.settings, block.settings)),
  ];
}

/** Links of the built site that go nowhere: not a page of the look, not a catalog route. */
export function deadLinks(config: SiteConfig): string[] {
  const pages = new Set(config.pages.filter((p) => p.kind !== "product").map((p) => `/${p.slug}`));
  const sections = [config.header, config.footer, ...config.pages.flatMap((p) => p.content.sections)];
  const dead = new Set<string>();
  for (const section of sections) {
    for (const node of walk(section?.componentTree)) {
      for (const href of [node.props.href, ...codeLinks(node)]) {
        if (typeof href === "string" && !pages.has(href) && !ROUTE.test(href)) dead.add(`${section!.id}: "${href}"`);
      }
    }
  }
  return [...dead];
}

