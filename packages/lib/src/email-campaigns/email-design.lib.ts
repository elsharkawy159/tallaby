/**
 * The design of a campaign email (ROADMAP.md F-198, 0236): a look and a list
 * of blocks, saved in `store_email_campaigns.design`. Pure, safe on the client.
 *
 * What a seller can put in an email is fixed here, for everyone's safety:
 * text only (never HTML), no links in any text, buttons and pictures that lead
 * only to the store's own pages, pictures only from the store's own media
 * library. The footer is not a block: it always comes last and always has the
 * unsubscribe link.
 */
import { parseMediaPath } from "../media/media.lib";
import { CAMPAIGN_BODY_MAX, CAMPAIGN_PRODUCTS_MAX } from "./campaign-limits.lib";
import { cleanBody, cleanLine, hasLink, isUuid } from "./campaign-text.lib";

export const EMAIL_BLOCKS_MAX = 20;
export const EMAIL_HEADING_MAX = 120;
export const EMAIL_BUTTON_MAX = 40;
export const EMAIL_ALT_MAX = 120;
export const EMAIL_COUPON_TEXT_MAX = 120;
export const EMAIL_FOOTER_NOTE_MAX = 300;
export const EMAIL_LINK_PATH_MAX = 200;

export const EMAIL_BLOCK_TYPES = ["header", "heading", "text", "image", "button", "products", "coupon", "divider", "social"] as const;
export type EmailBlockType = (typeof EMAIL_BLOCK_TYPES)[number];

export const EMAIL_FONTS = ["store", "sans", "serif"] as const;
export type EmailFont = (typeof EMAIL_FONTS)[number];

export const EMAIL_ALIGNS = ["start", "center"] as const;
export type EmailAlign = (typeof EMAIL_ALIGNS)[number];

export const EMAIL_LINK_KINDS = ["home", "products", "product", "path"] as const;
/** Where a button or picture leads: always a page of the store itself. */
export type EmailLink = { to: "home" } | { to: "products" } | { to: "product"; productId: string | null } | { to: "path"; path: string };

type Base<T extends EmailBlockType> = { id: string; type: T };
export type EmailHeaderBlock = Base<"header"> & { align: EmailAlign };
export type EmailHeadingBlock = Base<"heading"> & { text: string; align: EmailAlign };
export type EmailTextBlock = Base<"text"> & { text: string; align: EmailAlign };
/** `path`: the picture's place in the public `store-media` bucket. */
export type EmailImageBlock = Base<"image"> & { path: string | null; alt: string; link: EmailLink | null };
export type EmailButtonBlock = Base<"button"> & { label: string; align: EmailAlign; link: EmailLink };
export type EmailProductsBlock = Base<"products"> & { productIds: string[]; layout: "grid" | "list"; showPrice: boolean };
export type EmailCouponBlock = Base<"coupon"> & { couponId: string | null; text: string };
export type EmailBlock =
  | EmailHeaderBlock
  | EmailHeadingBlock
  | EmailTextBlock
  | EmailImageBlock
  | EmailButtonBlock
  | EmailProductsBlock
  | EmailCouponBlock
  | Base<"divider">
  | Base<"social">;

/** A null colour is the store's own. */
export type EmailStyle = { headerColor: string | null; buttonColor: string | null; backgroundColor: string | null; font: EmailFont };
export type EmailFooter = { note: string; showContact: boolean; showAddress: boolean };
export type EmailDesign = { version: 1; style: EmailStyle; blocks: EmailBlock[]; footer: EmailFooter };

export type DesignInputError = "bodyLink" | "ctaLink";
export type DesignSendError = "bodyRequired" | "buttonRequired" | "productsRequired" | "couponRequired" | "imageRequired" | "linkRequired";

export const DEFAULT_EMAIL_STYLE: EmailStyle = { headerColor: null, buttonColor: null, backgroundColor: null, font: "store" };
export const DEFAULT_EMAIL_FOOTER: EmailFooter = { note: "", showContact: true, showAddress: true };

const COLOR_RE = /^#[0-9a-f]{6}$/i;
const BLOCK_ID_RE = /^[a-z0-9-]{1,40}$/i;
/** A path on the store's own site: "/…", never "//host" or a backslash a browser reads as one. */
const LINK_PATH_RE = /^\/(?![/\\])[^\s\\<>"'`]*$/;

type Raw = Record<string, unknown>;
const isObject = (value: unknown): value is Raw => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const oneOf = <T extends string>(values: readonly T[], value: unknown, fallback: T): T => (values.includes(value as T) ? (value as T) : fallback);
const color = (value: unknown) => (typeof value === "string" && COLOR_RE.test(value) ? value.toLowerCase() : null);

export function isEmailLinkPath(value: string): boolean {
  return value.length <= EMAIL_LINK_PATH_MAX && LINK_PATH_RE.test(value);
}

function parseLink(raw: unknown): EmailLink | null {
  if (!isObject(raw)) return null;
  if (raw.to === "home" || raw.to === "products") return { to: raw.to };
  if (raw.to === "product") return { to: "product", productId: isUuid(raw.productId) ? raw.productId.toLowerCase() : null };
  // A path being typed is kept as text; designSendError refuses one that isn't a page of the store.
  if (raw.to === "path") return { to: "path", path: cleanLine(raw.path, EMAIL_LINK_PATH_MAX) };
  return null;
}

function parseBlock(raw: Raw, id: string): EmailBlock | null {
  const align = oneOf(EMAIL_ALIGNS, raw.align, "start");
  switch (raw.type) {
    case "header":
      return { id, type: "header", align };
    case "heading":
      return { id, type: "heading", text: cleanLine(raw.text, EMAIL_HEADING_MAX), align };
    case "text":
      return { id, type: "text", text: cleanBody(raw.text, CAMPAIGN_BODY_MAX), align };
    case "image":
      return {
        id,
        type: "image",
        path: typeof raw.path === "string" && parseMediaPath(raw.path) ? raw.path : null,
        alt: cleanLine(raw.alt, EMAIL_ALT_MAX),
        link: parseLink(raw.link),
      };
    case "button":
      return { id, type: "button", label: cleanLine(raw.label, EMAIL_BUTTON_MAX), align, link: parseLink(raw.link) ?? { to: "home" } };
    case "products": {
      const ids = Array.isArray(raw.productIds) ? raw.productIds.filter(isUuid).map((value) => value.toLowerCase()) : [];
      return { id, type: "products", productIds: [...new Set(ids)], layout: oneOf(["grid", "list"], raw.layout, "grid"), showPrice: raw.showPrice !== false };
    }
    case "coupon":
      return { id, type: "coupon", couponId: isUuid(raw.couponId) ? raw.couponId.toLowerCase() : null, text: cleanLine(raw.text, EMAIL_COUPON_TEXT_MAX) };
    case "divider":
    case "social":
      return { id, type: raw.type };
    default:
      return null;
  }
}

const blockText = (block: EmailBlock): string =>
  block.type === "heading" || block.type === "text" || block.type === "coupon" ? block.text : block.type === "image" ? block.alt : "";

/**
 * Any input → a design within the limits. Unknown blocks and fields are
 * dropped; a link typed in a text is an error, so the seller hears about it.
 */
export function parseEmailDesign(raw: unknown): { ok: true; value: EmailDesign } | { ok: false; error: DesignInputError } {
  const input = isObject(raw) ? raw : {};
  const style = isObject(input.style) ? input.style : {};
  const footer = isObject(input.footer) ? input.footer : {};
  const blocks: EmailBlock[] = [];
  const ids = new Set<string>();
  let productsLeft = CAMPAIGN_PRODUCTS_MAX;
  let textLeft = CAMPAIGN_BODY_MAX;
  for (const item of Array.isArray(input.blocks) ? input.blocks : []) {
    if (blocks.length >= EMAIL_BLOCKS_MAX) break;
    if (!isObject(item)) continue;
    const wanted = typeof item.id === "string" && BLOCK_ID_RE.test(item.id) && !ids.has(item.id) ? item.id : `b${blocks.length}-${ids.size}`;
    const block = parseBlock(item, wanted);
    if (!block) continue;
    if (hasLink(blockText(block))) return { ok: false, error: "bodyLink" };
    if (block.type === "button" && hasLink(block.label)) return { ok: false, error: "ctaLink" };
    if (block.type === "products") {
      block.productIds = block.productIds.slice(0, productsLeft);
      productsLeft -= block.productIds.length;
    }
    if (block.type === "text") {
      block.text = block.text.slice(0, textLeft);
      textLeft -= block.text.length;
    }
    ids.add(block.id);
    blocks.push(block);
  }
  const note = cleanBody(footer.note, EMAIL_FOOTER_NOTE_MAX);
  if (hasLink(note)) return { ok: false, error: "bodyLink" };
  return {
    ok: true,
    value: {
      version: 1,
      style: {
        headerColor: color(style.headerColor),
        buttonColor: color(style.buttonColor),
        backgroundColor: color(style.backgroundColor),
        font: oneOf(EMAIL_FONTS, style.font, "store"),
      },
      blocks,
      footer: { note, showContact: footer.showContact !== false, showAddress: footer.showAddress !== false },
    },
  };
}

/** A saved design, or null for a campaign made before designs (or an unreadable one). */
export function readEmailDesign(raw: unknown): EmailDesign | null {
  if (!isObject(raw) || !Array.isArray(raw.blocks)) return null;
  const parsed = parseEmailDesign(raw);
  return parsed.ok ? parsed.value : null;
}

const linkOf = (block: EmailBlock): EmailLink | null => (block.type === "button" || block.type === "image" ? block.link : null);

/** Every product the design shows in a products block, in order. */
export function designProductIds(design: EmailDesign): string[] {
  return [...new Set(design.blocks.flatMap((block) => (block.type === "products" ? block.productIds : [])))];
}

/** Products that a button or picture opens. */
export function designLinkedProductIds(design: EmailDesign): string[] {
  const ids = design.blocks.map(linkOf).flatMap((link) => (link?.to === "product" && link.productId ? [link.productId] : []));
  return [...new Set(ids)];
}

export function designCouponIds(design: EmailDesign): string[] {
  return [...new Set(design.blocks.flatMap((block) => (block.type === "coupon" && block.couponId ? [block.couponId] : [])))];
}

/** The words of the email, saved as the campaign's `body` for lists and older code. */
export function designText(design: EmailDesign): string {
  const texts = design.blocks.flatMap((block) => (block.type === "heading" || block.type === "text" ? [block.text] : []));
  return texts.filter(Boolean).join("\n\n").slice(0, CAMPAIGN_BODY_MAX);
}

/** What a block still needs before the email can be sent; the editor shows it on the block. */
export function blockSendError(block: EmailBlock): DesignSendError | null {
  if (block.type === "image" && !block.path) return "imageRequired";
  if (block.type === "button" && !block.label) return "buttonRequired";
  if (block.type === "products" && !block.productIds.length) return "productsRequired";
  if (block.type === "coupon" && !block.couponId) return "couponRequired";
  const link = linkOf(block);
  if (link?.to === "product" && !link.productId) return "linkRequired";
  if (link?.to === "path" && !isEmailLinkPath(link.path)) return "linkRequired";
  return null;
}

/** What stops a design from being sent; null when it is ready. */
export function designSendError(design: EmailDesign): DesignSendError | null {
  const hasContent = design.blocks.some((block) => ["image", "products", "coupon"].includes(block.type) || blockText(block));
  if (!hasContent) return "bodyRequired";
  for (const block of design.blocks) {
    const error = blockSendError(block);
    if (error) return error;
  }
  return null;
}

/**
 * The design of an email written as plain text: campaigns made before the
 * editor, and win-back emails. Same order as they always had.
 */
export function designFromText(input: { heading: string; body: string; buttonLabel: string; productIds?: readonly string[] }): EmailDesign {
  const productIds = [...(input.productIds ?? [])];
  return {
    version: 1,
    style: { ...DEFAULT_EMAIL_STYLE },
    blocks: [
      { id: "header", type: "header", align: "start" },
      { id: "heading", type: "heading", text: input.heading, align: "start" },
      { id: "text", type: "text", text: input.body, align: "start" },
      ...(productIds.length ? [{ id: "products", type: "products" as const, productIds, layout: "list" as const, showPrice: true }] : []),
      { id: "button", type: "button", label: input.buttonLabel, align: "center", link: { to: "home" } },
      { id: "social", type: "social" },
    ],
    footer: { ...DEFAULT_EMAIL_FOOTER },
  };
}
