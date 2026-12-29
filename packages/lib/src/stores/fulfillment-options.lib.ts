import type { CodDepositSetting } from "../orders/cod-deposit.lib";
import type { StoreShippingSettings, ZoneForQuote } from "../shipping/store-zones";
import { cleanPlainText } from "./checkout-form.lib";

/**
 * How a store's customers get their order (ROADMAP.md F-194): delivery, pickup
 * from the shop, and digital products sent to them. Pure, safe on the client.
 *
 * Stored in `stores.settings.fulfillment`. With nothing saved: delivery and
 * digital on, pickup off, as before. At least one is always on. Delivery prices
 * stay in `settings.shipping` and the store's zones.
 */

/** The place key of all Egypt. Not imported from ../places, whose data would reach the browser. */
const ALL_EGYPT = "EG";

export const PICKUP_PLACES_MAX = 10;
export const PICKUP_NAME_MAX = 60;
export const PICKUP_ADDRESS_MAX = 200;
export const PICKUP_NOTE_MAX = 120;

export type PickupPlace = {
  id: string;
  name: string;
  address: string;
  /** Opening hours or how to find it; may be empty. */
  note: string;
};

export type StoreFulfillment = {
  delivery: boolean;
  digital: boolean;
  /** On only with a place to collect from. */
  pickup: { enabled: boolean; places: PickupPlace[] };
};

export const FULFILLMENT_DEFAULTS: StoreFulfillment = { delivery: true, digital: true, pickup: { enabled: false, places: [] } };

const PLACE_ID_RE = /^[a-z0-9]{1,24}$/;

function parsePlace(raw: unknown): PickupPlace | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  const name = cleanPlainText(value.name, PICKUP_NAME_MAX);
  const address = cleanPlainText(value.address, PICKUP_ADDRESS_MAX);
  if (typeof value.id !== "string" || !PLACE_ID_RE.test(value.id) || !name || !address) return null;
  return { id: value.id, name, address, note: cleanPlainText(value.note, PICKUP_NOTE_MAX) };
}

export function parseStoreFulfillment(settings: unknown): StoreFulfillment {
  const raw = (settings as { fulfillment?: unknown } | null | undefined)?.fulfillment;
  const value = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const rawPickup = (value.pickup && typeof value.pickup === "object" ? value.pickup : {}) as Record<string, unknown>;
  const seen = new Set<string>();
  const places = (Array.isArray(rawPickup.places) ? rawPickup.places : [])
    .map(parsePlace)
    .filter((place): place is PickupPlace => place !== null && !seen.has(place.id) && Boolean(seen.add(place.id)))
    .slice(0, PICKUP_PLACES_MAX);
  const pickup = { enabled: rawPickup.enabled === true && places.length > 0, places };
  const digital = value.digital !== false;
  // Never a store nobody can order from: delivery comes back when all three are off.
  const delivery = value.delivery !== false || (!digital && !pickup.enabled);
  return { delivery, digital, pickup };
}

/** A save from the dashboard, cleaned the same way (never trusted as sent). */
export function normalizeFulfillmentInput(input: unknown): StoreFulfillment {
  return parseStoreFulfillment({ fulfillment: input });
}

export type DeliveryMethod = "delivery" | "pickup";

/** What a cart of physical products can choose between; empty when the store offers neither now. */
export function deliveryMethodsFor(fulfillment: StoreFulfillment): DeliveryMethod[] {
  return [...(fulfillment.delivery ? (["delivery"] as const) : []), ...(fulfillment.pickup.enabled ? (["pickup"] as const) : [])];
}

/** The pickup place on an order (`orders.metadata.pickup`), as it was when the order was placed. */
export type OrderPickup = { name: string; address: string; note: string };

/** Before the shop's address, where a message only knows a "delivery address". */
export const pickupLabel = (locale: string) => (locale === "en" ? "Pickup from the store" : "استلام من المتجر");

export function readOrderPickup(metadata: unknown): OrderPickup | null {
  const raw = (metadata as { pickup?: unknown } | null | undefined)?.pickup;
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  const name = cleanPlainText(value.name, PICKUP_NAME_MAX);
  const address = cleanPlainText(value.address, PICKUP_ADDRESS_MAX);
  return name && address ? { name, address, note: cleanPlainText(value.note, PICKUP_NOTE_MAX) } : null;
}

/** Why the checkout must ask for the governorate; null when it may be hidden. */
export type GovernorateNeed = "prices" | "courier" | "deposit";

/**
 * The governorate decides the delivery price, so it can be hidden only when
 * every address costs the same: the seller's own delivery, with one zone that
 * covers all of Egypt and no other place. A connected courier needs it to
 * deliver, and a deposit asked in some places needs it to know which.
 */
export function whyGovernorateNeeded(input: {
  shipping: Pick<StoreShippingSettings, "method">;
  zones: Pick<ZoneForQuote, "places" | "enabled">[];
  courierConnected: boolean;
  deposit: CodDepositSetting | null;
}): GovernorateNeed | null {
  const zones = input.zones.filter((zone) => zone.enabled);
  const onePrice = input.shipping.method === "own" && zones.length === 1 && zones[0]!.places.every((place) => place === ALL_EGYPT);
  if (!onePrice) return "prices";
  if (input.courierConnected) return "courier";
  return input.deposit?.places ? "deposit" : null;
}
