/**
 * The link in a cart reminder (ROADMAP.md F-158). WhatsApp's button opens
 * `https://tallaby.com/wa/c/<token>`, which sends the shopper to the store's
 * cart; the email links there directly. Server-only.
 *
 * The token is the reminder's id, signed with ORDER_ACCESS_SECRET like an order
 * link. Its id is prefixed, so it can never open an order page and an order
 * link can never open a cart. It only lets the store refill an empty cart: it
 * never signs anyone in and never shows the first shopper's details.
 */
import { db, sql } from "@workspace/db";
import { signOrderAccess, verifyOrderAccess } from "../orders/order-access";
import { storeUrl } from "../storefront";
import { findActiveCustomDomainForSubdomain } from "../storefront/custom-domains.server";

export const CART_REMINDER_LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const TOKEN_RE = /^[A-Za-z0-9_-]{1,400}\.[A-Za-z0-9_-]{1,100}$/;
const SUBJECT_RE = /^cart-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
const rowsOf = (result: unknown) => [...(result as Iterable<Record<string, unknown>>)];

export function signCartReminderToken(sendId: string): string {
  return signOrderAccess(`cart-${sendId}`, CART_REMINDER_LINK_TTL_MS);
}

/** The reminder id of a valid, unexpired token, else null. */
export function readCartReminderToken(token: string | null | undefined): string | null {
  if (typeof token !== "string" || !TOKEN_RE.test(token)) return null;
  const payload = Buffer.from(token.slice(0, token.lastIndexOf(".")), "base64url").toString("utf8");
  const subject = payload.slice(0, payload.lastIndexOf(":"));
  const sendId = SUBJECT_RE.exec(subject)?.[1] ?? null;
  if (!sendId) return null;
  try {
    return verifyOrderAccess(subject, token) ? sendId : null;
  } catch {
    // ORDER_ACCESS_SECRET missing in production.
    return null;
  }
}

/** The store's cart page, ready to refill. Reminders use the store's own language, so no locale prefix. */
export const cartReminderUrl = (storeOrigin: string, sendId: string): string =>
  `${storeOrigin.replace(/\/+$/, "")}/cart?restore=${encodeURIComponent(signCartReminderToken(sendId))}`;

/** Where a WhatsApp button goes: the cart on the store's own host. Null when the token is bad or the store is gone. */
export async function resolveCartReminderTarget(token: string | null | undefined): Promise<string | null> {
  const sendId = readCartReminderToken(token);
  if (!sendId) return null;
  const [row] = rowsOf(
    await db.execute(sql`
      SELECT st.subdomain
        FROM store_cart_reminder_sends s
        JOIN stores st ON st.id = s.store_id AND st.deleted_at IS NULL
       WHERE s.id = ${sendId}::uuid
    `),
  );
  if (!row) return null;
  const subdomain = String(row.subdomain);
  const customDomain = await findActiveCustomDomainForSubdomain(subdomain).catch(() => null);
  return `${storeUrl(subdomain, customDomain)}/cart?restore=${encodeURIComponent(token as string)}`;
}
