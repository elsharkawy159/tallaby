import type { CurrencyLabel, StoreCurrency } from "@workspace/lib";
import type { StoreAddress } from "@workspace/lib/stores/address";
import { isStoreLanguage, type StoreLanguage } from "@workspace/lib/i18n/store-languages";

/** Error keys live under `storeSettings.errors`. */
export type StoreSettingsErrorKey = "invalidInput" | "readOnly" | "notFound" | "languageLimit" | "generic";

export type StoreSettingsResult = { success: true } | { success: false; error: StoreSettingsErrorKey };

/** Every part as edited ("" = empty). */
export type StoreAddressFormValues = Record<keyof StoreAddress, string>;

/** The General form's values as edited in the browser ("" = empty). */
export type StoreGeneralFormValues = {
  name: string;
  description: string;
  storeCategory: string;
  storeCategoryAr: string;
  /** What the store sells most: a niche id of its industry, or "" (none). */
  niche: string;
  logoUrl: string;
  bannerUrl: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: StoreAddressFormValues;
  defaultLocale: "ar" | "en";
  /** Every registry code of the store (F-144a), ar/en and any extra language, untouched. */
  supportedLocales: StoreLanguage[];
  currency: StoreCurrency;
  currencyLabel: CurrencyLabel;
};

/**
 * Form values → the strict server schema (empty strings become null / omitted).
 * `logo`: the seller changed the logo here. Sent only then, so saving this form
 * never undoes a logo changed meanwhile in Website › Design. `banner`: the
 * banner is edited here only when the seller has no builder.
 */
export function toGeneralPatch(v: StoreGeneralFormValues, opts: { logo: boolean; banner: boolean }) {
  const contact: Record<string, string | StoreAddress | null> = { address: addressPatch(v.address) };
  if (v.phone.trim()) contact.phone = v.phone.trim();
  if (v.whatsapp.trim()) contact.whatsapp = v.whatsapp.trim();
  if (v.email.trim()) contact.email = v.email.trim();
  return {
    name: v.name.trim(),
    description: v.description.trim() || null,
    storeCategory: v.storeCategory.trim() || null,
    storeCategoryAr: v.storeCategoryAr.trim() || null,
    // "" removes it; the server also drops a niche of another industry.
    niche: v.niche || null,
    ...(opts.logo && { logoUrl: v.logoUrl || null }),
    ...(opts.banner && { bannerUrl: v.bannerUrl || null }),
    contact,
    defaultLocale: v.defaultLocale,
    supportedLocales: v.supportedLocales,
    currency: v.currency,
    currencyLabel: v.currencyLabel,
  };
}

/** The filled parts, or null to remove the saved address. */
function addressPatch(address: StoreAddressFormValues): StoreAddress | null {
  const filled = Object.entries(address).flatMap(([part, value]) => (value.trim() ? [[part, value.trim()]] : []));
  return filled.length ? Object.fromEntries(filled) : null;
}

export function toAddressFormValues(address: StoreAddress | null): StoreAddressFormValues {
  return { line: "", apartment: "", city: "", state: "", postalCode: "", country: "", ...address };
}

/**
 * The store's saved languages for the form: every registry code kept in its
 * order, duplicates and unknown values dropped; none left = Arabic and English.
 */
export function formLanguages(saved: readonly string[] | null | undefined): StoreLanguage[] {
  const codes = [...new Set((saved ?? []).filter(isStoreLanguage))];
  return codes.length ? codes : ["ar", "en"];
}
