import { hostOf } from "./extract/links.lib";
import { openPage } from "./extract/page.lib";
import { readProductPage } from "./extract/product-page.lib";
import type { FoundProduct, ReadDeps } from "./reader.types";

/**
 * One product's page as it is now. "gone": the store removed it. Null: nothing
 * sure came back, or the address now leads to another page or website.
 */
export async function readProduct(get: ReadDeps["get"], url: string): Promise<FoundProduct | "gone" | null> {
  const result = await get(url, { maxBytes: 1024 * 1024 }).catch(() => null);
  if (!result) return null;
  if (result.status === 404 || result.status === 410) return "gone";
  if (result.status < 200 || result.status >= 300) return null;
  const path = (address: string) => decodeURI(new URL(address).pathname).replace(/\/$/, "");
  if (hostOf(result.finalUrl) !== hostOf(url) || path(result.finalUrl) !== path(url)) return null;
  return readProductPage(openPage(result.body), url);
}
