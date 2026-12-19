"use client";

import { createContext, use, useCallback, useMemo, useState, useSyncExternalStore } from "react";
import type { PlanInterval, PriceCurrency } from "@workspace/lib/billing/plan-prices";
import {
  PRICE_CURRENCY_COOKIE,
  parsePriceCurrency,
  priceCurrencyCookieOptions,
  readCookieValue,
  resolveCurrency,
  serializePriceCurrencyCookie,
} from "@/lib/marketing/currency.lib";
import { useVisitorCountry } from "@/lib/marketing/visitor-currency.client";

type PlanPricing = {
  /** The currency plan prices show in: the switcher's choice, else the visitor's country, else USD. */
  currency: PriceCurrency;
  /** The switcher's choice (the `tl_currency` cookie), or null when the visitor hasn't picked one. */
  chosen: PriceCurrency | null;
  interval: PlanInterval;
  setInterval: (interval: PlanInterval) => void;
  setCurrency: (currency: PriceCurrency) => void;
};

const PlanPricingContext = createContext<PlanPricing | null>(null);

// The `tl_currency` cookie as a tiny external store: only this tab's switcher writes it.
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const cookieCurrency = () => parsePriceCurrency(readCookieValue(document.cookie, PRICE_CURRENCY_COOKIE));
// The server render (and hydration) has no cookie: USD, like crawlers see.
const noCookie = () => null;

/**
 * The plan cards' currency and billing interval, shared by the switches, the
 * cards and every `{growth}` / `{pro}` price token (`VisitorPricesProvider`).
 *
 * The tallaby.com pages are static HTML (`ensureStatic = "navigation"` on the
 * marketing layout), so the server can't read the visitor's cookie or country
 * without breaking the build. Prices are picked here, in the browser: the
 * server render (what crawlers index, like the USD JSON-LD) shows USD, then
 * the `tl_currency` cookie or the country swaps in the visitor's currency.
 * No price is ever cached per country on the server.
 */
export function PlanPricingProvider({ children }: { children: React.ReactNode }) {
  const country = useVisitorCountry();
  const chosen = useSyncExternalStore(subscribe, cookieCurrency, noCookie);
  const [interval, setInterval] = useState<PlanInterval>("monthly");

  const setCurrency = useCallback((currency: PriceCurrency) => {
    // Secure (and shared on .tallaby.com) over https; host-only on local http.
    const options = priceCurrencyCookieOptions({ host: window.location.host, production: window.location.protocol === "https:" });
    // The page is static: the new currency only needs the cookie and a re-render, no server refresh.
    document.cookie = serializePriceCurrencyCookie(currency, options);
    for (const listener of listeners) listener();
  }, []);

  const value = useMemo<PlanPricing>(
    () => ({ currency: resolveCurrency({ cookie: chosen, country }), chosen, interval, setInterval, setCurrency }),
    [chosen, country, interval, setCurrency],
  );
  return <PlanPricingContext value={value}>{children}</PlanPricingContext>;
}

/** The plan currency and interval; null outside the provider. */
export function usePlanPricing(): PlanPricing | null {
  return use(PlanPricingContext);
}
