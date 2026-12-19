import { currencyForCountry, type PriceCurrency } from "@workspace/lib/billing/plan-prices";

/**
 * The currency the plan page shows prices in (Growth plan design). The SAME
 * `tl_currency` cookie as tallaby.com's currency switcher, so a choice made on
 * one shows on the other. Copied from apps/marketing/lib/marketing/currency.lib.ts
 * (apps don't import each other): change both together. Display only; the
 * wallet is always debited the USD price. Pure.
 */
export const PRICE_CURRENCY_COOKIE = "tl_currency";

export const PRICE_CURRENCIES: readonly PriceCurrency[] = ["EGP", "USD", "SAR", "EUR", "AED"];

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

/** A supported currency (any case, spaces trimmed), or null. */
export function parsePriceCurrency(value: string | null | undefined): PriceCurrency | null {
  const code = value?.trim().toUpperCase();
  return PRICE_CURRENCIES.find((currency) => currency === code) ?? null;
}

/** The cookie wins when it names a supported currency, else the request country, else USD. */
export function resolveCurrency(input: { cookie?: string | null; country?: string | null }): PriceCurrency {
  return parsePriceCurrency(input.cookie) ?? currencyForCountry(input.country);
}

/**
 * The `document.cookie` line for a picked currency: shared on `.tallaby.com`
 * in production, host-only on localhost and preview hosts. Not HttpOnly: the
 * page's picker writes it.
 */
export function priceCurrencyCookie(currency: PriceCurrency, { host, production }: { host: string; production: boolean }): string {
  const hostname = host.split(":")[0]?.toLowerCase() ?? "";
  const onSite = hostname === "tallaby.com" || hostname.endsWith(".tallaby.com");
  const parts = [`${PRICE_CURRENCY_COOKIE}=${currency}`, "Path=/", `Max-Age=${ONE_YEAR_SECONDS}`, "SameSite=Lax"];
  if (production && onSite) parts.push("Domain=.tallaby.com");
  if (production) parts.push("Secure");
  return parts.join("; ");
}
