/**
 * The demo phone, email, WhatsApp and profile links of library sections as
 * Liquid (ROADMAP F-121). The renderer swaps them for the store's own and
 * hides what the store has none of (`elements/store-contact.ts`); here the
 * same functions are asked with a store that has everything and one that has
 * nothing, so this file holds no rule of its own.
 */
import type { ComponentNode } from "../../config/schema";
import type { RenderContext } from "../../core/types";
import { contactHref, contactRowGone, contactText, storeSocialLinks, withStoreContact } from "../../elements/store-contact";
import { SOCIAL_PLATFORMS } from "../../social/platforms";
import { escapeAttribute } from "../liquid-objects";
import { NO_CONTACT, str } from "./types";

const FULL = {
  locale: "en",
  store: {
    name: "",
    contact: { phone: "+441111111111", whatsapp: "+442222222222", email: "full@store.test" },
    social: SOCIAL_PLATFORMS.map((p) => ({ platform: p.key, url: `https://${p.domains[0]}/${p.key === "whatsapp" ? "443333333333" : "full-store"}` })),
  },
} as unknown as RenderContext;

/** A value of the store: how Liquid prints it and how it asks whether the store has one. */
type StoreValue = { print: string; has: string; needs?: string };

const PHONE: StoreValue = { print: "{{ shop.phone | default: shop.whatsapp_number }}", has: "shop.phone or shop.whatsapp_number" };
const EMAIL: StoreValue = { print: "{{ shop.email }}", has: "shop.email" };

/** A demo phone or email; undefined for any other text. */
function demoText(text: string): StoreValue | undefined {
  const value = contactText(text, FULL);
  return value === undefined ? undefined : value === "full@store.test" ? EMAIL : PHONE;
}

function demoHref(href: string): StoreValue | undefined {
  const value = contactHref(href, FULL);
  if (value === undefined || value === null) return undefined;
  const link = (name: string, rest = ""): StoreValue => ({ print: `{{ shop.${name} }}${escapeAttribute(rest)}`, has: `shop.${name}` });
  if (value.startsWith("tel:")) return link("phone_url");
  if (value.startsWith("mailto:")) return link("email_url");
  const platform = storeSocialLinks(FULL).find((s) => s.url === value)?.platform;
  if (platform && platform !== "whatsapp") return { print: `{{ ${platform}.url }}`, has: platform, needs: platform };
  return link("whatsapp_url", value.slice(value.indexOf("?") < 0 ? value.length : value.indexOf("?")));
}

/** The node's demo values, for the types whose values the renderer swaps. */
function demoOf(node: ComponentNode): { text?: StoreValue; href?: StoreValue } {
  const swapped = withStoreContact(node, node.props, FULL);
  if (!swapped) return {};
  return {
    text: swapped.text === node.props.text ? undefined : demoText(str(node.props.text)),
    href: swapped.href === node.props.href ? undefined : demoHref(str(node.props.href)),
  };
}

/** What prints in place of this node's text: the store's own phone or email. Undefined: its own text. */
export const contactTextOf = (node: ComponentNode): string | undefined => demoOf(node).text?.print;

const IMPLIES_TEXT = new Set(["shop.phone_url", "shop.email_url"]);

/** This node's contact value can't be written the same. */
export function contactBlocked(node: ComponentNode): boolean {
  const { text, href } = demoOf(node);
  // Demo in one language only.
  const translations = Object.values((node.props.translations ?? {}) as Record<string, Record<string, unknown> | undefined>);
  const mixed = translations.some((own) => {
    const other = demoOf({ ...node, props: { ...node.props, ...own } });
    return other.text?.print !== text?.print || other.href?.print !== href?.print;
  });
  return (
    mixed ||
    (href !== undefined && /\{[{%]/.test(str(node.props.href))) ||
    // Shown only when the store has both: a phone and, apart from it, a WhatsApp chat or a profile.
    (text !== undefined && href !== undefined && !IMPLIES_TEXT.has(href.has)) ||
    // A hidden item would leave its space in the list.
    (node.type === "listItem" && text !== undefined)
  );
}

/**
 * `href="…"` of a link to the store's own contact, or undefined. A store
 * without it keeps a photo's link block, unlinked (the renderer does).
 */
export function contactLink(node: ComponentNode): string | undefined {
  const value = demoOf(node).href;
  if (!value) return undefined;
  const attrs = `href="${value.print}"${/^https?:/i.test(str(node.props.href)) ? ` target="_blank" rel="noopener"` : ""}`;
  return withStoreContact(node, node.props, NO_CONTACT) === null ? attrs : `{% if ${value.has} %}${attrs}{% endif %}`;
}

/** The platform whose link this node needs (`{% assign instagram = … %}` at the top of the file). */
export const contactNeeds = (node: ComponentNode): string | undefined => demoOf(node).href?.needs;

/** When the store shows this node, as a Liquid condition; null: always. */
export function contactShown(node: ComponentNode): string | null {
  const own = ownCondition(node);
  if (own) return own;
  const all = rowConditions(node, 0);
  return all.length ? [...new Set(all.flatMap((condition) => condition.split(" or ")))].join(" or ") : null;
}

function ownCondition(node: ComponentNode): string | null {
  if (withStoreContact(node, node.props, NO_CONTACT) !== null) return null;
  const { text, href } = demoOf(node);
  return (href ?? text)?.has ?? null;
}

/** A row goes with the last of its contact values; icons don't count. */
function rowConditions(node: ComponentNode, depth: number): string[] {
  if (!contactRowGone(node, NO_CONTACT, depth)) return [];
  return node.children.flatMap((child) => {
    if (child.type === "icon") return [];
    const own = ownCondition(child);
    return own ? [own] : rowConditions(child, depth + 1);
  });
}
