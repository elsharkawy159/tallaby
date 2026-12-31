import { and, db, eq, inArray, sql, storeIntegrations } from "@workspace/db";
import { normalizeCodDeposit } from "../orders/cod-deposit.lib";
import { fieldMode, parseStoreCheckoutForm } from "./checkout-form.lib";
import { whyGovernorateNeeded, type GovernorateNeed } from "./fulfillment-options.lib";
import { getStorefrontShippingContext } from "./shipping-context.server";

/** Couriers that take an order by its governorate. */
const COURIERS = ["bosta", "wassalha", "shipblu"] as const;

/**
 * Why this store's checkout must ask for the governorate, or null when the
 * seller may hide it (ROADMAP.md F-194). `storeId` must be server-trusted.
 * Never cached: it follows the store's zones and connections.
 */
export async function loadGovernorateNeed(storeId: string, settings: unknown): Promise<GovernorateNeed | null> {
  const [context, courier] = await Promise.all([
    getStorefrontShippingContext(storeId),
    db
      .select({ id: storeIntegrations.id })
      .from(storeIntegrations)
      .where(
        and(
          eq(storeIntegrations.storeId, storeId),
          inArray(storeIntegrations.provider, [...COURIERS]),
          sql`${storeIntegrations.status} <> 'disconnected'`,
        ),
      )
      .limit(1),
  ]);
  if (!context) return "prices";
  return whyGovernorateNeeded({
    shipping: context.settings,
    zones: context.zones,
    courierConnected: courier.length > 0,
    deposit: normalizeCodDeposit((settings as { codDeposit?: unknown } | null)?.codDeposit),
  });
}

/** Whether the checkout may really leave the governorate out; asks the database only when the seller hid it. */
export async function canHideGovernorate(storeId: string, settings: unknown): Promise<boolean> {
  if (fieldMode(parseStoreCheckoutForm(settings), "governorate") !== "hidden") return false;
  return (await loadGovernorateNeed(storeId, settings)) === null;
}
