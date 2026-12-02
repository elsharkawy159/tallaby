/**
 * The texts, pictures and links of a section become its settings (code-blocks
 * design §4.11), so a seller edits them without touching code. Rows that
 * repeat with the same markup (cards, questions, reviews, menu links) become
 * section blocks, which a seller can add, remove and reorder.
 *
 * Only `section.settings.x` and `block.settings.x` of ids made here reach the
 * template; values are stored apart from it and can never be code.
 */
import { sanitizeRichText } from "../../config/sanitize";
import {
  childEls, classList, collapse, createEl, createLiquid, createText, elements, escapeAttr, hints, hasAncestor, isBlank, setChildren, textOf, type El, type LiquidNode, type Node, type TextNode,
} from "./dom";
import { BUY_ATTR, PRODUCT_SETTING, writeBuyButton } from "./buttons";
import { usableImageUrl, wasClass } from "./css";
import { GRID_ATTR } from "./products";
import { PRICE } from "./page";
import { MAX_BLOCKS, MAX_BLOCK_SETTINGS, MAX_BLOCK_TYPES, MAX_LIST_LIMIT, MAX_SECTION_SETTINGS } from "../section-schema";

type Label = { ar: string; en: string };
type Def = { type: string; id?: string; label?: Label; content?: Label; limit?: number };
type BlockType = { type: string; name: Label; settings: Def[] };
export type SectionFields = {
  settings: Def[];
  blocks: BlockType[];
  values: Record<string, unknown>;
  blockValues: { id: string; type: string; settings: Record<string, unknown> }[];
  /** Texts, pictures and links that stayed in the HTML for want of room. */
  left: number;
  storeProducts: boolean;
  buyProduct: boolean;
};

const LABELS: Record<string, Label> = {
  heading: { ar: "العنوان", en: "Heading" },
  subheading: { ar: "عنوان فرعي", en: "Subheading" },
  text: { ar: "النص", en: "Text" },
  label: { ar: "نص صغير", en: "Small text" },
  item: { ar: "سطر في قائمة", en: "List line" },
  price: { ar: "السعر", en: "Price" },
  quote: { ar: "الاقتباس", en: "Quote" },
  question: { ar: "السؤال", en: "Question" },
  answer: { ar: "الإجابة", en: "Answer" },
  stars: { ar: "النجوم", en: "Stars" },
  button_label: { ar: "نص الزر", en: "Button text" },
  button_link: { ar: "رابط الزر", en: "Button link" },
  link_label: { ar: "نص الرابط", en: "Link text" },
  link: { ar: "الرابط", en: "Link" },
  anchor: { ar: "أو جزء في نفس الصفحة", en: "Or a part of this page" },
  image: { ar: "الصورة", en: "Image" },
  image_alt: { ar: "وصف الصورة", en: "Image description" },
  background: { ar: "صورة الخلفية", en: "Background image" },
  logo: { ar: "اللوجو", en: "Logo" },
  products: { ar: "المنتجات", en: "Products" },
  product: { ar: "منتج أزرار الشراء", en: "Product of the buy buttons" },
};
const GROUPS = {
  products: { ar: "منتجات متجرك", en: "Your products" },
  text: { ar: "النصوص", en: "Texts" },
  buttons: { ar: "الأزرار والروابط", en: "Buttons and links" },
  images: { ar: "الصور", en: "Images" },
} as const;
type Group = keyof typeof GROUPS;

const BLOCK_NAMES: Record<string, Label> = {
  question: { ar: "سؤال", en: "Question" },
  review: { ar: "رأي عميل", en: "Review" },
  link: { ar: "رابط", en: "Link" },
  card: { ar: "كارت", en: "Card" },
  image: { ar: "صورة", en: "Image" },
  item: { ar: "عنصر", en: "Item" },
};

// ---------------------------------------------------------------------------
// Leaves
// ---------------------------------------------------------------------------

/** Formatting a rich-text field keeps. */
const PLAIN_INLINE = new Set(["strong", "b", "em", "i", "u", "s", "br", "small", "mark", "sup", "sub"]);
const isPlainInline = (node: Node): boolean => node.kind === "text" || (node.kind === "el" && PLAIN_INLINE.has(node.tag) && node.attrs.size === 0 && node.children.every(isPlainInline));
/** An element that holds only words. */
const isTextBox = (el: El): boolean => el.children.length > 0 && el.children.every(isPlainInline) && textOf(el, 3) !== "" && !PLAIN_INLINE.has(el.tag);

const STARS = /^[★☆⭐✩✭\s]{1,12}$/;
const isWords = (text: string): boolean => /[\p{L}\p{N}]/u.test(text) || STARS.test(text.trim());

const SKIP = new Set(["svg", "pre", "code"]);

type Leaf = {
  kind: "text" | "rich" | "image" | "background" | "url";
  el: El;
  node: TextNode | null;
  name: string;
  /** Shared by the text and the link of one button. */
  pair: number;
  priority: number;
  group: Group;
  /** Text or HTML; an address, or "" when there is none a field can hold. */
  value: string;
  /** A link the `url` setting can't store (`#faq`, `tel:`): printed while the setting is empty. */
  fallback: string;
  /** The text setting that holds it instead, in a block whose rows differ. */
  anchor?: string;
};

const isButtonLike = (el: El): boolean => {
  if (el.tag === "button" || el.attrs.has(BUY_ATTR) || classList(el).includes(wasClass("button"))) return true;
  const classes = el.attrs.get("class") ?? "";
  return el.tag === "a" && (/(?:^|[\s_-])(?:btn|button|cta)(?:$|[\s_-])/i.test(classes) || (/(?:^|\s)p[xy]?-\S/.test(classes) && /(?:^|\s)(?:bg-|border|rounded)/.test(classes)) || /padding/.test(el.attrs.get("style") ?? ""));
};

const PRICE_ONLY = new RegExp(`^.{0,12}${PRICE.source}.{0,12}$`, "i");

function textName(el: El): { name: string; priority: number; group: Group } {
  for (let at: El | null = el, i = 0; at && i < 4; at = at.parent, i++) {
    if (at.tag === "h1" || at.tag === "h2") return { name: "heading", priority: 0, group: "text" };
    if (/^h[3-6]$/.test(at.tag)) return { name: "subheading", priority: 0, group: "text" };
    if (at.tag === "a" || at.tag === "button") return isButtonLike(at) ? { name: "button_label", priority: 1, group: "buttons" } : { name: "link_label", priority: 1, group: "buttons" };
    if (at.tag === "summary") return { name: "question", priority: 0, group: "text" };
  }
  const text = textOf(el, 60);
  if (STARS.test(text)) return { name: "stars", priority: 4, group: "text" };
  if (text.length < 40 && PRICE_ONLY.test(text)) return { name: "price", priority: 3, group: "text" };
  for (let at: El | null = el, i = 0; at && i < 3; at = at.parent, i++) {
    if (/tl-answer/.test(at.attrs.get("class") ?? "")) return { name: "answer", priority: 3, group: "text" };
    if (at.tag === "blockquote" || at.tag === "q") return { name: "quote", priority: 3, group: "text" };
    if (at.tag === "p") return { name: "text", priority: 3, group: "text" };
    if (at.tag === "li") return { name: "item", priority: 4, group: "text" };
  }
  return { name: text.length > 60 ? "text" : "label", priority: text.length > 60 ? 3 : 4, group: "text" };
}

const BACKGROUND = /background(?:-image)?\s*:\s*url\(\s*["']?([^"')]{1,2000})["']?\s*\)\s*(?=;|$)/i;

/** Links a template may print as they are. */
const LITERAL_LINK = /^[\p{L}\p{N}#+:@.%~/_-]{1,200}$/u;

/** Whatever a field can hold under `roots`, in reading order. Elements of `skip` are left to others. */
function collectLeaves(roots: readonly Node[], skip: ReadonlySet<El>): Leaf[] {
  const out: Leaf[] = [];
  let pairs = 0;
  const visit = (el: El) => {
    if (skip.has(el) || SKIP.has(el.tag)) return;
    const pair = ++pairs;
    if (el.tag === "img") {
      if (el.liquidAttrs.has("src")) return;
      const logo = /logo/.test(`${hints(el)} ${(el.attrs.get("alt") ?? "").toLowerCase()} ${el.parent ? hints(el.parent) : ""}`);
      out.push({ kind: "image", el, node: null, name: logo ? "logo" : "image", pair, priority: 2, group: "images", value: el.attrs.get("src") ?? "", fallback: "" });
      return;
    }
    const background = BACKGROUND.exec(el.attrs.get("style") ?? "");
    if (background && usableImageUrl(background[1]!)) out.push({ kind: "background", el, node: null, name: "background", pair, priority: 2, group: "images", value: background[1]!, fallback: "" });
    if (el.tag === "a" && el.attrs.has("href") && !el.liquidAttrs.has("href")) {
      const href = el.attrs.get("href")!;
      const stored = /^https?:\/\/\S+$/i.test(href) || /^\/(?!\/)\S*$/.test(href) ? href : "";
      if (stored.length <= 2000 && (stored || LITERAL_LINK.test(href))) {
        const button = isButtonLike(el);
        out.push({ kind: "url", el, node: null, name: button ? "button_link" : "link", pair, priority: button ? 1 : 2, group: "buttons", value: stored, fallback: stored ? "" : href });
      }
    }
    if (isTextBox(el)) {
      const text = textOf(el, 6000);
      const rich = el.children.some((c) => c.kind === "el");
      if (isWords(text) && text.length <= (rich ? 1500 : 4500)) out.push({ kind: rich ? "rich" : "text", el, node: null, ...textName(el), pair, value: rich ? richHtml(el.children) : text, fallback: "" });
      return;
    }
    for (const child of [...el.children]) {
      if (child.kind === "el") visit(child);
      else if (child.kind === "text" && !isBlank(child.text) && isWords(child.text) && child.text.length <= 4500) {
        out.push({ kind: "text", el, node: child, ...textName(el), pair, value: collapse(child.text).trim(), fallback: "" });
      }
    }
  };
  for (const root of roots) if (root.kind === "el") visit(root);
  return out;
}

const richHtml = (nodes: readonly Node[]): string => {
  const write = (node: Node): string => {
    if (node.kind === "text") return collapse(node.text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    if (node.kind === "liquid") return "";
    return node.tag === "br" ? "<br />" : `<${node.tag}>${node.children.map(write).join("")}</${node.tag}>`;
  };
  return sanitizeRichText(nodes.map(write).join("").trim());
};

// ---------------------------------------------------------------------------
// Writing a leaf
// ---------------------------------------------------------------------------

const quoted = (text: string): string | null => (/['{}%\\]/.test(text) ? (/["{}%\\]/.test(text) ? null : `"${text}"`) : `'${text}'`);

function replaceChildren(parent: El, node: Node, next: Node[]): void {
  parent.children.splice(parent.children.indexOf(node), 1, ...next);
  for (const n of next) n.parent = parent;
}

/** Puts `{{ ref }}` where the leaf was. `alt` names the text next to a picture in a block. */
function writeLeaf(leaf: Leaf, ref: string, alt: string | null): void {
  const { el } = leaf;
  switch (leaf.kind) {
    case "text":
    case "rich": {
      const print = createLiquid(`{{ ${ref} }}`);
      if (!leaf.node) {
        setChildren(el, [print]);
        return;
      }
      const parts: Node[] = [print];
      if (/^\s/.test(leaf.node.text)) parts.unshift(createText(" "));
      if (/\s$/.test(leaf.node.text)) parts.push(createText(" "));
      replaceChildren(el, leaf.node, parts);
      return;
    }
    case "url":
      el.liquidAttrs.set("href", `{{ ${ref} | default: ${leaf.anchor ?? `'${leaf.fallback || "#"}'`} }}`);
      return;
    case "background": {
      const rest = (el.attrs.get("style") ?? "").replace(BACKGROUND, "").replace(/^[\s;]+|[\s;]+$/g, "");
      const safe = escapeAttr(rest);
      el.attrs.delete("style");
      el.liquidAttrs.set("style", `${safe ? `${safe}; ` : ""}{% if ${ref} %}background-image: url('{{ ${ref}.src }}'){% endif %}`);
      return;
    }
    case "image": {
      for (const name of ["src", "srcset", "sizes", "data-src", "data-srcset"]) el.attrs.delete(name);
      el.liquidAttrs.set("src", `{{ ${ref}.src }}`);
      if (alt) {
        el.attrs.delete("alt");
        el.liquidAttrs.set("alt", `{{ ${alt} | strip_html }}`);
      } else if (!el.attrs.has("alt")) el.attrs.set("alt", "");
      const classes = quoted(`${el.attrs.get("class") ?? ""} ${leaf.value ? "" : wasClass("img")}`.trim()) ?? "''";
      const parent = el.parent!;
      replaceChildren(parent, el, [createLiquid(`{% if ${ref} %}`), el, createLiquid(`{% else %}{{ 'image' | placeholder_svg_tag: ${classes} }}{% endif %}`)]);
    }
  }
}

const defType = (leaf: Leaf, rich: boolean, long: boolean): string =>
  leaf.kind === "url" ? "url" : leaf.kind === "image" || leaf.kind === "background" ? "image_picker" : rich ? "inline_richtext" : long ? "textarea" : "text";

const isLong = (leaf: Leaf) => leaf.value.length > 120;

// ---------------------------------------------------------------------------
// Repeated rows
// ---------------------------------------------------------------------------

type Run = { items: El[]; from: Node; nodes: Node[] };

/**
 * A number per shape: two elements with the same one have the same markup
 * apart from words, pictures and links. Linear: each element is read once and
 * its children are named by their numbers.
 */
function shapeReader() {
  const numbers = new Map<string, number>();
  const known = new Map<El, number>();
  const number = (key: string) => {
    let n = numbers.get(key);
    if (n === undefined) numbers.set(key, (n = numbers.size + 1));
    return n;
  };
  const shape = (el: El): number => {
    const cached = known.get(el);
    if (cached !== undefined) return cached;
    const ignored = el.tag === "img" ? ["src", "alt", "srcset", "sizes", "width", "height", "title"] : el.tag === "a" ? ["href", "title", "aria-label", "target", "rel"] : el.tag === "details" ? ["open"] : [];
    const attrs = [...el.attrs].filter(([name]) => !ignored.includes(name)).map(([name, value]) => `${name}=${name === "style" ? value.replace(BACKGROUND, "bg") : value}`);
    const liquid = [...el.liquidAttrs].map(([name, value]) => `${name}=${value}`);
    const children = isTextBox(el)
      ? isWords(textOf(el, 200)) ? ["T"] : [`L${textOf(el, 200)}`]
      : el.children.flatMap((c) => (c.kind === "el" ? [String(shape(c))] : c.kind === "liquid" ? [`Q${c.code}`] : isBlank(c.text) ? [] : isWords(c.text) ? ["T"] : [`L${c.text.trim()}`]));
    const n = number([el.tag, ...attrs.sort(), ...liquid, el.rawAttrs, "|", ...children].join("\u0001"));
    known.set(el, n);
    return n;
  };
  return shape;
}

/** Runs of two or more neighbours with the same markup, outermost first. */
function findRuns(roots: readonly Node[]): Run[] {
  const shape = shapeReader();
  const runs: Run[] = [];
  const visit = (el: El) => {
    if (SKIP.has(el.tag) || isTextBox(el)) return;
    const children = childEls(el);
    const inRun = new Set<El>();
    for (let i = 0; i < children.length; ) {
      let j = i + 1;
      while (j < children.length && shape(children[j]!) === shape(children[i]!)) j++;
      const items = children.slice(i, j);
      const whole = items.length === children.length;
      if (items.length >= 2 && (whole || items.length >= 3 || /^(?:details|li)$/.test(items[0]!.tag)) && !PLAIN_INLINE.has(items[0]!.tag)) {
        const at = el.children.indexOf(items[0]!);
        const nodes = el.children.slice(at, el.children.indexOf(items[items.length - 1]!) + 1);
        // Words between the rows would be lost in a loop.
        if (!nodes.some((n) => n.kind === "liquid" || (n.kind === "text" && !isBlank(n.text))) && !items.some((item) => elements(item).concat(item).some((c) => c.attrs.has(GRID_ATTR) || c.attrs.has("id")))) {
          runs.push({ items, from: el, nodes });
          items.forEach((item) => inRun.add(item));
        }
      }
      i = j;
    }
    for (const child of children) if (!inRun.has(child)) visit(child);
  };
  for (const root of roots) if (root.kind === "el") visit(root);
  return runs;
}

function blockKind(item: El): string {
  if (item.tag === "details") return "question";
  if (item.tag === "img") return "image";
  const names = [item, ...elements(item)].map(hints).join(" ").slice(0, 3000);
  if (/testimonial|review|opinion/.test(`${names} ${item.parent ? hints(item.parent) : ""}`) || elements(item).some((el) => el.tag === "blockquote") || /[★⭐]{3}/.test(textOf(item, 500))) return "review";
  if (item.tag === "a" || (childEls(item).length === 1 && childEls(item)[0]!.tag === "a" && !childEls(childEls(item)[0]!).length)) return "link";
  if (elements(item).some((el) => el.tag === "img" || /^h[2-6]$/.test(el.tag))) return "card";
  return "item";
}

// ---------------------------------------------------------------------------
// A section's fields
// ---------------------------------------------------------------------------

export type FieldOptions = { locale: "ar" | "en"; productIds: readonly string[]; buyProductId: string | undefined };

/** Changes `roots` into the section's template and returns its settings with their values. */
export function extractFields(roots: readonly Node[], options: FieldOptions): SectionFields {
  const out: SectionFields = { settings: [], blocks: [], values: {}, blockValues: [], left: 0, storeProducts: false, buyProduct: false };
  const { locale } = options;
  const localized = (value: string) => (locale === "ar" ? { ar: value, en: "" } : { ar: "", en: value });
  const everything = roots.flatMap((root) => (root.kind === "el" ? [root, ...elements(root)] : []));
  const skip = new Set<El>();

  // Product grids and buy buttons.
  const productDefs: Def[] = [];
  let usedProducts = 0;
  for (const card of everything.filter((el) => el.attrs.has(GRID_ATTR))) {
    const shown = Math.min(MAX_LIST_LIMIT, Math.max(2, Number(card.attrs.get(GRID_ATTR)) || 4));
    card.attrs.delete(GRID_ATTR);
    const n = productDefs.length + 1;
    const id = n === 1 ? "products" : `products_${n}`;
    const label = LABELS.products!;
    productDefs.push({ type: "product_list", id, label: n === 1 ? label : { ar: `${label.ar} ${n}`, en: `${label.en} ${n}` }, limit: MAX_LIST_LIMIT });
    // A second grid goes on with the next products, and starts over when they run out.
    const ids = options.productIds.slice(usedProducts, usedProducts + shown);
    out.values[id] = ids.length ? ids : options.productIds.slice(0, shown);
    usedProducts += shown;
    const parent = card.parent!;
    replaceChildren(parent, card, [createLiquid(`{% for product in section.settings.${id} %}\n`), card, createLiquid("\n{% endfor %}")]);
    skip.add(card);
    out.storeProducts = true;
  }
  const buyButtons = everything.filter((el) => el.attrs.has(BUY_ATTR));
  if (buyButtons.length) {
    productDefs.push({ type: "product", id: PRODUCT_SETTING, label: LABELS.product! });
    if (options.buyProductId) out.values[PRODUCT_SETTING] = options.buyProductId;
    out.buyProduct = true;
  }

  // Repeated rows → blocks.
  const ids = new Set<string>(productDefs.map((d) => d.id!));
  for (const run of findRuns(roots)) {
    const first = run.items[0]!;
    if (hasAncestor(first, (a) => skip.has(a)) || run.items.some((item) => skip.has(item) || elements(item).some((el) => skip.has(el)))) continue;
    const leaves = run.items.map((item) => collectLeaves([item], skip));
    const shape = leaves[0]!;
    if (!shape.length || out.blocks.length >= MAX_BLOCK_TYPES || out.blockValues.length + run.items.length > MAX_BLOCKS) continue;
    const words = (leaf: Leaf) => leaf.kind === "text" || leaf.kind === "rich";
    if (leaves.some((l) => l.length !== shape.length || l.some((leaf, i) => leaf.kind !== shape[i]!.kind && !(words(leaf) && words(shape[i]!))))) continue;
    // The same stars or sign in every row isn't worth a field.
    const wanted = shape.map((leaf, i) => leaf.kind !== "text" || leaf.name !== "stars" || leaves.some((l) => l[i]!.value !== leaf.value));
    if (wanted.filter(Boolean).length + shape.filter((l) => l.kind === "url" || l.kind === "image").length > MAX_BLOCK_SETTINGS || !wanted.some(Boolean)) continue;

    const kind = blockKind(first);
    const same = out.blocks.filter((b) => b.type === kind || b.type.startsWith(`${kind}_`)).length;
    const type = same ? `${kind}_${same + 1}` : kind;
    const name = BLOCK_NAMES[kind]!;
    const taken = new Map<string, number>();
    const defs: Def[] = [];
    const values = run.items.map(() => ({}) as Record<string, unknown>);
    const refs: (string | null)[] = shape.map((leaf, i) => {
      if (!wanted[i]) return null;
      const base = leaf.name === "label" && kind === "link" ? "link_label" : leaf.name;
      const n = (taken.get(base) ?? 0) + 1;
      taken.set(base, n);
      const id = n === 1 ? base : `${base}_${n}`;
      const column = leaves.map((l) => l[i]!);
      const rich = column.some((l) => l.kind === "rich");
      const label = LABELS[base]!;
      defs.push({ type: defType(leaf, rich, column.some(isLong)), id, label: n === 1 ? label : { ar: `${label.ar} ${n}`, en: `${label.en} ${n}` } });
      column.forEach((l, row) => {
        if (leaf.kind === "text" || leaf.kind === "rich") values[row]![id] = localized(rich && l.kind === "text" ? richHtml([createText(l.value)]) : l.value);
        else if (l.value) values[row]![id] = l.value;
      });
      // Menu links to parts of the page (`#faq`), which a link setting can't store.
      if (leaf.kind === "url" && new Set(column.map((l) => l.fallback)).size > 1) {
        const anchor = id.replace(/^(?:button_)?link/, "anchor");
        defs.push({ type: "text", id: anchor, label: LABELS.anchor! });
        column.forEach((l, row) => void (values[row]![anchor] = { ar: l.fallback, en: l.fallback }));
        leaf.anchor = `block.settings.${anchor}`;
      }
      return `block.settings.${id}`;
    });
    const title = shape.findIndex((leaf, i) => refs[i] && /^(?:heading|subheading|link_label|label|text)$/.test(leaf.name));
    // A picture is named by the row's title; in a row without one (a strip of logos), by a field of its own.
    const altRef = (leaf: Leaf, i: number): string | null => {
      if (leaf.kind !== "image") return null;
      if (title >= 0) return refs[title]!;
      const alts = leaves.map((l) => (l[i]!.el.attrs.get("alt") ?? "").replace(/\s+/g, " ").trim().slice(0, 300));
      if (alts.every((alt) => alt === alts[0])) return null;
      const id = refs[i]!.slice("block.settings.".length).replace(/^(?:image|logo)/, "image_alt");
      if (defs.some((d) => d.id === id)) return null;
      defs.push({ type: "text", id, label: LABELS.image_alt! });
      alts.forEach((alt, row) => void (values[row]![id] = localized(alt)));
      return `block.settings.${id}`;
    };

    const parent = run.from as El;
    const gap = run.nodes.find((n): n is TextNode => n.kind === "text")?.text ?? "";
    // The row gets a box of its own first: a row that is a picture itself becomes an `{% if %}` with it inside.
    const at = parent.children.indexOf(run.nodes[0]!);
    const row = createEl("div", {}, [first]);

    // A link only some rows can store keeps the first row's own target for the others.
    shape.forEach((leaf, i) => refs[i] && writeLeaf(leaf, refs[i]!, altRef(leaf, i)));
    const opened = first.attrs.has("open");
    first.attrs.delete("open");
    first.rawAttrs = `${first.rawAttrs ? `${first.rawAttrs} ` : ""}{{ block.attributes }}${opened ? "{% if forloop.first %} open{% endif %}" : ""}`;
    const loop: (LiquidNode | Node)[] = [createLiquid(`{% for block in section.blocks %}{% if block.type == '${type}' %}`), createText(gap), ...row.children, createLiquid("{% endif %}{% endfor %}")];
    parent.children.splice(at, run.nodes.length, ...loop);
    for (const n of loop) n.parent = parent;
    skip.add(first);

    out.blocks.push({ type, name: same ? { ar: `${name.ar} ${same + 1}`, en: `${name.en} ${same + 1}` } : name, settings: defs });
    values.forEach((settings, row) => out.blockValues.push({ id: `${type}-${row + 1}`, type, settings }));
  }

  // The rest, the most useful first, up to what a section can hold.
  const leaves = collectLeaves(roots, skip);
  const room = MAX_SECTION_SETTINGS - productDefs.length - Object.keys(GROUPS).length;
  const chosen = new Set(
    leaves
      .map((leaf, order) => ({ leaf, order }))
      .sort((a, b) => a.leaf.priority - b.leaf.priority || a.order - b.order)
      .slice(0, room)
      .map((entry) => entry.leaf),
  );
  out.left = leaves.length - chosen.size;

  const groups: Record<Group, Def[]> = { products: productDefs, text: [], buttons: [], images: [] };
  const counters = new Map<string, number>();
  const pairNumbers = new Map<string, number>();
  for (const leaf of leaves) {
    if (!chosen.has(leaf)) continue;
    // "Button text 2" and "Button link 2" are the same button.
    const family = /^(button|link)/.exec(leaf.name)?.[1];
    let n: number;
    if (family) {
      const key = `${family}:${leaf.pair}`;
      const holder = leaf.kind === "url" ? leaf.pair : pairOfLink(leaves, leaf);
      const pairKey = `${family}:${holder}`;
      n = pairNumbers.get(pairKey) ?? pairNumbers.get(key) ?? 0;
      if (!n) {
        n = (counters.get(family) ?? 0) + 1;
        counters.set(family, n);
        pairNumbers.set(pairKey, n);
      }
    } else {
      n = (counters.get(leaf.name) ?? 0) + 1;
      counters.set(leaf.name, n);
    }
    let id = n === 1 ? leaf.name : `${leaf.name}_${n}`;
    for (let extra = 2; ids.has(id); extra++) id = `${leaf.name}_${n}_${extra}`;
    ids.add(id);
    const label = LABELS[leaf.name]!;
    const suffix = id === leaf.name ? "" : ` ${id.slice(leaf.name.length + 1).replace(/_/g, ".")}`;
    groups[leaf.group].push({ type: defType(leaf, leaf.kind === "rich", isLong(leaf)), id, label: { ar: label.ar + suffix, en: label.en + suffix } });
    if (leaf.kind === "text" || leaf.kind === "rich") out.values[id] = localized(leaf.value);
    else if (leaf.value) out.values[id] = leaf.value;
    writeLeaf(leaf, `section.settings.${id}`, null);
  }
  for (const el of buyButtons) writeBuyButton(el, `section.settings.${PRODUCT_SETTING}`);

  const filled = (Object.keys(GROUPS) as Group[]).filter((g) => groups[g].length);
  const titled = filled.length > 1 && filled.reduce((sum, g) => sum + groups[g].length, 0) > 5;
  for (const group of filled) {
    if (titled) out.settings.push({ type: "header", content: GROUPS[group] });
    out.settings.push(...groups[group]);
  }
  return out;
}

/** The link whose text a leaf is, by the number its `url` leaf got. */
function pairOfLink(leaves: readonly Leaf[], leaf: Leaf): number {
  for (let at: El | null = leaf.el; at; at = at.parent) {
    if (at.tag === "a" || at.tag === "button") {
      const link = leaves.find((l) => l.kind === "url" && l.el === at);
      return link?.pair ?? leaf.pair;
    }
  }
  return leaf.pair;
}
