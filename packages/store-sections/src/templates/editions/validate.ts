/**
 * The checks an edition must pass on each of its looks (plan §4.4). Run by
 * `editions.test.ts` for every registered pack × look; not part of the
 * package's public exports (it pulls in the section registry to resolve the
 * built pages' lists).
 *
 * Not checked here, because a unit test cannot see a photo: one ratio per
 * photo slot and white-background packshots (plan §4.4: the packshot audit
 * script, and the screenshots of the pilot).
 */
import type { SiteConfig } from "../../config/schema";
import type { Localized } from "../../core/types";
import { getDesign } from "../../designs";
import { storeSectionRegistry } from "../../sections";
import { isDiscountDesign, OFFER_COPY } from "../no-discounts";
import type { TemplateDefinition } from "../types";
import { applyEdition, isEditionReady, missingSlots } from "./apply";
import { deadLinks, shortLists } from "./fill";
import { withDerivedSlots } from "./industry";
import { KIT_COUNTS, KIT_SLOTS } from "./kit";
import { editionForLook } from "./per-look";
import type { Edition, EditionCopy, EditionPhotos } from "./types";

import { EDITION_MEDIA_HOST } from "./media";

export { EDITION_MEDIA_HOST };

const own = (hosts: readonly string[]) => [...hosts, ...(EDITION_MEDIA_HOST ? [EDITION_MEDIA_HOST] : [])];
/** Hosts an edition's photos may come from. */
export const EDITION_PHOTO_HOSTS: readonly string[] = own(["images.pexels.com"]);
/** Hosts an edition's hero video may come from. */
export const EDITION_VIDEO_HOSTS: readonly string[] = own(["videos.pexels.com"]);

export const EDITION_LIMITS = { categories: [4, 8], products: [12, 24], productsPerCategory: 3, heroTitleWords: 6, badgeWords: 3, extras: 2 } as const;

export type ValidateEditionOptions = {
  /** Photo hosts allowed besides `EDITION_PHOTO_HOSTS` (tests). */
  photoHosts?: readonly string[];
};

const ARABIC = /[؀-ۿ]/;
const isLocalized = (value: unknown): value is Localized =>
  typeof value === "object" && value !== null && typeof (value as Localized).ar === "string" && typeof (value as Localized).en === "string";

/** Every `{ ar, en }` inside a value, with its path. */
function localizedIn(value: unknown, path: string, out: [string, Localized][] = []): [string, Localized][] {
  if (isLocalized(value)) out.push([path, value]);
  else if (Array.isArray(value)) value.forEach((item, i) => localizedIn(item, `${path}[${i}]`, out));
  else if (typeof value === "object" && value !== null) for (const [key, item] of Object.entries(value)) localizedIn(item, `${path}.${key}`, out);
  return out;
}

/** Direction marks and isolates a look wraps a phone, an email or a handle in (`phone`, `handle`, a leading RLM). */
const BIDI_MARKS = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[+(]?\d[\d\s().-]{4,}\d$/;
const HANDLE = /^@[\w.-]{2,}$/;

/**
 * True for an email address, a phone number or a social handle (direction
 * marks aside). Such a string is the same in both languages, so its Arabic
 * side needs no Arabic letters.
 */
export function isContactString(text: string): boolean {
  const plain = text.replace(BIDI_MARKS, "").trim();
  return EMAIL.test(plain) || PHONE.test(plain) || HANDLE.test(plain);
}

/** The same contact string on both sides (`vella@vella.eg`, `+20 123 456 7890`, `@zeina.shop`). */
const isSharedContact = (text: Localized) => isContactString(text.ar) && text.ar.replace(BIDI_MARKS, "").trim() === text.en.replace(BIDI_MARKS, "").trim();

const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** A photo's identity: its URL without the size query (one Pexels photo at two widths is one photo). */
const photoId = (url: string) => url.replace(/\?.*$/, "");

function photoSet(photos: Partial<EditionPhotos>, path: string): [string, string][] {
  const out: [string, string | undefined][] = [
    [`${path}.hero.wide`, photos.hero?.wide],
    [`${path}.hero.tall`, photos.hero?.tall],
    ...(photos.tiles ?? []).map((url, i): [string, string] => [`${path}.tiles[${i}]`, url]),
    [`${path}.banner`, photos.banner],
    [`${path}.story`, photos.story],
    [`${path}.about`, photos.about],
    ...(["slides", "features", "lookbook"] as const).flatMap((group) => (photos[group] ?? []).map((url, i): [string, string] => [`${path}.${group}[${i}]`, url])),
    [`${path}.look.src`, photos.look?.src],
    ...Object.entries(photos.custom ?? {}).map(([key, url]): [string, string] => [`${path}.custom.${key}`, url]),
  ];
  return out.filter((entry): entry is [string, string] => entry[1] !== undefined);
}

/** Every photo of a pack with where it is used: product packshots, then the art-directed set and its dark set. */
export function editionPhotos(edition: Edition): [where: string, url: string][] {
  const { dark, ...light } = edition.photos;
  return [
    ...edition.demo.products.map((p): [string, string] => [`product ${p.slug}`, p.image ?? ""]),
    ...photoSet(light, "photos"),
    ...photoSet(dark ?? {}, "photos.dark"),
    // Each look's own photos (`perLook`), so a photo shared with another pack is caught there too.
    ...Object.entries(edition.perLook ?? {}).flatMap(([look, o]) => {
      const { dark: lookDark, ...lookLight } = o.photos ?? {};
      return [...photoSet(lookLight, `perLook.${look}.photos`), ...photoSet(lookDark ?? {}, `perLook.${look}.photos.dark`)];
    }),
  ];
}

/** Photos used by more than one pack (plan §4.4), for the whole registry. */
export function sharedPhotos(editions: readonly Edition[]): string[] {
  const seen = new Map<string, string>();
  const problems: string[] = [];
  for (const edition of editions) {
    for (const [where, url] of editionPhotos(edition)) {
      const id = photoId(url);
      const other = seen.get(id);
      if (other && other !== edition.niche) problems.push(`${edition.niche}: ${where} is also used by the "${other}" pack (${id})`);
      else seen.set(id, edition.niche);
    }
  }
  return problems;
}

function hostProblem(url: string, hosts: readonly string[]): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return "is not a URL";
  }
  if (parsed.protocol !== "https:") return "is not https";
  return hosts.includes(parsed.hostname) ? null : `is on ${parsed.hostname}, not on ${hosts.join(" or ")}`;
}

/**
 * The kit's own counts and lengths (F-139e, `kit.ts`), for the kit groups a
 * pack writes; their strings are checked with the rest of the copy (both
 * languages, Arabic on the Arabic side only, no offer words).
 */
export function kitCopyProblems(copy: EditionCopy): string[] {
  const problems: string[] = [];
  const badges = copy.hero.badges;
  if (badges) {
    if (badges.length > KIT_COUNTS.heroBadges) problems.push(`copy.hero.badges has ${badges.length} badges (at most ${KIT_COUNTS.heroBadges})`);
    badges.forEach((badge, i) => {
      for (const locale of ["ar", "en"] as const) {
        const count = words(badge[locale]);
        if (count > EDITION_LIMITS.badgeWords) problems.push(`copy.hero.badges[${i}].${locale} has ${count} words (at most ${EDITION_LIMITS.badgeWords})`);
      }
    });
  }
  const items = copy.faq.items;
  if (items) {
    if (items.length > KIT_COUNTS.faqItems) problems.push(`copy.faq.items has ${items.length} questions (at most ${KIT_COUNTS.faqItems})`);
    items.forEach((item, i) => {
      for (const part of ["question", "answer"] as const) {
        if (!item?.[part] || !item[part].ar.trim() || !item[part].en.trim()) problems.push(`copy.faq.items[${i}].${part} is empty`);
      }
    });
  }
  const exactly: [path: string, list: readonly unknown[] | undefined, count: number, what: string][] = [
    ["copy.features.items", copy.features?.items, KIT_COUNTS.features, "points"],
    ["copy.slides", copy.slides, KIT_COUNTS.slides, "slides"],
    ["copy.newsletter.interests", copy.newsletter.interests, KIT_COUNTS.interests, "interests"],
  ];
  for (const [path, list, count, what] of exactly) {
    if (list && list.length !== count) problems.push(`${path} has ${list.length} ${what} (exactly ${count})`);
  }
  return problems;
}

/**
 * The kit slots (`KIT_SLOTS`) a pack does not hold after the derivations an
 * industry look would give it (`withDerivedSlots` with every kit slot
 * declared): what is left to write for the pack to work on every look of its
 * industry. Places past the pack's own categories (`nav.N`, `photos.tiles.N`)
 * are not counted. For reports and the pack-filling tasks; builds nothing.
 */
export function kitCoverage(pack: Edition): string[] {
  const { perLook: _perLook, ...edition } = pack;
  const places = edition.demo.categories.length;
  const slots = KIT_SLOTS.filter((slot) => {
    const place = /^(?:nav|photos\.tiles)\.(\d+)$/.exec(slot);
    return !place || Number(place[1]) < places;
  });
  const { dark: _dark, ...photos } = edition.photos;
  const derived = withDerivedSlots(edition.copy, photos, edition.demo, slots, edition.journey?.primary ?? "featured");
  return missingSlots({ ...derived.copy, store: edition.demo.store, photos: derived.photos }, slots);
}

/**
 * The problems of an edition on one look; empty when it may ship. `look` is
 * the look's own template (`getCodeTemplate(key)`).
 */
export function validateEdition(pack: Edition, look: TemplateDefinition, options: ValidateEditionOptions = {}): string[] {
  // The pack as this look shows it (`perLook`).
  const edition = editionForLook(pack, look.key);
  const problems: string[] = [];
  const { demo } = edition;
  const between = (n: number, [min, max]: readonly [number, number]) => n >= min && n <= max;

  // ── The catalog ──
  if (!between(demo.categories.length, EDITION_LIMITS.categories)) problems.push(`has ${demo.categories.length} categories (4–8)`);
  if (!between(demo.products.length, EDITION_LIMITS.products)) problems.push(`has ${demo.products.length} products (12–24)`);
  const categoryIds = new Set(demo.categories.map((c) => c.id));
  if (categoryIds.size !== demo.categories.length) problems.push("has two categories with one id");
  for (const key of ["id", "slug"] as const) {
    const values = demo.products.map((p) => p[key]);
    const twice = values.filter((value, i) => values.indexOf(value) !== i);
    if (twice.length) problems.push(`has two products with the ${key} "${twice[0]}"`);
  }
  for (const product of demo.products) {
    if (!categoryIds.has(product.categoryId)) problems.push(`product ${product.slug} is in "${product.categoryId}", which is not one of its categories`);
    if (product.price === null || product.price < edition.priceBand.min || product.price > edition.priceBand.max) {
      problems.push(`product ${product.slug} costs ${product.price} EGP, outside ${edition.priceBand.min}–${edition.priceBand.max}`);
    }
    if (product.compareAtPrice !== null && product.price !== null && product.compareAtPrice <= product.price) {
      problems.push(`product ${product.slug} has a compare-at price that is not above its price`);
    }
    if (!product.image) problems.push(`product ${product.slug} has no photo`);
  }
  demo.categories.forEach((category, i) => {
    const count = demo.products.filter((p) => p.categoryId === category.id).length;
    if (count < EDITION_LIMITS.productsPerCategory) problems.push(`category ${category.id} has ${count} products (at least ${EDITION_LIMITS.productsPerCategory})`);
    if (category.productCount !== count) problems.push(`category ${category.id} says ${category.productCount} products, it has ${count}`);
    if (category.image !== null && category.image !== edition.photos.tiles[i]) problems.push(`category ${category.id} has its own image: its photo is photos.tiles[${i}], leave image null`);
  });
  for (const id of Object.keys(edition.variants ?? {})) {
    if (!demo.products.some((p) => p.id === id)) problems.push(`variants: "${id}" is not one of its product ids`);
  }

  // ── The copy ──
  const strings = [
    ...localizedIn(edition.copy, "copy"),
    ...localizedIn(demo.store, "demo.store"),
    ...demo.categories.flatMap((c) => localizedIn(c.name, `category ${c.id}`)),
    ...demo.products.flatMap((p) => localizedIn(p.title, `product ${p.slug}`)),
    ...localizedIn(edition.variants ?? {}, "variants"),
    ...localizedIn(edition.productPage?.copy ?? {}, "productPage.copy"),
    ...(edition.extras ?? []).flatMap((extra, i) => localizedIn(extra.patch?.text ?? {}, `extras[${i}].text`)),
  ];
  for (const [path, text] of strings) {
    if (!text.ar.trim()) problems.push(`${path}: the Arabic is empty`);
    else if (!ARABIC.test(text.ar) && !isSharedContact(text)) problems.push(`${path}: the Arabic side has no Arabic ("${text.ar}")`);
    if (!text.en.trim()) problems.push(`${path}: the English is empty`);
    else if (ARABIC.test(text.en)) problems.push(`${path}: the English side has Arabic ("${text.en}")`);
    for (const side of [text.ar, text.en]) if (OFFER_COPY.test(side)) problems.push(`${path}: reads as an offer or discount ("${side}")`);
  }
  for (const locale of ["ar", "en"] as const) {
    const count = words(edition.copy.hero.title[locale]);
    if (count > EDITION_LIMITS.heroTitleWords) problems.push(`copy.hero.title.${locale} has ${count} words (at most ${EDITION_LIMITS.heroTitleWords})`);
  }
  if (edition.copy.announcement.length !== 3) problems.push(`copy.announcement has ${edition.copy.announcement.length} lines (exactly 3)`);
  if (edition.copy.trust.length !== 4) problems.push(`copy.trust has ${edition.copy.trust.length} promises (exactly 4)`);
  problems.push(...kitCopyProblems(edition.copy));

  // ── The photos ──
  const photoHosts = [...EDITION_PHOTO_HOSTS, ...(options.photoHosts ?? [])];
  const photos = editionPhotos(edition);
  for (const [where, url] of photos) {
    const problem = url ? hostProblem(url, photoHosts) : null;
    if (problem) problems.push(`${where}: the photo ${problem}`);
  }
  for (const video of [edition.photos.hero.video, edition.photos.dark?.hero?.video]) {
    const problem = video ? hostProblem(video, [...EDITION_VIDEO_HOSTS, ...(options.photoHosts ?? [])]) : null;
    if (problem) problems.push(`photos.hero.video: the video ${problem}`);
  }
  const firstUse = new Map<string, string>();
  for (const [where, url] of photos) {
    if (!url) continue;
    const id = photoId(url);
    const before = firstUse.get(id);
    if (before) problems.push(`${where} uses the same photo as ${before} (${id})`);
    else firstUse.set(id, where);
  }
  for (const [name, tiles] of [
    ["photos.tiles", edition.photos.tiles],
    ["photos.dark.tiles", edition.photos.dark?.tiles],
  ] as const) {
    if (tiles && tiles.length !== demo.categories.length) problems.push(`${name} has ${tiles.length} photos for ${demo.categories.length} categories`);
  }

  // ── The extras ──
  const extras = edition.extras ?? [];
  if (extras.length > EDITION_LIMITS.extras) problems.push(`has ${extras.length} extras (at most ${EDITION_LIMITS.extras})`);
  for (const extra of extras) {
    const design = getDesign(extra.design);
    if (!design) problems.push(`extra "${extra.design}" is not a section library design`);
    else if (isDiscountDesign(design)) problems.push(`extra "${extra.design}" is a promotion or discount section`);
  }

  // ── On the look ──
  if (!isEditionReady(look.key)) return [...problems, `look "${look.key}" is not edition-ready`];
  let config: SiteConfig;
  let built: TemplateDefinition;
  try {
    built = applyEdition(look, edition);
    // Builds every page: a copy, link or list the look's sections do not hold throws here.
    config = built.config();
  } catch (error) {
    return [...problems, `does not build on look "${look.key}": ${error instanceof Error ? error.message : String(error)}`];
  }
  for (const link of deadLinks(config)) problems.push(`on look "${look.key}", a link goes to no page or catalog route: ${link}`);
  const short = shortLists(built, config, storeSectionRegistry);
  for (const row of short.rows) problems.push(`on look "${look.key}", ${row}`);
  for (const list of short.lists) problems.push(`on look "${look.key}", its catalog does not fill a list: ${list}`);
  return problems;
}
