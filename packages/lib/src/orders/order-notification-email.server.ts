import { and, db, desc, eq, isNotNull, isNull, orders, sql, users } from "@workspace/db";
import { orderEmailFieldVisible, parseOptionalOrderEmail } from "./order-notification-email.lib";

export type OrderEmailField = { show: boolean; lastEmail: string | null };

/**
 * Should checkout ask this user for an email on this store, and what did they give
 * last time? The store comes from the request host and the user from the session;
 * the last email is read from this user's own orders at this store only. No
 * store is the marketplace, which asks only for digital products (F-108f).
 */
export async function getOrderEmailField(userId: string, storeId: string | null): Promise<OrderEmailField> {
  const [user] = await db
    .select({ email: users.email, isGuest: users.isGuest })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const show = orderEmailFieldVisible({
    isGuest: user?.isGuest === true,
    accountEmail: user?.email,
  });
  if (!show) return { show: false, lastEmail: null };
  const typed = sql<string | null>`${orders.metadata} ->> 'notificationEmail'`;
  const [last] = await db
    .select({ email: typed })
    .from(orders)
    .where(and(eq(orders.userId, userId), storeId ? eq(orders.storeId, storeId) : isNull(orders.storeId), isNotNull(typed)))
    .orderBy(desc(orders.createdAt))
    .limit(1);
  return { show: true, lastEmail: last?.email ?? null };
}

/**
 * The email to keep on a new order. Ignored where the field isn't shown, so a
 * client can't attach an address the form never offered. Only a bad address on a
 * store that asks for it is refused, or, with `required` (a cart with a digital
 * product, whose file goes to it), no address at all.
 */
export async function resolveOrderNotificationEmail(
  userId: string,
  storeId: string | null,
  typed: unknown,
  { required = false }: { required?: boolean } = {},
): Promise<{ ok: true; email: string | null } | { ok: false }> {
  const parsedBlank = parseOptionalOrderEmail(typed);
  const blank = parsedBlank.ok && !parsedBlank.email;
  if (blank && !required) return { ok: true, email: null };
  const { show } = await getOrderEmailField(userId, storeId);
  if (!show) return { ok: true, email: null };
  if (blank) return { ok: false };
  return parsedBlank;
}
