import type { CurrencyLabel, StoreCurrency } from "@workspace/lib";
import { isStoreLanguage, type StoreLanguage } from "@workspace/lib/i18n/store-languages";

/** Error keys live under `storeSettings.errors`. */
export type StoreSettingsErrorKey = "invalidInput" | "readOnly" | "notFound" | "languageLimit" | "generic";

export type StoreSettingsResult = { success: true } | { success: false; error: StoreSettingsErrorKey };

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
  defaultLocale: "ar" | "en";
  /** Every registry code of the store (F-144a), ar/en and any extra language, untouched. */
  supportedLocales: StoreLanguage[];
  currency: StoreCurrency;
  currencyLabel: CurrencyLabel;
};

/** Form values → the strict server schema (empty strings become null / omitted). */
export function toGeneralPatch(v: StoreGeneralFormValues, opts: { brand: boolean }) {
  const contact: Record<string, string> = {};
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
    // Logo and banner are edited here only when the seller has no builder;
    // Website › Design owns them otherwise (the logo shows in every header and footer).
    ...(opts.brand && { logoUrl: v.logoUrl || null, bannerUrl: v.bannerUrl || null }),
    contact,
    defaultLocale: v.defaultLocale,
    supportedLocales: v.supportedLocales,
    currency: v.currency,
    currencyLabel: v.currencyLabel,
  };
}

/**
 * The store's saved languages for the form: every registry code kept in its
 * order, duplicates and unknown values dropped; none left = Arabic and English.
 */
export function formLanguages(saved: readonly string[] | null | undefined): StoreLanguage[] {
  const codes = [...new Set((saved ?? []).filter(isStoreLanguage))];
  return codes.length ? codes : ["ar", "en"];
}
