/**
 * Tallaby Souq home page data shaping (design proposal §4, F-118d). Pure and
 * client-safe: the page reads the catalog, these pick what each section shows.
 */
import { souqCategoryLinkTarget, type SouqCategoryNode } from "@workspace/lib/souq";
import type { SouqProductCard } from "@workspace/lib/souq/server";
import { souqCategoryName } from "./souq-departments.lib";
import { souqImageSrc, type SouqImageSrc } from "./souq-image.lib";
import { souqCategoryHref, souqProductHref, type SouqLocale } from "./souq-links.lib";

/**
 * A photo link in the home page (hero, quad cards). `discount` is the
 * product's discount percent (hero badges); null for categories.
 */
export type SouqHomePhoto = { key: string; href: string; label: string; image: SouqImageSrc; discount: number | null };

/** A category's photo (own image, else its subtree's first-added product), or null. */
export function souqCategoryPhoto(node: Pick<SouqCategoryNode, "image">): SouqImageSrc | null {
  return node.image ? souqImageSrc(node.image.key, node.image.bucket) : null;
}

/** Up to `limit` cards that have a usable photo, as photo links to their Souq product pages. */
export function souqCardPhotos(cards: readonly SouqProductCard[], locale: SouqLocale, limit: number): SouqHomePhoto[] {
  const out: SouqHomePhoto[] = [];
  const seen = new Set<string>();
  for (const card of cards) {
    if (out.length >= limit) break;
    const image = souqImageSrc(card.imageKey);
    if (!image || seen.has(image.src)) continue;
    seen.add(image.src);
    out.push({
      key: card.id,
      href: souqProductHref(locale, card.storeSubdomain, card.slug),
      label: card.name,
      image,
      discount: card.discountPercent != null && card.discountPercent > 0 ? card.discountPercent : null,
    });
  }
  return out;
}

export const SOUQ_QUAD_TILES = 4;

/**
 * A department's quad card: four photo links, the biggest sub-categories first
 * (children, then their children), each with its own photo, then the
 * department's products when it has fewer than four. A photo or a link never
 * repeats. Fewer than four found: `[]` (the card is not shown).
 */
export function souqQuadTiles(
  department: SouqCategoryNode,
  products: readonly SouqProductCard[],
  locale: SouqLocale,
): SouqHomePhoto[] {
  const tiles: SouqHomePhoto[] = [];
  const seenSrc = new Set<string>();
  const seenHref = new Set<string>();
  const add = (tile: SouqHomePhoto) => {
    if (tiles.length >= SOUQ_QUAD_TILES || seenSrc.has(tile.image.src) || seenHref.has(tile.href)) return;
    seenSrc.add(tile.image.src);
    seenHref.add(tile.href);
    tiles.push(tile);
  };

  // Breadth first: children are already sorted biggest first.
  const queue = [...department.children];
  const rootHref = souqCategoryHref(locale, souqCategoryLinkTarget(department).slug);
  seenHref.add(rootHref);
  while (queue.length > 0 && tiles.length < SOUQ_QUAD_TILES) {
    const node = queue.shift()!;
    queue.push(...node.children);
    const image = souqCategoryPhoto(node);
    if (!image) continue;
    add({
      key: node.id,
      href: souqCategoryHref(locale, souqCategoryLinkTarget(node).slug),
      label: souqCategoryName(node, locale),
      image,
      discount: null,
    });
  }
  for (const photo of souqCardPhotos(products, locale, products.length)) add(photo);
  return tiles.length === SOUQ_QUAD_TILES ? tiles : [];
}
