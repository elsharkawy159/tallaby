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
 * - Exact or refused: what HTML, our runtimes' marks (`code-actions.ts`) and
 *   store elements (`store-elements.ts`) can't do the same gives a blocker.
 *   Nothing is silently lost.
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
import { MAX_CODE_SOURCES, isDataList } from "../../elements/data";
import { REVEAL_MAX_STEP } from "../../elements/motion";
import { collectPageCss } from "../../elements/style";
import { CODE_SLIDE_ATTR } from "../code-actions";
import type { CodeNodeProps } from "../code-node";
import { LIQUID_API_VERSION } from "../liquid-objects";
import { MAX_BLOCKS, MAX_BLOCK_TYPES, MAX_SECTION_SETTINGS, parseSectionSchema } from "../section-schema";
import { contactBlocked, contactNeeds, contactShown } from "./contact";
import { declOf, overrides, parseCss } from "./css";
import { INTERACTIVE, interactiveBlockers, slideMarks, stepMarks } from "./interactive";
import { BOUND_DRAW, LISTS, NEEDS_PRODUCT, boundBase, boundField, canBind } from "./lists";
import { PARTS, drawStoreRow, isStoreRow, storeRowBase } from "./parts";
import { MAX_LOOKS, likeRows } from "./rows";
import { STILL } from "./still";
import { HELPER_PARTS, slug, str, textOf, type BaseCss, type ConvertBlocker, type Decls, type DrawContext, type Handlers, type Locale, type Text } from "./types";

export type { ConvertBlocker } from "./types";
export { chromeToCode, type ChromeToCodeOptions } from "./chrome";
export type TreeToCodeResult = { ok: true; props: CodeNodeProps } | { ok: false; blockers: ConvertBlocker[] };

const HANDLERS: Handlers = { ...STILL, ...LISTS, ...PARTS, ...INTERACTIVE };
const WITH_DEFAULT = new Set(["text", "textarea", "url", "video_url", "datetime", "number", "range", "checkbox", "select"]);

/** Why an element can't be written as static HTML; any other unknown type is `element`. */
const BLOCKED_TYPES: Record<string, ConvertBlocker> = {
  carousel: "carousel", slide: "carousel", video: "video", videoPlaylist: "video", videoItem: "video", countdown: "countdown",
  hotspot: "products",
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
  video: { ar: "الفيديو", en: "Video" },
  hotspot: { ar: "النقطة", en: "Dot" },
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
export function convertBlockers(section: Pick<SectionInstance, "componentTree" | "customCss"> & Partial<Pick<SectionInstance, "style">>): ConvertBlocker[] {
  const found = new Set<ConvertBlocker>();
  const roots = section.componentTree ?? [];
  // A section's own CSS names the elements it would lose.
  if (roots.length !== 1 || roots[0]!.type !== "section" || section.customCss) return ["element"];
  let lists = 0;
  const visit = (node: ComponentNode, depth: number, record?: ComponentNode) => {
    const { props, type } = node;
    const handler = HANDLERS[type];
    const blocker = handler ? handler.blocker?.(node) : (BLOCKED_TYPES[type] ?? "element");
    if (blocker) found.add(blocker);
    if (depth > 0 && type === "section") found.add("element");
    // Outside a list, a bound node or a cart button shows the product page's own product.
    if (!record && (canBind(node) || NEEDS_PRODUCT.has(type))) found.add("products");
    if (isDataList(type) && ++lists > MAX_CODE_SOURCES) found.add("tooBig");
    if (contactBlocked(node)) found.add("storeData");
    // Its selectors can name elements the code doesn't have.
    if (node.customCss) found.add("element");
    // A row the store fills: only its own links or payment methods are drawn, not what the design holds.
    if (isStoreRow(node)) return;
    for (const child of node.children) visit(child, depth + 1, isDataList(type) ? node : record);
  };
  visit(roots[0]!, 0);
  for (const blocker of interactiveBlockers(roots[0]!, section.style)) found.add(blocker);
  return [...found];
}

export type TreeToCodeOptions = {
  defaultLocale: Locale;
  name?: string;
  /** The page's first section. */
  first?: boolean;
  /** Header and footer (`chrome.ts`): they never reveal. */
  still?: boolean;
  /** The store name's node, shown only while the store has no logo. */
  withoutLogo?: string;
};

type ConvertSection = Pick<SectionInstance, "componentTree" | "style" | "customCss">;

export function treeToCode(section: ConvertSection, options: TreeToCodeOptions): TreeToCodeResult {
  const blockers = convertBlockers(section);
  if (blockers.length) return { ok: false, blockers };
  const asFields = writeCode(section, options, new Set());
  if (asFields.ok || asFields.blockers[0] !== "tooBig") return asFields;
  // More fields than a schema holds: its longest rows of like elements become blocks, one after the other.
  const rows = likeRows(section.componentTree![0]!).slice(0, MAX_BLOCK_TYPES);
  for (let count = 1; count <= rows.length; count++) {
    const asBlocks = writeCode(section, options, new Set(rows.slice(0, count).map((row) => row.id)));
    if (asBlocks.ok) return asBlocks;
  }
  return asFields;
}

/** `rows`: the boxes whose children are written as blocks (`rows.ts`). */
function writeCode(section: ConvertSection, options: TreeToCodeOptions, rows: ReadonlySet<string>): TreeToCodeResult {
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
  /** While a block is drawn, its own fields: they are named by themselves and read from the block. */
  let item: { defs: Record<string, unknown>[]; values: Record<string, unknown>; taken: Set<string>; count: Map<string, number> } | null = null;
  const sectionCount = new Map<string, number>();
  /** The field name and label of a node's content: its role, else its type with a number. */
  const fieldBase = (node: ComponentNode): { id: string; label: Text } => {
    const role = str(node.props.role);
    const known = ROLE_LABELS[role];
    const wanted = (role && slug(role).replace(/-/g, "_")) || (node.type === "linkBlock" || node.type === "textLink" ? "link" : node.type.toLowerCase());
    const named = /^[a-z]/.test(wanted) ? wanted : `field_${wanted}`;
    const typeCount = item?.count ?? sectionCount;
    const count = (typeCount.get(named) ?? 0) + 1;
    typeCount.set(named, count);
    const label = known ?? TYPE_LABELS[node.type] ?? TEXT_LABEL;
    return {
      id: count === 1 ? named : `${named}_${count}`,
      label: count === 1 ? label : { ar: `${label.ar} ${count}`, en: `${label.en} ${count}` },
    };
  };
  /** Two nodes with the very same content (the phone menu's copies of the header's links) share its fields. */
  const shared = new WeakMap<object, Map<string, string>>();
  const addFieldOf: DrawContext["addFieldOf"] = (node, id, def, value) => {
    const own = shared.get(node.props) ?? new Map<string, string>();
    shared.set(node.props, own);
    const key = `${def.type} ${JSON.stringify(value)}`;
    const path = own.get(key) ?? addField(id, def, value);
    own.set(key, path);
    return path;
  };
  const addField: DrawContext["addField"] = (id, def, value) => {
    if (item) {
      const own = unique(id, "_", item.taken);
      item.defs.push({ ...def, id: own });
      if (value !== undefined) item.values[own] = value;
      return `block.settings.${own}`;
    }
    const name = unique(id, "_", taken);
    // A picked photo, product or category has no default: its value is only in the settings.
    // Nothing yet (a video with no link): the field is empty.
    defs.push({ ...def, id: name, ...(WITH_DEFAULT.has(def.type) && value !== undefined && { default: value }) });
    if (value !== undefined) settings[name] = value;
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
    const name = `${block}__${part}`;
    helpers.set(state.includes("&") ? state.replaceAll("&", `.${name}`) : `.${name}${state}`, css);
    return name;
  };

  /** Nodes drawn by a store element: the stylesheet finds them by another selector, which the markup doesn't hold. */
  const outside = new Set<string>();
  const isDrawn = (name: string) => outside.has(name) || source.includes(name);
  const classFor = (node: ComponentNode, given?: BaseCss, selector?: string): string => {
    if (selector) outside.add(selector);
    const role = slug(str(node.props.role));
    const part = node === root ? "" : role || englishLabel(node) || slug(node.type.replace(/[A-Z]/g, (c) => `-${c}`));
    const name = selector ?? (part ? unique(`${block}__${part}`, "-", usedClasses) : block);
    classes.set(node.id, name);
    const { base } = HANDLERS[node.type]!;
    const own = given ?? boundBase(node, typeof base === "function" ? base(node) : base);
    baseOf.set(name, { css: own.css, phone: own.phone ?? {}, hover: own.hover ?? {} });
    return name;
  };

  const rules: { media: string | null; selector: string; css: Decls }[] = [];
  const rule: DrawContext["rule"] = (media, selector, css) => {
    if (!rules.some((r) => r.media === media && r.selector === selector)) rules.push({ media, selector, css });
  };
  const made = new Map<string, string>();
  const once: DrawContext["once"] = (key, make) => {
    if (!made.has(key)) made.set(key, make());
    return made.get(key)!;
  };
  const lists: DrawContext["lists"] = [];
  const conditions: string[] = [];
  const blockDefs: Record<string, unknown>[] = [];
  const blocks: CodeNodeProps["blocks"] = [];
  const addBlocks: DrawContext["addBlocks"] = ({ values, ...def }) => {
    blockDefs.push(def);
    values.forEach((value, i) => blocks.push({ id: `${def.type}-${i + 1}`, type: def.type, settings: Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) }));
  };
  const marks = slideMarks(root);
  const steps = stepMarks(root);

  // The first section never hides behind a reveal, and its photos must not wait (as `render/render.tsx`).
  const first = options.first === true || holdsMainHeading(root);
  const shell = section.style && typeof section.style === "object" ? (section.style as { shell?: { animation?: string; width?: string } }).shell : undefined;
  const preset = shell?.animation;
  /** `record`: a card's own element. Its stagger step is its place in the loop, not a number. */
  type Reveal = Parameters<typeof revealAttrs>[2] | "record";
  const needs = new Set<string>();
  /** The condition the nodes being drawn are in. */
  let around: string | null = null;
  const draw = (node: ComponentNode, depth: number, reveal: Reveal, record?: ComponentNode): string => {
    if (record && canBind(node)) {
      const bound = boundField(node, record);
      if (!bound) return "";
      if (!bound.when) return drawNode(node, depth, reveal, record, bound);
      const at = "  ".repeat(depth);
      return `${at}{% if ${bound.when} %}\n${drawNode(node, depth + 1, reveal, record, bound)}\n${at}{% endif %}`;
    }
    const pad = "  ".repeat(depth);
    // What the store has no contact details for goes, with the row it sat in (`contact.ts`).
    const shown = node.id === options.withoutLogo ? "shop.logo == nil" : contactShown(node);
    // A row with one such detail is already shown only with it.
    if (!shown || shown === around) return drawNode(node, depth, reveal, record);
    const before = around;
    around = shown;
    const inside = drawNode(node, depth, reveal, record);
    around = before;
    return `${pad}{% if ${shown} %}\n${inside}\n${pad}{% endif %}`;
  };
  const drawNode = (node: ComponentNode, depth: number, reveal: Reveal, record?: ComponentNode, bound?: DrawContext["bound"]): string => {
    const pad = "  ".repeat(depth);
    const platform = contactNeeds(node);
    if (platform) needs.add(platform);
    const storeRow = isStoreRow(node);
    const name = classFor(node, storeRow ? storeRowBase(node) : undefined);
    const moved = revealAttrs(node, first || options.still || steps.photos.has(node.id) ? "none" : preset, reveal === "record" ? 1 : reveal);
    if (reveal === "record" && moved.attrs["data-reveal-step"]) moved.attrs["data-reveal-step"] = `{{ forloop.index0 | at_most: ${REVEAL_MAX_STEP} }}`;
    const list = isDataList(node.type);
    const within = list ? node : record;
    const slide = marks.get(node.id);
    const motion = Object.entries(moved.attrs).map(([key, value]) => ` ${key}="${value}"`).join("") + (slide?.part ? ` ${CODE_SLIDE_ATTR}="${slide.part}"` : "") + (steps.marks.get(node.id) ?? "");
    const attrs = `class="${name}"${motion}`;
    const kids = (at: number) => rows.has(node.id) ? drawRow(node, at, moved.children === "items" ? "record" : moved.children) : node.children.map((child, index) => draw(child, at, moved.children !== "items" ? moved.children : list ? "record" : index, within)).filter(Boolean).join("\n");
    const box = (tag: string) => (node.children.length ? `${pad}<${tag} ${attrs}>\n${kids(depth + 1)}\n${pad}</${tag}>` : `${pad}<${tag} ${attrs}></${tag}>`);
    const d: DrawContext = {
      options, block, name, attrs, motion, pad, depth, first: first && !slide?.late, width: shell?.width, kids, addBlocks,
      needs: (condition) => conditions.push(condition),
      box, helper, addFieldOf, rule, once, lists, record, bound,
      fieldBase: () => fieldBase(node),
      addField: (id, def, value) => addFieldOf(node, id, def, value),
      classOf: classFor,
      draw: (child, at) => draw(child, at, moved.children === "items" ? null : moved.children, within),
    };
    if (bound && BOUND_DRAW[node.type]) return BOUND_DRAW[node.type]!(node, d);
    return storeRow ? drawStoreRow(node, d) : HANDLERS[node.type]!.draw(node, d);
  };
  /**
   * A row of like elements as a loop over its blocks. Elements that differ only
   * in their style are looks the block chooses from; a row with more than a few
   * isn't one row, and the section is too big after all.
   */
  let unlike = false;
  const blockTypes = new Set<string>();
  const drawRow = (node: ComponentNode, at: number, reveal: Reveal): string => {
    const type = unique((englishLabel(node) || node.children[0]!.type.toLowerCase()).replace(/-/g, "_").replace(/^(?![a-z])/, "row_"), "_", blockTypes);
    const looks = new Map<string, { markup: string; value: string }>();
    const values: Record<string, unknown>[] = [];
    let fields = "";
    let blockSettings: Record<string, unknown>[] = [];
    for (const child of node.children) {
      const before = { classes: new Map(classes), names: new Set(usedClasses), bases: new Map(baseOf) };
      item = { defs: [], values: {}, taken: new Set(["look"]), count: new Map() };
      const markup = draw(child, at + 2, reveal);
      const { defs: own, values: filled } = item;
      item = null;
      // The same markup but for the class names' numbers, and the same styles: the same look.
      const key = `${markup.replace(/(__[a-z0-9-]*?)(?:-\d+)?(?=["\s])/g, "$1")} ${JSON.stringify(stylesOf(child))}`;
      const look = looks.get(key) ?? { markup, value: String(looks.size + 1) };
      if (looks.has(key)) {
        for (const [target, saved] of [[classes, before.classes], [baseOf, before.bases]] as [Map<string, unknown>, Map<string, unknown>][]) {
          target.clear();
          for (const [k, v] of saved) target.set(k, v);
        }
        usedClasses.clear();
        for (const used of before.names) usedClasses.add(used);
      }
      looks.set(key, look);
      const ids = JSON.stringify(own);
      if (fields && ids !== fields) unlike = true;
      fields = ids;
      blockSettings = own;
      values.push({ ...filled, look: look.value });
    }
    if (looks.size > MAX_LOOKS) unlike = true;
    const several = looks.size > 1;
    if (several) {
      blockSettings = [...blockSettings, { type: "select", id: "look", label: { ar: "الشكل", en: "Look" }, default: "1", options: [...looks.values()].map(({ value }) => ({ value, label: { ar: `الشكل ${value}`, en: `Look ${value}` } })) }];
    }
    const label = textOf(node, "label", options.defaultLocale);
    addBlocks({ type, name: label.ar ? label : TEXT_LABEL, settings: blockSettings, values: several ? values : values.map(({ look: _look, ...rest }) => rest) });
    const pad = "  ".repeat(at);
    const marked = (markup: string) => markup.replace(/<([a-z][a-z0-9]*) /, "<$1 {{ block.attributes }} ");
    const [first, ...others] = [...looks.values()];
    const inside = others.length
      ? [...others.map((look, i) => `${pad}  {% ${i ? "elsif" : "if"} block.settings.look == '${look.value}' %}\n${marked(look.markup)}`), `${pad}  {% else %}\n${marked(first!.markup)}\n${pad}  {% endif %}`].join("\n")
      : marked(first!.markup);
    return `${pad}{% assign ${type} = section.blocks | where: 'type', '${type}' %}\n${pad}{% for block in ${type} %}\n${inside}\n${pad}{% endfor %}`;
  };

  // With an empty list the section isn't shown (`missingData` in `elements/render.tsx`); only optional lists may be empty beside another.
  const markup = draw(root, 0, "auto");
  const required = lists.filter((l) => !l.optional);
  const filled = (required.length ? required : lists).map((l) => `${l.path}.size > 0`).join(required.length ? " and " : " or ");
  const body = [...conditions, filled].filter(Boolean).reduce((inside, condition) => `{% if ${condition} %}\n${inside}\n{% endif %}`, markup);
  const source = [...[...needs].map((platform) => `{% assign ${platform} = shop.social | where: 'platform', '${platform}' | first %}`), body].join("\n");
  if (unlike || defs.length > MAX_SECTION_SETTINGS || blocks.length > MAX_BLOCKS) return { ok: false, blockers: ["tooBig"] };

  // ---- Stylesheet -------------------------------------------------------------
  // A valid id of our own: the selectors are rewritten to classes, so it never shows.
  const drawn = parseCss(collectPageCss([{ id: "s", sectionId: "custom-section", version: 1, props: {}, componentTree: section.componentTree }]));
  const toClass = (selector: string): string | null => {
    const match = /\[data-node-id="([^"]+)"\](?:>\*)?(.*)$/.exec(selector);
    const name = match && classes.get(match[1]!);
    // A node that isn't drawn (a button with no link) has a class but no base rule use; its CSS is harmless and left out.
    return name && isDrawn(name) ? `.${name}${match[2]}` : null;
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
    if (!isDrawn(name)) continue;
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
  // Arabic text is never spaced out or in capitals (the last rules of `MOTION_CSS_V1`).
  const spaced = [...classes.values()].filter(isDrawn).filter((name) => {
    const set = [baseOf.get(name)!.css, ...drawn.flatMap((b) => b.rules).filter((r) => r.selectors.some((s) => toClass(s)?.split(":")[0] === `.${name}`)).map((r) => Object.fromEntries(r.decls.map(declOf)))];
    return set.some((decls) => "letter-spacing" in decls || "text-transform" in decls);
  });
  if (spaced.length) write(spaced.map((name) => `.${name}:lang(ar)`).join(", "), { "letter-spacing": "0", "text-transform": "none" });
  for (const [selector, css] of helpers) write(selector, css);
  for (const r of rules) if (r.media === null) write(r.selector, r.css);
  const writeMedia = (media: string, rules: [string, Decls][]) => {
    if (!rules.length) return;
    lines.push(`${media} {`);
    for (const [selector, decls] of rules) write(selector, decls, "  ");
    lines.push("}");
  };
  for (const r of rules) if (r.media === "@media (max-width: 767px)") phone.push([r.selector, r.css]);
  for (const media of new Set(rules.map((r) => r.media))) {
    if (media && media !== "@media (max-width: 767px)") writeMedia(media, rules.filter((r) => r.media === media).map((r) => [r.selector, r.css]));
  }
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
  const schema = parseSectionSchema({ name: rootLabel.ar ? rootLabel : { ar: "قسم", en: "Section" }, settings: defs, blocks: blockDefs });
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
      blocks,
    },
  };
}

const stylesOf = (node: ComponentNode): unknown => [node.style, node.breakpointStyles, node.children.map(stylesOf)];

/** A section with the page's h1 is its first screen. */
const holdsMainHeading = (node: ComponentNode): boolean => (node.type === "heading" && node.props.level === "h1") || node.children.some(holdsMainHeading);
