/**
 * Industry-wide packs (ROADMAP F-139, owner 2026-12-08): a seller whose niche
 * is T-shirts may see and install ANY edition-ready look of the fashion
 * industry with the T-shirts pack's catalog, photos and copy, never another
 * niche's. A pack's `looks` stay its approved (best) looks; a look of the
 * same industry outside them is an "industry look", offered only when the
 * pack, after the safe derivations below, holds every slot the look declares
 * and the look builds with it (`isIndustryLook` in `index.ts` checks and
 * caches that).
 *
 * The derivations fill a slot only when the pack lacks it, never over pack
 * content, never on an approved look and never in a look's own default
 * build. Each comes from the pack's own data or from a generic shop label a
 * look or pack already uses; niche copy and photos (a look photo, a finder,
 * a banner, a custom section) are never made up, so such a pair stays
 * unavailable until a pack writes them.
 *
 * The niche content kit (F-139e, `kit.ts`) adds a few derivations of its own
 * (`withKitDerivations`): kit photo fallbacks and the kit's label slots. They
 * follow the same rules except one: they also apply on a pack's approved
 * looks. No React here.
 */
import type { Localized } from "../../core/types";
import type { TemplateDemo } from "../types";
import { KIT_COUNTS } from "./kit";
import { nicheOfTemplate } from "./niche-templates";
import { getNiche } from "./niches";
import type { EditionCopy, EditionPhotos, JourneySource, LookLink } from "./types";

/** The industry of the niche a template serves (`NICHE_TEMPLATES`), or undefined. */
export function lookIndustry(templateKey: string): string | undefined {
  const row = nicheOfTemplate(templateKey);
  return row ? getNiche(row.niche)?.industry : undefined;
}

/** True when the look serves a niche of the industry of the pack's niche. */
export function sameIndustry(nicheId: string, templateKey: string): boolean {
  const industry = getNiche(nicheId)?.industry;
  return !!industry && lookIndustry(templateKey) === industry;
}

const L = (ar: string, en: string): Localized => ({ ar, en });

/** Generic shop labels a derivation may use: each is already a look's or a pack's own wording and names no trade. */
export const NEUTRAL_LABELS = {
  /** The search placeholder (`streetwear`'s own). */
  search: L("ابحث في المتجر", "Search the store"),
  /** The header's about link (the t-shirts, menswear and pants-jeans packs, `jewelry-warm`). */
  about: L("حكايتنا", "Our story"),
  /** A link to the whole catalog (README: the label a pack on `vella` should set). */
  shopAll: L("كل المنتجات", "All products"),
  /** A link to the best sellers (`khodar`, `loaf`, `tanzim`, `qahwa`). */
  best: L("الأكثر طلبًا", "Most ordered"),
} as const;

/** The small label over the main product section, naming what it shows (`mafrash`'s "New in", `rokn`'s "Our picks"). */
export const PRIMARY_EYEBROW: Record<JourneySource, Localized> = {
  "best-sellers": NEUTRAL_LABELS.best,
  newest: L("وصل حديثًا", "New in"),
  featured: L("مختاراتنا", "Our picks"),
};

/** A header link to a category of the pack, as packs and looks write them (`search()`): a catalog search for its Arabic name. */
export const categoryLink = (name: Localized): LookLink => ({ label: name, href: `/products?search=${encodeURIComponent(name.ar)}` });

/**
 * The slots derived, and from what (README "Industry-wide packs"):
 * - `nav.N`: the pack's categories in order (label: the category's name;
 *   link: `categoryLink`). Places the pack fills are kept, and a category it
 *   already links by name is skipped.
 * - `labels.search`, `labels.about`, `custom.shop-all`, `custom.best-label`: `NEUTRAL_LABELS`.
 * - `products.primary.eyebrow`: `PRIMARY_EYEBROW` of what the main section shows on that look.
 * - `footer.line`: the pack's store description. `custom.store-short`: the pack's store name.
 * - `photos.about`: the pack's story photo (the about page's documented fallback).
 */
export const DERIVED_SLOTS = [
  "nav.N",
  "labels.search",
  "labels.about",
  "custom.shop-all",
  "custom.best-label",
  "products.primary.eyebrow",
  "footer.line",
  "custom.store-short",
  "photos.about",
] as const;

const navPlaces = (slots: readonly string[]): number => {
  let places = 0;
  for (const slot of slots) {
    const match = /^nav\.(\d+)(\.|$)/.exec(slot);
    if (match) places = Math.max(places, Number(match[1]) + 1);
  }
  return places;
};

/**
 * The pack's copy and photos with every derivable slot that `slots` declares
 * and the pack lacks filled in. New objects; the pack is untouched, and a
 * pack that lacks nothing derivable comes back as it was.
 */
export function withDerivedSlots(
  copy: EditionCopy,
  photos: EditionPhotos,
  demo: TemplateDemo,
  slots: readonly string[],
  primary: JourneySource,
): { copy: EditionCopy; photos: EditionPhotos } {
  const declared = new Set(slots);
  const wants = (slot: string, has: unknown) => declared.has(slot) && !has;
  let next: EditionCopy = copy;
  let nextPhotos: EditionPhotos = photos;

  const places = navPlaces(slots);
  if (places > 0) {
    const nav = [...(copy.nav ?? [])];
    const linked = new Set(nav.map((link) => link?.label.ar));
    const spare = demo.categories.filter((category) => !linked.has(category.name.ar));
    let changed = false;
    for (let i = 0; i < places; i++) {
      if (nav[i]) continue;
      const category = spare.shift();
      if (!category) break;
      nav[i] = categoryLink(category.name);
      changed = true;
    }
    if (changed) next = { ...next, nav };
  }

  const labels = { ...copy.labels };
  if (wants("labels.search", labels.search)) labels.search = NEUTRAL_LABELS.search;
  if (wants("labels.about", labels.about)) labels.about = NEUTRAL_LABELS.about;
  if (labels.search !== copy.labels?.search || labels.about !== copy.labels?.about) next = { ...next, labels };

  const custom: Record<string, Localized> = { ...copy.custom };
  // The kit labels a pack writes (F-139e) feed a look that still reads the custom keys.
  if (wants("custom.shop-all", custom["shop-all"])) custom["shop-all"] = copy.labels?.shopAll ?? NEUTRAL_LABELS.shopAll;
  if (wants("custom.best-label", custom["best-label"])) custom["best-label"] = copy.labels?.best ?? NEUTRAL_LABELS.best;
  if (wants("custom.store-short", custom["store-short"])) custom["store-short"] = copy.storeShort ?? demo.store.name;
  if (Object.keys(custom).length !== Object.keys(copy.custom ?? {}).length) next = { ...next, custom };

  if (wants("products.primary.eyebrow", copy.products.primary.eyebrow)) {
    next = { ...next, products: { ...copy.products, primary: { ...copy.products.primary, eyebrow: PRIMARY_EYEBROW[primary] } } };
  }
  if (wants("footer.line", copy.footer?.line)) next = { ...next, footer: { ...copy.footer, line: demo.store.description } };
  if (wants("photos.about", photos.about)) nextPhotos = { ...nextPhotos, about: photos.story };
  // And the kit's own derivations (they apply on approved looks too).
  return withKitDerivations(next, nextPhotos, demo, slots);
}

// ── The niche content kit (F-139e, `kit.ts`) ────────────────────────────────

/**
 * The kit slots derived, and from what (README "Niche content kit"). Unlike
 * `DERIVED_SLOTS`, these apply on a pack's approved looks too (a pack on its
 * own look that lacks a kit photo needs the fallback as well), always only
 * for a slot the look declares and the pack lacks, never in a look's own build:
 * - `labels.shopAll`, `labels.best`: the pack's own `custom.shop-all`,
 *   `custom.best-label` (or `custom.shelf-best-label`), else `NEUTRAL_LABELS`.
 * - `storeShort`: the pack's own `custom.store-short`, else its store name.
 * - `photos.slides.0..1`: the pack's story, then banner photo.
 * - `photos.features.0..3`: the pack's tiles in order.
 * - `photos.lookbook.0..4`: the pack's tiles in order, then its story photo.
 */
export const KIT_DERIVED_SLOTS = ["labels.shopAll", "labels.best", "storeShort", "photos.slides.N", "photos.features.N", "photos.lookbook.N"] as const;

/** Where each kit photo group falls back to, place by place. */
export function kitPhotoFallbacks(photos: EditionPhotos): { slides: string[]; features: string[]; lookbook: string[] } {
  return {
    slides: [photos.story, photos.banner].slice(0, KIT_COUNTS.slides),
    features: photos.tiles.slice(0, KIT_COUNTS.features),
    lookbook: [...photos.tiles, photos.story].slice(0, KIT_COUNTS.lookbook),
  };
}

/** The pack's photos of one kit group with the places `slots` declares (the group, or `<group>.N`) and the pack lacks filled from `fallback`. */
function fillPlaces(own: readonly string[] | undefined, fallback: readonly string[], group: string, declared: ReadonlySet<string>): readonly string[] | undefined {
  const whole = declared.has(group);
  const out = [...(own ?? [])];
  let changed = false;
  fallback.forEach((url, i) => {
    if (out[i] || !url || !(whole || declared.has(`${group}.${i}`))) return;
    // A place after a hole: fill the hole too, so the list has no gaps.
    for (let j = 0; j < i; j++) if (!out[j] && fallback[j]) out[j] = fallback[j]!;
    out[i] = url;
    changed = true;
  });
  return changed ? out : own;
}

/**
 * The pack's copy and photos with every kit slot of `KIT_DERIVED_SLOTS` that
 * `slots` declares and the pack lacks filled in. New objects; the pack is
 * untouched, and a pack that lacks nothing derivable comes back as it was.
 */
export function withKitDerivations(copy: EditionCopy, photos: EditionPhotos, demo: TemplateDemo, slots: readonly string[]): { copy: EditionCopy; photos: EditionPhotos } {
  const declared = new Set(slots);
  const wants = (slot: string, has: unknown) => declared.has(slot) && !has;
  let next: EditionCopy = copy;
  let nextPhotos: EditionPhotos = photos;
  const custom = copy.custom ?? {};

  const shopAll = wants("labels.shopAll", copy.labels?.shopAll);
  const best = wants("labels.best", copy.labels?.best);
  if (shopAll || best) {
    next = {
      ...next,
      labels: {
        ...copy.labels,
        ...(shopAll && { shopAll: custom["shop-all"] ?? NEUTRAL_LABELS.shopAll }),
        ...(best && { best: custom["best-label"] ?? custom["shelf-best-label"] ?? NEUTRAL_LABELS.best }),
      },
    };
  }
  if (wants("storeShort", copy.storeShort)) next = { ...next, storeShort: custom["store-short"] ?? demo.store.name };

  const fallbacks = kitPhotoFallbacks(photos);
  for (const group of ["slides", "features", "lookbook"] as const) {
    const filled = fillPlaces(photos[group], fallbacks[group], `photos.${group}`, declared);
    if (filled !== photos[group]) nextPhotos = { ...nextPhotos, [group]: filled };
  }
  return { copy: next, photos: nextPhotos };
}
