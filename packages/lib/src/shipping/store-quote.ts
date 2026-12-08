/**
 * The shipping quote for a store-website checkout: which of the seller's
 * zones (if any) covers the address, and what it costs. Pure; the Tallaby rate
 * is injected so this file has no dependency on the rate tables.
 */
import { EGYPT, resolveAddressPlace } from "../places";
import { cartFullyCoveredBySellerFreeDelivery, type calculateLocationShippingCost } from "./shipping.lib";
import { findZoneForPlace, quoteZone, type StoreShippingSettings, type ZoneForQuote } from "./store-zones";

/** The country a currency is first sold in, for the checkout's default. */
const CURRENCY_COUNTRY: Readonly<Record<string, string>> = {
  SAR: "SA", AED: "AE", KWD: "KW", QAR: "QA", BHD: "BH", OMR: "OM",
};

export type ShippingCartItem = Parameters<typeof calculateLocationShippingCost>[0]["items"][number];

export type ShippingAddress = {
  country?: string | null;
  state?: string | null;
  city?: string | null;
  addressLine1?: string | null;
};

export type StorefrontShipping =
  | {
      kind: "zone";
      shippingCost: number;
      free: boolean;
      zoneId: string;
      zoneName: { ar: string; en: string | null };
      place: string;
      daysMin: number;
      daysMax: number;
      codEnabled: boolean;
    }
  | { kind: "tallaby_rates"; shippingCost: number; place: string | null }
  | { kind: "not_covered"; place: string | null }
  | { kind: "outside_egypt"; place: string };

export function resolveStorefrontShipping(input: {
  settings: StoreShippingSettings;
  zones: ZoneForQuote[];
  address: ShippingAddress;
  items: ShippingCartItem[];
  subtotal: number;
  tallabyRate: (state: string | null) => number;
  /** The store's currency. Tallaby's rates are in EGP, so another currency never gets them. */
  currency?: string;
}): StorefrontShipping {
  const { settings, zones, address, subtotal, tallabyRate, currency = "EGP" } = input;
  const place = resolveAddressPlace(address);
  const found = findZoneForPlace(zones, place);
  const inEgypt = place?.split("/")[0] === EGYPT;

  // A foreign address no zone covers. An unrecognised, non-empty country text is
  // foreign too (an empty one resolves to Egypt). "Egypt only" is said only by a
  // store that really has nothing abroad.
  if (!found && !inEgypt) {
    if (storeSellsAbroad(zones, currency)) return { kind: "not_covered", place };
    return { kind: "outside_egypt", place: place ?? "" };
  }
  if (place === null) return { kind: "not_covered", place };

  const state = address.state ?? null;
  // Tallaby's rates are for Egypt, in EGP.
  const ratesApply = currency === "EGP";
  if (!zones.some((z) => z.enabled)) {
    if (!ratesApply) return { kind: "not_covered", place };
    return { kind: "tallaby_rates", shippingCost: tallabyRate(state), place };
  }

  if (found) {
    const { zone } = found;
    // A zone's own free-over wins; otherwise the store-wide offer (Shipping ›
    // Free delivery: null = none, 0 = every order, X = orders of X or more).
    const { amountPiastres, free } = quoteZone(
      { price: zone.price, freeOver: zone.freeOver ?? settings.freeShippingOver },
      subtotal,
    );
    return {
      kind: "zone",
      shippingCost: amountPiastres / 100,
      free,
      zoneId: zone.id,
      zoneName: { ar: zone.nameAr, en: zone.nameEn },
      place,
      daysMin: settings.handlingDays + zone.deliveryDaysMin,
      daysMax: settings.handlingDays + zone.deliveryDaysMax,
      codEnabled: zone.codEnabled,
    };
  }

  if (settings.otherPlaces === "refuse" || !ratesApply) return { kind: "not_covered", place };
  return { kind: "tallaby_rates", shippingCost: tallabyRate(state), place };
}

/** Bosta and Egypt Post take Egyptian addresses and collect EGP, nothing else. */
export function isEgyptianCarrierOrder(order: { currency?: string | null }, address: ShippingAddress | null | undefined): boolean {
  if ((order.currency || "EGP") !== "EGP") return false;
  return !address || resolveAddressPlace(address)?.split("/")[0] === EGYPT;
}

/** Countries the store's enabled zones reach, in zone order. */
export function zoneCountries(zones: Pick<ZoneForQuote, "places" | "enabled">[]): string[] {
  return [...new Set(zones.filter((z) => z.enabled).flatMap((z) => z.places.map((p) => p.split("/")[0]!)))];
}

/**
 * The countries a checkout offers, or null for the plain Egypt form. Shown when
 * the store has a zone abroad or isn't in EGP. Its own currency's country comes
 * first when a zone reaches it, so a SAR store opens on Saudi Arabia. An EGP store
 * always offers Egypt, which Tallaby's rates cover.
 */
export function checkoutCountries(
  currency: string,
  zones: Pick<ZoneForQuote, "places" | "enabled">[],
): { options: string[]; default: string } | null {
  const reached = zoneCountries(zones);
  const egp = currency === "EGP";
  if (egp && reached.every((code) => code === EGYPT)) return null;
  const home = CURRENCY_COUNTRY[currency] ?? (egp ? EGYPT : null);
  const list = egp ? [EGYPT, ...reached.filter((code) => code !== EGYPT)] : reached;
  // A store in another currency with no zones yet: its country, and every address is refused.
  const options = list.length > 0 ? list : [home ?? EGYPT];
  const first = home && options.includes(home) ? home : options[0]!;
  return { options: [first, ...options.filter((code) => code !== first)], default: first };
}

/** Whether a saved address is in one of the offered countries. */
export function isAddressInCountries(address: ShippingAddress, options: string[]): boolean {
  const country = resolveAddressPlace(address)?.split("/")[0];
  return country != null && options.includes(country);
}

/** Whether "we only deliver in Egypt" would be wrong: the store has a zone abroad, or isn't in EGP. */
function storeSellsAbroad(zones: Pick<ZoneForQuote, "places" | "enabled">[], currency: string): boolean {
  return currency !== "EGP" || zoneCountries(zones).some((code) => code !== EGYPT);
}

/**
 * The quote for a store order, or null when Tallaby delivers an Egyptian address
 * in EGP (its rate table then applies, as on the marketplace). The one place that
 * decides this for checkout, the summary and manual orders.
 */
export function resolveStoreOrderShipping(
  context: { settings: StoreShippingSettings; zones: ZoneForQuote[]; currency: string },
  input: Omit<Parameters<typeof resolveStorefrontShipping>[0], "settings" | "zones" | "currency">,
): StorefrontShipping | null {
  if (context.settings.method === "own") {
    return resolveStorefrontShipping({ ...input, settings: context.settings, zones: context.zones, currency: context.currency });
  }
  const place = resolveAddressPlace(input.address);
  return context.currency === "EGP" && place?.split("/")[0] === EGYPT ? null : { kind: "not_covered", place };
}

/**
 * Seller-funded free delivery for a zone quote: the whole cost is waived when
 * every physical item has free delivery (`products.free_delivery`, or its
 * seller's `free_delivery`). Other kinds
 * keep the existing seller discount path.
 */
export function zoneSellerFreeDeliveryDiscount(result: StorefrontShipping, items: ShippingCartItem[]): number {
  if (result.kind !== "zone") return 0;
  return cartFullyCoveredBySellerFreeDelivery(items) ? result.shippingCost : 0;
}
