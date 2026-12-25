// Deliberately NOT "use server": read by the seller page only, after its admin guard.

import { db, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import type { LastOrder, LastSignIn } from "./seller-facts.lib";

/** Reads one fact; a failed read is logged and becomes `fallback`, so the rest of the page still shows. */
async function fact<T, F>(label: string, sellerId: string, fallback: F, read: () => Promise<T>): Promise<T | F> {
  await getCurrentAdminUser();
  try {
    return await read();
  } catch (error) {
    logServerError("admin", `seller ${label} read failed`, { sellerId }, error);
    return fallback;
  }
}

/**
 * The seller's last sign-in, straight from Supabase Auth. `users.last_login_at`
 * is not it: nothing writes that column. A magic link or a password both count;
 * staying signed in does not.
 */
export function getLastSignIn(sellerId: string): Promise<LastSignIn> {
  return fact<LastSignIn, LastSignIn>("last sign-in", sellerId, { state: "unknown" }, async () => {
    const [row] = await db.execute<{ at: string | Date | null }>(
      sql`SELECT last_sign_in_at AS at FROM auth.users WHERE id = ${sellerId}`,
    );
    if (!row) return { state: "unknown" };
    return row.at ? { state: "known", at: new Date(row.at).toISOString() } : { state: "never" };
  });
}

/** The latest order with this seller's items: not a test, and an online order only once it is paid. */
export function getLastOrder(sellerId: string): Promise<LastOrder> {
  return fact<LastOrder, LastOrder>("last order", sellerId, { state: "unknown" }, async () => {
    const [row] = await db.execute<{ id: string; order_number: string; created_at: string | Date }>(sql`
      SELECT o.id, o.order_number, o.created_at
      FROM orders o
      WHERE o.id IN (SELECT oi.order_id FROM order_items oi WHERE oi.seller_id = ${sellerId})
        AND NOT o.is_test
        AND (o.status IS DISTINCT FROM 'payment_processing' OR o.payment_status IS NOT DISTINCT FROM 'paid')
      ORDER BY o.created_at DESC
      LIMIT 1
    `);
    if (!row) return { state: "none" };
    return { state: "known", id: row.id, orderNumber: row.order_number, at: new Date(row.created_at).toISOString() };
  });
}

/** The active custom domain of each of the seller's stores, by store id. */
export function getStoreDomains(sellerId: string): Promise<Map<string, string>> {
  return fact("store domains", sellerId, new Map<string, string>(), async () => {
    const rows = await db.execute<{ store_id: string; domain: string }>(sql`
      SELECT DISTINCT ON (cd.store_id) cd.store_id, cd.domain
      FROM seller_custom_domains cd JOIN stores st ON st.id = cd.store_id
      WHERE st.seller_id = ${sellerId} AND st.deleted_at IS NULL AND cd.status = 'active'
      ORDER BY cd.store_id, cd.created_at
    `);
    return new Map([...rows].map((row) => [row.store_id, row.domain]));
  });
}
