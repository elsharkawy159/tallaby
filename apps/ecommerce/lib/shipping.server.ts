/**
 * Checkout shipping for display (summary, coupons). Server-only: it reads the
 * store's zones. `placeOrderFromCart` runs the same quote when the order is
 * placed, so what the summary shows is what the order charges (store shipping
 * spec §6.5). Never cached (rule 8).
 */
import {
  quoteStoreZone,
  resolveStoreOrderShipping,
  rulePaymentMethod,
  zoneSellerFreeDeliveryDiscount,
  type ShippingAddress,
  type StorefrontShipping,
} from "@workspace/lib/shipping/store-quote";
import { cartLineVariantId, loadRuleCartLines } from "@workspace/lib/shipping/rule-cart/server";
import { cartFullyCoveredBySellerFreeDelivery, cartHasPhysicalItems, resolveCartSubtotal } from "@workspace/lib/shipping";
import { resolveAddressPlace } from "@workspace/lib/places";
import { getStorefrontShippingContext } from "@workspace/lib/stores/server";
import type { CheckoutSummary } from "@/lib/coupon-utils";
import type { CartScope } from "@/lib/storefront.server";
import {
  calculateOrderSellerFreeDeliveryDiscount,
  calculateOrderShippingCost,
  type OrderShippingCartItem,
} from "@/lib/shipping";

/** A checkout cart line: the shipping fields, plus the product and variant the store rules read (F-150). */
export type CheckoutShippingItem = OrderShippingCartItem & { productId?: string; variant?: unknown };

export type CheckoutShippingOptions = {
  /** The payment method the customer picked, when known; a cash on delivery rule needs it. */
  paymentMethod?: string | null;
  /** The customer collects the order from the shop (F-194): delivery costs nothing. */
  pickup?: boolean;
};

/** The cart lines as `loadRuleCartLines` takes them; lines without a product are left out. */
function ruleCartItems(items: CheckoutShippingItem[]) {
  return items.flatMap((item) =>
    item.productId
      ? [
          {
            productId: item.productId,
            variantId: cartLineVariantId(item.variant),
            quantity: item.quantity,
            unitPrice: Number(item.price ?? 0),
          },
        ]
      : [],
  );
}

export type StorefrontDeliveryEstimate = { fromPrice: number; free: boolean };

/**
 * The cart page's "Delivery from X" (F-150): the lowest price over the store's
 * enabled zones for this cart, with the zone free-over, the rules and the
 * min/max applied the same way checkout does. No address and no payment method
 * yet, so a cash on delivery rule never adds here. Null when the cart ships
 * nothing, the store uses Tallaby shipping, or it has no enabled zones.
 * `storeId` must be server-trusted (the cart scope from the request host).
 * Never cached (rule 8).
 */
export async function getStorefrontDeliveryEstimate(
  storeId: string,
  items: CheckoutShippingItem[],
): Promise<StorefrontDeliveryEstimate | null> {
  if (!cartHasPhysicalItems(items)) return null;
  const context = await getStorefrontShippingContext(storeId);
  if (!context || context.settings.method !== "own") return null;
  const zones = context.zones.filter((zone) => zone.enabled);
  if (zones.length === 0) return null;
  // The seller's free delivery waives the whole zone price at checkout.
  if (cartFullyCoveredBySellerFreeDelivery(items)) return { fromPrice: 0, free: true };

  const subtotal = resolveCartSubtotal(items);
  const lines = context.rules.length > 0 ? await loadRuleCartLines(storeId, ruleCartItems(items)) : [];
  const rules = { list: context.rules, settings: context.rulesSettings, lines, paymentMethod: null };
  const lowest = Math.min(
    ...zones.map((zone) => quoteStoreZone(zone, context.settings, subtotal, rules).amountPiastres),
  );
  return { fromPrice: lowest / 100, free: lowest === 0 };
}

async function quoteWithContext(
  storeId: string,
  address: ShippingAddress | null,
  items: CheckoutShippingItem[],
  options: CheckoutShippingOptions,
): Promise<{ quote: StorefrontShipping | null; codRule: boolean }> {
  // A digital-only cart ships nothing: placeOrderFromCart skips the quote too.
  if (!address || !cartHasPhysicalItems(items)) return { quote: null, codRule: false };
  const context = await getStorefrontShippingContext(storeId);
  if (!context) return { quote: null, codRule: false };
  const subtotal = resolveCartSubtotal(items);
  // The rules read the cart only when the store has rules (same as placeOrderFromCart).
  const ruleLines = context.rules.length > 0 ? await loadRuleCartLines(storeId, ruleCartItems(items)) : [];
  const quote = resolveStoreOrderShipping(context, {
    address,
    items,
    subtotal,
    tallabyRate: (state) => calculateOrderShippingCost(items, { destinationState: state, cartSubtotal: subtotal }) ?? 0,
    ruleLines,
    paymentMethod: rulePaymentMethod(options.paymentMethod),
  });
  const codRule = context.rules.some((rule) => rule.conditions.some((c) => c.type === "payment_cod"));
  return { quote, codRule };
}

/**
 * The store-website shipping quote for an address, or null when there is no
 * address yet, the cart has nothing to ship, or the store does not deliver
 * itself (Tallaby rates then apply).
 * `storeId` must be server-trusted (the cart scope from the request host).
 */
export async function getStorefrontShippingQuote(
  storeId: string,
  address: ShippingAddress | null,
  items: CheckoutShippingItem[],
  options: CheckoutShippingOptions = {},
): Promise<StorefrontShipping | null> {
  return (await quoteWithContext(storeId, address, items, options)).quote;
}

export type CheckoutShipping = {
  shippingCost: number | null;
  sellerFreeDeliveryDiscount: number;
  storeShipping: CheckoutSummary["storeShipping"];
  /** The address as a place key (resolveAddressPlace) for the COD deposit rules (F-21); null without an address. */
  addressPlace: string | null;
};

/**
 * Shipping for a checkout summary. The marketplace (`scope` null) and the
 * Tallaby-rates fallback keep today's rate-table numbers; a zone gives its
 * price; a refused address gives no price and the reason.
 */
export async function getCheckoutShipping(
  items: CheckoutShippingItem[],
  address: ShippingAddress | null,
  scope: CartScope | null,
  options: CheckoutShippingOptions = {},
): Promise<CheckoutShipping> {
  if (options.pickup && scope && cartHasPhysicalItems(items)) {
    return { shippingCost: 0, sellerFreeDeliveryDiscount: 0, storeShipping: { kind: "pickup", codEnabled: true }, addressPlace: null };
  }
  const quote = await checkoutShippingQuote(items, address, scope, options);
  return { ...quote, addressPlace: address ? resolveAddressPlace(address) : null };
}

async function checkoutShippingQuote(
  items: CheckoutShippingItem[],
  address: ShippingAddress | null,
  scope: CartScope | null,
  options: CheckoutShippingOptions,
): Promise<Omit<CheckoutShipping, "addressPlace">> {
  const rateTable = (): Omit<CheckoutShipping, "storeShipping" | "addressPlace"> => {
    const destinationState = address?.state ?? null;
    return {
      shippingCost: calculateOrderShippingCost(items, { destinationState }),
      sellerFreeDeliveryDiscount: calculateOrderSellerFreeDeliveryDiscount(items, { destinationState }),
    };
  };

  const { quote, codRule } = scope
    ? await quoteWithContext(scope.storeId, address, items, options)
    : { quote: null, codRule: false };
  if (!quote) return { ...rateTable(), storeShipping: null };

  switch (quote.kind) {
    case "zone":
      return {
        shippingCost: quote.shippingCost,
        sellerFreeDeliveryDiscount: zoneSellerFreeDeliveryDiscount(quote, items),
        storeShipping: {
          kind: "zone",
          daysMin: quote.daysMin,
          daysMax: quote.daysMax,
          codEnabled: quote.codEnabled,
          // The price changes with the payment method: checkout re-quotes on a change.
          codRule,
        },
      };
    case "tallaby_rates":
      return { ...rateTable(), storeShipping: { kind: "tallaby_rates" } };
    case "not_covered":
    case "outside_egypt":
      return { shippingCost: null, sellerFreeDeliveryDiscount: 0, storeShipping: { kind: quote.kind } };
  }
}
