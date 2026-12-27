/**
 * A store's cart reminder settings and results, for its dashboard (ROADMAP.md
 * F-158). Server-only, never cached (CLAUDE.md rule 8). Every function takes the
 * session's seller and an explicit store, and checks the store is theirs (rule
 * 5).
 */
import { and, db, eq, sql, storeCartReminderSettings } from "@workspace/db";
import { assertStoreOwnedBy } from "../stores/store-scope.server";
import { SELLER_STORE_OFFLINE_TIME_ZONE as CAIRO } from "../whatsapp/seller-offline.lib";
import {
  CART_REMINDER_APPS,
  cartReminderSettingsSchema,
  parseCartReminderSettings,
  type CartReminderChannel,
  type CartReminderSettings,
} from "./cart-reminders.lib";

const rowsOf = (result: unknown) => [...(result as Iterable<Record<string, unknown>>)];
const toInt = (value: unknown) => Number(value ?? 0) || 0;

export const CART_REMINDER_RESULTS_DAYS = 30;

export type CartReminderResults = {
  /** Towards the daily and the overall limit: also messages still on their way. */
  today: number;
  total: number;
  /** The last 30 days: messages that went out, orders placed after one, and what the store paid. */
  sent: number;
  orders: number;
  spentPiastres: number;
};

export async function getCartReminderSettings(sellerId: string, storeId: string, channel: CartReminderChannel): Promise<CartReminderSettings> {
  await assertStoreOwnedBy(sellerId, storeId);
  const t = storeCartReminderSettings;
  const [row] = await db
    .select({ delayHours: t.delayHours, maxPerCart: t.maxPerCart, dailyLimit: t.dailyLimit, totalLimit: t.totalLimit })
    .from(t)
    .where(and(eq(t.storeId, storeId), eq(t.sellerId, sellerId), eq(t.channel, channel)))
    .limit(1);
  return parseCartReminderSettings(row);
}

/** Saves what the seller chose. False when a value isn't one they may choose. */
export async function saveCartReminderSettings(sellerId: string, storeId: string, channel: CartReminderChannel, input: unknown): Promise<boolean> {
  const parsed = cartReminderSettingsSchema.safeParse(input);
  if (!parsed.success) return false;
  await assertStoreOwnedBy(sellerId, storeId);
  const set = { ...parsed.data, updatedAt: new Date().toISOString() };
  await db
    .insert(storeCartReminderSettings)
    .values({ storeId, sellerId, channel, ...set })
    // The row is keyed by store; never take over one saved under another seller.
    .onConflictDoUpdate({
      target: [storeCartReminderSettings.storeId, storeCartReminderSettings.channel],
      set,
      setWhere: eq(storeCartReminderSettings.sellerId, sellerId),
    });
  return true;
}

/**
 * What a store's reminders did. An order counts when it came after a reminder
 * that went out and isn't cancelled or waiting for its online payment.
 */
export async function getCartReminderResults(sellerId: string, storeId: string, channel: CartReminderChannel): Promise<CartReminderResults> {
  await assertStoreOwnedBy(sellerId, storeId);
  const since = sql`now() - make_interval(days => ${CART_REMINDER_RESULTS_DAYS}::int)`;
  const wentOut = sql`coalesce(m.status, s.status) IN ('sent', 'delivered', 'read')`;
  const [counts, spent] = await Promise.all([
    db.execute(sql`
      SELECT count(*) FILTER (WHERE coalesce(m.status, s.status, 'sent') NOT IN ('failed', 'skipped')
                                AND s.created_at >= date_trunc('day', now() AT TIME ZONE ${CAIRO}::text) AT TIME ZONE ${CAIRO}::text)::int AS today,
             count(*) FILTER (WHERE coalesce(m.status, s.status, 'sent') NOT IN ('failed', 'skipped'))::int AS total,
             count(*) FILTER (WHERE ${wentOut} AND s.created_at >= ${since})::int AS sent,
             count(DISTINCT o.id) FILTER (WHERE ${wentOut} AND s.created_at >= ${since}
                                            AND o.status NOT IN ('cancelled', 'payment_processing'))::int AS orders
        FROM store_cart_reminder_sends s
        LEFT JOIN whatsapp_messages m ON m.id = s.message_id
        LEFT JOIN orders o ON o.id = s.order_id AND o.store_id = s.store_id
       WHERE s.store_id = ${storeId}::uuid AND s.seller_id = ${sellerId}::uuid AND s.channel = ${channel}
    `),
    db.execute(sql`
      SELECT coalesce(sum(round(-w.amount * 100)), 0)::int AS piastres
        FROM wallet_transactions w
       WHERE w.seller_id = ${sellerId}::uuid AND w.store_id = ${storeId}::uuid
         AND w.type = 'service_charge' AND w.reference_type = 'store_app'
         AND starts_with(w.reference_id, ${`${storeId}:${CART_REMINDER_APPS[channel]}:usage:`})
         AND w.created_at >= ${since}
    `),
  ]);
  const [row] = rowsOf(counts);
  const [money] = rowsOf(spent);
  return {
    today: toInt(row?.today),
    total: toInt(row?.total),
    sent: toInt(row?.sent),
    orders: toInt(row?.orders),
    spentPiastres: toInt(money?.piastres),
  };
}
