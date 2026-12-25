/**
 * Photos the seller asks for in the editor's AI chat (F-142): the model names
 * the exact places that need a photo and what to search for, code checks each
 * place against what the model was shown, and the host answers with real
 * photos to tap. The model never sees or writes a photo's address here.
 *
 * A category list draws the store's own categories, so its photos belong to
 * the categories: such a place names the category, never the section. Pure and
 * browser-safe (the editor turns a tapped photo into the matching op).
 */
import type { ComponentNode, SectionInstance, SiteLocale } from "../config/schema";
import { normalizeCodeNodeProps } from "../code/code-node";
import { normalizeListSource } from "../code/list-source";
import type { SettingDef } from "../code/section-schema";
import { getElementDefinition } from "../elements/registry";
import { findNode } from "../elements/tree";
import { normalizeKitText, stripArabicPrefix } from "./kit-text";
import { codeSectionNode, imageFieldOf, type SectionOp } from "./section-ops";
import { sectionDisplayName } from "./site-outline";

export const MAX_PHOTO_SLOTS = 6;
/** Categories named in a prompt at most. */
export const MAX_PHOTO_CATEGORIES = 12;
const MAX_QUERY = 60;

export type AgentPhotoSlot =
  /** An image element, or a section's root element for its background photo (`set_image`). */
  | { kind: "node"; sectionId: string; nodeId: string }
  | { kind: "setting"; sectionId: string; settingId: string }
  | { kind: "block"; sectionId: string; blockId: string; settingId: string }
  /** A category of the store: its photo shows wherever the category does. */
  | { kind: "category"; categoryId: string };

/** A place that needs a photo: what the seller reads, and the stock search ("" = upload only). */
export type AgentPhotoAsk = { slot: AgentPhotoSlot; label: string; query: string };

/** A category of the store, for the prompt and the card. */
export type AgentCategory = { id: string; name: string; nameAr: string | null };

/** The model's row (`editorAgentPhotoSchema`). */
export type AgentPhotoRow = { sectionId?: string | null; nodeId?: string | null; settingId?: string | null; blockId?: string | null; categoryId?: string | null; query?: string | null };

type Bag = Record<string, unknown>;
const isBag = (v: unknown): v is Bag => v != null && typeof v === "object" && !Array.isArray(v);

/** The logo and the tab icon come from the seller only, never from stock photos. */
const LOGO_RE = /logo|favicon/i;

/** The name the prompt gives a category: short, so the model copies it right and it costs little. */
export const categoryAlias = (index: number) => `c${index + 1}`;
export const categoryLabel = (c: AgentCategory, locale: SiteLocale) => (locale === "ar" ? c.nameAr || c.name : c.name || c.nameAr) ?? "";

/** A search in plain English words; "" when nothing usable is left. */
export function cleanPhotoQuery(value: unknown): string {
  if (typeof value !== "string") return "";
  const words = value.replace(/[^A-Za-z0-9\s'-]/g, " ").replace(/\s+/g, " ").trim();
  return /[A-Za-z]{2}/.test(words) ? words.slice(0, MAX_QUERY).trim() : "";
}

const settingLabel = (def: SettingDef, locale: SiteLocale): string => {
  const label = (def as { label?: unknown }).label;
  if (typeof label === "string") return label;
  const value = isBag(label) ? (label[locale] ?? label.ar ?? label.en) : "";
  return typeof value === "string" ? value : "";
};

function codeProps(section: SectionInstance) {
  const node = codeSectionNode(section.componentTree);
  return node ? normalizeCodeNodeProps(node.props).props : null;
}

/** Every place of a section that holds a photo, in order, with its label. */
export function sectionPhotoSlots(section: SectionInstance, uiLocale: SiteLocale): { slot: AgentPhotoSlot; label: string }[] {
  const name = sectionDisplayName(section, uiLocale);
  const props = codeProps(section);
  if (props) {
    const pickers = (defs: readonly SettingDef[]) => defs.filter((d) => d.type === "image_picker" && !!d.id && !LOGO_RE.test(d.id));
    const out: { slot: AgentPhotoSlot; label: string }[] = pickers(props.schema.settings).map((def) => ({
      slot: { kind: "setting", sectionId: section.id, settingId: def.id as string },
      label: [name, settingLabel(def, uiLocale)].filter(Boolean).join(" · "),
    }));
    const defs = new Map(props.schema.blocks.map((b) => [b.type, pickers(b.settings)]));
    props.blocks.forEach((block, i) => {
      for (const def of defs.get(block.type) ?? []) {
        if (block.id) out.push({ slot: { kind: "block", sectionId: section.id, blockId: block.id, settingId: def.id as string }, label: `${name} · ${settingLabel(def, uiLocale)} ${i + 1}` });
      }
    });
    return out;
  }
  const out: { slot: AgentPhotoSlot; label: string }[] = [];
  const walk = (nodes: readonly ComponentNode[]) => {
    for (const node of nodes) {
      if (isPhotoNode(node)) out.push({ slot: { kind: "node", sectionId: section.id, nodeId: node.id }, label: name });
      walk(node.children ?? []);
    }
  };
  walk(section.componentTree ?? []);
  return out.length > 1 ? out.map((s, i) => ({ ...s, label: `${name} · ${i + 1}` })) : out;
}

/** An element with a photo of its own (a bound one shows a record's photo). */
function isPhotoNode(node: ComponentNode): boolean {
  if (node.type === "code" || typeof node.props?.bind === "string") return false;
  if ([node.props?.field, node.props?.label].some((v) => typeof v === "string" && LOGO_RE.test(v))) return false;
  const def = getElementDefinition(node.type);
  return !!def && imageFieldOf(def) !== null;
}

const slotKey = (slot: AgentPhotoSlot) => JSON.stringify(slot);

/**
 * The model's photo rows as places the host can fill: each must be in a
 * section the model was shown (`sections`) and really hold a photo, or be one
 * of the categories it was given. Anything else, and repeats, are dropped.
 */
export function photoAsksOf(
  rows: readonly AgentPhotoRow[] | null | undefined,
  input: { sections: readonly SectionInstance[]; categories: readonly AgentCategory[]; uiLocale: SiteLocale },
): AgentPhotoAsk[] {
  const out: AgentPhotoAsk[] = [];
  const seen = new Set<string>();
  const byAlias = new Map(input.categories.flatMap((c, i) => [[categoryAlias(i), c] as const, [c.id, c] as const]));
  const slotsOf = new Map<string, { slot: AgentPhotoSlot; label: string }[]>();
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!isBag(row) || out.length === MAX_PHOTO_SLOTS) continue;
    const found = resolve(row as AgentPhotoRow);
    if (!found || seen.has(slotKey(found.slot))) continue;
    seen.add(slotKey(found.slot));
    out.push({ ...found, query: cleanPhotoQuery(row.query) });
  }
  return out;

  function resolve(row: AgentPhotoRow): { slot: AgentPhotoSlot; label: string } | null {
    if (row.categoryId) {
      const category = byAlias.get(row.categoryId);
      return category ? { slot: { kind: "category", categoryId: category.id }, label: categoryLabel(category, input.uiLocale) } : null;
    }
    const section = input.sections.find((s) => s.id === row.sectionId);
    if (!section) return null;
    if (!slotsOf.has(section.id)) slotsOf.set(section.id, sectionPhotoSlots(section, input.uiLocale));
    const known = slotsOf.get(section.id)!;
    // The small model often names a block in "nodeId", as in its ops.
    const blockId = row.blockId ?? (codeSectionNode(section.componentTree) ? row.nodeId : null);
    const exact = known.find(({ slot }) =>
      slot.kind === "node" ? slot.nodeId === row.nodeId : slot.kind === "block" ? slot.blockId === blockId && slot.settingId === row.settingId : slot.kind === "setting" && !row.blockId && slot.settingId === row.settingId,
    );
    if (exact) return exact;
    // The section's root element: its background photo.
    const root = section.componentTree?.[0];
    if (root && root.type === "section" && row.nodeId === root.id && !codeSectionNode(section.componentTree)) {
      return { slot: { kind: "node", sectionId: section.id, nodeId: root.id }, label: sectionDisplayName(section, input.uiLocale) };
    }
    return null;
  }
}

/** Which of the store's categories a section draws: chosen ones, else by its source. Null when it draws none. */
export type CategoryPick = { ids?: string[]; topOnly?: boolean; limit?: number };

export function sectionCategoryPick(section: SectionInstance): CategoryPick | null {
  const props = codeProps(section);
  if (props) {
    for (const def of props.schema.settings) {
      if (!def.id || (def.type !== "collection" && def.type !== "collection_list")) continue;
      const value = props.settings[def.id];
      if (def.type === "collection") {
        if (typeof value === "string" && value) return { ids: [value] };
        continue;
      }
      if (Array.isArray(value) && value.length) return { ids: value.filter((v): v is string => typeof v === "string") };
      const source = normalizeListSource("collection_list", value ?? (def as { default?: unknown }).default, MAX_PHOTO_CATEGORIES);
      if (source) return { limit: source.limit, ...(source.source === "top" && { topOnly: true }) };
      return {};
    }
    return null;
  }
  let pick: CategoryPick | null = null;
  const walk = (nodes: readonly ComponentNode[]) => {
    for (const node of nodes) {
      if (pick) return;
      if (node.type === "categoryList") {
        const { categoryIds, level, limit } = (node.props ?? {}) as Bag;
        const ids = Array.isArray(categoryIds) ? categoryIds.filter((v): v is string => typeof v === "string") : [];
        pick = ids.length ? { ids } : { ...(level === "top" && { topOnly: true }), ...(typeof limit === "number" && { limit }) };
      }
      walk(node.children ?? []);
    }
  };
  walk(section.componentTree ?? []);
  return pick;
}

/** The categories a section shows, of the store's own list (`parentId` null: a main category). */
export function pickedCategories<T extends { id: string; parentId: string | null }>(pick: CategoryPick, all: readonly T[]): T[] {
  if (pick.ids) return pick.ids.flatMap((id) => all.find((c) => c.id === id) ?? []).slice(0, MAX_PHOTO_CATEGORIES);
  return (pick.topOnly ? all.filter((c) => c.parentId === null) : all).slice(0, Math.min(pick.limit ?? MAX_PHOTO_CATEGORIES, MAX_PHOTO_CATEGORIES));
}

// ---------------------------------------------------------------------------
// What code can tell from the message
// ---------------------------------------------------------------------------

const PHOTO_WORD = /(?:^| )(?:و|ب|ل|ف)?(?:ال)?(?:صوره|صور|صورتها|صورته|صورهم|صورها)(?= |$)|\b(?:photos?|images?|pictures?|pics?)\b/;
const CHANGE_WORD = /(?:^| )(?:و)?(?:غير|غيرلي|غيري|تغير|تغيير|اغير|بدل|بدلي|بدللي|استبدل|تبديل|عدل|حط|حطلي|ضع|اختار|اقترح|عايز|عاوز|اريد|هات|هاتلي)(?= |$)|\b(?:change|replace|swap|update|switch|suggest|find|different|better|another|use|put|need|want)\b/;
/** A photo's size or shape, a logo, or a new section: other requests. */
const OTHER_REQUEST = /(?:^| )(?:ال)?(?:حجم|مقاس|شكل|لوجو|شعار|اضف|ضيف|قسم جديد)(?= |$)|\b(?:size|shape|ratio|logo|favicon|add|bigger|smaller|round|crop)\b/;
// Letters as `normalizeKitText` folds them (فئات reads فيات).
const CATEGORY_WORD = /(?:^| )(?:و|ب|ل|ف)?(?:ال|لل)?(?:اقسام|فيات|تصنيفات|كاتيجوري)(?= |$)|\b(?:categories|category|collections?)\b/;

const plain = (message: string) =>
  normalizeKitText(message)
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/** "غير صور الأقسام", "change the hero photo": the seller wants another photo somewhere. */
export function isPhotoRequest(message: string): boolean {
  const text = plain(message.slice(0, 2000));
  return PHOTO_WORD.test(text) && CHANGE_WORD.test(text) && !OTHER_REQUEST.test(text);
}

/**
 * The one section a photo request names, when code can tell: by its name, or
 * the only section that draws the store's categories ("صور الأقسام": the word
 * for categories, and in the editor also for sections). Else null.
 */
export function photoSectionOf(message: string, sections: readonly SectionInstance[], locales: readonly SiteLocale[] = ["ar", "en"]): string | null {
  if (!isPhotoRequest(message)) return null;
  const text = ` ${plain(message).split(" ").map(stripArabicPrefix).join(" ")} `;
  if (CATEGORY_WORD.test(plain(message))) {
    const lists = sections.filter((s) => sectionCategoryPick(s) !== null);
    if (lists.length === 1) return lists[0]!.id;
  }
  const named = sections.filter((section) =>
    locales.some((locale) => {
      const name = plain(sectionDisplayName(section, locale)).split(" ").map(stripArabicPrefix).join(" ");
      return name.length >= 3 && text.includes(` ${name} `);
    }),
  );
  return named.length === 1 ? named[0]!.id : null;
}

/**
 * The places of one targeted section, when the seller asked for photos and the
 * model named none: the categories it shows, else its own photos. The search
 * is a category's English name; a section's own photo has none here (the host
 * searches for what the store sells).
 */
export function fallbackPhotoAsks(message: string, input: { section: SectionInstance; categories: readonly AgentCategory[]; uiLocale: SiteLocale }): AgentPhotoAsk[] {
  if (!isPhotoRequest(message)) return [];
  const categories = input.categories.slice(0, MAX_PHOTO_SLOTS).map(
    (c): AgentPhotoAsk => ({ slot: { kind: "category", categoryId: c.id }, label: categoryLabel(c, input.uiLocale), query: cleanPhotoQuery(c.name) }),
  );
  if (categories.length) return categories;
  return sectionPhotoSlots(input.section, input.uiLocale)
    .slice(0, MAX_PHOTO_SLOTS)
    .map((s) => ({ ...s, query: "" }));
}

/** The op that puts a photo in a section's place; null for a category (the host saves it on the category). */
export function photoSlotOp(slot: AgentPhotoSlot, src: string, alt: string): SectionOp | null {
  switch (slot.kind) {
    case "node":
      // The old photo's description must not stay on the new one; stock descriptions are English.
      return { op: "set_image", sectionId: slot.sectionId, nodeId: slot.nodeId, src, alt: { ar: "", en: alt } };
    case "setting":
      return { op: "set_section_settings", sectionId: slot.sectionId, values: { [slot.settingId]: src } };
    case "block":
      return { op: "set_block_settings", sectionId: slot.sectionId, blockId: slot.blockId, values: { [slot.settingId]: src } };
    case "category":
      return null;
  }
}

/** Whether the place is still in these sections (the seller may have deleted it since). */
export function hasPhotoSlot(slot: AgentPhotoSlot, sections: readonly SectionInstance[]): boolean {
  if (slot.kind === "category") return true;
  const section = sections.find((s) => s.id === slot.sectionId);
  if (!section) return false;
  if (slot.kind === "node") return findNode(section.componentTree ?? [], slot.nodeId) !== null;
  return sectionPhotoSlots(section, "ar").some((s) => slotKey(s.slot) === slotKey(slot));
}
