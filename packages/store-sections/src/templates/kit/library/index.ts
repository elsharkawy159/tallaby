/**
 * The Liquid section library (ROADMAP F-146, spec
 * `docs/superpowers/specs/2026-12-15-liquid-only-editor-design.md` §5.1):
 * entries are presets of kit sections, listed for the Add panel. Server
 * only for the code (`make`); the browser gets `libraryCards()`.
 */
import { PHOTO_SLOT_RE, resolvePhotoSlot } from "../../../designs/photo-slots";
import type { SectionInstance, SiteLocale } from "../../../config/schema";
import { joinSectionFile, type SectionFileParts } from "../../../code/section-file";
import { kitSections, type KitBlock, type KitSettings } from "../compose";
import { ABOUT_ENTRIES } from "./entries/about";
import { BLOG_ENTRIES } from "./entries/blog";
import { BOTTOM_NAV_ENTRIES } from "./entries/bottom-nav";
import { BRANDS_ENTRIES } from "./entries/brands";
import { BUNDLE_ENTRIES } from "./entries/bundles";
import { CART_ENTRIES } from "./entries/cart";
import { CATEGORY_ENTRIES } from "./entries/categories";
import { CONTACT_ENTRIES } from "./entries/contact";
import { FAQ_ENTRIES } from "./entries/faq";
import { FEATURE_ENTRIES } from "./entries/features";
import { FINDER_ENTRIES } from "./entries/finder";
import { GALLERY_ENTRIES } from "./entries/gallery";
import { HERO_ENTRIES } from "./entries/hero";
import { IMAGE_TEXT_ENTRIES } from "./entries/image-text";
import { LOYALTY_ENTRIES } from "./entries/loyalty";
import { NEWSLETTER_ENTRIES } from "./entries/newsletter";
import { PAGE_HEADER_ENTRIES } from "./entries/page-header";
import { PAYMENT_ENTRIES } from "./entries/payment";
import { POPUP_ENTRIES } from "./entries/popups";
import { PRODUCT_ENTRIES } from "./entries/products";
import { PROMOTION_ENTRIES } from "./entries/promotions";
import { RICH_TEXT_ENTRIES } from "./entries/rich-text";
import { SEED_ENTRIES } from "./entries/seed";
import { SERVICES_ENTRIES } from "./entries/services";
import { STATISTICS_ENTRIES } from "./entries/statistics";
import { TESTIMONIALS_ENTRIES } from "./entries/testimonials";
import { TRACKING_ENTRIES } from "./entries/tracking";
import { VIDEO_ENTRIES } from "./entries/video";
import { liquidSourceTag } from "./source";
import type { LibraryEntry, LiquidLibraryCard } from "./types";

export type { LibraryEntry, LiquidLibraryCard } from "./types";
export { codeFileHash, kitSourceHash, liquidSourceTag, parseLiquidSource } from "./source";

/** In Add panel order: category by category, then the entries of each in order. */
export const LIQUID_LIBRARY: readonly LibraryEntry[] = Object.freeze([...HERO_ENTRIES, ...CATEGORY_ENTRIES, ...SEED_ENTRIES, ...IMAGE_TEXT_ENTRIES, ...NEWSLETTER_ENTRIES, ...PRODUCT_ENTRIES, ...BUNDLE_ENTRIES, ...FINDER_ENTRIES, ...PROMOTION_ENTRIES, ...TESTIMONIALS_ENTRIES, ...FEATURE_ENTRIES, ...PAYMENT_ENTRIES, ...STATISTICS_ENTRIES, ...GALLERY_ENTRIES, ...VIDEO_ENTRIES, ...BRANDS_ENTRIES, ...RICH_TEXT_ENTRIES, ...PAGE_HEADER_ENTRIES, ...BLOG_ENTRIES, ...SERVICES_ENTRIES, ...LOYALTY_ENTRIES, ...FAQ_ENTRIES, ...CONTACT_ENTRIES, ...ABOUT_ENTRIES, ...TRACKING_ENTRIES, ...CART_ENTRIES, ...BOTTOM_NAV_ENTRIES, ...POPUP_ENTRIES]);

const BY_ID = new Map(LIQUID_LIBRARY.map((entry) => [entry.id, entry]));

export const getLibraryEntry = (id: string): LibraryEntry | undefined => BY_ID.get(id);

/** Where an entry's card picture is served from (dashboard `public/`); the category tasks write the files. */
export const libraryThumbnail = (id: string): string => `/liquid-library/${id}.webp`;

export function libraryCards(): LiquidLibraryCard[] {
  return LIQUID_LIBRARY.map((entry) => ({
    id: entry.id,
    category: entry.category,
    name: entry.name,
    kit: entry.kit,
    settings: entry.settings ?? {},
    thumbnail: libraryThumbnail(entry.id),
  }));
}

/** Preset settings with every photo slot (`stock:photo:0`) replaced by the industry's photo. */
function resolveSlots(settings: KitSettings, industry: string | undefined): KitSettings {
  return Object.fromEntries(
    Object.entries(settings).map(([key, value]) => [key, typeof value === "string" && PHOTO_SLOT_RE.test(value) ? resolvePhotoSlot(value, industry) : value]),
  );
}

/**
 * A new section from an entry: one `custom-section` holding a full copy of the
 * composed kit file (stores keep their own copies; a later kit fix reaches new
 * inserts only), with the preset's settings and blocks and its `source` tag
 * (`liquid:<entry id>@<codeFileHash of the stored code>`).
 * Kit text settings hold both languages, so `defaultLocale` needs no swap
 * here; it is part of the signature so callers pass it as for tree designs.
 */
export function libraryEntryInstance(entry: LibraryEntry, opts: { id: string; defaultLocale: SiteLocale; industry?: string }): SectionInstance {
  const blocks: KitBlock[] = (entry.blocks ?? []).map((block) => (block.settings ? { ...block, settings: resolveSlots(block.settings, opts.industry) } : block));
  // `kitSections` prefixes the instance id with its key; the instance takes the caller's id as is.
  const instance = kitSections("lib")(opts.id, entry.make(), resolveSlots(entry.settings ?? {}, opts.industry), blocks);
  const code = instance.componentTree![0]!.children[0]!.props as SectionFileParts;
  return { ...instance, id: opts.id, source: liquidSourceTag(entry.id, joinSectionFile(code)) };
}
