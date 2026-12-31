import { and, db, eq, isNull, sellers, stores } from "@workspace/db";
import { parseStoreCurrency } from "@workspace/lib";
import { parseCodDeposit } from "@workspace/lib/orders/cod-deposit";
import { parseStorePayments, storefrontCheckoutMethods } from "@workspace/lib/payments/store-methods";
import { getStorefrontGateway } from "@workspace/lib/payments/store-gateways/server";
import { EGYPT, getPlace, placeLabel, resolveAddressPlace } from "@workspace/lib/places";
import { resolveStorefrontShipping } from "@workspace/lib/shipping/store-quote";
import { defaultRateForGovernorate } from "@workspace/lib/shipping/store-zones";
import { getStorefrontShippingContext } from "@workspace/lib/stores/shipping-context/server";
import { wordsOf } from "../../facts/words.lib";
import type { DeliveryArea, DeliveryFact, PaymentMethod, StoreInfo } from "../store-connector.types";
import type { StoreScope } from "./tallaby-products.server";

const AREAS_SHOWN = 8;

const METHODS: Record<string, PaymentMethod> = {
  cash_on_delivery: "cash_on_delivery",
  online_payment: "card",
  instapay: "instapay",
  vodafone_cash: "vodafone_cash",
  e_cash: "e_cash",
  we_pay: "we_pay",
  orange_cash: "orange_cash",
  bank_transfer: "bank_transfer",
};

/** The store's row with its account's policies; null when it isn't this seller's live store. */
export async function readStore(sellerId: string, storeId: string) {
  const [row] = await db
    .select({
      name: stores.name,
      description: stores.description,
      contact: stores.contact,
      settings: stores.settings,
      returnPolicy: sellers.returnPolicy,
      shippingPolicy: sellers.shippingPolicy,
      freeDelivery: sellers.freeDelivery,
    })
    .from(stores)
    .innerJoin(sellers, eq(sellers.id, stores.sellerId))
    .where(and(eq(stores.id, storeId), eq(stores.sellerId, sellerId), eq(stores.status, "active"), isNull(stores.deletedAt), eq(sellers.status, "approved")))
    .limit(1);
  return row ?? null;
}
export type StoreRow = NonNullable<Awaited<ReturnType<typeof readStore>>>;

export async function storeInfo(scope: StoreScope, store: StoreRow): Promise<StoreInfo> {
  const settings = (store.settings ?? {}) as Record<string, unknown>;
  const gateway = await getStorefrontGateway(scope.storeId, scope.sellerId);
  const checkout = storefrontCheckoutMethods(parseStorePayments(settings.payments), gateway, scope.currency, parseCodDeposit(settings));
  const contact = (store.contact ?? {}) as { whatsapp?: string; phone?: string };
  return {
    name: store.name,
    about: store.description?.trim() || null,
    currency: scope.currency,
    returnPolicy: store.returnPolicy?.trim() || null,
    shippingPolicy: store.shippingPolicy?.trim() || null,
    payment: {
      methods: checkout.methods.flatMap((method) => METHODS[method] ?? []),
      cashMaxOrder: checkout.codMaxOrder,
      depositRequired: checkout.deposit != null,
    },
    hasWhatsapp: Boolean(contact.whatsapp?.trim() || contact.phone?.trim()),
  };
}

/** The place named in a message ("الشحن لمدينة نصر بكام"), the longest name first; null when there is none. */
export function placeIn(text: string): string | null {
  const words = wordsOf(text);
  for (const size of [3, 2, 1]) {
    for (let start = 0; start + size <= words.length; start++) {
      const name = words.slice(start, start + size).join(" ");
      const spellings = [name, name.replace(/^[بل](?=ال)/, ""), name.replace(/^لل/, "ال"), name.replace(/^[بلفو](?=.{3})/, "")];
      for (const spelling of new Set(spellings)) {
        if (spelling.length < 3) continue;
        const key = resolveAddressPlace({ city: spelling });
        if (key && key !== EGYPT) return key;
      }
    }
  }
  return null;
}

export async function storeDelivery(scope: StoreScope, store: StoreRow, text: string): Promise<DeliveryFact> {
  const context = await getStorefrontShippingContext(scope.storeId);
  if (!context) throw new Error("store_chat: the store is gone");
  const { settings, zones, rules, rulesSettings } = context;
  const fact: DeliveryFact = {
    currency: scope.currency,
    place: null,
    area: null,
    areas: [],
    estimate: rules.length > 0 || rulesSettings.minPrice !== null || rulesSettings.maxPrice !== null,
  };
  const freeOver = (zoneFreeOver: number | null) => zoneFreeOver ?? settings.freeShippingOver;
  // Free for every order: the seller pays, or the store's offer starts at 0.
  const priced = (area: DeliveryArea): DeliveryArea => (store.freeDelivery || area.freeOver === 0 ? { ...area, price: 0, freeOver: null } : area);

  const key = placeIn(text);
  if (!key) {
    fact.areas = zones.slice(0, AREAS_SHOWN).map((zone) =>
      priced({
        name: (scope.locale === "ar" ? zone.nameAr : zone.nameEn) || zone.nameAr || zone.nameEn || "",
        price: zone.price,
        daysMin: settings.handlingDays + zone.deliveryDaysMin,
        daysMax: settings.handlingDays + zone.deliveryDaysMax,
        freeOver: freeOver(zone.freeOver),
      }),
    );
    return fact;
  }

  fact.place = placeLabel(key, scope.locale);
  const [country, region] = key.split("/");
  const names = key.split("/").map((_, index, parts) => getPlace(parts.slice(0, index + 1).join("/"))?.nameEn ?? null);
  const quote = resolveStorefrontShipping({
    settings,
    zones,
    address: { country, state: names[1] ?? null, city: names[2] ?? null },
    items: [],
    subtotal: 0,
    tallabyRate: () => defaultRateForGovernorate(region ?? ""),
    currency: scope.currency,
  });
  if (quote.kind === "zone") {
    const zone = zones.find((item) => item.id === quote.zoneId);
    fact.area = priced({ name: fact.place, price: quote.basePrice, daysMin: quote.daysMin, daysMax: quote.daysMax, freeOver: freeOver(zone?.freeOver ?? null) });
  } else if (quote.kind === "tallaby_rates") {
    fact.area = priced({ name: fact.place, price: quote.shippingCost, daysMin: null, daysMax: null, freeOver: null });
  }
  return fact;
}

export const storeCurrency = (store: StoreRow) => parseStoreCurrency(store.settings).currency;
