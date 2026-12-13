/**
 * The niche content kit (ROADMAP F-139e, owner 2026-12-09;
 * `docs/superpowers/specs/2026-12-09-niche-content-kit.md`): one set of named
 * slots every niche pack fills once, so a pack works on every look of its
 * industry and on every new one. A look may REQUIRE only kit slots; a
 * trade-specific section (sizes, zones, a price menu, stats, a comparison)
 * reads optional slots and is left out without them. `kit.test.ts` holds the
 * rule, with an allowlist of looks not converted yet (`kit-pending.ts`).
 * Photo fallbacks and label derivations are in `industry.ts`
 * (`withKitDerivations`). No React here.
 */

/** How many places each numbered kit group has. */
export const KIT_COUNTS = {
  announcement: 3,
  /** Header links: the pack's first categories when it writes none. */
  nav: 4,
  heroBadges: 3,
  slides: 2,
  features: 4,
  lookbook: 5,
  trust: 4,
  faqItems: 5,
  interests: 4,
  /** A pack has 4 to 8 categories, one tile each. */
  tiles: 8,
} as const;

const range = (count: number) => Array.from({ length: count }, (_, i) => i);
const each = (group: string, count: number, leaves?: readonly string[]): string[] =>
  range(count).flatMap((i) => (leaves ? leaves.map((leaf) => `${group}.${i}.${leaf}`) : [`${group}.${i}`]));
const leaves = (group: string, names: readonly string[]): string[] => names.map((name) => `${group}.${name}`);

const SLIDE = ["alt", "eyebrow", "title", "line", "cta"] as const;

/**
 * Every kit slot, numbered places expanded (`trust.N` and `nav.N` are whole
 * places: `trust.0` covers `trust.0.title`). `store.*` and `photos.tiles.N`
 * are always in a look's content; they are listed so a look that names them
 * still conforms.
 */
export const KIT_SLOTS: readonly string[] = [
  "store.name",
  "store.description",
  "storeShort",
  ...each("announcement", KIT_COUNTS.announcement),
  ...leaves("labels", ["search", "about", "shopAll", "best"]),
  ...each("nav", KIT_COUNTS.nav),
  ...leaves("hero", ["alt", "eyebrow", "title", "line", "cta", "cta2", "note"]),
  ...each("hero.badges", KIT_COUNTS.heroBadges),
  ...each("slides", KIT_COUNTS.slides, SLIDE),
  ...leaves("banner", SLIDE),
  ...leaves("categories", ["title", "eyebrow", "line"]),
  ...leaves("products.primary", ["title", "line", "eyebrow"]),
  ...leaves("story", ["alt", "eyebrow", "title", "text", "cta"]),
  ...leaves("features", ["eyebrow", "title", "line"]),
  ...each("features.items", KIT_COUNTS.features, ["title", "line", "alt"]),
  ...leaves("lookbook", ["handle", "line"]),
  ...each("trust", KIT_COUNTS.trust),
  ...leaves("promises", ["title", "line"]),
  ...leaves("newsletter", ["title", "line", "eyebrow", "note"]),
  ...each("newsletter.interests", KIT_COUNTS.interests),
  "footer.line",
  ...leaves("about", ["line", "alt", "eyebrow", "title", "text", "more", "cta"]),
  ...leaves("contact", ["title", "line", "heading", "phone", "email", "address", "hours"]),
  ...leaves("faq", ["line", "question", "answer"]),
  ...each("faq.items", KIT_COUNTS.faqItems, ["question", "answer"]),
  "photos.hero.wide",
  "photos.hero.tall",
  ...each("photos.tiles", KIT_COUNTS.tiles),
  "photos.banner",
  "photos.story",
  "photos.about",
  ...each("photos.slides", KIT_COUNTS.slides),
  ...each("photos.features", KIT_COUNTS.features),
  ...each("photos.lookbook", KIT_COUNTS.lookbook),
];


const KIT = new Set<string>(KIT_SLOTS);

/**
 * True when a look may require `path`: a kit slot, a part of one
 * (`trust.0.title`, `nav.1.href`), or a group made only of kit slots
 * (`hero`, `about`, `faq.items`; not `look`, `finder` or `products`, which hold
 * slots outside the kit).
 */
export function isKitSlot(path: string): boolean {
  if (KIT.has(path)) return true;
  const parts = path.split(".");
  for (let i = parts.length - 1; i > 0; i--) if (KIT.has(parts.slice(0, i).join("."))) return true;
  return isKitGroup(path);
}

/** Groups a look may require whole: every slot of the content type under them is a kit slot. */
const KIT_GROUPS = new Set([
  "hero",
  "hero.badges",
  "slides",
  "banner",
  "features",
  "features.items",
  "lookbook",
  "announcement",
  "trust",
  "promises",
  "newsletter",
  "newsletter.interests",
  "about",
  "contact",
  "faq",
  "faq.items",
  "labels",
  "nav",
  "categories",
  "story",
  "footer",
  "store",
  "photos.hero",
  "photos.tiles",
  "photos.slides",
  "photos.features",
  "photos.lookbook",
  ...range(KIT_COUNTS.slides).map((i) => `slides.${i}`),
  ...range(KIT_COUNTS.features).map((i) => `features.items.${i}`),
  ...range(KIT_COUNTS.faqItems).map((i) => `faq.items.${i}`),
]);

const isKitGroup = (path: string): boolean => KIT_GROUPS.has(path);

/**
 * The copy slots that name the shop. When a Liquid theme is installed, the
 * demo shop name becomes the store's, as a whole word, only in the settings the
 * theme binds to one of these slots (`shopNameTargets`, `themeShopName`); in
 * any other setting the name is an ordinary word and stays. From the code that
 * names the shop: `footer.line` ("the footer's line about the store", derived from
 * `demo.store.description` in `industry.ts`), `about.text` (the About page's
 * story of the shop), `storeShort` and `custom.store-short` (a short form of
 * the store's name, derived from `demo.store.name`), `labels.about` (the
 * header's link to the About page, "About <shop>") and `lookbook.handle` (the
 * shop's social handle). `.N` stands for any place of a list. Checked on every
 * pack by `editions/shop-name.test.ts`.
 */
export const SHOP_NAME_SLOTS = ["footer.line", "about.text", "storeShort", "custom.store-short", "labels.about", "lookbook.handle"] as const;
