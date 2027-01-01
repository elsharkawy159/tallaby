/** Site maps read as text: a cut or broken one still gives the addresses before the break. */

const ENTITIES: Record<string, string> = { "&amp;": "&", "&#38;": "&", "&#038;": "&", "&apos;": "'", "&quot;": '"' };

export function parseSitemap(xml: string, max: number): { maps: string[]; pages: string[] } {
  const isIndex = /<sitemapindex[\s>]/i.test(xml.slice(0, 5000));
  const found: string[] = [];
  // Only the page's own address: <image:loc> is a photo.
  for (const match of xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]]{1,2000}?)\s*(?:\]\]>)?\s*<\/loc>/gi)) {
    found.push(match[1]!.replace(/&(amp|#38|#038|apos|quot);/g, (entity) => ENTITIES[entity]!));
    if (found.length >= max) break;
  }
  return isIndex ? { maps: found, pages: [] } : { maps: [], pages: found };
}

/** Product maps first, and none of the maps that never hold one. */
export function sortMaps(maps: string[]): string[] {
  const rank = (url: string) => (/product|منتج/i.test(url) && !/categor|tag|cat-/i.test(url) ? 0 : /page/i.test(url) ? 1 : 2);
  return maps.filter((url) => !/\.gz($|\?)|image|video|(product[-_]?(cat|tag|brand))|(post[-_]tag)|author|blog|news/i.test(url)).sort((a, b) => rank(a) - rank(b));
}
