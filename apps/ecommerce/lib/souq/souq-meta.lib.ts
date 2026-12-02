/**
 * Meta descriptions, share cards and the category SEO text of Tallaby Souq
 * (F-118g B3; docs/plans/souq-seo-perf-audit.md H7, M1). Pure: templated copy
 * from names and counts, no AI. Claims stay to what is true for every store
 * (the shopper orders from the store, the seller delivers); nothing about
 * payment or "best prices".
 */

import type { Metadata } from "next";
import { souqOrigin } from "@workspace/lib/storefront/platform-hosts";
import {
  ownShareImageSource,
  ownStorageOrigin,
  SHARE_IMAGE_SIZE,
  SHARE_IMAGE_TYPE,
  shareImageRoutePath,
} from "@/lib/share-image/share-image.lib";
import { souqImageSrc, type SouqImageBucket } from "./souq-image.lib";
import type { SouqLocale } from "./souq-links.lib";
import { souqDefaultShareImage } from "./souq-share-image.lib";
import { souqArabicAnd, souqIsolate, souqRoundedCount } from "./souq-page.lib";

/** Search results show about this much of a description. */
export const SOUQ_DESCRIPTION_MAX = 160;

/** One line, tags stripped, cut at a word under `max` characters with "…"; empty → undefined. */
export function souqMetaDescription(text: string | null | undefined, max = SOUQ_DESCRIPTION_MAX): string | undefined {
  const flat = text?.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  if (!flat) return undefined;
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** "A", "A وB", "A، B وC" / "A", "A and B", "A, B and C", optionally wrapped in isolates (visible text). */
function listNames(names: string[], locale: SouqLocale, max: number, isolate: boolean): string {
  const list = names
    .map((n) => n.trim())
    .filter(Boolean)
    .slice(0, max)
    .map((n) => (isolate ? souqIsolate(n) : n));
  if (list.length <= 1) return list[0] ?? "";
  const last = list[list.length - 1]!;
  const head = list.slice(0, -1);
  return locale === "ar" ? `${head.join("، ")} ${souqArabicAnd(last)}` : `${head.join(", ")} and ${last}`;
}

/**
 * «تسوّق 570+ منتج في الإلكترونيات من متاجر مصرية مثل A وB. قارن الأسعار
 * والعروض واطلب من المتجر مباشرة.» Plain names (a meta tag, no isolates).
 */
export function souqCategoryDescription(
  input: { name: string; count: number; topStores: string[] },
  locale: SouqLocale,
): string {
  const n = souqRoundedCount(input.count);
  const stores = listNames(input.topStores, locale, 2, false);
  if (locale === "ar") {
    const what = n ? `${n} منتج في ${input.name}` : `منتجات ${input.name}`;
    return souqMetaDescription(
      `تسوّق ${what} من متاجر مصرية${stores ? ` مثل ${stores}` : ""}. قارن الأسعار والعروض واطلب من المتجر مباشرة.`,
    )!;
  }
  const what = n ? `${n} products in ${input.name}` : input.name;
  return souqMetaDescription(
    `Shop ${what} from Egyptian stores${stores ? ` like ${stores}` : ""}. Compare prices and deals, then order from the store directly.`,
  )!;
}

/** The store's own description when it wrote one, else «تسوّق 120+ منتج من X في أقسام مثل A وB. …». */
export function souqStoreDescription(
  input: { storeName: string; description: string | null; count: number; topCategories: string[] },
  locale: SouqLocale,
): string {
  const own = souqMetaDescription(input.description);
  if (own) return own;
  const n = souqRoundedCount(input.count);
  const cats = listNames(input.topCategories, locale, 2, false);
  if (locale === "ar") {
    const what = n ? `${n} منتج من ${input.storeName}` : `منتجات ${input.storeName}`;
    return souqMetaDescription(
      `تسوّق ${what}${cats ? ` في أقسام مثل ${cats}` : ""} على سوق طلبي. قارن الأسعار واطلب من المتجر مباشرة.`,
    )!;
  }
  const what = n ? `${n} products from ${input.storeName}` : `products from ${input.storeName}`;
  return souqMetaDescription(
    `Shop ${what}${cats ? ` in categories like ${cats}` : ""} on Tallaby Souq. Compare prices and order from the store directly.`,
  )!;
}

/**
 * The short text below a category's grid (audit M1: depth without pushing the
 * products down): the category, its rounded count, up to 3 top stores and up
 * to 5 sub-categories. Seller and category names are isolated (visible text).
 */
export function souqCategorySeoText(
  input: { name: string; count: number; topStores: string[]; subcategories: string[] },
  locale: SouqLocale,
): { heading: string; paragraphs: string[] } {
  const name = souqIsolate(input.name);
  const n = souqRoundedCount(input.count);
  const stores = listNames(input.topStores, locale, 3, true);
  const subs = listNames(input.subcategories, locale, 5, true);
  if (locale === "ar") {
    return {
      heading: `تسوّق ${name} أونلاين في مصر`,
      paragraphs: [
        [
          `يضم قسم ${name} على سوق طلبي ${n ? `${n} منتج` : "منتجات"} من متاجر مصرية${stores ? ` مثل ${stores}` : ""}.`,
          subs ? `تجد فيه أيضًا ${subs}.` : "",
          "قارن الأسعار والعروض بين المتاجر، ثم اطلب من المتجر مباشرة، ويصلك الطلب من التاجر.",
        ]
          .filter(Boolean)
          .join(" "),
      ],
    };
  }
  return {
    heading: `Shop ${name} online in Egypt`,
    paragraphs: [
      [
        `The ${name} department on Tallaby Souq has ${n ? `${n} products` : "products"} from Egyptian stores${stores ? ` like ${stores}` : ""}.`,
        subs ? `It also covers ${subs}.` : "",
        "Compare prices and deals across stores, then order from the store directly, and the seller delivers your order.",
      ]
        .filter(Boolean)
        .join(" "),
    ],
  };
}

export type SouqShareImage = { url: string; width?: number; height?: number; type?: string; alt?: string };

/** `next/image` width for a share card from the optimizer (one of its default device sizes). */
const OPTIMIZER_SHARE_WIDTH = 1200;

/**
 * A page's share image, always an optimized copy served by Souq itself:
 * a product photo goes through `/api/share-image` (cropped to 1200×630 JPEG,
 * as store pages do), a store logo or banner or a category photo through the
 * `next/image` optimizer at 1200 px. A host the optimizer refuses is passed
 * as-is; a value that is not a photo gives null (no image).
 */
export function souqShareImage(
  value: string | null | undefined,
  bucket: SouqImageBucket,
  origin: string = souqOrigin(),
): SouqShareImage | null {
  const image = souqImageSrc(value, bucket);
  if (!image) return null;
  if (bucket === "products") {
    const source = ownShareImageSource(image.src, ownStorageOrigin());
    if (source) {
      return { url: `${origin}${shareImageRoutePath(source.bucket, source.path)}`, ...SHARE_IMAGE_SIZE, type: SHARE_IMAGE_TYPE };
    }
  }
  if (!image.optimized) return { url: image.src };
  return { url: `${origin}/_next/image?url=${encodeURIComponent(image.src)}&w=${OPTIMIZER_SHARE_WIDTH}&q=75` };
}

export const SOUQ_SITE_NAME: Record<SouqLocale, string> = { ar: "سوق طلبي", en: "Tallaby Souq" };

/**
 * Open Graph and Twitter for a Souq page. Next replaces both whole, so every
 * Souq page names its own (never tallaby.com's from the root layout). A page
 * with no image of its own gets the default Souq card (`og-image` route, R2).
 */
export function souqSocialMetadata(input: {
  locale: SouqLocale;
  url?: string;
  title: string;
  description?: string;
  image?: SouqShareImage | null;
}): Pick<Metadata, "openGraph" | "twitter"> {
  const image = input.image ?? souqDefaultShareImage(input.locale);
  return {
    openGraph: {
      type: "website",
      siteName: SOUQ_SITE_NAME[input.locale],
      locale: input.locale === "ar" ? "ar_EG" : "en_US",
      ...(input.url && { url: input.url }),
      title: input.title,
      ...(input.description && { description: input.description }),
      ...(image && {
        images: [
          {
            url: image.url,
            ...(image.width && { width: image.width }),
            ...(image.height && { height: image.height }),
            ...(image.type && { type: image.type }),
            ...(image.alt && { alt: image.alt }),
          },
        ],
      }),
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: input.title,
      ...(input.description && { description: input.description }),
      ...(image && { images: [image.url] }),
    },
  };
}
