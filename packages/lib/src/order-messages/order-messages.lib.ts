/**
 * Customer order messages (ROADMAP.md F-127): which app sends them and what
 * the paid "order status messages" pack costs. Pure, safe on the client.
 *
 * Two apps, same rules: installed on every store by default, the order
 * confirmation is free and on, and the status messages are one pack, off by
 * default, at a price per order. An order pays once, however many status
 * messages it gets, and nothing when it gets none.
 */
import { getApp } from "@workspace/apps";

export const ORDER_EMAILS_APP = "customer_notifications";
export const WHATSAPP_APP = "whatsapp";

export const ORDER_MESSAGE_APPS = [ORDER_EMAILS_APP, WHATSAPP_APP] as const;
export type OrderMessageApp = (typeof ORDER_MESSAGE_APPS)[number];

export function isOrderMessageApp(value: unknown): value is OrderMessageApp {
  return typeof value === "string" && (ORDER_MESSAGE_APPS as readonly string[]).includes(value);
}

/** Deprecated: the pack's legacy price per order in US cents, from the app's manifest. The seller dashboard and Admin still show it; removed in task C of docs/plans/egp-pricing.md. */
export function orderStatusPackCents(app: OrderMessageApp): number {
  const cents = getApp(app)?.orderStatusUsdCents;
  if (!cents) throw new Error(`App "${app}" has no order status price`);
  return cents;
}

/** The pack's price per order in EGP piastres, from the app's manifest (what a store is charged). */
export function orderStatusPackPiastres(app: OrderMessageApp): number {
  const piastres = getApp(app)?.orderStatusPiastres;
  if (!piastres) throw new Error(`App "${app}" has no order status EGP price`);
  return piastres;
}

/** The emails of the status pack, in order-life order (`EMAIL_RULES` "order_app"). */
export const ORDER_STATUS_EMAILS = ["order_shipped", "order_delivered", "order_cancelled", "refund_issued"] as const;

/** What a seller sees and changes on either app's settings page. */
export type OrderMessageSettings = {
  /** The app is on this store. */
  enabled: boolean;
  /** The free order confirmation. */
  confirmation: boolean;
  /** The paid order status messages. */
  statuses: boolean;
};
