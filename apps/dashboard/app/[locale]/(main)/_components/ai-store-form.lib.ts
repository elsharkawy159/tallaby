import { toLatinDigits } from "@workspace/store-sections/social";
import type { ParsedProductImport } from "@/app/[locale]/(main)/stores/[storeId]/products/add/parse-product-import.types";

/**
 * Pure helpers of the "Set up with AI" form on a new seller's home
 * (ROADMAP.md F-158g): the typed delivery price, and products read from links
 * as the rows a product file would give, so the AI Store Builder adds them
 * through the same checks (`attachFile`).
 */

/** Pounds as typed (Arabic digits too): a number, null when left empty, undefined when it isn't a price. */
export function parseDeliveryPrice(typed: string): number | null | undefined {
  const text = toLatinDigits(typed).trim().replace("٫", ".");
  if (!text) return null;
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(text)) return undefined;
  const price = Number(text);
  return price <= 10_000 ? price : undefined;
}

/** What `/api/ai/store-builder/page` answers: the brand on the seller's Instagram page (F-160a). `logo` is a data URL. */
export type BrandPageResponse =
  | { ok: true; page: { name: string; bio: string | null; captions: string[]; logo: string | null } }
  | { ok: false; error: "unavailable" | "notFound" | "failed" };

export const isInstagramLink = (link: string) => /^(https?:\/\/)?(www\.|m\.)?(instagram\.com|instagr\.am)\/[^/\s]/i.test(link.trim());

/** A base64 data URL as a file. Not `fetch`: the page's security policy may refuse data: there. */
export function dataUrlFile(url: string, name: string): File {
  const [head = "", body = ""] = url.split(",");
  return new File([Uint8Array.from(atob(body), (char) => char.charCodeAt(0))], name, { type: /^data:([^;]+)/.exec(head)?.[1] ?? "" });
}

export type LinkProduct = { parsed: ParsedProductImport; currency: string | null };

/** Headers the importer reads in code, so no model call is spent on them. */
const LINK_HEADERS = ["name ar", "name en", "description ar", "description en", "price", "images"];
const MAX_IMAGES = 3;
/** The longest cell `attachFile` takes is 2000; a photo link is never cut in half. */
const MAX_IMAGES_CHARS = 1900;

const flat = (value: string | undefined, max: number) => (value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/**
 * One row per product. A price in another currency is left empty for the seller
 * to fill, never copied as if it were pounds. Stock is never guessed.
 */
export function linkProductsSheet(products: readonly LinkProduct[], storeCurrency: string) {
  return {
    headers: LINK_HEADERS,
    rows: products.map(({ parsed, currency }, index) => {
      const en = parsed.localized?.en;
      const ar = parsed.localized?.ar;
      const nameEn = flat(en?.title, 200);
      const nameAr = flat(ar?.title, 200);
      const foreign = currency !== null && /^[a-z]{3}$/i.test(currency) && currency.toUpperCase() !== storeCurrency;
      const price = parsed.price?.final ?? parsed.price?.list;
      const images: string[] = [];
      for (const image of parsed.images ?? []) {
        if (images.length >= MAX_IMAGES) break;
        if (image.startsWith("https://") && [...images, image].join(" ").length <= MAX_IMAGES_CHARS) images.push(image);
      }
      return {
        // As in a sheet, where the headers are row 1.
        row: index + 2,
        cells: [
          // Many shops answer both languages with the same page.
          nameAr === nameEn ? "" : nameAr,
          nameEn,
          flat(ar?.description, 600),
          flat(en?.description, 600),
          price === undefined || foreign ? "" : String(price),
          images.join(" "),
        ],
      };
    }),
  };
}

/** Reads links a few at a time, as the bulk importer does; null for one that couldn't be read. */
export async function readEach<T>(urls: readonly string[], read: (url: string) => Promise<T>, atOnce = 3): Promise<Map<string, T | null>> {
  const out = new Map<string, T | null>();
  let next = 0;
  const worker = async () => {
    while (next < urls.length) {
      const url = urls[next++]!;
      out.set(url, await read(url).catch(() => null));
    }
  };
  await Promise.all(Array.from({ length: Math.min(atOnce, urls.length) }, worker));
  return out;
}
