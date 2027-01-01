import type { ApiKind, FoundProduct } from "../reader.types";
import { cleanLink } from "../extract/links.lib";
import { plainText, summaryOf } from "../extract/product-page.lib";
import { parseCurrency, parsePrice } from "../extract/price.lib";

/** Shops that publish their products as a list: one address gives 50 at once. */

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- anyone's JSON: every field is checked where it is taken
type Json = any;

export const PAGE_SIZE = 50;

export const listAddress = (kind: ApiKind, origin: string, page: number): string =>
  kind === "woocommerce" ? `${origin}/wp-json/wc/store/v1/products?per_page=${PAGE_SIZE}&page=${page}` : `${origin}/products.json?limit=${PAGE_SIZE}&page=${page}`;

const list = (value: Json): Json[] => (Array.isArray(value) ? value : []);
const photo = (value: Json): string | null => (typeof value === "string" && /^https?:\/\//.test(value) && value.length <= 2000 ? value : null);
const values = (items: Json[]) => [...new Set(items.filter((item): item is string => typeof item === "string").map(plainText).filter(Boolean))].slice(0, 30);

function fromWoo(item: Json, origin: string): FoundProduct | null {
  const url = typeof item?.permalink === "string" ? cleanLink(item.permalink, origin) : null;
  const title = typeof item?.name === "string" ? plainText(item.name) : "";
  if (!url || !title) return null;
  const unit = Number(item.prices?.currency_minor_unit);
  // Whole numbers of the smallest coin: "29900" with 2 is 299.00.
  const amount = (value: Json) => (typeof value === "string" && /^\d+$/.test(value) && Number.isInteger(unit) && unit >= 0 && unit <= 4 ? parsePrice(Number(value) / 10 ** unit) : null);
  const price = amount(item.prices?.price);
  const before = amount(item.prices?.regular_price);
  return {
    url,
    title: title.slice(0, 300),
    price,
    priceFrom: price !== null && (amount(item.prices?.price_range?.max_amount) ?? 0) > price,
    listPrice: price !== null && before !== null && before > price ? before : null,
    currency: parseCurrency(item.prices?.currency_code),
    available: typeof item.is_in_stock === "boolean" ? item.is_in_stock : null,
    options: list(item.attributes).filter((one) => one?.has_variations !== false).flatMap((one) => {
      const found = values(list(one?.terms).map((term) => term?.name));
      return found.length && typeof one?.name === "string" ? [{ name: plainText(one.name), values: found }] : [];
    }),
    image: photo(item.images?.[0]?.src),
    summary: summaryOf(item.short_description) || summaryOf(item.description),
  };
}

function fromProductsJson(item: Json, origin: string, currency: string | null): FoundProduct | null {
  const url = typeof item?.handle === "string" ? cleanLink(`/products/${encodeURIComponent(item.handle)}`, origin) : null;
  const title = typeof item?.title === "string" ? plainText(item.title) : "";
  if (!url || !title) return null;
  const variants = list(item.variants).map((variant) => ({ price: parsePrice(variant?.price), before: parsePrice(variant?.compare_at_price), available: typeof variant?.available === "boolean" ? variant.available : null }));
  const open = variants.filter(({ available, price }) => available !== false && price !== null);
  const [best] = (open.length ? open : variants.filter(({ price }) => price !== null)).sort((a, b) => a.price! - b.price!);
  const known = variants.filter(({ available }) => available !== null);
  return {
    url,
    title: title.slice(0, 300),
    price: best?.price ?? null,
    priceFrom: open.some(({ price }) => price! > (best?.price ?? 0)),
    listPrice: best?.before && best.before > best.price! ? best.before : null,
    currency,
    available: known.length ? known.some(({ available }) => available) : null,
    options: list(item.options).flatMap((one) => {
      const found = values(list(one?.values));
      return typeof one?.name === "string" && found.length && one.name !== "Title" ? [{ name: plainText(one.name), values: found }] : [];
    }),
    image: photo(item.images?.[0]?.src),
    summary: summaryOf(item.body_html),
  };
}

/** The products of one page, and how many the shop sent. Null when the answer isn't such a list. */
export function readProductList(kind: ApiKind, body: string, origin: string, currency: string | null): { products: FoundProduct[]; sent: number } | null {
  let json: Json;
  try {
    json = JSON.parse(body);
  } catch {
    return null;
  }
  const items = kind === "woocommerce" ? json : json?.products;
  if (!Array.isArray(items)) return null;
  const products = items.map((item) => (kind === "woocommerce" ? fromWoo(item, origin) : fromProductsJson(item, origin, currency)));
  return { products: products.filter((product) => product !== null), sent: items.length };
}
