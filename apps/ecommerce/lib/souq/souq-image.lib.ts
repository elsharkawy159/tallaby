/**
 * Photo sources for Tallaby Souq (F-118, audit C1/C2, design P5). Pure and client-safe.
 *
 * A Souq photo goes through `next/image` (resized, WebP, cached 30 days by
 * `images.minimumCacheTTL`) when its host is in `next.config.mjs` `remotePatterns`,
 * and is shown as a plain `<img>` otherwise (the optimizer refuses other hosts).
 * A key that cannot be a photo returns `null`, and the caller shows the placeholder.
 */

import { getPublicUrl } from "@workspace/ui/lib/utils";

/**
 * Hosts the optimizer may fetch. Keep in step with `images.remotePatterns` in
 * `apps/ecommerce/next.config.mjs` (a test checks every entry is there).
 */
export const SOUQ_OPTIMIZED_HOSTS: readonly string[] = [
  "sakwqwocbccpyrmwjowq.supabase.co",
  "cxqjrwjianxskhzmrkla.supabase.co",
  "images.pexels.com",
  "images.unsplash.com",
];

export type SouqImageSrc = { src: string; optimized: boolean };

export type SouqImageBucket = "products" | "categories" | "sellers";

/**
 * Resolves a stored photo value: a Storage path (`<seller>/<date>/<file>`, an
 * optional leading `/` or `<bucket>/`), or a full `http(s)://` / `//` URL.
 * Broken values return `null`: empty, a URL with no dotted host or no path
 * (production has 121 products whose image list was split on "." by an import,
 * so their first entry is `https://artisanalscent`), or a path with no extension.
 */
export function souqImageSrc(value: string | null | undefined, bucket: SouqImageBucket = "products"): SouqImageSrc | null {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return null;

  if (/^(https?:)?\/\//i.test(raw)) {
    let url: URL;
    try {
      url = new URL(raw.startsWith("//") ? `https:${raw}` : raw);
    } catch {
      return null;
    }
    if (!url.hostname.includes(".") || url.pathname.length <= 1) return null;
    if (url.protocol === "http:") url.protocol = "https:";
    return { src: url.toString(), optimized: SOUQ_OPTIMIZED_HOSTS.includes(url.hostname) };
  }

  // `data:`, `blob:` and other schemes are never stored photos.
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) || /[\r\n\t]/.test(raw)) return null;
  let path = raw.replace(/^\/+/, "");
  if (path.startsWith(`${bucket}/`)) path = path.slice(bucket.length + 1);
  // Every stored photo path ends in its extension; the split fragments above ("jpg",
  // "com/wp-content/uploads/2026/01/375x500") do not.
  if (!path || !/\.[a-z0-9]{2,5}$/i.test(path)) return null;

  const src = getPublicUrl(path, bucket);
  if (!/^https:\/\//.test(src)) return null;
  return { src, optimized: SOUQ_OPTIMIZED_HOSTS.includes(new URL(src).hostname) };
}

/**
 * `sizes` for each Souq photo slot, matching the Tailwind widths that draw them.
 * Wrong `sizes` make the browser pick a larger file than the box needs.
 */
export const SOUQ_IMAGE_SIZES = {
  /** `souq-rail.tsx`: `w-39 sm:w-48 lg:w-49` cards. */
  rail: "(min-width: 1024px) 196px, (min-width: 640px) 192px, 156px",
  /** `souq-product-grid.tsx`: 2 / 3 / 4 / 5 / 6 columns in the 1440 container, beside the `w-64` filters from `lg`. */
  grid: "(min-width: 1440px) 190px, (min-width: 1280px) 200px, (min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw",
  /** Product page main photo: first of 3 columns from `lg` (beside the 64 px thumbs), half from `md`. */
  gallery: "(min-width: 1280px) 480px, (min-width: 1024px) 32vw, (min-width: 768px) 50vw, 100vw",
  galleryThumb: "64px",
  /** Store logos: 48 px boxes, 64 px on the store page. */
  logo: "48px",
  logoLarge: "64px",
  banner: "(min-width: 1280px) 1280px, 100vw",
  /** Home hero (components/souq/home): the large photo, the two smaller ones, the phone's single photo. */
  heroMain: "(min-width: 1024px) 190px, 108px",
  heroSide: "170px",
  /** Home department circles: 64 px on phones, 104 px from `md`. */
  circle: "(min-width: 768px) 104px, 64px",
  /** Listing sub-category circles (`souq-category-chips.tsx`): 56 px on phones, 72 px from `md`. */
  subCircle: "(min-width: 768px) 72px, 56px",
  /** Home quad cards: 2 per row, 4 from `lg`, each a 2 × 2 photo grid. */
  quad: "(min-width: 1024px) 160px, (min-width: 640px) 22vw, 84px",
  /** Home best sellers: 2 / 3 / 6 columns in the 1440 container. */
  homeGrid: "(min-width: 1440px) 220px, (min-width: 1024px) 16vw, (min-width: 640px) 31vw, 46vw",
  /** Home stores row: 3 product thumbs per store, and the cover. */
  storeThumb: "(min-width: 1024px) 100px, 72px",
  storeCover: "(min-width: 1024px) 340px, 260px",
} as const;

/** How many cards of the first rail or grid on a page load eagerly (the LCP row). */
export const SOUQ_EAGER_CARDS = 4;
