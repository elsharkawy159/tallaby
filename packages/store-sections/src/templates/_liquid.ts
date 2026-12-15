import { normalizeCodeNodeProps } from "../code/code-node";
import { splitSectionFile } from "../code/section-file";
import type { SectionInstance, SiteConfig } from "../config/schema";
import type { Localized } from "../core/types";
import type { Design } from "../designs/builder";

export function liquidSection(key: string) {
  return function section(id: string, file: string, settings: Readonly<Record<string, unknown>> = {}): SectionInstance {
    const split = splitSectionFile(file);
    const normalized = normalizeCodeNodeProps({ ...split, settings });
    if (split.issues.length || normalized.issues.length) throw new Error(`Invalid ${key} section: ${id}`);
    return {
      id: `${key}-${id}`, sectionId: "custom-section", version: 1, props: {},
      componentTree: [{
        id: `section-${id}`, type: "section", props: {}, style: { paddingTop: 0, paddingBottom: 0 },
        children: [{ id: `code-${id}`, type: "code", props: normalized.props, children: [] }],
      }],
    };
  };
}

/** The section's `code` element when that is all it holds, else undefined. */
function codeNode(section: SectionInstance) {
  const root = section.componentTree?.length === 1 ? section.componentTree[0] : undefined;
  const node = root?.type === "section" && root.children.length === 1 ? root.children[0] : undefined;
  return node?.type === "code" ? node : undefined;
}

export const isLiquidSection = (section: SectionInstance): boolean => codeNode(section) !== undefined;

const LIST_SETTINGS = new Set(["product_list", "collection_list", "article_list"]);

/** A list setting's value that names records: a source, or picked ids. */
const holdsList = (value: unknown) => (Array.isArray(value) ? value.length > 0 : value != null && typeof value === "object");

/**
 * A Liquid section that lists the store's own products, categories or posts:
 * one of its list settings holds a value. An empty optional list (the
 * finder's `items`) lists nothing, so the section is the template's copy.
 */
export function liquidListsRecords(section: SectionInstance): boolean {
  const props = codeNode(section)?.props as { schema?: { settings?: { id?: unknown; type?: unknown }[] }; settings?: Record<string, unknown> } | undefined;
  return Boolean(props?.schema?.settings?.some((def) => LIST_SETTINGS.has(String(def.type)) && typeof def.id === "string" && holdsList(props.settings?.[def.id])));
}

/** A template whose home page is written in Liquid (ROADMAP F-130). */
export function isLiquidConfig(config: Pick<SiteConfig, "pages">): boolean {
  return Boolean(config.pages.find((page) => page.isHome)?.content.sections.some(isLiquidSection));
}

/** A page of a Liquid template, in page order: its Liquid sections and the library designs between them. */
export type LiquidPage = { slug: string; name: Localized; sections: readonly (SectionInstance | Design)[] };

const isDesign = (item: SectionInstance | Design): item is Design => "tree" in item;

/** The pages `libraryTemplate` builds: the library designs only. */
export const libraryPages = (pages: readonly LiquidPage[]) => pages.map(({ slug, name, sections }) => ({ slug, name, sections: sections.filter(isDesign) }));

/** Puts the Liquid sections into the built config, in page order. */
export function placeLiquid(config: SiteConfig, pages: readonly LiquidPage[]): SiteConfig {
  for (const page of config.pages) {
    const authored = pages.find((item) => item.slug === page.slug);
    if (!authored) continue;
    const built = new Map(page.content.sections.map((section) => [section.id, section]));
    page.content.sections = authored.sections.map((item) => (isDesign(item) ? built.get(item.id)! : structuredClone(item)));
  }
  return config;
}
