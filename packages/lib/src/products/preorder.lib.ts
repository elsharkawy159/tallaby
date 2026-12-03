/**
 * Pre-order on a product (0179, ROADMAP.md F-23b). Pure, so the dashboard
 * form, the store product page and `placeOrderFromCart` share one rule.
 *
 * A pre-order product is never stock-counted: the DB trigger
 * `products_preorder_untracked` keeps `track_stock = false` while it is on, so
 * cart and checkout accept it through the unlimited-stock path (0138). The
 * date is a Cairo calendar day, stored as `YYYY-MM-DD`.
 *
 * The delivery is optional (0203): a fixed date, or days counted from each
 * order, or neither. Never both: a date wins.
 */

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Today's date in Cairo as YYYY-MM-DD. */
export function cairoToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** A real calendar day written as YYYY-MM-DD (2026-02-30 is not). */
export function isPreorderDay(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DAY.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Latest date a seller can set: two years ahead keeps typos (2062) out. */
export function latestPreorderDay(today: string): string {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCFullYear(date.getUTCFullYear() + 2);
  return date.toISOString().slice(0, 10);
}

/** Whether the seller may save this date: a real day from today (Cairo) to two years ahead. */
export function isAllowedPreorderDay(value: unknown, today: string = cairoToday()): value is string {
  return isPreorderDay(value) && value >= today && value <= latestPreorderDay(today);
}

/** Most days after the order a seller can promise (the DB check too). */
export const PREORDER_DAYS_MAX = 365;

export function isPreorderDays(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= PREORDER_DAYS_MAX;
}

/** The day `days` after a YYYY-MM-DD day. */
function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export type PreorderProduct = {
  preorderEnabled?: boolean | null;
  preorderShipsAt?: string | null;
  preorderShipsInDays?: number | null;
};

/**
 * The date an order line snapshots (`order_items.preorder_ships_at`): the
 * product's date while pre-order is on, or the order's day plus its days, else
 * null. A date that has passed is kept, so the seller still sees what the
 * shopper was promised.
 */
export function preorderSnapshotDate(product: PreorderProduct, today: string = cairoToday()): string | null {
  if (product.preorderEnabled !== true) return null;
  if (isPreorderDay(product.preorderShipsAt)) return product.preorderShipsAt;
  return isPreorderDays(product.preorderShipsInDays) ? addDays(today, product.preorderShipsInDays) : null;
}

/**
 * What the store product page shows: null when the product is not a pre-order,
 * else the expected date (`shipsAt`, null once it has passed) or the days
 * after the order (`shipsInDays`). With neither, the page just says "Pre-order".
 */
export function storefrontPreorder(
  product: PreorderProduct,
  today: string = cairoToday(),
): { shipsAt: string | null; shipsInDays: number | null } | null {
  if (product.preorderEnabled !== true) return null;
  if (isPreorderDay(product.preorderShipsAt)) {
    return { shipsAt: product.preorderShipsAt >= today ? product.preorderShipsAt : null, shipsInDays: null };
  }
  return { shipsAt: null, shipsInDays: isPreorderDays(product.preorderShipsInDays) ? product.preorderShipsInDays : null };
}

/** A YYYY-MM-DD day as a Date at UTC midnight; format it with `timeZone: "UTC"` so the day never shifts. */
export function preorderDayToDate(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}
