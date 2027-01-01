import { formatPricePlain, isStoreCurrency, STORE_CURRENCIES } from "@workspace/lib";

/** A price in the website's own currency, which its pages told us. */
export function priceText(value: number, currency: string | null, locale: string): string {
  if (isStoreCurrency(currency)) {
    const [first, second] = STORE_CURRENCIES[currency];
    // Egyptian pounds have an Arabic word of their own there; the Saudi sign already reads in the page's language.
    return formatPricePlain(value, locale, locale === "ar" && currency !== "SAR" ? second : first);
  }
  const amount = new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(value);
  return currency ? `${amount} ${currency}` : amount;
}
