/**
 * How the customer gets a store-website order (ROADMAP.md F-194), checked when
 * it is placed: the store must still offer it, a delivery address must have
 * what this store's checkout asks for, and a pickup order gets its own address
 * row. Server-only; the store comes from the request host and the user from the
 * session, never from the client.
 */
import { and, cartItems, carts, db, eq, userAddresses } from "@workspace/db";
import { EGYPT, getPlace } from "@workspace/lib/places";
import { parseCheckoutContact, savedAddressProblem } from "@workspace/lib/shipping/checkout-address";
import { savePickupAddressRow } from "@workspace/lib/shipping/pickup-address/server";
import { checkoutCountries } from "@workspace/lib/shipping/store-quote";
import { getStorefrontShippingContext } from "@workspace/lib/stores/server";
import { deliveryMethodsFor, type DeliveryMethod, type OrderPickup } from "@workspace/lib/stores/fulfillment-options";
import type { StorefrontCheckout } from "./storefront-checkout-form.server";

/** What the client sends for a pickup order: a place of the store, and who collects it. */
export type PickupInput = { placeId: string; fullName: string; phone: string };

export type OrderFulfillmentError =
  | "digitalUnavailable"
  | "deliveryUnavailable"
  | "pickupUnavailable"
  | `simpleForm.errors.${"fullName" | "phone" | "governorate" | "area"}`;

export type OrderFulfillment =
  | { ok: true; deliveryMethod: DeliveryMethod; shippingAddressId: string | undefined; pickup: OrderPickup | null }
  | { ok: false; error: OrderFulfillmentError };

export async function resolveOrderFulfillment(input: {
  checkout: StorefrontCheckout;
  userId: string;
  cartId: string;
  shippingAddressId: string | undefined;
  pickup: PickupInput | undefined;
}): Promise<OrderFulfillment> {
  const { checkout, userId, cartId, shippingAddressId } = input;
  const lines = await db.query.carts.findFirst({
    where: and(eq(carts.id, cartId), eq(carts.userId, userId)),
    columns: { id: true },
    with: { cartItems: { where: eq(cartItems.savedForLater, false), columns: { id: true }, with: { product: { columns: { productType: true } } } } },
  });
  const digital = (lines?.cartItems ?? []).filter((item) => item.product.productType === "digital").length;
  const physical = (lines?.cartItems.length ?? 0) - digital;
  if (digital > 0 && !checkout.fulfillment.digital) return { ok: false, error: "digitalUnavailable" };
  // Nothing to hand over: no delivery and no pickup.
  if (physical === 0) return { ok: true, deliveryMethod: "delivery", shippingAddressId, pickup: null };

  const offered = deliveryMethodsFor(checkout.fulfillment);
  if (input.pickup) {
    const place = checkout.fulfillment.pickup.places.find((candidate) => candidate.id === input.pickup?.placeId);
    if (!offered.includes("pickup") || !place) return { ok: false, error: "pickupUnavailable" };
    const context = await getStorefrontShippingContext(checkout.storeId);
    const country = (context && checkoutCountries(context.currency, context.zones)?.default) ?? EGYPT;
    const contact = parseCheckoutContact(input.pickup, checkout.addressRules, country);
    if (!contact.ok) return { ok: false, error: `simpleForm.errors.${contact.errors[0]!}` };
    return {
      ok: true,
      deliveryMethod: "pickup",
      shippingAddressId: await savePickupAddressRow(userId, { ...contact.value, country: getPlace(country)?.nameEn }, place),
      pickup: { name: place.name, address: place.address, note: place.note },
    };
  }

  if (!offered.includes("delivery")) return { ok: false, error: "deliveryUnavailable" };
  const address = shippingAddressId
    ? await db.query.userAddresses.findFirst({
        where: and(eq(userAddresses.id, shippingAddressId), eq(userAddresses.userId, userId)),
        columns: { state: true, city: true, country: true, addressLine1: true, phone: true },
      })
    : null;
  // A missing address is refused by placeOrderFromCart, as before.
  const problem = address ? savedAddressProblem(address, checkout.addressRules) : null;
  if (problem) return { ok: false, error: `simpleForm.errors.${problem}` };
  return { ok: true, deliveryMethod: "delivery", shippingAddressId, pickup: null };
}
