/**
 * The store-wide switches of the offer tools that had none (F-193): quantity
 * offers and automatic discounts. Saved in `stores.settings.offerSwitches`.
 * Only a stored `false` turns a tool off, so a store that never touched them
 * keeps its offers. Pure and edge-safe.
 */
export const OFFER_SWITCHES = ["quantityOffers", "automaticDiscounts"] as const;
export type OfferSwitch = (typeof OFFER_SWITCHES)[number];
export type StoreOfferSwitches = Record<OfferSwitch, boolean>;

export function parseStoreOfferSwitches(settings: unknown): StoreOfferSwitches {
  const saved = (settings as { offerSwitches?: Partial<Record<OfferSwitch, unknown>> | null } | null | undefined)?.offerSwitches;
  return { quantityOffers: saved?.quantityOffers !== false, automaticDiscounts: saved?.automaticDiscounts !== false };
}
