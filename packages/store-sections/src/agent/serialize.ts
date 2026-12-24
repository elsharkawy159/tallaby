/**
 * The compact text the editor agent's model reads about the page (ROADMAP
 * F-83c): the targeted section and an outline of the page, each capped
 * (docs/ai.md rule 3). Pure. Never includes catalog or product data: bound
 * elements show their field, not the record.
 *
 * - A tree section: one line per element, indented by depth:
 *   `n-12 heading field=title text="…"|en="…" link=/x style: fontSize=4xl | mobile: fontSize=2xl`.
 * - A code section: the joined file and the current values (≤ 24 KB; a fix turn's unsaved file ≤ 24 KB too).
 */
import type { ComponentNode, SectionInstance, SiteLocale } from "../config/schema";
import { capUtf8, normalizeCodeNodeProps, utf8Length, type CodeNodeProps } from "../code/code-node";
import { joinSectionFile } from "../code/section-file";
import { hasValue, MAX_BLOCKS, type SettingDef } from "../code/section-schema";
import { getElementDefinition } from "../elements/registry";
import { normalizeStyle } from "../elements/style";
import { codeSectionNode, imageFieldOf, MAX_CODE_PROMPT_BYTES, sectionBackgroundImage, textPropsOf } from "./section-ops";

/** Photo srcs are shown whole (up to this), so set_image can name one exactly. */
const MAX_SRC_IN_PROMPT = 400;

export const MAX_TREE_PROMPT_BYTES = 12 * 1024;
export { MAX_CODE_PROMPT_BYTES };
export const MAX_OUTLINE_SECTIONS = 30;
const MAX_TEXT_IN_PROMPT = 160;
const MAX_VALUES_BYTES = 4 * 1024;

type Bag = Record<string, unknown>;
const isBag = (v: unknown): v is Bag => v != null && typeof v === "object" && !Array.isArray(v);

/** One line of text for the prompt: no newlines, capped, quotes kept readable. */
export function promptText(value: unknown, max = MAX_TEXT_IN_PROMPT): string {
  if (typeof value !== "string") return "";
  const flat = value.replace(/<[^>]{0,200}>/g, " ").replace(/\s+/g, " ").trim();
  return JSON.stringify(flat.length > max ? `${flat.slice(0, max)}…` : flat);
}

function styleText(style: unknown): string {
  const clean = normalizeStyle(style) as Bag;
  return Object.entries(clean)
    .map(([key, value]) => `${key}=${typeof value === "object" ? JSON.stringify(value) : String(value)}`)
    .join(" ");
}

function nodeLine(node: ComponentNode, depth: number, defaultLocale: SiteLocale): string {
  const parts = [`${"  ".repeat(depth)}- ${node.id} ${node.type}`];
  const props = node.props ?? {};
  if (typeof props.field === "string") parts.push(`field=${props.field}`);
  const label = typeof props.label === "string" && node.type !== "button" ? props.label : "";
  if (label) parts.push(`name=${promptText(label, 40)}`);
  if (typeof props.bind === "string") parts.push(`bound=${props.bind} (shows store data; can't edit its text)`);
  else if (node.type !== "code") {
    const def = getElementDefinition(node.type);
    const other: SiteLocale = defaultLocale === "ar" ? "en" : "ar";
    const translations = isBag(props.translations) ? (props.translations as Record<string, Bag>) : {};
    for (const prop of def ? textPropsOf(def).keys() : []) {
      const main = props[prop];
      const second = translations[other]?.[prop];
      if (typeof main !== "string" && typeof second !== "string") continue;
      parts.push(`${prop}: ${defaultLocale}=${promptText(main)} ${other}=${promptText(second)}`);
    }
    if (typeof props.href === "string" && def?.fields.some((f) => f.key === "href")) parts.push(`href=${promptText(props.href, 120)}`);
    const imageKey = def ? imageFieldOf(def) : null;
    const src = imageKey ? props[imageKey] : undefined;
    if (typeof src === "string" && src.trim()) parts.push(`src=${promptText(src, MAX_SRC_IN_PROMPT)}`);
  }
  const base = styleText(node.style);
  if (base) parts.push(`style: ${base}`);
  for (const [device, value] of Object.entries(node.breakpointStyles ?? {})) {
    const text = styleText(value);
    if (text) parts.push(`| ${device}: ${text}`);
  }
  if (node.customCss) parts.push(`customCss=${promptText(node.customCss, 200)}`);
  return parts.join(" ");
}

/** A tree section as indented element lines, at most `MAX_TREE_PROMPT_BYTES`. */
export function serializeTreeSection(section: SectionInstance, defaultLocale: SiteLocale): string {
  const lines: string[] = [`TREE SECTION ${section.id}`];
  if (section.customCss) lines.push(`section customCss=${promptText(section.customCss, 200)}`);
  const background = sectionBackgroundImage(section);
  if (background) lines.push(`section background photo src=${promptText(background, MAX_SRC_IN_PROMPT)}`);
  let bytes = utf8Length(lines.join("\n"));
  let left = 0;
  const walk = (nodes: readonly ComponentNode[], depth: number) => {
    for (const node of nodes) {
      const line = nodeLine(node, depth, defaultLocale);
      const size = utf8Length(line) + 1;
      if (bytes + size > MAX_TREE_PROMPT_BYTES - 80) {
        left += 1 + countAll(node.children);
        continue;
      }
      bytes += size;
      lines.push(line);
      walk(node.children, depth + 1);
    }
  };
  walk(section.componentTree ?? [], 0);
  if (left) lines.push(`… ${left} more elements not shown`);
  return lines.join("\n");
}

function countAll(nodes: readonly ComponentNode[]): number {
  return nodes.reduce((sum, n) => sum + 1 + countAll(n.children), 0);
}

/** The line above the seller's unsaved file (a fix turn on code that can't be saved yet). */
export const UNSAVED_FILE_LINE =
  "--- file: the seller's UNSAVED version. It has the problem the seller describes. Fix that problem with as small a change as possible and send the WHOLE fixed file in update_code_section; keep every setting id and block type ---";

/**
 * A code section: its joined file and current values, at most `MAX_CODE_PROMPT_BYTES`; `truncated` when the file didn't fit.
 * With `unsavedFile` (the seller's unsaved text of this section's file, for a fix), that text is shown instead of the
 * saved file, with `UNSAVED_FILE_LINE` above it, when it is at most `MAX_CODE_PROMPT_BYTES` (the host refuses a longer
 * one; here it is ignored and the saved file is shown), so a fix costs no more than a turn on the saved file.
 */
const MAX_VALUE_IN_PROMPT = 80;
const PICKED_BY_SELLER = new Set(["product", "product_list", "collection", "collection_list"]);

function valueText(def: SettingDef, value: unknown): string {
  if (value === undefined) return "(empty)";
  if (PICKED_BY_SELLER.has(def.type)) return "(picked by the seller)";
  if (isBag(value) && (typeof value.ar === "string" || typeof value.en === "string")) {
    return `ar=${promptText(value.ar, MAX_VALUE_IN_PROMPT)} en=${promptText(value.en, MAX_VALUE_IN_PROMPT)}`;
  }
  return capUtf8(JSON.stringify(value) ?? "", MAX_VALUE_IN_PROMPT * 2);
}

function kindText(def: SettingDef): string {
  if (def.type === "select" || def.type === "radio") return `${def.type}: ${def.options.map((o) => o.value).join("|")}`;
  if (def.type === "range") return `range ${def.min}..${def.max}${def.step ? ` step ${def.step}` : ""}${def.unit ? ` ${def.unit}` : ""}`;
  if (def.type === "number" && (def.min != null || def.max != null)) return `number ${def.min ?? ""}..${def.max ?? ""}`;
  return def.type;
}

/**
 * A code (Liquid) section's settings and blocks for the settings ops
 * (F-146e): one line per setting (`id | type and allowed values | current
 * value`), the block types with their setting ids and the block limit, then
 * one line per block. Picks show no ids. At most `MAX_VALUES_BYTES`.
 */
export function serializeLiquidSettings(props: Pick<CodeNodeProps, "schema" | "settings" | "blocks">): string {
  const { schema } = props;
  const lines: string[] = ["settings (id | type | current value):"];
  for (const def of schema.settings) if (hasValue(def)) lines.push(`- ${def.id} | ${kindText(def)} | ${valueText(def, props.settings[def.id])}`);
  if (schema.blocks.length) {
    const max = Math.min(schema.max_blocks ?? MAX_BLOCKS, MAX_BLOCKS);
    lines.push(`block types (at most ${max} blocks): ${schema.blocks.map((b) => `${b.type} (${b.settings.filter(hasValue).map((d) => `${d.id}: ${kindText(d)}`).join(", ")})`).join("; ")}`);
    lines.push(`blocks (id | type | values), ${props.blocks.length} now:`);
    const defs = new Map(schema.blocks.map((b) => [b.type, b.settings.filter(hasValue)]));
    for (const block of props.blocks) {
      const values = (defs.get(block.type) ?? []).map((d) => `${d.id}: ${valueText(d, block.settings[d.id])}`).join(" | ");
      lines.push(`- ${block.id} | ${block.type}${values ? ` | ${values}` : ""}`);
    }
  }
  const out: string[] = [];
  let bytes = 0;
  for (const line of lines) {
    const size = utf8Length(line) + 1;
    if (bytes + size > MAX_VALUES_BYTES - 40) {
      out.push(`… ${lines.length - out.length} more lines not shown`);
      break;
    }
    bytes += size;
    out.push(line);
  }
  return out.join("\n");
}

export function serializeCodeSection(section: SectionInstance, options: { unsavedFile?: string } = {}): { text: string; truncated: boolean } {
  const node = codeSectionNode(section.componentTree);
  if (!node) return { text: serializeTreeSection(section, "ar"), truncated: false };
  const props = normalizeCodeNodeProps(node.props).props;
  const unsaved = options.unsavedFile !== undefined && utf8Length(options.unsavedFile) <= MAX_CODE_PROMPT_BYTES ? options.unsavedFile : undefined;
  const values = serializeLiquidSettings(props);
  const head = `CODE SECTION ${section.id} (code element ${node.id}${props.name ? `, name ${promptText(props.name, 60)}` : ""})`;
  if (unsaved !== undefined) {
    return { text: [head, UNSAVED_FILE_LINE, unsaved, "--- current values (the seller's; keep their setting ids) ---", values].join("\n"), truncated: false };
  }
  const file = joinSectionFile({ source: props.source, css: props.css ?? "", schema: props.schema });
  const budget = MAX_CODE_PROMPT_BYTES - utf8Length(head) - utf8Length(values) - 200;
  const truncated = utf8Length(file) > budget;
  const shown = truncated ? capUtf8(file, Math.max(budget, 0)) : file;
  const text = [
    head,
    "--- file ---",
    shown,
    ...(truncated ? ["--- the file is cut here: it is too long to show. Don't rewrite it; change only settings or blocks. ---"] : []),
    "--- current values (the seller's; keep their setting ids) ---",
    values,
  ].join("\n");
  return { text, truncated };
}

export function isCodeSection(section: SectionInstance): boolean {
  return codeSectionNode(section.componentTree) !== null;
}

/**
 * A page-scope turn's budget for the page's sections together (docs/ai.md
 * rule 3). The homepages of the 84 code templates serialise to 19–45 KB
 * (median 29 KB, measured 2026-11-27), so 32 KB shows a typical page whole;
 * at the cap it is about 10k input tokens, near $0.003 on the fast tier.
 */
export const MAX_PAGE_PROMPT_BYTES = 32 * 1024;

export type PageSectionsText = {
  /** The sections shown in full, in page order ("" when none fits). */
  text: string;
  /** Tree sections the model saw in full: element ops are allowed on these only. */
  editableIds: string[];
  /** Liquid (code) sections shown by their settings and blocks, never their file: only the settings ops are allowed on them. */
  settingsOnlyIds: string[];
  /** Sections left out (over the budget, or nothing to change in them): known by the outline only. */
  outlineOnlyIds: string[];
};

/** A Liquid section by its settings and blocks only (at most `MAX_VALUES_BYTES`); null when it has none to change. */
function serializeSectionSettings(section: SectionInstance): string | null {
  const node = codeSectionNode(section.componentTree);
  if (!node) return null;
  const { props } = normalizeCodeNodeProps(node.props);
  if (!props.schema.settings.some(hasValue) && !props.schema.blocks.length) return null;
  return `CODE SECTION ${section.id}${props.name ? ` (name ${promptText(props.name, 60)})` : ""}, settings only\n${serializeLiquidSettings(props)}`;
}

/**
 * The page's sections for a page-scope turn, in order, while they fit the
 * budget: a tree section by its elements, a Liquid section by its settings and
 * blocks (its file is large, and a page-wide change needs only the values). A
 * section that doesn't fit whole is left out (a later, smaller one may still
 * fit). Pure and deterministic.
 */
export function serializePageSections(sections: readonly SectionInstance[], defaultLocale: SiteLocale, budget = MAX_PAGE_PROMPT_BYTES): PageSectionsText {
  const parts: string[] = [];
  const editableIds: string[] = [];
  const settingsOnlyIds: string[] = [];
  const outlineOnlyIds: string[] = [];
  let bytes = 0;
  for (const section of sections) {
    const code = isCodeSection(section);
    const text = code ? serializeSectionSettings(section) : (section.componentTree ?? []).length ? serializeTreeSection(section, defaultLocale) : null;
    if (text === null) {
      outlineOnlyIds.push(section.id);
      continue;
    }
    const size = utf8Length(text) + 2;
    if (bytes + size > budget) {
      outlineOnlyIds.push(section.id);
      continue;
    }
    bytes += size;
    parts.push(text);
    (code ? settingsOnlyIds : editableIds).push(section.id);
  }
  return { text: parts.join("\n\n"), editableIds, settingsOnlyIds, outlineOnlyIds };
}

export type OutlineEntry = { id: string; name: string; kind: string };

/** At most `MAX_OUTLINE_SECTIONS` lines, centred on the targeted section when the page is longer. */
export function serializeOutline(outline: readonly OutlineEntry[], targetId?: string): string {
  let list = outline;
  let offset = 0;
  if (outline.length > MAX_OUTLINE_SECTIONS) {
    const at = Math.max(0, outline.findIndex((s) => s.id === targetId));
    offset = Math.min(Math.max(0, at - Math.floor(MAX_OUTLINE_SECTIONS / 2)), outline.length - MAX_OUTLINE_SECTIONS);
    list = outline.slice(offset, offset + MAX_OUTLINE_SECTIONS);
  }
  const lines = list.map((s, i) => `${offset + i}. ${s.id} | ${promptText(s.name, 60)} | ${promptText(s.kind, 20)}${s.id === targetId ? " ← targeted" : ""}`);
  if (offset > 0) lines.unshift(`(${offset} sections above not shown)`);
  const below = outline.length - offset - list.length;
  if (below > 0) lines.push(`(${below} sections below not shown)`);
  return lines.join("\n");
}
