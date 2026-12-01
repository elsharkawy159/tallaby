import type { SouqLocale } from "./souq-links.lib";

/**
 * Souq's price format (design proposal §2.1, P6): Arabic pages read "950 جنيه",
 * English pages "EGP 950". Western digits in both, as the stores show them.
 * Souq lists EGP stores only (souq-sql.server.ts), so the currency is fixed.
 * Souq-only on purpose: storefronts keep `formatPrice` unchanged.
 */
const CURRENCY: Record<SouqLocale, string> = { ar: "جنيه", en: "EGP" };

const formatters: Record<SouqLocale, Intl.NumberFormat> = {
  ar: new Intl.NumberFormat("ar-EG", { numberingSystem: "latn", minimumFractionDigits: 0, maximumFractionDigits: 2 }),
  en: new Intl.NumberFormat("en-EG", { minimumFractionDigits: 0, maximumFractionDigits: 2 }),
};

export type SouqPriceParts = {
  /** "1,250" or "1,250.5". */
  amount: string;
  /** "جنيه" or "EGP". */
  currency: string;
  /** English puts the currency first ("EGP 950"), Arabic after ("950 جنيه"). */
  currencyFirst: boolean;
};

export function souqPriceParts(value: number, locale: SouqLocale): SouqPriceParts {
  const safe = Number.isFinite(value) ? value : 0;
  return { amount: formatters[locale].format(safe), currency: CURRENCY[locale], currencyFirst: locale === "en" };
}

/** The amount alone ("1,250"), for a struck-through old price next to the real one. */
export function souqAmount(value: number, locale: SouqLocale): string {
  return souqPriceParts(value, locale).amount;
}

/** A price as text, for messages and labels: "950 جنيه" / "EGP 950". */
export function souqPriceText(value: number, locale: SouqLocale): string {
  const { amount, currency, currencyFirst } = souqPriceParts(value, locale);
  return currencyFirst ? `${currency} ${amount}` : `${amount} ${currency}`;
}
