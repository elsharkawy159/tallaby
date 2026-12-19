import { currencyForCountry, type PriceCurrency } from "@workspace/lib/billing/plan-prices";

/**
 * The currency a visitor sees plan prices in (Growth plan design). The switcher
 * stores the choice in this cookie; without one, the country picks it; else USD.
 * Pure functions only.
 */
export const PRICE_CURRENCY_COOKIE = "tl_currency";

export const PRICE_CURRENCIES: readonly PriceCurrency[] = ["EGP", "USD", "SAR", "EUR", "AED"];

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

/** A supported currency (any case, spaces trimmed), or null. */
export function parsePriceCurrency(value: string | null | undefined): PriceCurrency | null {
  const code = value?.trim().toUpperCase();
  return PRICE_CURRENCIES.find((currency) => currency === code) ?? null;
}

/** The cookie wins when it names a supported currency (any case), else the country, else USD. */
export function resolveCurrency(input: { cookie?: string | null; country?: string | null }): PriceCurrency {
  return parsePriceCurrency(input.cookie) ?? currencyForCountry(input.country);
}

/** One cookie's value from a `document.cookie` string, or null. */
export function readCookieValue(cookieString: string, name: string): string | null {
  for (const part of cookieString.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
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

/** The `document.cookie` assignment for the switcher's choice, with `priceCurrencyCookieOptions`. */
export function serializePriceCurrencyCookie(currency: PriceCurrency, options: ReturnType<typeof priceCurrencyCookieOptions>): string {
  const parts = [`${PRICE_CURRENCY_COOKIE}=${currency}`, `Path=${options.path}`, `Max-Age=${options.maxAge}`, "SameSite=Lax"];
  if ("domain" in options && options.domain) parts.push(`Domain=${options.domain}`);
  if (options.secure) parts.push("Secure");
  return parts.join("; ");
}
