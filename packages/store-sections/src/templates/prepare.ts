/**
 * Fitting a code template to one store before it is merged into the drafts
 * (P4-05 apply). Pure:
 *
 * - `storeForm` nodes with a `formTemplate` (`newsletter`, `contact`…) get the
 *   id of the store's form of that kind, which the caller found or created.
 * - Text with role `storeName` becomes the store's name, `storeInitial` its
 *   first letter (a logo mark), `storeWelcome` "Welcome to <name>", and `copyright` its copyright line, in both
 *   languages.
 * - With `demoStoreName` (a Liquid theme's, `themeDemoStoreName`), that demo
 *   shop's name, as a whole word, becomes the store's in the text settings of
 *   Liquid sections (a pack's copy may name its demo shop). Trees keep theirs.
 * - For an English-default store, English moves into `props` and Arabic into
 *   `translations.ar` (templates are written Arabic-first).
 *
 * No React here.
 */
import type { ComponentNode, SectionInstance, SiteConfig, SiteLocale } from "../config/schema";
import type { Localized } from "../core/types";

type NodeProps = Record<string, unknown> & { translations?: Partial<Record<SiteLocale, Record<string, unknown>>> };

function walk(nodes: readonly ComponentNode[] | undefined, visit: (node: ComponentNode) => void) {
  for (const node of nodes ?? []) {
    visit(node);
    walk(node.children, visit);
  }
}

function sectionsOf(config: SiteConfig): SectionInstance[] {
  return [config.header, config.footer, ...config.pages.flatMap((page) => page.content.sections)].filter((s): s is SectionInstance => s !== null);
}

/** A ready-made form kind (`newsletter`, `contact`), never a form id: ids hold digits. */
const FORM_KIND = /^[a-z][a-z_-]*$/;

/**
 * The `form` settings of a code section (Liquid) that hold a ready-made form kind, as
 * `[setting id, kind]`. A Liquid theme sets the kind and the store gets its own form id
 * in `prepareTemplateForStore`.
 */
function codeFormKinds(node: ComponentNode): [string, string][] {
  if (node.type !== "code") return [];
  const props = node.props as { schema?: { settings?: unknown }; settings?: Record<string, unknown> };
  const defs = Array.isArray(props.schema?.settings) ? (props.schema.settings as { id?: unknown; type?: unknown }[]) : [];
  const out: [string, string][] = [];
  for (const def of defs) {
    const value = def.type === "form" && typeof def.id === "string" ? props.settings?.[def.id] : undefined;
    if (typeof def.id === "string" && typeof value === "string" && FORM_KIND.test(value)) out.push([def.id, value]);
  }
  return out;
}

/** The ready-made forms a template needs (`storeForm` nodes with a `formTemplate`, and code `form` settings that name one), in first-seen order. */
export function templateFormNeeds(config: SiteConfig): string[] {
  const out = new Set<string>();
  for (const section of sectionsOf(config)) {
    walk(section.componentTree, (node) => {
      const kind = node.type === "storeForm" ? node.props?.formTemplate : undefined;
      if (typeof kind === "string" && kind) out.add(kind);
      for (const [, codeKind] of codeFormKinds(node)) out.add(codeKind);
    });
  }
  return [...out];
}

export type TemplateStoreDetails = {
  defaultLocale: SiteLocale;
  /** The store's display name; left as the template's demo name when empty. */
  storeName?: string | null;
  /** A Liquid theme's demo shop name (`themeDemoStoreName`): swapped for `storeName` in its text settings. */
  demoStoreName?: Localized | null;
  /** Ready-made form kind → this store's form id. */
  formIds?: Readonly<Record<string, string>>;
  /** Copyright year (defaults to the current year). */
  year?: number;
};

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const arDigits = (value: string) => value.replace(/\d/g, (d) => AR_DIGITS[Number(d)]!);

const TEXT_SETTINGS = new Set(["text", "textarea", "inline_richtext", "richtext"]);
const escapeRe = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A whole-word `word` (no letter, mark or digit on either side), as the demo shop name swap matches it. */
const wordRe = (word: string) => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${escapeRe(word)}(?![\\p{L}\\p{M}\\p{N}])`, "gu");

/** True when `text` holds `word` as the swap would match it (the pack test, `editions/shop-name.test.ts`). */
export function namesWord(text: string, word: string): boolean {
  const trimmed = word.trim();
  return trimmed !== "" && wordRe(trimmed).test(text);
}

/** Replaces a whole-word `demo` name with `name`. */
function swapWord(text: string, demo: string, name: string): string {
  const word = demo.trim();
  return word ? text.replace(wordRe(word), () => name) : text;
}

function swapValue(value: unknown, demo: Localized, name: string): unknown {
  if (typeof value === "string") return swapWord(swapWord(value, demo.ar, name), demo.en, name);
  if (value && typeof value === "object" && typeof (value as Localized).ar === "string" && typeof (value as Localized).en === "string") {
    const text = value as Localized;
    return { ...text, ar: swapWord(text.ar, demo.ar, name), en: swapWord(text.en, demo.en, name) };
  }
  return value;
}

type SchemaDef = { id?: unknown; type?: unknown };
const textIds = (defs: unknown): string[] =>
  (Array.isArray(defs) ? (defs as SchemaDef[]) : []).filter((def) => typeof def.id === "string" && TEXT_SETTINGS.has(def.type as string)).map((def) => def.id as string);

function swapSettings(settings: unknown, ids: readonly string[], demo: Localized, name: string): Record<string, unknown> | undefined {
  if (!settings || typeof settings !== "object") return undefined;
  const next = { ...(settings as Record<string, unknown>) };
  for (const id of ids) if (id in next) next[id] = swapValue(next[id], demo, name);
  return next;
}

/** A code node's text settings (and its blocks') with the demo shop's name swapped for the store's. */
function swapDemoName(props: NodeProps, demo: Localized, name: string): NodeProps {
  const schema = props.schema as { settings?: unknown; blocks?: { type?: unknown; settings?: unknown }[] } | undefined;
  const settings = swapSettings(props.settings, textIds(schema?.settings), demo, name);
  const blockIds = new Map((Array.isArray(schema?.blocks) ? schema.blocks : []).map((block) => [block.type, textIds(block.settings)]));
  const blocks = Array.isArray(props.blocks)
    ? (props.blocks as { type?: unknown; settings?: unknown }[]).map((block) => {
        const swapped = swapSettings(block.settings, blockIds.get(block.type) ?? [], demo, name);
        return swapped ? { ...block, settings: swapped } : block;
      })
    : undefined;
  return { ...props, ...(settings && { settings }), ...(blocks && { blocks }) };
}

function fitNode(node: ComponentNode, store: TemplateStoreDetails): ComponentNode {
  let props = { ...(node.props as NodeProps) };
  const name = store.storeName?.trim().slice(0, 80);
  const year = String(store.year ?? new Date().getFullYear());

  if (node.type === "storeForm" && typeof props.formTemplate === "string") {
    const { formTemplate, ...rest } = props;
    const formId = store.formIds?.[formTemplate as string];
    props = formId ? { ...rest, formId } : { ...rest, formTemplate };
  }
  const kinds = codeFormKinds(node);
  if (kinds.length) {
    const settings = { ...(props.settings as Record<string, unknown>) };
    for (const [id, kind] of kinds) if (store.formIds?.[kind]) settings[id] = store.formIds[kind];
    props = { ...props, settings };
  }
  if (name && store.demoStoreName && node.type === "code") props = swapDemoName(props, store.demoStoreName, name);
  if (name && props.role === "storeName") {
    props = { ...props, text: name, translations: { ...props.translations, en: { ...props.translations?.en, text: name } } };
  }
  if (name && props.role === "storeInitial") {
    const initial = Array.from(name)[0]!.toUpperCase();
    props = { ...props, text: initial, translations: { ...props.translations, en: { ...props.translations?.en, text: initial } } };
  }
  if (name && props.role === "storeWelcome") {
    props = { ...props, text: `أهلًا بك في ${name}`, translations: { ...props.translations, en: { ...props.translations?.en, text: `Welcome to ${name}` } } };
  }
  if (name && props.role === "copyright") {
    props = {
      ...props,
      text: `© ${arDigits(year)} ${name}. كل الحقوق محفوظة.`,
      translations: { ...props.translations, en: { ...props.translations?.en, text: `© ${year} ${name}. All rights reserved.` } },
    };
  }
  if (store.defaultLocale === "en") {
    const { translations, ...rest } = props;
    const { en, ...others } = translations ?? {};
    if (en && Object.keys(en).length) {
      const ar = Object.fromEntries(Object.keys(en).map((key) => [key, rest[key]]));
      props = { ...rest, ...en, translations: { ...others, ar } };
    }
  }
  return { ...node, props, children: node.children.map((child) => fitNode(child, store)) };
}

function fitSection(section: SectionInstance, store: TemplateStoreDetails): SectionInstance {
  return section.componentTree ? { ...section, componentTree: section.componentTree.map((node) => fitNode(node, store)) } : section;
}

/** The template as this store gets it: forms bound, its name filled in, its default language first. */
export function prepareTemplateForStore(config: SiteConfig, store: TemplateStoreDetails): SiteConfig {
  return {
    ...config,
    header: config.header && fitSection(config.header, store),
    footer: config.footer && fitSection(config.footer, store),
    settings: { ...config.settings, defaultLocale: store.defaultLocale },
    pages: config.pages.map((page) => ({ ...page, content: { ...page.content, sections: page.content.sections.map((s) => fitSection(s, store)) } })),
  };
}
