import type { FoundProduct } from "../reader.types";
import { getFirstMetaContent, getFirstText, isProductType, jsonLdNodes, jsonLdScripts, normalizeText, toAbsoluteUrl, type Page } from "./page.lib";
import { parseCurrency, parsePrice } from "./price.lib";

/** One product from its page: JSON-LD first, then meta tags and microdata. Only what the page says. */

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- anyone's JSON: every field is checked where it is taken
type Json = any;

const SUMMARY_MAX = 1_000;
const list = (value: Json): Json[] => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]);
const text = (value: Json): string => (typeof value === "string" ? plainText(value) : "");

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘" };
/** HTML from a field, as plain text. */
export const plainText = (html: string): string =>
  normalizeText(
    html
      .replace(/<(script|style)\b[^>]*>[^]*?<\/\1>/gi, " ")
      .replace(/<[^<>]*>/g, " ")
      .replace(/&#(\d{1,6});/g, (all, code) => (Number(code) <= 0x10ffff ? String.fromCodePoint(Number(code)) : all))
      .replace(/&#x([0-9a-f]{1,5});/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
      .replace(/&([a-z]{2,6});/g, (all, name) => ENTITIES[name] ?? all),
  );

export const summaryOf = (html: unknown): string => text(html).slice(0, SUMMARY_MAX);

export function parseAvailability(value: unknown): boolean | null {
  if (typeof value !== "string") return null;
  const word = value.toLowerCase().replace(/^.*\//, "").replace(/[\s_-]/g, "");
  if (["instock", "limitedavailability", "onlineonly", "preorder", "presale", "backorder", "available", "instoreonly", "availablefororder"].includes(word)) return true;
  if (["outofstock", "soldout", "discontinued", "oos", "unavailable", "reserved"].includes(word)) return false;
  return null;
}

/** Shops often put raw line breaks inside JSON strings, which JSON doesn't allow. */
function nodesOf(script: string): Json[] {
  for (const source of [script, script.replace(/[\u0000-\u001f]+/g, " ").replace(/,\s*([}\]])/g, "$1")]) {
    try {
      return jsonLdNodes(source).flatMap((node) => [node, ...list(node?.mainEntity)]);
    } catch {
      // Try it repaired, then leave it.
    }
  }
  return [];
}

type Offer = { price: number | null; highPrice?: number | null; listPrice: number | null; currency: string | null; available: boolean | null };

function readOffer(offer: Json): Offer {
  const specs = list(offer?.priceSpecification);
  const isList = (spec: Json) => /ListPrice|StrikethroughPrice|RegularPrice|SRP/i.test(String(spec?.priceType ?? ""));
  const spec = specs.find((one) => !isList(one));
  const currency = parseCurrency(offer?.priceCurrency) ?? parseCurrency(spec?.priceCurrency);
  const before = specs.find(isList);
  return {
    price: parsePrice(offer?.price ?? offer?.lowPrice ?? spec?.price, currency),
    highPrice: parsePrice(offer?.highPrice, currency),
    listPrice: parsePrice(before?.price, currency),
    currency,
    available: parseAvailability(offer?.availability),
  };
}

/** The cheapest choice a shopper can buy, and whether others cost more. */
function bestOffer(offers: Offer[]): (Offer & { from: boolean }) | null {
  const priced = offers.filter(({ price }) => price !== null);
  const pool = priced.filter(({ available }) => available !== false);
  const [best] = (pool.length ? pool : priced).sort((a, b) => a.price! - b.price!);
  const known = offers.filter(({ available }) => available !== null);
  const available = known.length ? known.some((offer) => offer.available) : null;
  const from = pool.some(({ price, highPrice }) => (highPrice ?? price ?? 0) > (best?.price ?? 0));
  return best ? { ...best, available, from } : offers[0] ? { ...offers[0], available, from: false } : null;
}

const offersOf = (node: Json): Offer[] => list(node?.offers).flatMap((offer) => (list(offer?.offers).length ? list(offer.offers) : [offer])).map(readOffer);

function imageOf(value: Json): string {
  const first = list(value)[0];
  return typeof first === "string" ? first : typeof first?.url === "string" ? first.url : typeof first?.contentUrl === "string" ? first.contentUrl : "";
}

function optionsOf(variants: Json[]): FoundProduct["options"] {
  const names: [string, string][] = [["size", "Size"], ["color", "Color"], ["material", "Material"]];
  return names.flatMap(([key, name]) => {
    const values = [...new Set(variants.map((variant) => text(variant?.[key])).filter(Boolean))].slice(0, 30);
    return values.length ? [{ name, values }] : [];
  });
}

const sameText = (a: string, b: string) => a.length > 2 && b.length > 2 && (a.includes(b) || b.includes(a));

/** The product this page is about, when other products are described beside it. */
function mainNode(nodes: Json[], url: string, heading: string): Json | null {
  const products = nodes.filter((node) => node && isProductType(node["@type"]) && text(node.name));
  if (products.length <= 1) return products[0] ?? null;
  const path = new URL(url).pathname.replace(/\/$/, "");
  const ownLink = products.find((node) => [node.url, node["@id"], ...list(node.offers).map((offer) => offer?.url)].some((link) => typeof link === "string" && new URL(toAbsoluteUrl(url, link) ?? "http://x/").pathname.replace(/\/$/, "") === path));
  return ownLink ?? products.find((node) => sameText(text(node.name).toLowerCase(), heading.toLowerCase())) ?? null;
}

export function readProductPage($: Page, url: string): FoundProduct | null {
  const heading = getFirstText($, ["h1"]) ?? "";
  const metaTitle = getFirstMetaContent($, ['meta[property="og:title"]', 'meta[name="twitter:title"]']);
  const node = mainNode(jsonLdScripts($).flatMap(nodesOf), url, heading || metaTitle || "");

  const micro = $('[itemtype*="schema.org/Product" i]');
  const own = micro.length === 1 ? micro.first() : null;
  const prop = (name: string) => {
    const el = own?.find(`[itemprop="${name}"]`).first();
    return el?.length ? normalizeText(el.attr("content") ?? el.attr("href") ?? el.text()) : undefined;
  };
  const metaPrice = getFirstMetaContent($, ['meta[property="product:price:amount"]', 'meta[property="og:price:amount"]', 'meta[property="product:price"]', 'meta[itemprop="price"]']);
  const isProduct = node || own || metaPrice || getFirstMetaContent($, ['meta[property="og:type"]'])?.toLowerCase().includes("product");
  if (!isProduct) return null;

  const title = text(node?.name) || (own && prop("name")) || heading || metaTitle || "";
  if (!title || title.includes("\uFFFD")) return null;

  const variants = list(node?.hasVariant);
  const offer = bestOffer([...offersOf(node), ...variants.flatMap(offersOf)]);
  const currency = offer?.currency ?? parseCurrency(getFirstMetaContent($, ['meta[property="product:price:currency"]', 'meta[property="og:price:currency"]', 'meta[itemprop="priceCurrency"]'])) ?? parseCurrency(prop("priceCurrency"));
  const price = offer?.price ?? parsePrice(metaPrice, currency) ?? parsePrice(prop("price"), currency);
  const before = offer?.listPrice ?? parsePrice(getFirstMetaContent($, ['meta[property="product:original_price:amount"]']), currency);
  const image = imageOf(node?.image) || getFirstMetaContent($, ['meta[property="og:image"]']) || "";
  const photo = image ? toAbsoluteUrl(url, image) : undefined;
  return {
    url,
    title: title.slice(0, 300),
    price,
    priceFrom: price !== null && price === offer?.price && offer.from,
    listPrice: price !== null && before !== null && before > price ? before : null,
    currency,
    available: offer?.available ?? parseAvailability(getFirstMetaContent($, ['meta[property="product:availability"]', 'meta[property="og:availability"]'])) ?? parseAvailability(prop("availability")),
    options: optionsOf(variants),
    image: photo?.startsWith("http") && photo.length <= 2000 ? photo : null,
    summary: summaryOf(node?.description) || summaryOf(getFirstMetaContent($, ['meta[property="og:description"]', 'meta[name="description"]'])),
  };
}

/** Nothing to read without running the page's JavaScript. */
export function isEmptyShell($: Page): boolean {
  if (jsonLdScripts($).length || getFirstMetaContent($, ['meta[property="product:price:amount"]'])) return false;
  const body = $("body").clone();
  body.find("script,style,noscript").remove();
  return normalizeText(body.text()).length < 200 && $("a[href]").length < 5;
}
