/**
 * Every Souq link to a store's own host (Visit store, View in store, the buy
 * buttons) carries the Souq attribution (F-118g B4; spec §7):
 * `ref=souq&utm_source=tallaby_souq&utm_medium=marketplace`. The store's
 * first-touch capture (F-26a, `@workspace/lib/campaigns/utm`) keeps
 * `utm_source` and `utm_medium` onto `orders.metadata.utm`; `ref` is for the
 * F-118e handoff route. The store page's canonical drops all three, so the
 * followed links still point search engines at the clean URL. Pure.
 */

export const SOUQ_STORE_LINK_PARAMS = {
  ref: "souq",
  utm_source: "tallaby_souq",
  utm_medium: "marketplace",
} as const;

/**
 * The store URL with the Souq attribution: other query parameters and the
 * hash are kept, and the three keys replace any value already there.
 * Anything that is not an absolute http(s) URL is returned unchanged.
 */
export function souqStoreLink(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return url;
  for (const [key, value] of Object.entries(SOUQ_STORE_LINK_PARAMS)) parsed.searchParams.set(key, value);
  return parsed.toString();
}

/**
 * A buy link that opens the store's page on the chosen variant: the store
 * product page reads `?variant=<variant id>` (`findVariantIdByToken`). The
 * store page has no quantity parameter, so none is sent. No variant (a
 * product without variants) or a link that isn't an http(s) URL: unchanged.
 */
export function souqVariantLink(url: string, variantId: string | null): string {
  if (!variantId) return url;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return url;
  parsed.searchParams.set("variant", variantId);
  return parsed.toString();
}
