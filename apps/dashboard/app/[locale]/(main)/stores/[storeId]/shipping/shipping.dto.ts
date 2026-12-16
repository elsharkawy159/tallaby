import type { ShippingTemplate } from "@workspace/lib/shipping/store-zones";
import type { StoreCurrency } from "@workspace/lib";
import type { StoreShippingZone } from "@workspace/lib/stores/server";

/** Error keys live under `storeShipping.errors`. */
export type StoreShippingErrorKey =
  | "invalidInput"
  | "overlap"
  | "tooManyZones"
  | "tooManyRules"
  | "noZones"
  | "tallabyUnavailable"
  | "zonesExist"
  | "egyptTemplateOnly"
  | "readOnly"
  | "notFound"
  | "rateLimited"
  | "generic";

export type StoreShippingResult<T> = { success: true; data: T } | { success: false; error: StoreShippingErrorKey };

/** The zone sheet's values as edited in the browser (numbers as text, "" = empty). */
export type ZoneFormValues = {
  nameAr: string;
  nameEn: string;
  /** Place keys: `EG`, `EG/CAIRO`, `EG/CAIRO/nasr-city`, `SA/RIYADH`… */
  places: string[];
  price: string;
  freeOver: string;
  deliveryDaysMin: string;
  deliveryDaysMax: string;
  codEnabled: boolean;
  enabled: boolean;
};

/**
 * The country a store in this currency most likely sells in: the place picker
 * and the coverage board start there. Null when a currency has no one country.
 */
const CURRENCY_COUNTRY: Partial<Record<StoreCurrency, string>> = {
  EGP: "EG",
  SAR: "SA",
  AED: "AE",
  KWD: "KW",
  QAR: "QA",
  BHD: "BH",
  OMR: "OM",
};

export function currencyCountry(currency: StoreCurrency): string | null {
  return CURRENCY_COUNTRY[currency] ?? null;
}

const num = (v: string) => (v.trim() === "" ? NaN : Number(v.replace(",", ".")));

/** Form values → the strict zone schema input. */
export function toZoneInput(v: ZoneFormValues) {
  return {
    nameAr: v.nameAr.trim(),
    ...(v.nameEn.trim() && { nameEn: v.nameEn.trim() }),
    places: v.places,
    price: num(v.price),
    freeOver: v.freeOver.trim() === "" ? null : num(v.freeOver),
    deliveryDaysMin: num(v.deliveryDaysMin),
    deliveryDaysMax: num(v.deliveryDaysMax),
    codEnabled: v.codEnabled,
    enabled: v.enabled,
  };
}

/** A saved zone as the list shows it; labels and the override hint are computed on the server. */
export type ZoneView = {
  zone: StoreShippingZone;
  /** Place key → label with its parent ("New Cairo · Cairo"), in the page locale. */
  chips: { key: string; label: string }[];
  /** Name of the enabled zone this one carves places out of (one of its places sits inside that zone's place), or null. */
  overrides: string | null;
};

/** One applicable template, with the zone names (both languages) the server will save. */
export type TemplateOption = {
  id: ShippingTemplate;
  names: { nameAr: string; nameEn: string }[];
  /** Price range of the template's zones; null for "one price for all Egypt" (the seller types it). */
  prices: { min: number; max: number } | null;
};

/** One governorate on the coverage board: the price a customer there pays, if a zone covers it. */
export type CoverageItem = {
  key: string;
  label: string;
  price: number | null;
  zoneName: string | null;
  /** A zone covers only some of its cities or areas. */
  partial: boolean;
};
