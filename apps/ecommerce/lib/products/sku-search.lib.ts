/**
 * Searching a store by product code (ROADMAP.md F-173). Shoppers type a part
 * number their own way, so case, spaces and separators don't count and Arabic
 * digits read as Latin ones. A code matches from its start, and only when the
 * search has a digit: codes Tallaby makes ("SKU-…") must not show up for
 * ordinary words. A search with no digit matches a code only as a whole.
 */
export type SkuSearch = { key: string; whole: boolean };

const MIN_LENGTH = 3;

/** What to look for in `skuKeySql`, or null when the search can't be a code. */
export function skuSearch(text: string): SkuSearch | null {
  const key = text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .toLowerCase()
    .replace(/[\s_./-]/g, "");
  return key.length >= MIN_LENGTH ? { key, whole: !/\d/.test(key) } : null;
}
