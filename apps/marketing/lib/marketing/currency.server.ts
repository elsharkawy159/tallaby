import { cookies, headers } from "next/headers";
import { getClientCountry } from "@workspace/lib/http/client-ip";
import type { PriceCurrency } from "@workspace/lib/billing/plan-prices";
import { PRICE_CURRENCY_COOKIE, resolveCurrency } from "./currency.lib";
import { requestCountry } from "./visitor-country.lib";

/**
 * The currency to show this visitor: the switcher cookie, else the country
 * header the site already reads (`x-vercel-ip-country`), else USD. The
 * `?country=` override of `/api/geo` is not read here (no request URL).
 *
 * Reads cookies and headers, so a page that calls this renders per visitor.
 * Callers must not statically cache or share the rendered price across
 * countries (CLAUDE.md rule 8); never call it inside a "use cache" scope.
 * The tallaby.com pages are static (`ensureStatic = "navigation"`), so they
 * pick the currency in the browser instead (`plan-pricing.client.tsx`).
 */
export async function getVisitorCurrency(): Promise<PriceCurrency> {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const country = requestCountry({
    header: getClientCountry(headerStore),
    override: null,
    production: process.env.NODE_ENV === "production",
  });
  return resolveCurrency({ cookie: cookieStore.get(PRICE_CURRENCY_COOKIE)?.value, country });
}
