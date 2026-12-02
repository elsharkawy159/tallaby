/**
 * UI Blocks (ROADMAP F-119g, code-blocks design §7.1): what its lists show and
 * what can be done with each row. Pure. A row is named by the Code Editor's
 * file id (`site-files`), so both editors mean the same thing by it.
 */
import type { ComponentNode, SectionInstance, SiteLocale } from "@workspace/store-sections";
import { codeSectionNode } from "@workspace/store-sections/agent";
import { getElementDefinition, storeSectionRegistry } from "@workspace/store-sections/render";
import { codeBytes, findCodeCard, productLists } from "@workspace/lib/store-sites/blocks";
import { codeNodeOfFile, isSectionHidden, pageFileId, parseFileId, type SiteDraft, type SiteDraftPage } from "@workspace/lib/store-sites/site-files";
import { MAX_PAGE_CODE_BYTES, MAX_SECTIONS_PER_PAGE } from "@workspace/store-sections";
import { LOCALIZED_SETTING_TYPES, asLocalized, labelText, readBlocks, readCodeSchema, readSettings, settingValue, type CodeLabel, type CodeSettingDef } from "../code/code-file.lib";
import { nodeLabel } from "../lib/editor-selection.lib";
import { suggestBlockName, type PasteLimits } from "../blocks/paste-code.lib";
import { partState } from "../ide/site-tree.lib";
import type { IdePart, IdePartState } from "../ide/ide-adapter.types";

/** The store's one product page has a reserved address. */
export const isProductSlug = (page: Pick<SiteDraftPage, "slug" | "isHome">) => !page.isHome && page.slug === "product";

/** Home first, then the product page, then the others in their own order. */
export function pageOrder<T extends Pick<SiteDraftPage, "slug" | "isHome">>(pages: readonly T[]): T[] {
  const rank = (page: T) => (page.isHome ? 0 : isProductSlug(page) ? 1 : 2);
  return pages.map((page, index) => ({ page, index })).sort((a, b) => rank(a.page) - rank(b.page) || a.index - b.index).map(({ page }) => page);
}

type Nodes = NonNullable<SectionInstance["componentTree"]>;
const some = (nodes: Nodes | undefined, test: (node: Nodes[number]) => boolean): boolean => (nodes ?? []).some((node) => test(node) || some(node.children, test));

/** The product's own elements (photos, options, price, buy buttons): code can't take their place. */
const holdsProduct = (instance: SectionInstance) => some(instance.componentTree, (node) => getElementDefinition(node.type)?.group === "product");

/** What a section is called in the seller's language: its own name, else its first words, else its kind. */
export function rowName(instance: SectionInstance, uiLocale: string): string {
  const root = instance.componentTree?.[0];
  const code = codeSectionNode(instance.componentTree);
  const own = (root && nodeLabel(root, uiLocale).trim()) || (code && (nodeLabel(code, uiLocale).trim() || labelText((code.props.schema as { name?: CodeLabel } | undefined)?.name, uiLocale)));
  if (own) return own;
  const words = suggestBlockName(instance, uiLocale);
  if (words) return words;
  const type = storeSectionRegistry.get(instance.sectionId)?.displayName;
  return type ? (uiLocale === "en" ? type.en : type.ar) : instance.sectionId;
}

export type SectionRow = {
  /** The file id. */
  id: string;
  place: { pageId: string; sectionId: string; index: number; count: number };
  name: string;
  kind: "code" | "tree";
  hidden: boolean;
  /** Holds the product itself: it stays as it is. */
  fixed: boolean;
  /** Its code has fields to fill in. */
  editable: boolean;
};

/** Whether a code element has fields the seller can fill in. */
export function hasFields(draft: SiteDraft, id: string): boolean {
  const schema = readCodeSchema(codeNodeOfFile(draft, id)?.props.schema);
  return schema.blocks.length > 0 || schema.settings.some((def) => def.id);
}

/** The language to open a code element's fields in: `locale`, unless all its text is in another one. */
export function writtenIn(node: ComponentNode, locale: SiteLocale, locales: readonly SiteLocale[]): SiteLocale {
  const schema = readCodeSchema(node.props.schema);
  const has = (defs: readonly CodeSettingDef[], values: Record<string, unknown>, language: SiteLocale) =>
    defs.some((def) => LOCALIZED_SETTING_TYPES.has(def.type) && asLocalized(settingValue(def, values))[language].trim() !== "");
  const text = (language: SiteLocale) =>
    has(schema.settings, readSettings(node.props.settings), language) ||
    readBlocks(node.props.blocks).some((block) => has(schema.blocks.find((def) => def.type === block.type)?.settings ?? [], block.settings, language));
  return text(locale) ? locale : (locales.find(text) ?? locale);
}

export function sectionRows(draft: SiteDraft, page: SiteDraftPage | null, uiLocale: string): SectionRow[] {
  if (!page) return [];
  const { sections } = page.content;
  return sections.map((instance, index) => {
    const id = pageFileId(page.id, instance.id);
    const code = codeSectionNode(instance.componentTree) !== null;
    return {
      id,
      place: { pageId: page.id, sectionId: instance.id, index, count: sections.length },
      name: rowName(instance, uiLocale),
      kind: code ? "code" : "tree",
      hidden: isSectionHidden(instance),
      fixed: isProductSlug(page) && holdsProduct(instance),
      editable: code && hasFields(draft, id),
    };
  });
}

export const PARTS: readonly IdePart[] = ["header", "footer", "card"];
export type PartRow = { part: IdePart; state: IdePartState; editable: boolean };

/** The header, footer and product card, each the store's original or the seller's code. */
export const partRows = (draft: SiteDraft): PartRow[] =>
  PARTS.map((part) => ({ part, state: partState(draft, part), editable: hasFields(draft, part) }));

/** Nothing of this website is code yet: the page starts with how to get some. */
export const isFirstUse = (draft: SiteDraft): boolean =>
  draft.blocks.length === 0 && PARTS.every((part) => partState(draft, part) === "original") && !draft.pages.some((page) => page.content.sections.some((s) => codeSectionNode(s.componentTree)));

/** Room left on the page for pasted sections (its code counts with the header and footer, as Publish counts it). */
export function roomOn(draft: SiteDraft, page: SiteDraftPage, replaces?: string): PasteLimits {
  const kept = page.content.sections.filter((s) => s.id !== replaces);
  return { sections: MAX_SECTIONS_PER_PAGE - kept.length, codeBytes: MAX_PAGE_CODE_BYTES - codeBytes([draft.header, draft.footer]) - codeBytes(kept) };
}

/** Everything a section menu can offer, in the order it shows it. */
export const ROW_ACTIONS = ["edit", "dragDrop", "replace", "duplicate", "rename", "saveBlock", "moveUp", "moveDown", "editCode", "delete"] as const;
export type RowAction = (typeof ROW_ACTIONS)[number];
/** A line goes before each of these. */
export const ROW_GROUP_STARTS: ReadonlySet<RowAction> = new Set<RowAction>(["duplicate", "moveUp", "editCode", "delete"]);

export function rowActions(row: SectionRow): RowAction[] {
  const { place, kind, fixed, editable } = row;
  const offered: Record<RowAction, boolean> = {
    edit: editable,
    dragDrop: kind === "tree",
    replace: !fixed,
    duplicate: !fixed,
    rename: true,
    saveBlock: !fixed,
    moveUp: place.index > 0,
    moveDown: place.index < place.count - 1,
    editCode: kind === "code",
    delete: !fixed,
  };
  return ROW_ACTIONS.filter((action) => offered[action]);
}

/** Where the section the seller pressed in the preview is in the lists; null for anything else. */
export function idOfSection(draft: SiteDraft, page: SiteDraftPage, sectionId: string): string | null {
  if (sectionId === draft.header?.id) return "header";
  if (sectionId === draft.footer?.id) return "footer";
  return page.content.sections.some((s) => s.id === sectionId) ? pageFileId(page.id, sectionId) : null;
}

/** What to outline in the preview for a row: CSS selectors, the first that is there wins. */
export function outlineOf(draft: SiteDraft, page: SiteDraftPage | null, id: string): string[] {
  const section = (value: string) => `[data-section-id="${CSS.escape(value)}"]`;
  const node = (value: string) => `[data-node-id="${CSS.escape(value)}"]`;
  const ref = parseFileId(id);
  if (ref?.type === "header" || ref?.type === "footer") return draft[ref.type] ? [section(draft[ref.type]!.id)] : [];
  if (ref?.type === "page") return page?.id === ref.pageId ? [section(ref.sectionId)] : [];
  if (ref?.type !== "card" || !page) return [];
  const card = findCodeCard(draft.pages).node;
  const lists = productLists(page.content);
  const holder = page.content.sections.find((s) => productLists({ sections: [s] }).length > 0);
  return [...(card ? [node(card.id)] : []), ...lists.map((list) => node(list.id)), ...(holder ? [section(holder.id)] : [])];
}
