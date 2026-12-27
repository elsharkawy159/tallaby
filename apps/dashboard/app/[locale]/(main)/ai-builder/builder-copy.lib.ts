import { applySectionOps, liquidTextSettings, maxOpsFor, type LiquidTextSetting } from "@workspace/store-sections/agent";
import { PRIMARY_PROP } from "@workspace/store-sections/library-fields";
import type { ComponentNode, PageContent } from "@workspace/store-sections/config";
import type { BuilderSiteCopyOutput } from "./builder.dto";

/**
 * Filling a store's drafts with the seller's copy (rules 9 and 17). The model
 * sees numbered text slots and returns strings. Only code touches the drafts:
 * in a tree section it writes those strings into the text prop of nodes the
 * template already has; in a Liquid section it writes them into the text
 * settings the section and its blocks already have, through the editor
 * agent's settings ops, so each value is checked against the section's
 * schema (F-146e). No model output can add a node, block or setting, or set
 * a type, style, link or HTML. Pure.
 */

/** Text-bearing node types the seller reads as copy. Links, photos and form fields keep the template's values. */
const COPY_TYPES = new Set(["heading", "paragraph", "text", "badge", "listItem", "blockQuote", "textLink", "button", "accordionItem"]);
/** A data list's card is filled from store records. */
const LIST_TYPES = new Set(["productList", "categoryList", "postList"]);
/** Written by the template build (store name, initial, copyright). */
const COMPUTED_ROLES = new Set(["storeName", "storeInitial", "storeWelcome", "copyright"]);
/**
 * Liquid text settings that aren't the store's copy: photo descriptions, the
 * seller's facts (address, hours, account name), a customer's name, times,
 * figures, dates, counts with their `[count]` placeholder, and the fixed
 * labels of product cards ("Add", "Choose", "Sold out"). They keep the
 * template's text.
 */
const NON_COPY_SETTINGS = new Set(["image_alt", "address", "hours", "handle", "name", "time", "duration", "figure", "value", "updated", "count_word", "count_label", "add", "choose", "sold"]);

export const COPY_LIMITS = { slots: 80, shortMax: 90, longMax: 320 } as const;

/** The store's legal pages keep their own words: AI must never reword a policy. */
const LEGAL_SLUGS: ReadonlySet<string> = new Set(["privacy", "terms", "returns", "shipping"]);

/** The pages whose words AI writes. Read and write through the same list, so a slot's id means the same in both. */
export const copyPages = <P extends { slug: string }>(pages: readonly P[]): P[] => pages.filter((page) => !LEGAL_SLUGS.has(page.slug));

/**
 * The answer's limit for this many slots. Measured live 2026-12-27: about 47
 * tokens a slot in both languages; twice that is allowed, since an answer cut
 * off at the limit is billed and lost (F-158f).
 */
export const copyMaxTokens = (slots: number) => 500 + slots * 90;

export type CopySlot = { id: string; type: string; ar: string; en: string; max: number };
export type CopyPage = { content: PageContent };

type Props = Record<string, unknown> & { translations?: Record<string, Record<string, unknown> | undefined> };
type Section = PageContent["sections"][number];

function slotProp(node: ComponentNode): string | null {
  if (!COPY_TYPES.has(node.type)) return null;
  const props = node.props as Props;
  const prop = PRIMARY_PROP[node.type];
  if (!prop || typeof props[prop] !== "string" || !(props[prop] as string).trim()) return null;
  if (typeof props.bind === "string") return null;
  if (typeof props.role === "string" && COMPUTED_ROLES.has(props.role)) return null;
  return prop;
}

/** A Liquid text value as the model reads it: rich text without its tags. */
const flat = (value: string) => value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

const isLiquidCopy = (text: LiquidTextSetting) => !NON_COPY_SETTINGS.has(text.key) && Boolean(flat(text.value.ar) || flat(text.value.en));

type Visitors = {
  tree: (node: ComponentNode, id: string, prop: string) => ComponentNode;
  liquid: (pageIndex: number, section: Section, text: LiquidTextSetting, id: string) => void;
};

/**
 * Calls the visitors for each slot, in a fixed order (pages, sections, then a
 * tree's nodes or a Liquid section's settings and blocks), so ids mean the
 * same when reading and when writing. Returns the pages with the tree edits.
 */
function walk(pages: readonly CopyPage[], visit: Visitors): CopyPage[] {
  let index = 0;
  const onNode = (node: ComponentNode): ComponentNode => {
    if (LIST_TYPES.has(node.type)) return node;
    const prop = slotProp(node);
    let next = node;
    if (prop && index < COPY_LIMITS.slots) next = visit.tree(node, `t${index++}`, prop);
    return { ...next, children: next.children.map(onNode) };
  };
  const onSection = (section: Section, pageIndex: number): Section => {
    const texts = liquidTextSettings(section);
    if (texts) {
      for (const text of texts) if (isLiquidCopy(text) && index < COPY_LIMITS.slots) visit.liquid(pageIndex, section, text, `t${index++}`);
      return section;
    }
    return section.componentTree ? { ...section, componentTree: section.componentTree.map(onNode) } : section;
  };
  return pages.map((page, pageIndex) => ({
    ...page,
    content: { ...page.content, sections: page.content.sections.map((section) => onSection(section, pageIndex)) },
  }));
}

const textOf = (props: Props, prop: string, locale: "ar" | "en", defaultLocale: "ar" | "en") => {
  const value = locale === defaultLocale ? props[prop] : props.translations?.[locale]?.[prop];
  return typeof value === "string" ? value : "";
};

const slotOf = (id: string, type: string, ar: string, en: string): CopySlot => ({
  id,
  type,
  ar: ar.slice(0, 160),
  en: en.slice(0, 160),
  max: Math.max(ar.length, en.length) > 80 ? COPY_LIMITS.longMax : COPY_LIMITS.shortMax,
});

/** The text slots of the drafts: what the model is shown, nothing else of the tree or the section. */
export function collectCopySlots(pages: readonly CopyPage[], defaultLocale: "ar" | "en"): CopySlot[] {
  const slots: CopySlot[] = [];
  walk(pages, {
    tree: (node, id, prop) => {
      const props = node.props as Props;
      slots.push(slotOf(id, node.type, textOf(props, prop, "ar", defaultLocale), textOf(props, prop, "en", defaultLocale)));
      return node;
    },
    // The setting's id names its job (heading, button, line…); a block's is prefixed with its type.
    liquid: (_page, _section, text, id) => slots.push(slotOf(id, text.blockType ? `${text.blockType}.${text.key}` : text.key, flat(text.value.ar), flat(text.value.en))),
  });
  return slots;
}

/** Plain text only, whatever the model returned. */
const plain = (value: string, max: number) => value.replace(/<[^>]*>/g, " ").replace(/[<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim();

/** A page-wide settings turn: the most ops one `applySectionOps` call takes. */
const PAGE_TARGET = { kind: "page", scope: "page" } as const;

/**
 * The model's strings → the drafts. An unknown id or an empty language is
 * ignored and the slot keeps its text. A Liquid value is one settings op per
 * setting, so a value the section's schema refuses leaves only that setting
 * as the template wrote it.
 */
export function applyCopyValues<P extends CopyPage>(pages: readonly P[], output: BuilderSiteCopyOutput, defaultLocale: "ar" | "en"): { pages: P[]; applied: number } {
  const slots = new Map(collectCopySlots(pages, defaultLocale).map((slot) => [slot.id, slot]));
  const values = new Map(output.values.map((value) => [value.id, value]));
  const other = defaultLocale === "ar" ? "en" : "ar";
  const textFor = (id: string) => {
    const slot = slots.get(id);
    const value = values.get(id);
    if (!slot || !value) return null;
    const ar = plain(value.ar, slot.max);
    const en = plain(value.en, slot.max);
    return ar && en ? { ar, en } : null;
  };
  let applied = 0;
  const liquidOps = new Map<number, unknown[]>();
  const next = walk(pages, {
    tree: (node, id, prop) => {
      const text = textFor(id);
      if (!text) return node;
      applied++;
      const props = node.props as Props;
      const base = text[defaultLocale];
      const translated = text[other];
      return {
        ...node,
        props: { ...props, [prop]: base, translations: { ...props.translations, [other]: { ...props.translations?.[other], [prop]: translated } } },
      };
    },
    liquid: (pageIndex, section, setting, id) => {
      const text = textFor(id);
      if (!text) return;
      const values = { [setting.key]: text };
      const op = setting.blockId
        ? { op: "set_block_settings", sectionId: section.id, blockId: setting.blockId, values }
        : { op: "set_section_settings", sectionId: section.id, values };
      liquidOps.set(pageIndex, [...(liquidOps.get(pageIndex) ?? []), op]);
    },
  });
  const perCall = maxOpsFor(PAGE_TARGET);
  const out = next.map((page, pageIndex) => {
    const ops = liquidOps.get(pageIndex);
    if (!ops) return page;
    let content = page.content;
    for (let at = 0; at < ops.length; at += perCall) {
      const result = applySectionOps(content, ops.slice(at, at + perCall), {
        target: PAGE_TARGET,
        defaultLocale,
        allowCode: false,
        allowedOps: ["set_section_settings", "set_block_settings"],
      });
      content = result.content;
      applied += result.applied.length;
    }
    return { ...page, content };
  });
  return { pages: out as P[], applied };
}
