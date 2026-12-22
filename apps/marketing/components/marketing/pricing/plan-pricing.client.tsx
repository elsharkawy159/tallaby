"use client";

import { createContext, use, useMemo, useState } from "react";
import type { PlanInterval } from "@workspace/lib/billing/plan-prices";

type PlanPricing = {
  interval: PlanInterval;
  setInterval: (interval: PlanInterval) => void;
};

const PlanPricingContext = createContext<PlanPricing | null>(null);

/**
 * The plan cards' billing interval (monthly or yearly), shared by the switch
 * and the cards. Plan prices are EGP only (owner, 2026-12-22), so there is no
 * currency choice; the pages stay static HTML (`ensureStatic = "navigation"`).
 */
export function PlanPricingProvider({ children }: { children: React.ReactNode }) {
  const [interval, setInterval] = useState<PlanInterval>("monthly");
  const value = useMemo<PlanPricing>(() => ({ interval, setInterval }), [interval]);
  return <PlanPricingContext value={value}>{children}</PlanPricingContext>;
}

/** The plan interval; null outside the provider. */
export function usePlanPricing(): PlanPricing | null {
  return use(PlanPricingContext);
}
