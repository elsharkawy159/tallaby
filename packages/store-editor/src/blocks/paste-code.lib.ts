/**
 * Paste code (ROADMAP F-119e, code-blocks design §5): the pure parts of the
 * dialog and its entry points. No Liquid, HTML parsing or Tailwind here; the
 * host converts and cleans.
 */
import type { SectionInstance } from "@workspace/store-sections";
import type { CodeProps } from "@workspace/lib/store-sites/blocks";
import { IMPORT_MAX_BYTES, type ImportNote, type ImportNoteCode } from "@workspace/store-sections/code-import-types";
import type { CodeImportSection, CodeImportView } from "../adapter.types";

export type ConvertedPage = Extract<CodeImportView, { ok: true }>;

/** How much the place it goes to can still take. */
export type PasteLimits = {
  /** Sections that still fit on the page. */
  sections: number;
  /** UTF-8 bytes of code that still fit (`MAX_PAGE_CODE_BYTES`). */
  codeBytes: number;
};

const encoder = new TextEncoder();
const bytes = (value: unknown) => (typeof value === "string" ? encoder.encode(value).length : 0);

/** A file name the dialog reads. */
export const PASTE_FILE_TYPES = ".html,.htm,.txt";
export const isPasteFile = (name: string) => /\.(?:html?|txt)$/i.test(name);

export function isPasteTooLarge(html: string): boolean {
  return html.length > IMPORT_MAX_BYTES || bytes(html) > IMPORT_MAX_BYTES;
}

/**
 * Whether the text in the Code tab is a normal web page (from ChatGPT or
 * another site), not a section file: it is offered a conversion instead of a
 * list of problems. A section file has no page tags, `<style>` or `<script>`.
 */
export function looksLikeWebPage(text: string): boolean {
  return /<!doctype\s+html|<html[\s>]|<style[\s>]|<script[\s>]|cdn\.tailwindcss\.com|@tailwindcss\/browser/i.test(text);
}

/** A part the seller can add. */
export const canAddPart = (section: Pick<CodeImportSection, "issues">) => section.issues.length === 0;

/** The parts ticked at first: all that can be added, but the page's own header and footer (the store has its own). */
export function defaultTicks(sections: readonly CodeImportSection[]): Set<string> {
  return new Set(sections.filter((s) => s.kind === "section" && canAddPart(s)).map((s) => s.key));
}

/** The seller's ticks after the same page is converted again: kept by key, new parts as at first. */
export function keepTicks(ticks: ReadonlySet<string>, before: readonly CodeImportSection[], after: readonly CodeImportSection[]): Set<string> {
  const known = new Set(before.map((s) => s.key));
  const fresh = defaultTicks(after);
  return new Set(after.filter((s) => canAddPart(s) && (known.has(s.key) ? ticks.has(s.key) : fresh.has(s.key))).map((s) => s.key));
}

/** Code bytes these parts add to a page, as the validator counts them. */
export function partsBytes(parts: readonly Pick<CodeImportSection, "props">[]): number {
  return parts.reduce((sum, { props }) => sum + bytes(props.source) + bytes(props.css), 0);
}

// ---------------------------------------------------------------------------
// Store parts (UI Blocks)
// ---------------------------------------------------------------------------

export type PastePart = "header" | "footer" | "card";

/**
 * The product card of a converted product grid: the one card the converter
 * loops over, with its fields already the product's own. Null when the section
 * has no grid, or its card reads something only the section has.
 */
export function cardFromGrid(props: Record<string, unknown>): CodeProps | null {
  const source = typeof props.source === "string" ? props.source : "";
  const card = /\{% for product in section\.settings\.[a-z0-9_]+ %\}\n([\s\S]*?)\n\{% endfor %\}/.exec(source)?.[1]?.trim();
  if (!card || /\b(?:section|block)\./.test(card)) return null;
  return { apiVersion: 1, source: card, css: props.css ?? "", schema: { name: { ar: "بطاقة المنتج", en: "Product card" }, settings: [] }, settings: {}, blocks: [] };
}

/** The parts of a pasted page that can become the store's `part`. A page that is one piece is that piece, whatever its tag. */
export function partCandidates(sections: readonly CodeImportSection[], part: PastePart): CodeImportSection[] {
  if (part === "card") return sections.filter((s) => canAddPart(s) && cardFromGrid(s.props));
  const own = sections.filter((s) => s.kind === part);
  return own.length ? own : sections.length === 1 ? [...sections] : [];
}

/** A converted page with only what can become `part`; what the page lost elsewhere isn't about it. */
export const partPage = (page: ConvertedPage, part: PastePart): ConvertedPage => ({
  ...page,
  sections: partCandidates(page.sections, part),
  notes: page.notes.filter((note) => NOTE_GROUP[note.code] === "look"),
});

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

const hasNote = (section: CodeImportSection, code: ImportNoteCode) => section.notes.some((n) => n.code === code);

/** Which product choices the page has: product cards (a grid), buy buttons. */
export function productChoices(sections: readonly CodeImportSection[]): { grid: boolean; buy: boolean } {
  return {
    grid: sections.some((s) => s.uses.storeProducts || hasNote(s, "product_cards_found")),
    buy: sections.some((s) => s.uses.buyProduct || hasNote(s, "buy_buttons_need_product")),
  };
}

// ---------------------------------------------------------------------------
// Notes
// ---------------------------------------------------------------------------

export const NOTE_GROUPS = ["fix", "look", "done"] as const;
export type NoteGroup = (typeof NOTE_GROUPS)[number];

/** `fix`: the seller should do something. `look`: it may look different. `done`: handled, nothing to do. */
export const NOTE_GROUP: Record<ImportNoteCode, NoteGroup> = {
  buttons_need_link: "fix",
  buy_buttons_need_product: "fix",
  images_missing: "fix",
  form_removed: "fix",
  script_content_missing: "fix",
  embeds_removed: "fix",
  videos_removed: "fix",
  popups_removed: "fix",
  fields_removed: "fix",
  product_cards_found: "fix",
  stylesheets_not_loaded: "look",
  css_invalid: "look",
  css_removed: "look",
  fonts_removed: "look",
  icons_removed: "look",
  svg_simplified: "look",
  tailwind_config_ignored: "look",
  tailwind_plugins_ignored: "look",
  store_products_used: "done",
  menu_converted: "done",
  faq_converted: "done",
  slider_converted: "done",
  animations_shown: "done",
  hidden_content_shown: "done",
  scripts_removed: "done",
  fields_limited: "done",
};

export type NoteLine = {
  code: ImportNoteCode;
  /** Summed over the sections. */
  count: number;
  names: string;
  /** The sections it is about; empty for the whole page. */
  sections: string[];
};

/**
 * The notes of the page and of the ticked parts, one line per code, by group.
 * `choices`: product choices the dialog already shows as controls, so their
 * notes aren't repeated.
 */
export function groupNotes(page: ConvertedPage, ticks: ReadonlySet<string>, choices: { grid: boolean; buy: boolean }): Record<NoteGroup, NoteLine[]> {
  const lines = new Map<ImportNoteCode, NoteLine>();
  const add = (note: ImportNote, section?: string) => {
    if (!(note.code in NOTE_GROUP)) return;
    if (choices.grid && note.code === "product_cards_found") return;
    if (choices.buy && note.code === "buy_buttons_need_product") return;
    const line = lines.get(note.code) ?? { code: note.code, count: 0, names: "", sections: [] };
    const count = Number(note.params?.count ?? 1);
    line.count += Number.isFinite(count) ? count : 1;
    if (typeof note.params?.names === "string") line.names = [...new Set([...line.names.split(", "), ...note.params.names.split(/,\s*/)])].filter(Boolean).join(", ");
    if (section && !line.sections.includes(section)) line.sections.push(section);
    lines.set(note.code, line);
  };
  for (const note of page.notes) add(note);
  for (const section of page.sections) if (ticks.has(section.key)) for (const note of section.notes) add(note, section.name);
  const groups: Record<NoteGroup, NoteLine[]> = { fix: [], look: [], done: [] };
  // In the order of NOTE_GROUP: the most useful first.
  for (const code of Object.keys(NOTE_GROUP) as ImportNoteCode[]) {
    const line = lines.get(code);
    if (line) groups[NOTE_GROUP[code]].push(line);
  }
  return groups;
}

// ---------------------------------------------------------------------------
// Prompt and page address
// ---------------------------------------------------------------------------

/** `[store]` and `[page]` in the prompt's text filled in. (Not ICU: the prompt holds HTML tags.) */
export function fillPrompt(template: string, values: Record<string, string>): string {
  return template.replace(/\[([a-z]+)\]/g, (match, key: string) => (Object.hasOwn(values, key) ? values[key]! : match));
}

/** A free address for a page named `name`; names without Latin letters get `page`. */
export function pageSlugFor(name: string, taken: readonly string[]): string {
  const base =
    name
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40)
      .replace(/-+$/, "") || "page";
  const used = new Set(taken);
  let slug = base;
  for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

// ---------------------------------------------------------------------------
// My Blocks
// ---------------------------------------------------------------------------

type Node = NonNullable<SectionInstance["componentTree"]>[number];

/** A name to start from when a section is saved: its code's name, its root's own name, else its first heading. */
export function suggestBlockName(instance: SectionInstance, locale: string): string {
  const all: Node[] = [];
  const visit = (nodes: readonly Node[] | undefined) => {
    for (const node of nodes ?? []) {
      all.push(node);
      visit(node.children);
    }
  };
  visit(instance.componentTree);
  const text = (value: unknown) => (typeof value === "string" ? value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() : "");
  const code = all.find((n) => n.type === "code" && text(n.props.name));
  const heading = all.find((n) => n.type === "heading" && text(n.props.text));
  const translated = (heading?.props.translations as Record<string, Record<string, unknown>> | undefined)?.[locale]?.text;
  return (text(code?.props.name) || text(instance.componentTree?.[0]?.props.label) || text(translated) || text(heading?.props.text)).slice(0, 80);
}
