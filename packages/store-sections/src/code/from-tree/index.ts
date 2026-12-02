/**
 * Drag & Drop section → code section (ROADMAP F-121, "Convert to code"). Writes
 * the section's element tree as one readable Liquid file that looks the same:
 * semantic HTML with named classes, a stylesheet and a field for every text,
 * link and image, holding the section's own values in both languages.
 *
 * - The look comes from two places, as in `elements/render.tsx`: what each
 *   element type always has (`BASE` in `still.ts`, that file's utility classes
 *   written as CSS) and the node's own styles (`collectPageCss`, not a copy of it).
 *   `from-tree.test.ts` compares both outputs; change `BASE` with the renderer.
 * - Exact or refused: an element type, or a role the host draws, that static
 *   HTML can't do the same (carousel, video, countdown, search, product
 *   lists…) gives `unsupported` with its names. Nothing is silently lost.
 * - Section-level settings (colours, width, padding, animation) stay on the
 *   section itself, so `style` is not read here.
 *
 * - Not kept, and said in the dialog: word-by-word text reveals (the text fades
 *   up whole), the section's scroll effect and motion v2's hover details.
 *
 * One file per area, each a table of handlers by element type: `still.ts`,
 * `lists.ts` (store products, categories, posts), `parts.ts` (header, footer,
 * contact, search, accordions) and `interactive.ts` (sliders, video, forms).
 *
 * Pure: no I/O, no AI, safe in the browser.
 */
import type { ComponentNode, SectionInstance } from "../../config/schema";
import { revealAttrs } from "../../elements/render";
import { contactHref, contactText } from "../../elements/store-contact";
import { collectPageCss } from "../../elements/style";
import type { CodeNodeProps } from "../code-node";
import { LIQUID_API_VERSION } from "../liquid-objects";
import { MAX_SECTION_SETTINGS, parseSectionSchema } from "../section-schema";
import { declOf, overrides, parseCss } from "./css";
import { INTERACTIVE } from "./interactive";
import { LISTS } from "./lists";
import { PARTS } from "./parts";
import { STILL } from "./still";
import { HELPER_PARTS, NO_CONTACT, slug, str, textOf, type ConvertBlocker, type Decls, type DrawContext, type Handlers, type Locale, type Text } from "./types";

export type { ConvertBlocker } from "./types";
export type TreeToCodeResult = { ok: true; props: CodeNodeProps } | { ok: false; blockers: ConvertBlocker[] };

const HANDLERS: Handlers = { ...STILL, ...LISTS, ...PARTS, ...INTERACTIVE };
const WITH_DEFAULT = new Set(["text", "textarea", "url", "number", "range", "checkbox", "select"]);

/** Why an element can't be written as static HTML; any other unknown type is `element`. */
const BLOCKED_TYPES: Record<string, ConvertBlocker> = {
  carousel: "carousel", slide: "carousel", video: "video", videoPlaylist: "video", videoItem: "video", countdown: "countdown",
  productList: "products", categoryList: "products", postList: "products", addToCart: "products", wishlistButton: "products", hotspot: "products",
  marquee: "motion", beforeAfter: "motion", storeForm: "form",
};

/** Field names of the content roles the library designs use. */
const ROLE_LABELS: Record<string, Text> = {
  title: { ar: "العنوان", en: "Title" },
  subtitle: { ar: "النص", en: "Text" },
  eyebrow: { ar: "السطر الصغير", en: "Small line" },
  cta: { ar: "الزر", en: "Button" },
  cta2: { ar: "الزر الثاني", en: "Second button" },
  cta3: { ar: "الزر الثالث", en: "Third button" },
  image: { ar: "الصورة", en: "Image" },
};
const TYPE_LABELS: Record<string, Text> = {
  heading: { ar: "عنوان", en: "Heading" },
  image: { ar: "صورة", en: "Image" },
  button: { ar: "زر", en: "Button" },
  badge: { ar: "شارة", en: "Badge" },
  linkBlock: { ar: "رابط", en: "Link" },
  textLink: { ar: "رابط", en: "Link" },
};
const TEXT_LABEL: Text = { ar: "نص", en: "Text" };

const englishLabel = (node: ComponentNode) => {
  const translations = node.props.translations as Record<string, Record<string, unknown>> | undefined;
  return slug(str(translations?.en?.label)) || slug(str(node.props.label));
};

/** Why this section can't be converted; empty when it can. */
export function convertBlockers(section: Pick<SectionInstance, "componentTree" | "customCss">): ConvertBlocker[] {
  const found = new Set<ConvertBlocker>();
  const roots = section.componentTree ?? [];
  // A section's own CSS names the elements it would lose.
  if (roots.length !== 1 || roots[0]!.type !== "section" || section.customCss) return ["element"];
  const visit = (node: ComponentNode, depth: number) => {
    const { props, type } = node;
    const handler = HANDLERS[type];
    const blocker = handler ? handler.blocker?.(node) : (BLOCKED_TYPES[type] ?? "element");
    if (blocker) found.add(blocker);
    if (depth > 0 && type === "section") found.add("element");
    if (props.bind) found.add("products");
    // Rows the host fills with the store's own links, payment methods or contact details.
    if (props.role === "social" || props.role === "payments") found.add("storeData");
    if (contactText(str(props.text), NO_CONTACT) !== undefined || contactHref(str(props.href), NO_CONTACT) !== undefined) found.add("storeData");
    if (props.collapse || props.split || props.group || node.customCss) found.add("element");
    // Counts up, or pins and moves with the scroll.
    if (props.countUp === true) found.add("motion");
    // A search box is drawn from a link to the shop page that holds one search icon.
    if (type === "linkBlock" && /^\/products\/?$/.test(str(props.href)) && holdsSearchIcon(node)) found.add("search");
    for (const child of node.children) visit(child, depth + 1);
  };
  visit(roots[0]!, 0);
  return [...found];
}

const holdsSearchIcon = (node: ComponentNode): boolean => (node.type === "icon" && node.props.name === "search") || node.children.some(holdsSearchIcon);

export function treeToCode(section: Pick<SectionInstance, "componentTree" | "style" | "customCss">, options: { defaultLocale: Locale; name?: string; first?: boolean }): TreeToCodeResult {
  const blockers = convertBlockers(section);
  if (blockers.length) return { ok: false, blockers };
  const root = section.componentTree![0]!;
  const block = englishLabel(root) || "section";

  // ---- Fields -----------------------------------------------------------------
  const defs: Record<string, unknown>[] = [];
  const settings: Record<string, unknown> = {};
  const taken = new Set<string>();
  const unique = (wanted: string, join: string, used: Set<string>) => {
    let id = wanted;
    for (let n = 2; used.has(id); n++) id = `${wanted}${join}${n}`;
    used.add(id);
    return id;
  };
  const typeCount = new Map<string, number>();
  /** The field name and label of a node's content: its role, else its type with a number. */
  const fieldBase = (node: ComponentNode): { id: string; label: Text } => {
    const role = str(node.props.role);
    const known = ROLE_LABELS[role];
    const wanted = (role && slug(role).replace(/-/g, "_")) || (node.type === "linkBlock" || node.type === "textLink" ? "link" : node.type.toLowerCase());
    const named = /^[a-z]/.test(wanted) ? wanted : `field_${wanted}`;
    const count = (typeCount.get(named) ?? 0) + 1;
    typeCount.set(named, count);
    const label = known ?? TYPE_LABELS[node.type] ?? TEXT_LABEL;
    return {
      id: count === 1 ? named : `${named}_${count}`,
      label: count === 1 ? label : { ar: `${label.ar} ${count}`, en: `${label.en} ${count}` },
    };
  };
  const addField: DrawContext["addField"] = (id, def, value) => {
    const name = unique(id, "_", taken);
    // A picked photo, product or category has no default: its value is only in the settings.
    defs.push({ ...def, id: name, ...(WITH_DEFAULT.has(def.type) && { default: value }) });
    settings[name] = value;
    return `section.settings.${name}`;
  };

  // ---- Markup -----------------------------------------------------------------
  const classes = new Map<string, string>();
  // The converter's own helper classes: no element may take their names.
  const usedClasses = new Set<string>([block, ...HELPER_PARTS.map((part) => `${block}__${part}`)]);
  const baseOf = new Map<string, { css: Decls; phone: Decls; hover: Decls }>();
  const helpers = new Map<string, Decls>();
  const helper = (part: string, css: Decls, state = "") => {
    if (!HELPER_PARTS.includes(part)) throw new Error(`Reserve "${part}" in HELPER_PARTS.`);
    helpers.set(`${block}__${part}${state}`, css);
    return `${block}__${part}`;
  };

  const classFor = (node: ComponentNode): string => {
    const role = slug(str(node.props.role));
    const part = node === root ? "" : role || englishLabel(node) || slug(node.type.replace(/[A-Z]/g, (c) => `-${c}`));
    const name = part ? unique(`${block}__${part}`, "-", usedClasses) : block;
    classes.set(node.id, name);
    const { base } = HANDLERS[node.type]!;
    const own = typeof base === "function" ? base(node) : base;
    baseOf.set(name, { css: own.css, phone: own.phone ?? {}, hover: own.hover ?? {} });
    return name;
  };

  // The first section never hides behind a reveal, and its photos must not wait (as `render/render.tsx`).
  const first = options.first === true || holdsMainHeading(root);
  const preset = section.style && typeof section.style === "object" ? (section.style as { shell?: { animation?: string } }).shell?.animation : undefined;
  type Reveal = Parameters<typeof revealAttrs>[2];
  const draw = (node: ComponentNode, depth: number, reveal: Reveal): string => {
    const pad = "  ".repeat(depth);
    const name = classFor(node);
    const moved = revealAttrs(node, first ? "none" : preset, reveal);
    const motion = Object.entries(moved.attrs).map(([key, value]) => ` ${key}="${value}"`).join("");
    const attrs = `class="${name}"${motion}`;
    const kids = (at: number) => node.children.map((child, index) => draw(child, at, moved.children === "items" ? index : moved.children)).filter(Boolean).join("\n");
    const box = (tag: string) => (node.children.length ? `${pad}<${tag} ${attrs}>\n${kids(depth + 1)}\n${pad}</${tag}>` : `${pad}<${tag} ${attrs}></${tag}>`);
    return HANDLERS[node.type]!.draw(node, { options, block, name, attrs, motion, pad, depth, first, kids, box, fieldBase: () => fieldBase(node), addField, helper });
  };
  const source = draw(root, 0, "auto");
  if (defs.length > MAX_SECTION_SETTINGS) return { ok: false, blockers: ["tooBig"] };

  // ---- Stylesheet -------------------------------------------------------------
  // A valid id of our own: the selectors are rewritten to classes, so it never shows.
  const drawn = parseCss(collectPageCss([{ id: "s", sectionId: "custom-section", version: 1, props: {}, componentTree: section.componentTree }]));
  const toClass = (selector: string): string | null => {
    const match = /\[data-node-id="([^"]+)"\](?:>\*)?(.*)$/.exec(selector);
    const name = match && classes.get(match[1]!);
    // A node that isn't drawn (a button with no link) has a class but no base rule use; its CSS is harmless and left out.
    return name && source.includes(name) ? `.${name}${match[2]}` : null;
  };
  const own = new Map<string, Decls>();
  for (const rule of drawn.filter((b) => b.media === null).flatMap((b) => b.rules)) {
    const selector = rule.selectors.length === 1 ? toClass(rule.selectors[0]!) : null;
    if (!selector) continue;
    // Declarations stay in order: the same property twice is a fallback (100vh, then 100svh).
    const decls = own.get(selector) ?? {};
    for (const [prop, value] of rule.decls.map(declOf)) decls[prop in decls && prop === "max-height" ? `${prop} ` : prop] = value;
    own.set(selector, decls);
  }

  const lines: string[] = [];
  const write = (selector: string, decls: Decls, indent = "") => {
    const entries = Object.entries(decls);
    if (entries.length) lines.push(`${indent}${selector} {\n${entries.map(([prop, value]) => `${indent}  ${prop.trim()}: ${value};`).join("\n")}\n${indent}}`);
  };
  const phone: [string, Decls][] = [];
  for (const name of classes.values()) {
    if (!source.includes(name)) continue;
    const base = baseOf.get(name)!;
    const mine = own.get(`.${name}`) ?? {};
    const merged: Decls = Object.fromEntries(Object.entries(base.css).filter(([prop]) => !overrides(Object.keys(mine), prop)));
    write(`.${name}`, { ...merged, ...mine });
    const keep = (decls: Decls) => Object.fromEntries(Object.entries(decls).filter(([prop]) => !overrides(Object.keys(mine), prop)));
    write(`.${name}:hover`, { ...keep(base.hover), ...own.get(`.${name}:hover`) });
    for (const [selector, decls] of own) if (selector.startsWith(`.${name}:`) && selector !== `.${name}:hover`) write(selector, decls);
    const small = keep(base.phone);
    if (Object.keys(small).length) phone.push([`.${name}`, small]);
  }
  for (const [name, css] of helpers) write(`.${name}`, css);
  const writeMedia = (media: string, rules: [string, Decls][]) => {
    if (!rules.length) return;
    lines.push(`${media} {`);
    for (const [selector, decls] of rules) write(selector, decls, "  ");
    lines.push("}");
  };
  writeMedia("@media (max-width: 767px)", phone);
  for (const { media, rules } of drawn) {
    if (media === null) continue;
    writeMedia(
      media.replace(/:\s*/g, ": "),
      rules.flatMap((rule): [string, Decls][] => {
        const selectors = rule.selectors.map(toClass).filter((s): s is string => s !== null);
        return selectors.length ? [[selectors.join(", "), Object.fromEntries(rule.decls.map(declOf))]] : [];
      }),
    );
  }

  const rootLabel = textOf(root, "label", options.defaultLocale);
  const schema = parseSectionSchema({ name: rootLabel.ar ? rootLabel : { ar: "قسم", en: "Section" }, settings: defs });
  if (schema.issues.length) return { ok: false, blockers: ["element"] };
  return {
    ok: true,
    props: {
      apiVersion: LIQUID_API_VERSION,
      ...(options.name && { name: options.name }),
      source,
      css: lines.join("\n"),
      schema: schema.schema,
      settings,
      blocks: [],
    },
  };
}

/** A section with the page's h1 is its first screen. */
const holdsMainHeading = (node: ComponentNode): boolean => (node.type === "heading" && node.props.level === "h1") || node.children.some(holdsMainHeading);
