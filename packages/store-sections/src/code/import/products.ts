/**
 * Product grids (code-blocks design §4.10): two or more sibling cards, each
 * with a picture and a price. With store products on, the first card becomes
 * the loop's template and the others go; what the card said about its own
 * product (its words, stars, "best seller") is never repeated on another one.
 */
import {
  childEls, classList, collapse, createEl, createLiquid, createText, elements, escapeAttr, hasAncestor, hints, isBlank, remove, replaceWith, setChildren, textNodes, textOf, type El, type TextNode,
} from "./dom";
import { buyKind } from "./buttons";
import { note, PRICE, priceNumber, renameTag, type Page } from "./page";

export type ProductGrid = { list: El; cards: El[] };

const EMOJI = /^(?:\p{Extended_Pictographic}|\u200d|\ufe0f|\s){1,12}$/u;
const isEmoji = (node: TextNode) => !isBlank(node.text) && EMOJI.test(node.text.trim());
const hasBackground = (el: El) => /background(?:-image)?\s*:[^;]{0,500}url\(/i.test((el.attrs.get("style") ?? "").slice(0, 8000));

/** The card's picture: an `<img>`, a box with a background photo, or the emoji an AI page puts in its place. */
function pictureOf(card: El): El | TextNode | null {
  const inside = elements(card);
  return inside.find((el) => el.tag === "img") ?? [card, ...inside].find(hasBackground) ?? textNodes(card).find((t) => isEmoji(t) && !buyKindAround(t)) ?? null;
}
const buyKindAround = (node: TextNode) => hasAncestor(node, (a) => a.tag === "button" || (a.tag === "a" && buyKind(a) !== null));

const PRICE_ONLY = new RegExp(`^\\s*(?:(?:from|only|now|was|price|السعر|فقط|بدل|بدلا من|بدلاً من|يبدأ من|من)?[\\s:]*)(?:${PRICE.source})\\s*(?:فقط|only)?\\s*$`, "i");

function isCard(el: El): boolean {
  if (/^(?:a|div|article|li|section|figure|span)$/.test(el.tag) && !/price|plan/.test(classList(el).join(" ").replace(/price-?card/g, "plan"))) {
    const text = textOf(el, 700);
    return text.length < 600 && priceNumber(text) !== null && pictureOf(el) !== null;
  }
  return false;
}

/** Lists of product cards, outermost first. */
export function findProductGrids(page: Page): ProductGrid[] {
  const grids: ProductGrid[] = [];
  const found = new Set<El>();
  for (const list of [page.root, ...elements(page.root)]) {
    if (hasAncestor(list, (a) => found.has(a))) continue;
    const children = childEls(list);
    if (children.length < 2) continue;
    const kinds = new Map<string, El[]>();
    for (const child of children) {
      const key = `${child.tag}.${classList(child).find((c) => !/active|featured|sale|new|delay/.test(c)) ?? ""}`;
      const same = kinds.get(key);
      if (same) same.push(child);
      else kinds.set(key, [child]);
    }
    const largest = [...kinds.values()].sort((a, b) => b.length - a.length)[0]!;
    if (largest.length < 2) continue;
    const cards = largest.filter(isCard);
    // A card inside a card's row ("image" + "details") is one card, not a grid of two.
    if (cards.length >= 2 && cards.length >= largest.length - 1) {
      grids.push({ list, cards });
      found.add(list);
    }
  }
  return grids;
}

const SALE_BADGE = /^\s*-?\s*[\d٠-٩]{1,2}\s*%\s*(?:off|خصم|-)?\s*$|^\s*(?:خصم|وفر|save|off)\s*-?[\d٠-٩]{1,2}\s*%\s*$|^\s*(?:sale|تخفيض|خصم|عرض خاص|special offer)!?\s*$/i;
/** Single-spaced first: the pattern's two runs of white space would try every split of a long one. */
const isSaleBadge = (text: string) => SALE_BADGE.test(collapse(text).slice(0, 80));
const STARS = /[★☆⭐]|\b[0-5]\.\d\b\s*(?:\(|\/\s*5)|^\(?[\d,.]{1,8}\)?\s*(?:reviews?|تقييم|ratings?)\)?$|^\([\d,.kK+]{1,8}\)$/;

const wrapIf = (el: El, condition: string) => {
  const parent = el.parent;
  if (!parent) return;
  const at = parent.children.indexOf(el);
  const open = createLiquid(`{% if ${condition} %}`);
  const close = createLiquid("{% endif %}");
  open.parent = close.parent = parent;
  parent.children.splice(at, 1, open, el, close);
};

/** Takes out an element, and the boxes that then hold nothing, up to the card. */
function drop(el: El, card: El): void {
  let at = el.parent;
  remove(el);
  while (at && at !== card && at.parent && !at.children.some((c) => c.kind !== "text" || !isBlank(c.text))) {
    const next: El = at.parent;
    remove(at);
    at = next;
  }
}

const isOldPrice = (page: Page, el: El): boolean =>
  /^(?:s|del|strike)$/.test(el.tag) ||
  /line-through|(?:^|[\s_-])(?:old|was|before|original|compare|previous|regular|strike)/.test(hints(el)) ||
  /line-through/.test(`${page.styles.read(el).get("text-decoration")?.value ?? ""} ${page.styles.read(el).get("text-decoration-line")?.value ?? ""}`);

/** `<span>299</span> <small>EGP</small>` and `EGP 299`: every price of the card, smallest element first. */
function findPrices(page: Page, card: El): { el: El | null; text: TextNode | null; value: number; old: boolean }[] {
  const found: { el: El | null; text: TextNode | null; value: number; old: boolean }[] = [];
  const seen = new Set<El>();
  const old = (el: El) => isOldPrice(page, el) || hasAncestor(el, (a) => a !== card && !hasAncestor(card, (c) => c === a) && isOldPrice(page, a) && priceNumber(textOf(a, 80)) === priceNumber(textOf(el, 80)));
  for (const text of textNodes(card)) {
    const value = priceNumber(text.text);
    if (value !== null && text.parent) found.push({ el: null, text, value, old: old(text.parent) });
  }
  if (found.length) return found;
  for (const el of elements(card).reverse()) {
    const whole = textOf(el, 60);
    if (whole.length > 40 || !PRICE_ONLY.test(whole) || [...seen].some((s) => hasAncestor(s, (a) => a === el))) continue;
    seen.add(el);
    found.unshift({ el, text: null, value: priceNumber(whole)!, old: old(el) });
  }
  return found;
}

const REMOVE_WORDS = /wish|favou?rite|heart|compare|quick|المفضلة/;

/** Turns `card` into the template of one `product`. */
function makeTemplate(page: Page, card: El): void {
  const picture = pictureOf(card);

  // Prices first: they tell which words are left.
  const prices = findPrices(page, card);
  const current = prices.filter((p) => !p.old);
  const marked = prices.filter((p) => p.old);
  // Two prices and no line through either: the higher one is the old one.
  if (!marked.length && current.length === 2 && current[0]!.value !== current[1]!.value) {
    const high = current[0]!.value > current[1]!.value ? 0 : 1;
    marked.push(...current.splice(high, 1));
  }
  const keep = new Set<El>();
  const write = (price: (typeof prices)[number], code: string): El | null => {
    const holder = price.el ?? price.text?.parent ?? null;
    if (price.el) setChildren(price.el, [createLiquid(code)]);
    else if (price.text) {
      const match = PRICE.exec(price.text.text)!;
      const lead = createText(price.text.text.slice(0, match.index).replace(/(?:only|now|فقط)/i, ""));
      replaceWith(price.text, lead, createLiquid(code));
    }
    if (holder) keep.add(holder);
    return holder;
  };
  current.forEach((price, i) => {
    if (i === 0) write(price, "{{ product.price | money }}");
    else if (price.text?.parent && price.text.parent !== card) drop(price.text.parent, card);
  });
  marked.forEach((price, i) => {
    const holder = write(price, "{{ product.compare_at_price | money }}");
    if (!holder) return;
    if (i > 0) drop(holder, card);
    else if (holder !== card) wrapIf(holder, "product.on_sale");
  });

  // Picture.
  if (picture?.kind === "el" && picture.tag === "img") {
    const img = picture;
    for (const name of ["srcset", "sizes", "src", "alt", "title"]) img.attrs.delete(name);
    img.liquidAttrs.set("src", "{{ product.featured_image.src }}");
    img.liquidAttrs.set("alt", "{{ product.title }}");
    const holder = img.parent!;
    const at = holder.children.indexOf(img);
    const classes = classList(img).filter((c) => /^[\w:./[\]-]+$/.test(c)).join(" ");
    const parts = [createLiquid("{% if product.featured_image %}"), img, createLiquid(`{% else %}{{ 'product' | placeholder_svg_tag: '${classes}' }}{% endif %}`)];
    holder.children.splice(at, 1, ...parts);
    for (const part of parts) part.parent = holder;
    // A second picture shown on hover.
    for (const other of elements(card)) if (other.tag === "img" && other !== img) drop(other, card);
  } else if (picture?.kind === "el") {
    const rest = escapeAttr((picture.attrs.get("style") ?? "").replace(/background(?:-image)?\s*:[^;]{0,2000}(?:;|$)/i, "").replace(/["<>{}]/g, "").trim());
    picture.attrs.delete("style");
    picture.liquidAttrs.set("style", `${rest ? `${rest.replace(/;?$/, ";")} ` : ""}{% if product.featured_image %}background-image: url('{{ product.featured_image.src }}'); background-size: cover; background-position: center{% endif %}`);
  } else if (picture) {
    // An emoji stood for the photo: the photo fills its box.
    const img = createEl("img", { style: "width: 100%; height: 100%; max-height: 100%; object-fit: cover; border-radius: inherit" });
    img.liquidAttrs.set("src", "{{ product.featured_image.src }}");
    img.liquidAttrs.set("alt", "{{ product.title }}");
    replaceWith(picture, createLiquid("{% if product.featured_image %}"), img, createLiquid("{% endif %}"));
  }

  // Buttons.
  const controls = elements(card).filter((el) => (el.tag === "button" || el.tag === "a") && el.parent);
  const buttons = controls.filter((el) => el.tag === "button");
  for (const el of controls) {
    const words = `${hints(el)} ${(el.attrs.get("aria-label") ?? "").toLowerCase()} ${(el.attrs.get("onclick") ?? "").toLowerCase()}`;
    const text = textOf(el, 80);
    const kind = buyKind(el) ?? (el.tag === "button" && (/cart/.test(words) || text === "+" || (buttons.length === 1 && !text)) && !REMOVE_WORDS.test(words) ? "add-to-cart" : null);
    if (kind) {
      if (el.tag === "button" && hasAncestor(el, (a) => a.tag === "a")) el.attrs.delete("onclick");
      for (const name of ["href", "onclick", "target"]) el.attrs.delete(name);
      if (el.tag === "a") el.liquidAttrs.set("href", "{{ product.url }}");
      if (!text && !el.attrs.get("aria-label")) el.liquidAttrs.set("aria-label", "{{ 'add_to_cart' | t }}");
      el.attrs.set("data-tl-action", kind);
      el.liquidAttrs.set("data-tl-product", "{{ product.id }}");
      keep.add(el);
    } else if (el.tag === "button" && (REMOVE_WORDS.test(words) || !text || text === "♡" || text === "❤")) {
      drop(el, card);
    } else if (el.tag === "button" && hasAncestor(el, (a) => a.tag === "a")) {
      renameTag(page, el, "span");
    } else {
      if (el.tag === "button") renameTag(page, el, "a");
      for (const name of ["href", "onclick", "target"]) el.attrs.delete(name);
      el.liquidAttrs.set("href", "{{ product.url }}");
      if (el.tag === "button" || (text && text.length < 30 && /view|details|see|more|عرض|التفاصيل|شاهد|المزيد/i.test(text))) keep.add(el);
    }
  }
  if (card.tag === "a") {
    card.attrs.delete("href");
    card.attrs.delete("target");
    card.liquidAttrs.set("href", "{{ product.url }}");
  }

  // Title: the first heading, else the longest of the first texts.
  const kept = (node: El | TextNode) => hasAncestor(node, (a) => keep.has(a)) || (node.kind === "el" && keep.has(node));
  const texts = () => textNodes(card).filter((t) => !isBlank(t.text) && !kept(t));
  const heading = elements(card).find((el) => /^h[1-6]$/.test(el.tag) && textOf(el, 5));
  const named = heading ?? elements(card).find((el) => /(?:^|[\s_-])(?:title|name)(?:$|[\s_-])|product-?(?:title|name)/.test(hints(el)) && textOf(el, 5) && !childEls(el).some((c) => childEls(c).length));
  const first = named ? null : texts().find((t) => t.text.trim().length > 3 && !isSaleBadge(t.text) && !STARS.test(t.text));
  const titleEl = named ?? first?.parent ?? null;
  if (titleEl) {
    const link = titleEl.tag === "a" ? titleEl : elements(titleEl).find((el) => el.tag === "a");
    const target = link ?? titleEl;
    const title = createLiquid("{{ product.title }}");
    if (!link && !hasAncestor(target, (a) => a.tag === "a") && card.tag !== "a" && target !== card) {
      const a = createEl("a", { style: "color: inherit; text-decoration: none" }, [title]);
      a.liquidAttrs.set("href", "{{ product.url }}");
      setChildren(target, [a]);
    } else if (first && target === card) replaceWith(first, title);
    else setChildren(target, [title]);
    keep.add(titleEl);
  }

  // The words about the old product.
  for (const text of texts()) {
    const holder = text.parent;
    if (!holder || isEmoji(text)) {
      if (holder) remove(text);
      continue;
    }
    if (isSaleBadge(text.text)) {
      const percent = /%/.test(text.text);
      replaceWith(text, createLiquid(percent ? "-{{ product.compare_at_price | minus: product.price | times: 100 | divided_by: product.compare_at_price | round }}%" : "{{ 'sale' | t }}"));
      if (holder !== card) wrapIf(holder, "product.on_sale");
      keep.add(holder);
    } else if (/^[\s\p{P}\p{S}]*$/u.test(text.text) && !STARS.test(text.text)) {
      // A separator.
    } else {
      remove(text);
      if (holder !== card && !holder.children.some((c) => c.kind !== "text" || !isBlank(c.text))) drop(holder, card);
    }
  }
  // Drawn stars, a colour row and the like belonged to that product too.
  for (const el of elements(card)) {
    if (el.parent && !kept(el) && /rating|stars?|review|swatch|colors?-|sizes?(?:$|[\s_-])|stock/.test(hints(el)) && !elements(el).some((c) => keep.has(c) || c === picture) && !hasLiquid(el)) drop(el, card);
  }
}

const hasLiquid = (el: El): boolean => el.liquidAttrs.size > 0 || el.rawAttrs !== "" || el.children.some((c) => c.kind === "liquid" || (c.kind === "el" && hasLiquid(c)));

/** The list setting of a grid, until its section is written. */
export const GRID_ATTR = "data-tl-grid";

/** Replaces the cards with one, inside `{% for product in … %}` (the setting's name is filled when the section is written). */
export function useStoreProducts(page: Page, grids: readonly ProductGrid[]): void {
  for (const { list, cards } of grids) {
    const [card, ...others] = cards as [El, ...El[]];
    // The fullest of the first cards shows how an old price looks.
    const best = cards.slice(0, 8).find((c) => findPrices(page, c).length > 1);
    if (best && best !== card) {
      const at = card.parent!.children.indexOf(card);
      remove(best);
      card.parent!.children.splice(at, 0, best);
      best.parent = list;
    }
    const template = best ?? card;
    for (const other of [card, ...others]) if (other !== template) remove(other);
    makeTemplate(page, template);
    for (const name of ["id", "data-id", "data-category", "data-price", "data-product-id"]) template.attrs.delete(name);
    template.attrs.set(GRID_ATTR, String(cards.length));
    note(page, "store_products_used", list, cards.length);
  }
}
