"use client";

import { createContext, use, useMemo } from "react";
import { type MarketingPriceTable, type MarketingPriceVars, type PriceName, marketingPriceVars } from "@/lib/marketing/pricing.lib";

type VisitorPrices = {
  locale: string;
  /** EGP per USD, used only for a competitor's USD price ("≈ EGP"). */
  rate: number;
  vars: MarketingPriceVars;
};

const VisitorPricesContext = createContext<VisitorPrices | null>(null);

/**
 * The price tokens for every price on tallaby.com. Our prices are EGP only
 * (owner, 2026-12-22): the same for every visitor and every country, exact,
 * never converted. A competitor's USD price shows as "≈ EGP" at the live rate.
 */
export function VisitorPricesProvider({ table, children }: { table: MarketingPriceTable; children: React.ReactNode }) {
  const { locale, rate } = table;
  const value = useMemo<VisitorPrices>(() => ({ locale, rate, vars: marketingPriceVars(rate, locale) }), [locale, rate]);
  return <VisitorPricesContext value={value}>{children}</VisitorPricesContext>;
}

/** The locale, rate and price tokens; null outside the provider. */
export function useVisitorPrices(): VisitorPrices | null {
  return use(VisitorPricesContext);
}

/** One price token ("2 EGP", "≈ 1,350 EGP"). */
export function Price({ name }: { name: PriceName }) {
  const prices = use(VisitorPricesContext);
  return <>{prices ? prices.vars[name] : `{${name}}`}</>;
}
