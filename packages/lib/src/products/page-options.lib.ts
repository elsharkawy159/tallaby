import { z } from "zod";

/**
 * A product's "Advanced settings" (0203, ROADMAP.md F-128b): how its own store
 * page looks and sells, kept in `products.page_options`. Null (every product
 * before 0203) changes nothing. Skipping the cart (`direct_checkout`), the live
 * visitors switch (`show_live_views`) and hiding the product from listings
 * (`hide_from_listings`) are columns of their own.
 *
 * The visitors, stock and countdown numbers are the seller's own illustration.
 * They are drawn on the product page only: they never reach the cart, the real
 * stock, the structured data or the product feeds.
 */

export const BUY_LABEL_MAX = 40;
export const LIVE_VIEWS_LIMIT = 9999;
export const SHOWN_STOCK_MAX = 99;
export const COUNTDOWN_HOURS_MAX = 72;

const label = z.string().trim().max(BUY_LABEL_MAX).default("");

export const productPageOptionsSchema = z
  .object({
    /** The main buy button's text; empty = the page's own. */
    buyLabelAr: label,
    buyLabelEn: label,
    /** The buy bar stays at the bottom of every screen, not only phones. */
    stickyBuy: z.boolean().default(false),
    /** "Buy now" opens the checkout on the product page itself. */
    buyOnPage: z.boolean().default(false),
    liveViewsMin: z.number().int().min(1).max(LIVE_VIEWS_LIMIT).default(20),
    liveViewsMax: z.number().int().min(1).max(LIVE_VIEWS_LIMIT).default(70),
    fakeStock: z.boolean().default(false),
    fakeStockCount: z.number().int().min(1).max(SHOWN_STOCK_MAX).default(5),
    countdown: z.boolean().default(false),
    countdownHours: z.number().int().min(1).max(COUNTDOWN_HOURS_MAX).default(1),
    hideHeader: z.boolean().default(false),
    hideStock: z.boolean().default(false),
  })
  .superRefine((value, ctx) => {
    if (value.liveViewsMin > value.liveViewsMax) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "product.liveViewsRange", path: ["liveViewsMax"] });
    }
  });

export type ProductPageOptions = z.infer<typeof productPageOptionsSchema>;

export const PAGE_OPTIONS_DEFAULTS: ProductPageOptions = productPageOptionsSchema.parse({});

/** The column, or null when it was never saved (or doesn't parse). */
export function parseProductPageOptions(value: unknown): ProductPageOptions | null {
  if (value === null || value === undefined) return null;
  const parsed = productPageOptionsSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** The seller's buy button text in the shown language, else in the other one, else undefined. */
export function buyButtonLabel(options: ProductPageOptions | null, locale: string): string | undefined {
  if (!options) return undefined;
  const [own, other] = locale === "ar" ? [options.buyLabelAr, options.buyLabelEn] : [options.buyLabelEn, options.buyLabelAr];
  return own || other || undefined;
}

/** The page's main button is "Buy now" (no cart step): skip the cart, or buy on the page. */
export function buysWithoutCart(product: { directCheckout?: boolean | null; pageOptions?: unknown }): boolean {
  return product.directCheckout === true || parseProductPageOptions(product.pageOptions)?.buyOnPage === true;
}

/** The stock line's number: the seller's, but never more than is really left. */
export function shownStock(options: ProductPageOptions | null, realStock: number): number | null {
  return options?.fakeStock && realStock > 0 ? Math.min(options.fakeStockCount, realStock) : null;
}

/**
 * The end of a visitor's countdown: `hours` from their first visit, kept in
 * the browser; once it has run out, a new one starts.
 */
export function countdownDeadline(stored: string | null, hours: number, now: number): number {
  const saved = Number(stored);
  const length = hours * 3_600_000;
  // A longer saved time (the seller shortened it since) starts again too.
  return Number.isFinite(saved) && saved > now && saved <= now + length ? saved : now + length;
}
