/**
 * Buttons and links of a pasted page (code-blocks design §4.8). Buy and
 * add-to-cart ones sell the section's picked product, and lead to the products
 * page while none is picked; cart links open the cart; the others get the
 * place the page meant, or a note that they need one.
 */
import { classList, elements, hasAncestor, hints, remove, textOf, type El } from "./dom";
import { clickHandlers, clickTarget } from "./behaviours";
import { usableImageUrl } from "./css";
import { BUY_WORDS, CART_PLACE, CART_WORDS, note, renameTag, SHOP_WORDS, type Page } from "./page";

export const PRODUCT_SETTING = "product";
/** Marks a buy button until its section is written (it names the section's own setting). */
export const BUY_ATTR = "data-tl-buy";

const PRODUCTS_PAGE = "/products";

export const buttonText = (el: El): string => (textOf(el, 120) || el.attrs.get("aria-label") || el.attrs.get("title") || "").slice(0, 120);

/** "cart" or "buy" when the words of a button mean it. */
export function buyKind(el: El): "add-to-cart" | "buy-now" | null {
  const text = buttonText(el).replace(/[^\p{L}\p{N}\s,'+-]/gu, " ").replace(/\s+/g, " ").trim();
  if (!text || text.length > 60) return null;
  if (CART_WORDS.test(text)) return "add-to-cart";
  return BUY_WORDS.test(text) ? "buy-now" : null;
}

type Target = { href: string; known: boolean };

/** A link of the page as a store link. `known: false` when it led to a file only that page had. */
export function storeHref(raw: string | undefined, text: string, ids: ReadonlySet<string>): Target {
  const href = (raw ?? "").replace(/\s+/g, "");
  if (/^(?:mailto|tel|sms|whatsapp):/i.test(href)) {
    const scheme = href.split(":")[0]!.toLowerCase();
    if (scheme === "mailto" || scheme === "tel") return { href, known: true };
    if (scheme === "whatsapp") {
      const phone = /phone=(\+?\d{6,15})/.exec(href)?.[1];
      if (phone) return { href: `https://wa.me/${phone.replace("+", "")}`, known: true };
    }
    return { href: "#", known: false };
  }
  if (/^https?:\/\//i.test(href) && !/^https?:\/\/(?:www\.)?(?:example\.(?:com|org)|yourstore|your-?domain|yourwebsite|localhost)/i.test(href)) return { href, known: true };
  if (/^\/\/[a-z0-9]/i.test(href)) return { href: usableImageUrl(href) ?? `https:${href}`, known: true };
  if (/^#[^\s#]+$/.test(href)) {
    let id = href.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      // As written.
    }
    if (ids.has(id)) return { href, known: true };
    if (/^(?:top|home|hero|main)$/i.test(id)) return { href: "/", known: true };
  }
  const words = `${text} ${href.replace(/^#/, "").replace(/\.(?:html?|php|aspx)(?=$|[?#])/i, "")}`;
  if (/(?:^|[/\s])(?:index|home)$|^\s*(?:home|الرئيسية|الرئيسيه)\b|^(?:home|الرئيسية)/i.test(words.trim()) && text.length < 30) return { href: "/", known: true };
  if (CART_PLACE.test(text) || /(?:^|\/)(?:cart|basket)$/i.test(href.replace(/\.html?$/i, ""))) return { href: "/cart", known: true };
  if (SHOP_WORDS.test(words) || /(?:^|[/\s])(?:shop|products?|store|collections?|category|categories)(?:$|[/?\s-])/i.test(words)) return { href: PRODUCTS_PAGE, known: true };
  return { href: "#", known: false };
}

/** Writes a buy button's attributes: without JavaScript, or with no product picked, it is a plain link. */
export function writeBuyButton(el: El, product: string): void {
  const action = el.attrs.get(BUY_ATTR);
  if (!action) return;
  el.attrs.delete(BUY_ATTR);
  el.liquidAttrs.set("href", `{% if ${product} %}{{ ${product}.url }}{% else %}{{ routes.collections_url }}{% endif %}`);
  el.rawAttrs = `{% if ${product} %}data-tl-action="${action}" data-tl-product="{{ ${product}.id }}"{% endif %}`;
}

const insideLink = (el: El) => hasAncestor(el, (a) => a.tag === "a" || a.tag === "button" || a.tag === "summary");

/** `cards`: product cards that stay as they are. Their buttons sell different things, so none is the section's product. */
export function convertButtons(page: Page, cards: ReadonlySet<El>): void {
  const all = elements(page.root);
  const clicks = clickHandlers(page);
  const ids = new Set(all.map((el) => el.attrs.get("id") ?? "").filter(Boolean));
  for (const el of all) {
    if (!el.parent || (el.tag !== "a" && el.tag !== "button") || el.attrs.has("data-tl-action") || el.rawAttrs || el.liquidAttrs.has("href")) continue;
    const text = buttonText(el);
    const raw = el.tag === "a" ? el.attrs.get("href") : undefined;
    const external = /^\s*(?:https?:|\/\/|tel:|mailto:|whatsapp:)/i.test(raw ?? "") && storeHref(raw, text, ids).known;
    const name = `${hints(el)} ${text}`.trim();

    // A cart icon in the header, with its count.
    const count = elements(el).find((c) => /count|badge|qty|quantity|num/.test(hints(c)) && /^\d{0,3}$/.test(textOf(c, 5)));
    const looksLikeCart = text.length < 25 && (CART_PLACE.test(text) || CART_PLACE.test(hints(el)) || /cart|basket|سلة|السلة/i.test(el.attrs.get("aria-label") ?? "") || (count !== undefined && /cart/.test(`${hints(count)} ${el.attrs.get("onclick") ?? ""}`)));
    if (!external && looksLikeCart && !CART_WORDS.test(text) && !/checkout/i.test(text)) {
      if (el.tag === "button") renameTag(page, el, "a");
      el.attrs.set("href", "/cart");
      if (count) count.attrs.set("data-tl-cart-count", "");
      continue;
    }

    const kind = external ? null : buyKind(el);
    const inCard = kind !== null && hasAncestor(el, (a) => cards.has(a));
    // "Order now" in a menu that leads to the page's own order part.
    const inMenu = kind !== null && /^#./.test(raw ?? "") && ids.has(raw!.slice(1)) && hasAncestor(el, (a) => /^(?:nav|header)$/.test(a.tag));
    if (kind && !inMenu && !insideLink(el)) {
      if (el.tag === "button") renameTag(page, el, "a");
      if (inCard) {
        el.attrs.set("href", PRODUCTS_PAGE);
        continue;
      }
      el.attrs.delete("href");
      el.attrs.delete("target");
      el.attrs.set(BUY_ATTR, kind);
      continue;
    }

    if (el.tag === "a") {
      const target = storeHref(raw, text, ids);
      el.attrs.set("href", target.href);
      if (!/^https?:/i.test(target.href)) el.attrs.delete("target");
      if (!target.known) note(page, "buttons_need_link", el);
      continue;
    }

    // <button>: a link when the page says where it goes.
    const wanted = clickTarget(page, el, clicks);
    const target = wanted ? storeHref(wanted, text, ids) : SHOP_WORDS.test(text) && text.length < 40 ? { href: PRODUCTS_PAGE, known: true } : null;
    if (target?.known && !insideLink(el)) {
      renameTag(page, el, "a");
      el.attrs.set("href", target.href);
    } else if (!text && !elements(el).some((c) => c.tag === "svg" || c.tag === "img")) {
      // An empty control (a dot, a burger whose menu is gone).
      if (!classList(el).length) remove(el);
    } else if (name) {
      note(page, "buttons_need_link", el);
    }
  }

  // Inside a section with its own count ("3 items in your cart") nothing else is filled by a script.
  for (const el of elements(page.root)) {
    if (/(?:^|[\s_-])cart-?(?:count|badge|items|total-items)(?:$|[\s_-])/.test(hints(el)) && /^\d{0,3}$/.test(textOf(el, 5)) && !el.attrs.has("data-tl-cart-count")) el.attrs.set("data-tl-cart-count", "");
  }
}
