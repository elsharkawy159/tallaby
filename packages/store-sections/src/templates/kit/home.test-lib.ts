/**
 * What a kit theme's home test reads (plan tasks 8-9): the home sections, a
 * section's local id, the products a section shows on the demo catalogue and
 * what it is titled. Shared by the themes' own tests (`fashion-luxe.test.ts`,
 * `pure.test.ts`) so every theme is held to the same "the home does not repeat
 * itself" checks. Test-only.
 */
import type { ComponentNode, SectionInstance } from "../../config/schema";
import { collectCatalogQueries } from "../../core/registry";
import { storeSectionRegistry } from "../../render";
import { resolveDemoCatalog } from "../demo-catalog";
import { isLiquidSection } from "../_liquid";
import type { TemplateDefinition } from "../types";

export const homeOf = (template: TemplateDefinition): SectionInstance[] => template.config().pages.find((page) => page.isHome)!.content.sections;

/** A section's id without the theme's key (`pure-hero` → `hero`). */
export const localOf = (key: string) => (section: SectionInstance) => section.id.replace(new RegExp(`^${key}-`), "");

export const walk = (nodes: readonly ComponentNode[] | undefined): ComponentNode[] => (nodes ?? []).flatMap((n) => [n, ...walk(n.children)]);

/** A kit section's settings. */
export const codeSettings = (section: SectionInstance) => (section.componentTree![0]!.children[0]!.props as { settings: Record<string, unknown> }).settings;

/** The products a home section shows, in order (by title): its lists resolved on the demo catalogue, offset and limit applied. */
export function shownProducts(template: TemplateDefinition, section: SectionInstance): string[] {
  const catalog = resolveDemoCatalog(collectCatalogQueries([section], storeSectionRegistry, { codeSections: true }), template.demo, "en");
  const nodes = walk(section.componentTree);
  return Object.entries(catalog.products).flatMap(([id, list]) => {
    const node = nodes.find((n) => n.id === id && n.type === "productList");
    const offset = Number(node?.props.offset ?? 0);
    return list.slice(offset, offset + Number(node?.props.limit ?? list.length)).map((product) => product.title);
  });
}

/** What a section is titled: a kit section's heading, a category row's category. */
export function titleOf(template: TemplateDefinition, section: SectionInstance): string | undefined {
  if (isLiquidSection(section)) return (codeSettings(section).heading as { en?: string } | undefined)?.en || undefined;
  const row = walk(section.componentTree).find((n) => n.type === "productList" && n.props.categoryIndex);
  return row ? template.demo.categories[Number(row.props.categoryIndex) - 1]?.name.en : undefined;
}
