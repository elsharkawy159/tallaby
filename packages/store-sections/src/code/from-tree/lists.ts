/**
 * The store's products, categories and blog posts: a list is one Liquid loop
 * over a setting that says which records (`list-source.ts`), its card written
 * once. A node bound to a record's field (`props.bind`) prints that field.
 *
 * - Looks written as CSS here: the list and its rails (`elements/render.tsx`),
 *   the badges (`elements/product-flags.tsx`) and the storefront's card buttons
 *   (`store-card-add-to-cart.client.tsx`, `store-wishlist-button.client.tsx` in
 *   apps/ecommerce). Change them together; `scripts/compare-code.mjs` shows it.
 * - Not kept: a product in the cart keeps its button (no quantity stepper). The
 *   rest of the button is the host's (`data-tl-action`).
 * - Refused: a list split into pages, and hand-picked products the list cuts.
 */
import type { ComponentNode } from "../../config/schema";
import { IMAGE_SIZES, addToCartLook, type AddToCartLook } from "../../core/types";
import { isPaginated, type DataListType } from "../../elements/data";
import { normalizeStyle } from "../../elements/style";
import { MAX_LIST_LIMIT, type SettingType } from "../section-schema";
import { normalizeListSource, type ListSettingType } from "../list-source";
import { iconSvg } from "./icons";
import { STILL } from "./still";
import { textOf, type BaseCss, type Decls, type DrawContext, type Handlers, type NodeHandler, type Text } from "./types";

type ListType = { setting: ListSettingType; item: "product" | "collection" | "article"; id: string; label: Text };
const LIST_TYPES: Record<DataListType, ListType> = {
  productList: { setting: "product_list", item: "product", id: "products", label: { ar: "المنتجات", en: "Products" } },
  categoryList: { setting: "collection_list", item: "collection", id: "categories", label: { ar: "الأقسام", en: "Categories" } },
  postList: { setting: "article_list", item: "article", id: "articles", label: { ar: "المقالات", en: "Posts" } },
};

// ---------------------------------------------------------------------------
// Fields of a record
// ---------------------------------------------------------------------------

/** A record's field in Liquid: its value, how it prints as text, and the condition the renderer draws it on. */
export type BoundField = { value: string; print: string; when?: string };
const field = (value: string, when?: string, print = `{{ ${value} }}`): BoundField => ({ value, print, ...(when && { when }) });

/** `boundValue` in `elements/data.ts`. */
const FIELDS: Record<DataListType, Record<string, BoundField>> = {
  productList: {
    title: field("product.title"),
    image: field("product.featured_image", "product.featured_image"),
    href: field("product.url"),
    price: field("product.price | money_with_symbol"),
    compareAtPrice: field("product.compare_at_price | money_without_currency", "product.on_sale"),
    discount: field(
      "product.discount_percent",
      "product.discount_percent",
      "{% if request.locale == 'ar' %}خصم {{ product.discount_percent }}%{% else %}{{ product.discount_percent }}% Off{% endif %}",
    ),
    rating: field("product.rating | format_number: 1", "product.rating > 0"),
  },
  categoryList: {
    name: field("collection.title"),
    image: field("collection.image", "collection.image"),
    href: field("collection.url"),
    productCount: field("collection.products_count | format_number"),
  },
  postList: {
    title: field("article.title"),
    excerpt: field("article.excerpt", "article.excerpt"),
    image: field("article.image", "article.image"),
    href: field("article.url"),
    date: field("article.date", "article.date"),
  },
};

/** The elements a field can fill (`BIND_TARGET` in `elements/render.tsx`); on any other, `bind` means nothing. */
const BINDS_TEXT = new Set(["heading", "paragraph", "text", "badge", "blockQuote"]);
const BINDS_LINK = new Set(["button", "linkBlock", "textLink"]);
export const canBind = (node: ComponentNode) => typeof node.props.bind === "string" && (BINDS_TEXT.has(node.type) || BINDS_LINK.has(node.type) || node.type === "image");

/** The longest text each element draws, where a record's own can be longer. */
const CUT: Partial<Record<string, Partial<Record<string, number>>>> = { text: { excerpt: 300 }, heading: { excerpt: 200 }, badge: { title: 40, name: 40, excerpt: 40 }, blockQuote: { excerpt: 600 } };

/** The field a node of a list's card shows; null when its record has none (the renderer draws nothing). */
export function boundField(node: ComponentNode, list: ComponentNode): BoundField | null {
  const bind = String(node.props.bind);
  const found = Object.hasOwn(FIELDS[list.type as DataListType], bind) ? FIELDS[list.type as DataListType][bind]! : null;
  const cut = CUT[node.type]?.[bind];
  return found && cut ? field(`${found.value} | slice: 0, ${cut}`, found.when) : found;
}

/** The price before a discount is always struck through. */
export const boundBase = (node: ComponentNode, base: BaseCss): BaseCss =>
  node.type === "text" && node.props.bind === "compareAtPrice" ? { ...base, css: { ...base.css, "text-decoration-line": "line-through" } } : base;

/** A card's photo; a product's second one shows on hover, unless the list turned that off. */
const drawPhoto: NodeHandler["draw"] = (_node, d) => {
  const { pad, record } = d;
  const { item } = LIST_TYPES[record!.type as DataListType];
  const image = d.bound!.value;
  const alt = item === "product" ? "product.title" : `${item}.title`;
  const img = (at: string, classes: string, src: string, rest: string) => `${at}<img ${d.attrs.replace(`class="${d.name}"`, `class="${classes}"`)} src="{{ ${src} | image_url }}" ${rest} decoding="async" sizes="${IMAGE_SIZES.card}">`;
  const one = (at: string, classes = d.name) => img(at, classes, image, `alt="{{ ${alt} }}" loading="${d.first ? "eager" : "lazy"}"`);
  if (item !== "product" || record!.props.hoverSecondImage === false) return one(pad);
  const box = d.helper("hover-photos", { position: "relative", isolation: "isolate", display: "block", width: "100%" });
  const front = d.helper("front-photo", {});
  const back = d.helper("back-photo", { position: "absolute !important", inset: "0", width: "100% !important", height: "100% !important" });
  // `:where`: the photo's own style wins, as over the renderer's classes.
  d.rule(null, `:where(.${front})`, { position: "relative", "z-index": "1", transition: "opacity .5s ease-in-out" });
  d.rule(null, `:where(.${back})`, { "object-fit": "cover" });
  d.rule("@media (hover: hover)", `.${box}:hover .${front}`, { opacity: "0" });
  d.rule("@media (prefers-reduced-motion: reduce)", `.${front}`, { transition: "none" });
  return [
    `${pad}{% if product.images[1] %}`,
    `${pad}  <span class="${box}">`,
    one(`${pad}    `, `${d.name} ${front}`),
    img(`${pad}    `, `${d.name} ${back}`, "product.images[1]", 'alt="" aria-hidden="true" loading="lazy"'),
    `${pad}  </span>`,
    `${pad}{% else %}`,
    one(`${pad}  `),
    `${pad}{% endif %}`,
  ].join("\n");
};

/** A product card's photo link carries its Trending and Seasonal badges. */
const drawRecordLink: NodeHandler["draw"] = (node, d) => {
  const photo = d.record!.type === "productList" && node.children.some((child) => child.type === "image" && child.props.bind === "image");
  const draw = STILL.linkBlock!.draw;
  if (!photo) return draw(node, d);
  const SHADOW = "0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)";
  const flags = d.helper("flags", { position: "absolute", bottom: "0.625rem", "inset-inline-start": "0.625rem", "z-index": "1", display: "flex", "flex-wrap": "wrap", gap: "0.375rem", "pointer-events": "none" });
  const flag = d.helper("flag", {
    display: "inline-flex", "align-items": "center", gap: "0.25rem", height: "1.5rem", "padding-inline": "0.625rem", "border-radius": "999px",
    background: "var(--sf-ink)", color: "var(--sf-paper)", "box-shadow": SHADOW, "font-size": "11px", "font-weight": "700", "line-height": "1",
  });
  const seasonal = d.helper("flag--seasonal", { background: "var(--sf-paper)", color: "var(--sf-ink)", "box-shadow": `0 0 0 1px var(--sf-line), ${SHADOW}` });
  const icon = d.helper("flag-icon", { width: "0.75rem", height: "0.75rem", "flex-shrink": "0" });
  d.helper("flag--seasonal", { color: "var(--sf-brand)" }, ` .${icon}`);
  // The renderer makes the photo's box the badges' frame only when there are badges.
  const framed = normalizeStyle(node.style).position !== undefined;
  const frame = framed ? "" : `{% if product.trending or product.seasonal %} ${d.helper("flagged", { position: "relative" })}{% endif %}`;
  const p = `${d.pad}    `;
  const after = [
    `${p}{% if product.trending or product.seasonal %}`,
    `${p}  <span class="${flags}">`,
    `${p}    {% if product.trending %}<span class="${flag}">${iconSvg("flame", d, icon)}{{ 'trending' | t }}</span>{% endif %}`,
    `${p}    {% if product.seasonal %}<span class="${flag} ${seasonal}">${iconSvg("leaf", d, icon)}{{ 'seasonal' | t }}</span>{% endif %}`,
    `${p}  </span>`,
    `${p}{% endif %}`,
  ].join("\n");
  return draw(node, { ...d, attrs: d.attrs.replace(d.name, `${d.name}${frame}`), kids: (at) => `${d.kids(at)}\n${after}` });
};

/** Elements a bound field draws in its own way; the others only print it (`d.bound`). */
export const BOUND_DRAW: Partial<Record<string, NodeHandler["draw"]>> = { image: drawPhoto, linkBlock: drawRecordLink };

// ---------------------------------------------------------------------------
// Lists
// ---------------------------------------------------------------------------

const ROW: Decls = {
  display: "flex", "scroll-snap-type": "x mandatory", "overflow-x": "auto", "overflow-y": "hidden", "padding-bottom": "0.25rem", "scrollbar-width": "none",
};
/** On phones a row runs to the screen's edges and lets the next card peek in. */
const PHONE_ROW: Decls = { "margin-inline": "-1rem", "scroll-padding-inline": "1rem", "padding-inline": "1rem" };
const ROW_CARD: Decls = { "flex-shrink": "0", "scroll-snap-align": "start" };
const PHONE = "@media (max-width: 767px)";

const isRail = (node: ComponentNode) => node.type === "productList" && node.props.rail === true;
const isPhoneRail = (node: ComponentNode) => !isRail(node) && node.type !== "postList" && node.props.mobileRail === true;

function listBase(node: ComponentNode): BaseCss {
  if (isRail(node)) return { css: { "min-width": "0", ...ROW }, phone: PHONE_ROW };
  return { css: { display: "grid", "min-width": "0" }, ...(isPhoneRail(node) && { phone: { ...ROW, ...PHONE_ROW } }) };
}

const idsOf = (value: unknown) => (Array.isArray(value) ? value.filter((id): id is string => typeof id === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(id)).slice(0, MAX_LIST_LIMIT) : []);

/** What the list shows, as its setting holds it: picked ids, or a source. */
export function listValue(node: ComponentNode): unknown {
  const { props } = node;
  const { setting } = LIST_TYPES[node.type as DataListType];
  const common = { limit: props.limit, offset: props.offset };
  if (node.type === "postList") return normalizeListSource(setting, { source: "newest", ...common }, MAX_LIST_LIMIT);
  if (node.type === "categoryList") {
    const ids = idsOf(props.categoryIds);
    if (ids.length) return ids;
    const all = { source: "all", ...common };
    return normalizeListSource(setting, { ...all, source: props.level, parent: props.parentCategoryId }, MAX_LIST_LIMIT) ?? normalizeListSource(setting, all, MAX_LIST_LIMIT);
  }
  if (props.source === "selected") return idsOf(props.productIds);
  const source = { ...common, sort: props.sort, category: props.categoryId, category_index: props.categoryIndex };
  return normalizeListSource(setting, { ...source, source: props.source }, MAX_LIST_LIMIT) ?? normalizeListSource(setting, { ...source, source: "newest" }, MAX_LIST_LIMIT);
}

/** Hand-picked products the list shows only a part of: which part depends on the store's order. */
function cutsPicks(node: ComponentNode): boolean {
  if (node.type !== "productList" || node.props.source !== "selected") return false;
  const ids = idsOf(node.props.productIds);
  const shown = normalizeListSource("product_list", { source: "newest", limit: node.props.limit, offset: node.props.offset }, MAX_LIST_LIMIT)!;
  return Boolean(shown.offset) || ids.length > shown.limit;
}

const drawList: NodeHandler["draw"] = (node, d) => {
  const { pad, options } = d;
  const { setting, item, id, label } = LIST_TYPES[node.type as DataListType];
  const value = listValue(node);
  const own = textOf(node, "label", options.defaultLocale);
  // A source is the file's default too, so a copy of the code shows records at once; picked ids are this store's.
  const def: { type: SettingType; label: Text } & Record<string, unknown> = { type: setting, label: own.ar && own.en ? own : label, ...(!Array.isArray(value) && { default: value }) };
  const path = d.addField(id, def, value);
  const optional = node.props.optional === true;
  d.lists.push({ path, optional });

  const rail = isRail(node);
  const row = rail || isPhoneRail(node);
  if (row) {
    const cards = `.${d.name} > *`;
    const phone: Decls = { "flex-basis": node.type === "categoryList" ? "44%" : "min(72%, 280px)" };
    if (rail) {
      d.rule(null, cards, ROW_CARD);
      d.rule(null, `.${d.name}::-webkit-scrollbar`, { display: "none" });
      d.rule("@media (min-width: 1024px)", cards, { "flex-basis": "calc((100% - 72px) / 4)" });
      d.rule("@media (min-width: 768px) and (max-width: 1023px)", cards, { "flex-basis": "calc((100% - 32px) / 3)" });
      d.rule(PHONE, cards, phone);
    } else {
      d.rule(PHONE, cards, { ...ROW_CARD, ...phone });
      d.rule(PHONE, `.${d.name}::-webkit-scrollbar`, { display: "none" });
    }
  }

  const wrap = (optional ? 1 : 0) + (rail ? 1 : 0);
  const at = "  ".repeat(d.depth + wrap);
  const lines = [
    `${at}<div ${d.attrs}${rail ? " data-rail" : ""}${row ? " data-sf-rail" : ""}>`,
    `${at}  {% for ${item} in ${path} %}`,
    d.kids(d.depth + wrap + 2),
    `${at}  {% endfor %}`,
    `${at}</div>`,
  ];
  if (rail) {
    const outer = at.slice(2);
    lines.unshift(`${outer}<div class="${d.helper("rail", { position: "relative", "min-width": "0" })}" data-rail-wrap>`);
    lines.push(railArrow(d, at, "previous"), railArrow(d, at, "next"), `${outer}</div>`);
  }
  if (!optional) return lines.join("\n");
  return [`${pad}{% if ${path}.size > 0 %}`, ...lines, `${pad}{% endif %}`].join("\n");
};

function railArrow(d: DrawContext, at: string, to: "previous" | "next"): string {
  const arrow = d.helper("rail-arrow", {
    position: "absolute", top: "34%", "z-index": "10", display: "grid", "place-items": "center", width: "2.75rem", height: "2.75rem", translate: "0 -50%",
    border: "1px solid var(--sf-line)", "border-radius": "999px", background: "var(--sf-paper)", color: "var(--sf-ink)",
    "box-shadow": "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)", transition: "background-color .15s",
  });
  d.helper("rail-arrow", { background: "var(--sf-shelf)" }, ":hover");
  d.rule(PHONE, `.${arrow}`, { display: "none" });
  const back = to === "previous";
  const side = d.helper(`rail-arrow--${to}`, { [back ? "inset-inline-start" : "inset-inline-end"]: "-1.25rem" });
  const icon = d.helper("rail-icon", { width: "1rem", height: "1rem" });
  // Back points to the start side: right in Arabic, left in English.
  d.helper(`rail-arrow--${to}`, { scale: "-1 1" }, `${back ? ":dir(rtl)" : ":dir(ltr)"} .${icon}`);
  return `${at}<button class="${arrow} ${side}" data-rail-step="${back ? -1 : 1}" aria-label="{{ '${to}' | t }}">${iconSvg("arrow-left", d, icon)}</button>`;
}

// ---------------------------------------------------------------------------
// Card buttons
// ---------------------------------------------------------------------------

const ADD_LABEL: Text = { ar: "أضف إلى السلة", en: "Add to Cart" };
const SOLID: Decls = { background: "var(--sf-brand)", color: "var(--sf-brand-ink)" };
const SOLID_HOVER: Decls = { background: "color-mix(in srgb, var(--sf-brand) 86%, #000)" };
/** The solid button, then what each other look changes. */
const LOOKS: Record<Exclude<AddToCartLook, "button">, { css: Decls; hover: Decls }> = {
  outline: { css: { border: "1.5px solid var(--sf-brand)", background: "transparent", color: "var(--sf-brand)" }, hover: { background: "color-mix(in srgb, var(--sf-brand) 8%, transparent)" } },
  icon: { css: { width: "2.25rem", height: "2.25rem", padding: "0" }, hover: SOLID_HOVER },
  text: {
    css: { height: "auto", padding: "0", "border-radius": "0", background: "transparent", color: "var(--sf-brand)", "font-weight": "500", "text-decoration-line": "underline", "text-underline-offset": "4px" },
    hover: { background: "transparent", opacity: "0.8" },
  },
};

const drawAddToCart: NodeHandler["draw"] = (node, d) => {
  const look = addToCartLook(node.props.look);
  const classes = [
    d.helper("add-button", {
      display: "inline-flex", "align-items": "center", "justify-content": "center", "flex-shrink": "0", gap: "0.375rem", height: "2rem", "padding-inline": "0.75rem",
      "border-radius": "999px", ...SOLID, "font-size": "0.875rem", "font-weight": "600", "line-height": "calc(1.25 / 0.875)", "white-space": "nowrap", cursor: "pointer",
    }),
  ];
  const states = classes[0]!;
  d.helper("add-button", SOLID_HOVER, ":hover");
  d.helper("add-button", { "flex-direction": "row-reverse" }, ":dir(rtl)");
  d.helper("add-button", { opacity: "0.5", "pointer-events": "none" }, '[aria-disabled="true"]');
  d.helper("add-button", { opacity: "0.5", "pointer-events": "none" }, '[aria-busy="true"]');
  if (look !== "button") {
    classes.push(d.helper(`add-button--${look}`, LOOKS[look].css));
    d.helper(`add-button--${look}`, LOOKS[look].hover, ":hover");
    if (look === "icon") d.rule(PHONE, `.${states}--icon`, { width: "2rem", height: "2rem" });
  }
  // A full-width node stretches its button too.
  if (normalizeStyle(node.style).width === "100%") classes.push(d.helper("add-button--wide", { flex: "1" }));
  const size = d.helper("add-icon", { width: "1rem", height: "1rem", "flex-shrink": "0" });
  d.rule(PHONE, `.${size}`, { width: "0.875rem", height: "0.875rem" });
  const cart = look === "text" ? "" : iconSvg("shopping-cart", d, size);
  const label = d.once("add_to_cart", () => d.addField("add_to_cart", { type: "text", label: { ar: "نص زر السلة", en: "Cart button text" } }, ADD_LABEL));
  const { pad } = d;
  const open = `${pad}    <button class="${classes.join(" ")}"`;
  const action = `data-tl-action="add-to-cart" data-tl-product="{{ product.id }}"`;
  // A product with options goes to its own page: that is where its stock shows too.
  return [
    `${pad}<div ${d.attrs}>`,
    `${pad}  {% if product.available or product.has_options %}`,
    look === "icon" ? `${open} ${action} aria-label="{{ ${label} }}">${cart}</button>` : `${open} ${action}>${cart}<span>{{ ${label} }}</span></button>`,
    `${pad}  {% else %}`,
    look === "icon" ? `${open} aria-disabled="true" aria-label="{{ 'out_of_stock' | t }}">${cart}</button>` : `${open} aria-disabled="true">{{ 'out_of_stock' | t }}</button>`,
    `${pad}  {% endif %}`,
    `${pad}</div>`,
  ].join("\n");
};

const drawWishlist: NodeHandler["draw"] = (_node, d) => {
  const heart = d.helper("heart-button", {
    display: "inline-flex", "align-items": "center", "justify-content": "center", width: "2.25rem", height: "2.25rem", border: "1px solid var(--sf-line)", "border-radius": "999px",
    background: "var(--sf-paper)", color: "var(--sf-ink)", cursor: "pointer",
  });
  d.helper("heart-button", { background: "var(--sf-shelf)" }, ":hover");
  const icon = d.helper("heart-icon", { width: "1rem", height: "1rem" });
  // In the shopper's wishlist (set by the store): a filled red heart.
  d.helper("heart-button", { color: "oklch(63.7% 0.237 25.331)", fill: "currentColor" }, `[aria-pressed="true"] .${icon}`);
  return [
    `${d.pad}<div ${d.attrs}>`,
    `${d.pad}  <button class="${heart}" data-tl-action="wishlist" data-tl-product="{{ product.id }}" aria-label="{{ 'add_to_wishlist' | t }}">${iconSvg("heart", d, icon)}</button>`,
    `${d.pad}</div>`,
  ].join("\n");
};

const list: NodeHandler = { base: listBase, blocker: (node) => (isPaginated(node) || cutsPicks(node) ? "products" : null), draw: drawList };
/** Outside a product list there is no product to add (the product page's own is its buy box). */
const button = (draw: NodeHandler["draw"]): NodeHandler => ({ base: { css: { display: "flex" } }, draw });

export const LISTS: Handlers = { productList: list, categoryList: list, postList: list, addToCart: button(drawAddToCart), wishlistButton: button(drawWishlist) };
/** Elements that act on the product of the card around them. */
export const NEEDS_PRODUCT = new Set(["addToCart", "wishlistButton"]);
