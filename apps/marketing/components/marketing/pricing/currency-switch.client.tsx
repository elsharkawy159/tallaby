"use client";

import { useId } from "react";
import type { PriceCurrency } from "@workspace/lib/billing/plan-prices";
import { PRICE_CURRENCIES, parsePriceCurrency } from "@/lib/marketing/currency.lib";
import { usePlanPricing } from "./plan-pricing.client";

/**
 * The currency plan prices show in: a native select (keyboard and screen
 * readers for free, fine in RTL). Picking one saves the `tl_currency` cookie
 * (`PlanPricingProvider.setCurrency`) and every price on the page follows.
 */
export function CurrencySwitch({ label, names }: { label: string; names: Record<PriceCurrency, string> }) {
  const pricing = usePlanPricing();
  const id = useId();
  return (
    <div className="inline-flex items-center gap-2 text-sm">
      <label htmlFor={id} className="font-semibold text-ink-700">
        {label}
      </label>
      <select
        id={id}
        value={pricing?.currency ?? "USD"}
        onChange={(event) => {
          const currency = parsePriceCurrency(event.target.value);
          if (currency) pricing?.setCurrency(currency);
        }}
        className="h-10 rounded-full border border-line-strong bg-surface ps-4 pe-8 text-sm font-semibold text-ink-900 focus-visible:shadow-[var(--ring-focus)] focus-visible:outline-none"
      >
        {PRICE_CURRENCIES.map((currency) => (
          <option key={currency} value={currency}>
            {names[currency]}
          </option>
        ))}
      </select>
    </div>
  );
}
