import { parsePriceJson } from "@workspace/lib";

/** A product's price in an email, like the store shows it: an offer that is over is no offer. */
export function priceNow(price: unknown, now = Date.now()): { price: number; oldPrice: number | null } {
  const { final, list } = parsePriceJson(price);
  const old = list != null && list > final ? list : null;
  const endsAt = price && typeof price === "object" ? (price as { discountEndsAt?: unknown }).discountEndsAt : null;
  const ended = typeof endsAt === "string" && Date.parse(endsAt) <= now;
  return ended && old != null ? { price: old, oldPrice: null } : { price: final, oldPrice: old };
}
