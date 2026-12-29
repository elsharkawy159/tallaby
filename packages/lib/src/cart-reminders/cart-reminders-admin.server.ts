/**
 * Admin › WhatsApp › Cart reminders (ROADMAP.md F-158): the switch of each app,
 * what WhatsApp still needs, and the last 30 days of all stores. Every function
 * re-checks the admin in the database; the switch is written with its
 * admin_audit_log row. Never cached (CLAUDE.md rule 8). No money moves here: the
 * price is in code.
 */
import { db, eq, inArray, platformSwitches, sql } from "@workspace/db";
import { AdminActorError, assertAdminActor, writeAdminAudit, type Queryable } from "../admin/guard.server";
import type { WhatsAppLocale } from "../whatsapp/events.lib";
import { getWhatsAppConnection } from "../whatsapp/admin.server";
import { getWhatsAppSettings } from "../whatsapp/settings.server";
import { CART_REMINDER_APPS, CART_REMINDER_CHANNELS, type CartReminderChannel } from "./cart-reminders.lib";
import { approvedCartReminderLocales } from "./cart-reminders-run.server";
import { CART_REMINDER_RESULTS_DAYS } from "./cart-reminders.server";

const rowsOf = (result: unknown) => [...(result as Iterable<Record<string, unknown>>)];
const toInt = (value: unknown) => Number(value ?? 0) || 0;

export type CartReminderAdminChannel = {
  channel: CartReminderChannel;
  enabled: boolean;
  /** Stores with the app installed now. */
  stores: number;
  /** The last 30 days, all stores: messages that went out, orders after one, and what stores paid. */
  sent: number;
  orders: number;
  chargedPiastres: number;
};

export type CartRemindersAdmin = {
  days: number;
  /** False until 0221 is applied: nothing can be turned on. */
  available: boolean;
  channels: CartReminderAdminChannel[];
  /** What WhatsApp reminders need. `reminderNumber` is null when the backend didn't answer. */
  whatsapp: { on: boolean; reminderNumber: boolean | null; approved: WhatsAppLocale[] };
};

/** Why a switch can't be turned on. */
export type CartReminderSwitchError =
  | "not_admin"
  | "not_ready"
  | "whatsapp_off"
  | "backend"
  | "no_reminder_number"
  | "template_not_approved";

async function isApplied(q: Queryable): Promise<boolean> {
  const [row] = rowsOf(await q.execute(sql`SELECT to_regclass('public.store_cart_reminder_sends') IS NOT NULL AS ready`));
  return row?.ready === true;
}

/** WhatsApp on and sent through Twilio: the reminder number is a Twilio sender. */
async function whatsAppOn(): Promise<boolean> {
  const settings = await getWhatsAppSettings();
  return settings?.enabled === true && settings.provider === "twilio";
}

/** Whether the backend has the reminder number; null when it didn't answer. */
async function hasReminderNumber(actorId: string): Promise<boolean | null> {
  const connection = await getWhatsAppConnection(actorId);
  return connection.ok ? connection.data.providers.twilio.reminderSender !== null : null;
}

export async function getCartRemindersAdmin(actorId: string, q: Queryable = db): Promise<CartRemindersAdmin> {
  await assertAdminActor(q, actorId);
  const apps = Object.values(CART_REMINDER_APPS);
  const available = await isApplied(q);
  const since = sql`now() - make_interval(days => ${CART_REMINDER_RESULTS_DAYS}::int)`;
  const [switches, installs, sends, charges, on, reminderNumber, approved] = await Promise.all([
    q.select({ key: platformSwitches.key, enabled: platformSwitches.enabled }).from(platformSwitches).where(inArray(platformSwitches.key, apps)),
    q.execute(sql`
      SELECT app_key, count(*)::int AS stores FROM store_app_installs
       WHERE app_key IN ${apps} AND uninstalled_at IS NULL GROUP BY app_key
    `),
    available
      ? q.execute(sql`
          SELECT s.channel, count(*)::int AS sent,
                 count(DISTINCT o.id) FILTER (WHERE o.status NOT IN ('cancelled', 'payment_processing'))::int AS orders
            FROM store_cart_reminder_sends s
            LEFT JOIN whatsapp_messages m ON m.id = s.message_id
            LEFT JOIN orders o ON o.id = s.order_id AND o.store_id = s.store_id
           WHERE s.created_at >= ${since} AND coalesce(m.status, s.status) IN ('sent', 'delivered', 'read')
           GROUP BY s.channel
        `)
      : [],
    q.execute(sql`
      SELECT split_part(reference_id, ':', 2) AS app_key, coalesce(sum(round(-amount * 100)), 0)::int AS piastres
        FROM wallet_transactions
       WHERE type = 'service_charge' AND reference_type = 'store_app' AND created_at >= ${since}
         AND split_part(reference_id, ':', 2) IN ${apps} AND split_part(reference_id, ':', 3) = 'usage'
       GROUP BY 1
    `),
    whatsAppOn(),
    hasReminderNumber(actorId),
    approvedCartReminderLocales(),
  ]);
  const [installRows, sendRows, chargeRows] = [rowsOf(installs), rowsOf(sends), rowsOf(charges)];
  return {
    days: CART_REMINDER_RESULTS_DAYS,
    available,
    channels: CART_REMINDER_CHANNELS.map((channel) => {
      const app = CART_REMINDER_APPS[channel];
      const sent = sendRows.find((row) => row.channel === channel);
      return {
        channel,
        enabled: switches.some((row) => row.key === app && row.enabled === true),
        stores: toInt(installRows.find((row) => row.app_key === app)?.stores),
        sent: toInt(sent?.sent),
        orders: toInt(sent?.orders),
        chargedPiastres: toInt(chargeRows.find((row) => row.app_key === app)?.piastres),
      };
    }),
    whatsapp: { on, reminderNumber, approved: [...approved] },
  };
}

/** What still stops this app from being turned on, or null. Asked before the write, so no lock is held during the HTTP call. */
async function blocker(actorId: string, channel: CartReminderChannel, q: Queryable): Promise<CartReminderSwitchError | null> {
  if (!(await isApplied(q))) return "not_ready";
  if (channel === "email") return null;
  if (!(await whatsAppOn())) return "whatsapp_off";
  const number = await hasReminderNumber(actorId);
  if (number === null) return "backend";
  if (!number) return "no_reminder_number";
  return (await approvedCartReminderLocales()).size > 0 ? null : "template_not_approved";
}

/**
 * Turns one cart reminder app on or off for every store. Off stops installs,
 * messages and charges at once: a message waiting to go out is dropped at send
 * time. On is refused while the app can't send.
 */
export async function setCartReminderSwitch(
  actorId: string,
  channel: CartReminderChannel,
  on: boolean,
  q: Queryable = db,
): Promise<{ success: true } | { success: false; error: CartReminderSwitchError }> {
  const key = CART_REMINDER_APPS[channel];
  try {
    await assertAdminActor(q, actorId);
    const stopped = on ? await blocker(actorId, channel, q) : null;
    if (stopped) return { success: false, error: stopped };
    await q.transaction(async (tx) => {
      await assertAdminActor(tx, actorId);
      const [before] = await tx.select({ enabled: platformSwitches.enabled }).from(platformSwitches).where(eq(platformSwitches.key, key));
      const values = { enabled: on, changedAt: new Date().toISOString(), changedBy: actorId };
      await tx
        .insert(platformSwitches)
        .values({ key, ...values })
        .onConflictDoUpdate({ target: platformSwitches.key, set: values });
      await writeAdminAudit(tx, {
        actorId,
        sellerId: null,
        targetType: "platform_switch",
        targetId: key,
        action: "set_cart_reminders",
        before: { enabled: before?.enabled ?? false },
        after: { enabled: on },
        reason: on ? "Turned on in Admin" : "Turned off in Admin",
      });
    });
    return { success: true };
  } catch (error) {
    if (error instanceof AdminActorError) return { success: false, error: "not_admin" };
    throw error;
  }
}
