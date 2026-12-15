/**
 * The link picker of the inspector (a button's "where does it go"): a stored
 * link is still one plain string, and these turn it into a choice the seller
 * understands and back. The paths are the storefront's own:
 * `/products/<slug>` (catalog.server.ts, liquid `product.url`),
 * `/products?category=<id>` (`menuItemHref`), a page `/<slug>`
 * (`bottomNavHref`), the shop `/products` and home `/` (`BOTTOM_NAV_FIXED`).
 * Pure.
 */
import { hasDangerousScheme, isHttpOrRelativeUrl } from "@workspace/store-sections/config";
import { safeHref, whatsappHref } from "@workspace/store-sections/render";

export const LINK_KINDS = ["home", "shop", "product", "category", "page", "whatsapp", "phone", "email", "web"] as const;
export type LinkKind = (typeof LINK_KINDS)[number];

/**
 * A Liquid `url` setting keeps only http(s) links and store paths (the section
 * schema drops `tel:` and `mailto:`), so it offers no phone or email choice.
 */
export const LIQUID_LINK_KINDS: readonly LinkKind[] = LINK_KINDS.filter((kind) => kind !== "phone" && kind !== "email");

export type LinkTarget =
  | { kind: "home" }
  | { kind: "shop" }
  | { kind: "product"; slug: string }
  | { kind: "category"; categoryId: string }
  | { kind: "page"; slug: string }
  | { kind: "whatsapp"; phone: string }
  | { kind: "phone"; phone: string }
  | { kind: "email"; email: string }
  | { kind: "web"; url: string };

export const MAX_LINK_LENGTH = 2048;

const HOME = "/";
const SHOP = "/products";
/** First path parts that are storefront routes, never a page of the store. */
const ROUTE_SEGMENTS = new Set(["products", "cart", "search", "profile", "blog", "brands", "catalog", "cms", "pages", "auth", "orders", "souq", "d", "api"]);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function decode(part: string): string | null {
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
}

/** The digits of a phone number, with a leading "+" kept ("+20 100-123" → "+20100123"). */
function phoneText(phone: string): string {
  const trimmed = phone.trim();
  return (trimmed.startsWith("+") ? "+" : "") + trimmed.replace(/\D/g, "");
}

/**
 * The stored link of a choice, or null while the choice is incomplete or not
 * a link a store may use (an unsafe scheme, a bad number or email).
 * `httpOnly`: a web address must be http(s) or a store path (a Liquid `url` setting).
 */
export function buildLinkUrl(target: LinkTarget, options: { httpOnly?: boolean } = {}): string | null {
  switch (target.kind) {
    case "home":
      return HOME;
    case "shop":
      return SHOP;
    case "product": {
      const slug = target.slug.trim();
      return slug ? `${SHOP}/${encodeURIComponent(slug)}` : null;
    }
    case "category": {
      const id = target.categoryId.trim();
      return id ? `${SHOP}?category=${encodeURIComponent(id)}` : null;
    }
    case "page": {
      const slug = target.slug.trim();
      return slug && !ROUTE_SEGMENTS.has(slug) ? `/${encodeURIComponent(slug)}` : null;
    }
    case "whatsapp":
      return whatsappHref(target.phone);
    case "phone": {
      const phone = phoneText(target.phone);
      return /^\+?\d{3,15}$/.test(phone) ? `tel:${phone}` : null;
    }
    case "email": {
      const email = target.email.trim();
      return EMAIL.test(email) && email.length <= 254 ? `mailto:${email}` : null;
    }
    case "web": {
      const url = target.url.trim();
      if (!url || url.length > MAX_LINK_LENGTH || hasDangerousScheme(url)) return null;
      if (options.httpOnly) return isHttpOrRelativeUrl(url) ? url : null;
      return safeHref(url) === null ? null : url;
    }
  }
}

/**
 * The choice a stored link stands for; anything it doesn't know (another
 * site, a path with a query) is a "web address" holding the link as it is.
 * `pageSlugs`: the store's pages; a one-part path that is none of them stays a web address.
 */
export function parseLinkTarget(value: unknown, options: { pageSlugs?: ReadonlySet<string> } = {}): LinkTarget {
  const url = typeof value === "string" ? value.trim() : "";
  const web: LinkTarget = { kind: "web", url };
  if (!url || hasDangerousScheme(url)) return web;
  if (url === HOME) return { kind: "home" };
  if (url === SHOP || url === `${SHOP}/`) return { kind: "shop" };

  const product = /^\/products\/([^/?#]+)\/?$/.exec(url);
  if (product?.[1]) {
    const slug = decode(product[1]);
    return slug ? { kind: "product", slug } : web;
  }
  const category = /^\/products\?category=([^&#]+)$/.exec(url);
  if (category?.[1]) {
    const categoryId = decode(category[1]);
    return categoryId ? { kind: "category", categoryId } : web;
  }
  const page = /^\/([^/?#]+)\/?$/.exec(url);
  if (page?.[1]) {
    const slug = decode(page[1]);
    if (!slug || ROUTE_SEGMENTS.has(slug)) return web;
    if (options.pageSlugs && !options.pageSlugs.has(slug)) return web;
    return { kind: "page", slug };
  }

  const whatsapp = /^https?:\/\/(?:www\.)?wa\.me\/(\d{8,15})\/?$/i.exec(url);
  if (whatsapp?.[1]) return { kind: "whatsapp", phone: `+${whatsapp[1]}` };
  const phone = /^tel:(\+?[\d\s-]{3,20})$/i.exec(url);
  if (phone?.[1]) return { kind: "phone", phone: phone[1].replace(/[\s-]/g, "") };
  const email = /^mailto:([^?#]+)$/i.exec(url);
  if (email?.[1] && EMAIL.test(email[1])) return { kind: "email", email: email[1] };
  return web;
}

/** The empty choice of a kind (when the seller switches to it). */
export function emptyLinkTarget(kind: LinkKind): LinkTarget {
  switch (kind) {
    case "home":
    case "shop":
      return { kind };
    case "product":
    case "page":
      return { kind, slug: "" };
    case "category":
      return { kind, categoryId: "" };
    case "whatsapp":
    case "phone":
      return { kind, phone: "" };
    case "email":
      return { kind, email: "" };
    case "web":
      return { kind, url: "" };
  }
}
