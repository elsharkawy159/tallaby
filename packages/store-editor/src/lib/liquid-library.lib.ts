/**
 * The Liquid section library in Add › Sections (ROADMAP F-146b, spec
 * 2026-12-15-liquid-only-editor-design §5.3). The browser holds cards only
 * (`LiquidLibraryCard`: no kit code); a click or drop asks the host to build
 * the entry's section on the server, then inserts it with the editor command
 * `addLibrarySection`. Pure apart from the host call.
 */
import { LIBRARY_CATEGORIES, type LibraryCategoryId } from "@workspace/store-sections/render";
import { normalizeKitText, stripArabicPrefix, wordStartPattern } from "@workspace/store-sections/kit-text";
import type { LiquidLibraryCard } from "@workspace/store-sections/liquid-library";
import { parseLiquidSource } from "@workspace/store-sections/liquid-source";
import type { SectionInstance } from "@workspace/store-sections";
import type { EditorAdapter } from "../adapter.types";
import type { EditorErrorKey } from "../editor.dto";

/** A card as the host sends it: the entry's search words ride along (Arabic, Egyptian everyday words, English); older hosts may leave them out. */
export type EditorLibraryCard = LiquidLibraryCard & { keywords?: readonly string[] };

const haystacks = new WeakMap<LiquidLibraryCard, string>();
const CATEGORY_NAMES = new Map(LIBRARY_CATEGORIES.map((c) => [c.id as string, `${c.name.ar} ${c.name.en}`]));

/** Everything a card is found by, folded once per card: its names, its category's names and its keywords. */
function haystack(card: EditorLibraryCard): string {
  let text = haystacks.get(card);
  if (text === undefined) {
    text = normalizeKitText([card.name.ar ?? "", card.name.en ?? "", CATEGORY_NAMES.get(card.category) ?? "", ...(card.keywords ?? [])].join(" | "));
    haystacks.set(card, text);
  }
  return text;
}

/** One typed word: found at the start of a word, with or without an attached Arabic prefix (ال، لل، وال، بال …) on either side. */
function wordMatcher(word: string): (text: string) => boolean {
  const patterns = [...new Set([word, stripArabicPrefix(word)])].map(wordStartPattern);
  return (text) => patterns.some((re) => re.test(text));
}

/**
 * Cards whose name (Arabic or English), category name or keywords hold every
 * word of `query`, each at the start of a word, Arabic letters folded the
 * way the AI's ready-section picks fold them (`@workspace/store-sections/kit-text`).
 * Library order is kept. An empty query returns every card.
 */
export function filterLibraryCards<T extends EditorLibraryCard>(cards: readonly T[], query: string): T[] {
  const words = normalizeKitText(query.slice(0, 200)).split(" ").filter(Boolean).slice(0, 8);
  if (!words.length) return [...cards];
  const matchers = words.map(wordMatcher);
  return cards.filter((card) => {
    const text = haystack(card);
    return matchers.every((match) => match(text));
  });
}

/** The cards in `LIBRARY_CATEGORIES` order, each category's cards in library order; empty categories are left out. */
export function groupLibraryCards<T extends LiquidLibraryCard>(cards: readonly T[]): { category: (typeof LIBRARY_CATEGORIES)[number]; cards: T[] }[] {
  return LIBRARY_CATEGORIES.map((category) => ({ category, cards: cards.filter((card) => card.category === (category.id as LibraryCategoryId)) })).filter(
    (group) => group.cards.length > 0,
  );
}

export type LibraryInsertResult = { ok: true } | { ok: false; error: EditorErrorKey | "notPlaced" };

/**
 * Builds the entry on the host and inserts it (`place`: the page and index of
 * a drop; unset = after the selected section, or at the end). `notPlaced`:
 * built, but the page is full or gone.
 */
export async function insertLibraryEntry(
  build: NonNullable<EditorAdapter["buildLibrarySection"]>,
  insert: (section: SectionInstance, place?: { pageId: string; index: number }) => boolean,
  entryId: string,
  place?: { pageId: string; index: number },
): Promise<LibraryInsertResult> {
  const result = await build(entryId).catch(() => ({ success: false as const, error: "generic" as const }));
  if (!result.success) return { ok: false, error: result.error };
  return insert(result.data.section, place) ? { ok: true } : { ok: false, error: "notPlaced" };
}

// ---------------------------------------------------------------------------
// Recommended for your store
// ---------------------------------------------------------------------------

export const MAX_RECOMMENDED = 6;

/** What most stores start with, for a store with no industry (or one we don't know). */
export const STARTER_ENTRIES: readonly string[] = ["hero-split", "categories-circles", "products-grid", "faq-classic", "newsletter-classic", "contact-classic"];

/**
 * The library entries that suit each store industry (`STORE_INDUSTRIES` ids in
 * `industries.lib.ts`), best first. Longer than `MAX_RECOMMENDED`, so there is
 * still a full row after skipping what the page already has.
 */
export const INDUSTRY_ENTRIES: Readonly<Record<string, readonly string[]>> = {
  fashion: ["hero-fullbleed", "categories-portrait-labels", "products-grid", "gallery-mosaic", "testimonials-photos", "features-trust-band", "newsletter-classic", "faq-classic"],
  "shoes-bags": ["hero-split", "categories-tiles", "products-carousel", "gallery-shop-look", "testimonials-photos", "features-trust-band", "newsletter-classic", "faq-classic"],
  electronics: ["hero-carousel", "categories-circles", "products-grid", "finder-matrix", "brands-row", "features-trust-band", "testimonials-rating", "faq-classic"],
  "mobile-accessories": ["hero-carousel", "categories-circles", "products-rail", "bundle-together", "brands-row", "features-trust-band", "faq-classic", "newsletter-classic"],
  beauty: ["hero-split", "categories-circles", "products-grid", "about-before-after", "testimonials-photos", "steps", "newsletter-classic", "faq-classic"],
  home: ["hero-fullbleed", "categories-tiles", "products-grid", "gallery-shoppable", "about-classic", "features-trust-band", "testimonials-classic", "newsletter-classic"],
  kitchen: ["hero-split", "categories-circles", "products-grid", "video-split", "bundle-together", "features-trust-band", "faq-classic", "newsletter-classic"],
  food: ["hero-fullbleed", "categories-circles", "products-grid", "promo-deal", "about-classic", "features-trust-band", "faq-classic", "contact-whatsapp"],
  sweets: ["hero-fullbleed", "categories-circles", "products-grid", "gallery-feed", "about-classic", "testimonials-classic", "contact-whatsapp", "newsletter-classic"],
  kids: ["hero-carousel", "categories-circles", "products-grid", "rewards-gift", "testimonials-classic", "features-trust-band", "faq-classic", "newsletter-classic"],
  sports: ["hero-video", "categories-tiles", "products-rail", "finder-use", "testimonials-photos", "features-trust-band", "newsletter-classic", "faq-classic"],
  jewelry: ["hero-fullbleed", "categories-circles", "products-grid", "gallery-shop-look", "about-classic", "testimonials-ruled", "features-trust-band", "newsletter-classic"],
  books: ["hero-split", "categories-index", "products-grid", "blog-classic", "testimonials-classic", "newsletter-classic", "faq-classic", "features-trust-band"],
  health: ["hero-split", "categories-circles", "products-grid", "features-trust-band", "faq-classic", "contact-whatsapp", "testimonials-classic", "newsletter-classic"],
  pets: ["hero-split", "categories-circles", "products-grid", "testimonials-photos", "features-trust-band", "faq-classic", "newsletter-classic", "contact-whatsapp"],
  auto: ["hero-carousel", "categories-tiles", "products-grid", "finder-use", "brands-row", "features-trust-band", "faq-classic", "contact-whatsapp"],
  "digital-products": ["hero-split", "categories-tiles", "products-grid", "steps", "features-trust-band", "testimonials-classic", "faq-classic", "newsletter-classic"],
  handmade: ["hero-split", "categories-tiles", "products-grid", "about-classic", "gallery-polaroids", "testimonials-photos", "newsletter-classic", "contact-whatsapp"],
};

/**
 * Up to `MAX_RECOMMENDED` cards to show first in Add › Sections: the store
 * industry's picks (`INDUSTRY_ENTRIES`), topped up from `STARTER_ENTRIES`.
 * An entry whose category the page already has from the library (its
 * section's `source` names the entry) is skipped, so a page with a hero gets
 * no second hero. `industryMatched` says whether the industry chose them.
 * Pure; only ids the host sent are returned.
 */
export function recommendedCards<T extends LiquidLibraryCard>(
  cards: readonly T[],
  { industry, pageSections = [] }: { industry?: string | null; pageSections?: readonly Pick<SectionInstance, "source">[] },
): { cards: T[]; industryMatched: boolean } {
  const byId = new Map(cards.map((card) => [card.id, card]));
  const onPage = new Set<LibraryCategoryId>();
  for (const section of pageSections) {
    const entryId = parseLiquidSource(section.source)?.entryId;
    const category = entryId ? byId.get(entryId)?.category : undefined;
    if (category) onPage.add(category);
  }
  const own = (industry && INDUSTRY_ENTRIES[industry]) || [];
  const out: T[] = [];
  const seen = new Set<LibraryCategoryId>(onPage);
  for (const id of [...own, ...STARTER_ENTRIES]) {
    if (out.length >= MAX_RECOMMENDED) break;
    const card = byId.get(id);
    if (!card || seen.has(card.category)) continue;
    seen.add(card.category);
    out.push(card);
  }
  return { cards: out, industryMatched: own.length > 0 };
}
