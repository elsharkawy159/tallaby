import { createElement } from "react";
import { db, sql } from "@workspace/db";
import { AbandonedCartEmail, getEmailMessages, interpolate, resolveEmailLocale } from "@workspace/emails";
import { cartReminderUrl } from "@workspace/lib/cart-reminders/link";
import { chargeCartReminder, gateCartReminder, type CartReminderRef } from "@workspace/lib/cart-reminders/send";
import { emailUnsubscribeUrl } from "@workspace/lib/email-campaigns";
import type { CheckoutLeadItem } from "@workspace/lib/checkout-leads";
import { ORDERS_FROM_ADDRESS } from "../resend";
import { EMAIL_TYPES } from "../email-delivery";
import { formatMoney, resolveImageUrl } from "./format";
import { sendOnce } from "./send-once";
import { loadStoreEmailContext } from "./store-brand";

/** A failed send is tried again on the next runs for this long, then given up. */
const RETRY_MINUTES = 60;

export type CartReminderEmailOutcome = "sent" | "skipped" | "retry" | "failed";

type Row = {
  store_id: string;
  seller_id: string;
  recipient: string;
  locale: string;
  unsubscribe_token: string;
  created_at: string;
  items: CheckoutLeadItem[];
  subtotal: string;
  currency: string | null;
  expired: boolean;
  /** The mail provider already took it. */
  delivered: boolean;
};

/** Moves a pending reminder on; one that another run already moved stays as it is. */
async function finish(sendId: string, status: "sent" | "failed" | "skipped"): Promise<void> {
  await db.execute(sql`
    UPDATE store_cart_reminder_sends SET status = ${status}, sent_at = ${status === "sent" ? sql`now()` : sql`NULL`}
     WHERE id = ${sendId}::uuid AND status = 'pending'
  `);
}

/**
 * One planned cart reminder email (ROADMAP.md F-158; store_cart_reminder_sends.id).
 * Asks again whether it may still go out, sends it at most once
 * (`email_deliveries`), and charges the store only after the mail provider took
 * it. A crash between the send and the charge is finished by the next run,
 * whatever the shopper did since; the charge has its own once-only claim. Never
 * logs an address.
 */
export async function sendCartReminderEmail(sendId: string): Promise<CartReminderEmailOutcome> {
  const [row] = [
    ...(await db.execute(sql`
      SELECT s.store_id, s.seller_id, s.recipient, s.locale, s.unsubscribe_token, s.created_at, l.items, l.subtotal, c.currency,
             s.created_at < now() - make_interval(mins => ${RETRY_MINUTES}::int) AS expired,
             EXISTS (SELECT 1 FROM email_deliveries d
                      WHERE d.email_type = ${EMAIL_TYPES.cartReminder} AND d.reference_id = s.id AND d.status <> 'claimed') AS delivered
        FROM store_cart_reminder_sends s
        LEFT JOIN store_checkout_leads l ON l.id = s.lead_id
        LEFT JOIN carts c ON c.id = l.cart_id
       WHERE s.id = ${sendId}::uuid AND s.channel = 'email' AND s.status = 'pending'
    `)),
  ] as unknown as Row[];
  if (!row) return "skipped";

  const ref: CartReminderRef = { sendId, sellerId: row.seller_id, storeId: row.store_id, channel: "email" };
  // The charge first: if it fails the reminder stays pending, and the next run finishes it.
  const settle = async (): Promise<CartReminderEmailOutcome> => {
    await chargeCartReminder({ ...ref, since: new Date(row.created_at) });
    await finish(sendId, "sent");
    return "sent";
  };
  if (row.delivered) return settle();

  const locale = resolveEmailLocale(row.locale);
  const store = await loadStoreEmailContext(row.store_id, locale);
  const items = Array.isArray(row.items) ? row.items : [];
  if (!store || store.sellerId !== row.seller_id || items.length === 0 || (await gateCartReminder(ref))) {
    await finish(sendId, "skipped");
    return "skipped";
  }

  const currency = row.currency || "EGP";
  const unsubscribeUrl = emailUnsubscribeUrl(store.url, row.unsubscribe_token);
  try {
    const result = await sendOnce({
      emailType: EMAIL_TYPES.cartReminder,
      referenceId: sendId,
      recipient: row.recipient,
      subject: interpolate(getEmailMessages(locale).abandonedCart.reminderSubject, { store: store.name }),
      content: createElement(AbandonedCartEmail, {
        locale,
        brand: store.brand,
        items: items.map((item) => ({
          name: item.title,
          quantity: item.quantity,
          price: formatMoney(Number(item.price) * item.quantity, locale, currency),
          imageUrl: resolveImageUrl(item.image),
        })),
        subtotal: formatMoney(row.subtotal, locale, currency),
        links: { cart: cartReminderUrl(store.url, sendId), unsubscribe: unsubscribeUrl },
      }),
      from: ORDERS_FROM_ADDRESS,
      fromName: store.name,
      metadata: { storeId: row.store_id, kind: "cart_reminder" },
      headers: { "List-Unsubscribe": `<${unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    });
    // Another run is sending it right now, and will charge it.
    if (result.status === "duplicate" && result.inProgress) return "retry";
    if (result.status === "skipped") {
      await finish(sendId, "skipped");
      return "skipped";
    }
  } catch (error) {
    console.error("[cart-reminders] email failed", sendId, (error as Error)?.name);
    if (!row.expired) return "retry";
    await finish(sendId, "failed");
    return "failed";
  }
  return settle();
}
