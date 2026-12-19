import { currencyForCountry, type PriceCurrency } from "@workspace/lib/billing/plan-prices";

/**
 * The currency a visitor sees plan prices in (Growth plan design). The switcher
 * stores the choice in this cookie; without one, the country picks it; else USD.
 * Pure functions only.
 */
export const PRICE_CURRENCY_COOKIE = "tl_currency";

export const PRICE_CURRENCIES: readonly PriceCurrency[] = ["EGP", "USD", "SAR", "EUR", "AED"];

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

/** The cookie wins when it names a supported currency (any case), else the country, else USD. */
export function resolveCurrency(input: { cookie?: string | null; country?: string | null }): PriceCurrency {
  const cookie = input.cookie?.trim().toUpperCase();
  const chosen = PRICE_CURRENCIES.find((currency) => currency === cookie);
  return chosen ?? currencyForCountry(input.country);
}

/**
 * Cookie options for the currency switcher. Not HttpOnly: the client switcher
 * reads and writes it. Shared across tallaby.com subdomains in production;
 * host-only on localhost and preview hosts.
 */
export function priceCurrencyCookieOptions({ host, production }: { host: string | null | undefined; production: boolean }) {
  const hostname = (host ?? "").split(":")[0]?.toLowerCase() ?? "";
  const onSite = hostname === "tallaby.com" || hostname.endsWith(".tallaby.com");
  return {
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
    sameSite: "lax" as const,
    httpOnly: false,
    secure: production,
    ...(production && onSite ? { domain: ".tallaby.com" } : {}),
  };
}
