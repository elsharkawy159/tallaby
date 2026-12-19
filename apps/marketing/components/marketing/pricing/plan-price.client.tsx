"use client";

import type { ReactNode } from "react";
import type { PaidPlanId } from "@workspace/lib/billing/plan-prices";
import { Num } from "@/components/marketing/site/layout-primitives";
import { USD, currencyLabel, formatLocalAmount, isApproxCurrency } from "@/lib/marketing/local-currency.lib";
import { formatPlanAmount, paidPlanPrice } from "./plan-cards.lib";
import { usePlanPricing } from "./plan-pricing.client";
import { useVisitorPrices } from "./visitor-prices.client";

/**
 * The price block of the Free card: the order fee in the plan currency
 * (`PlanPricingProvider`, the same currency as the Growth and Pro cards) when
 * we have its rate, else the visitor's currency (owner, 2026-11-09):
 * "≈ 1.62 جنيه لكل طلب", "0.03 USD per order". USD, the billing currency, has
 * no "≈". `cents` is the plan's USD price.
 *
 * `usd` is the billed USD price in small text above it ("3 سنت", "$0.03"; owner,
 * 2026-12-01). It is hidden when the main price is already in USD, so the card
 * never shows the same amount twice.
 */
export function PlanPrice({
  cents,
  per,
  note,
  usd,
  inverted = false,
}: {
  cents: number;
  per: string;
  note: string;
  usd?: ReactNode;
  /** White text, on the highlighted (brand-colour) card. */
  inverted?: boolean;
}) {
  const visitor = useVisitorPrices();
  const plan = usePlanPricing();
  const currency = visitor && plan && visitor.rates[plan.currency] ? plan.currency : (visitor?.currency ?? USD);
  const rate = visitor?.rates[currency] ?? 1;
  const amount = visitor ? formatLocalAmount(cents, currency, rate) : "";
  const label = visitor ? currencyLabel(currency, visitor.labels) : currency;
  const strong = inverted ? "text-white" : "text-ink-900";
  const soft = inverted ? "text-white/75" : "text-ink-500";
  const showUsd = usd && currency !== USD;
  return (
    <div className="flex flex-col gap-1.5">
      {showUsd ? <p className={`m-0 text-sm leading-none font-semibold ${soft}`}>{usd}</p> : null}
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        {isApproxCurrency(currency) ? <span className={`text-[26px] leading-none font-bold min-[641px]:text-[30px] ${strong}`}>≈</span> : null}
        <Num dir="ltr" className={`text-[44px] leading-none font-extrabold min-[641px]:text-[54px] ${strong}`}>
          {amount}
        </Num>
        <span className={`text-[22px] leading-none font-bold min-[641px]:text-[26px] ${strong}`}>{label}</span>
        <span className={`text-[15px] font-semibold ${soft}`}>{per}</span>
      </div>
      <p className={`m-0 text-[13px] ${soft}`}>{note}</p>
    </div>
  );
}

/**
 * The price block of a paid card (Growth, Pro): the hand-set price in the plan
 * currency, never converted. Monthly: the monthly price. Yearly: the per-month
 * equivalent, big, and the year's total under it ("4,990 جنيه تُدفع مرة كل سنة").
 * `yearlyNote` holds `{price}` for the total.
 */
export function PaidPlanPrice({
  plan,
  labels,
  perMonth,
  note,
  yearlyNote,
}: {
  plan: PaidPlanId;
  /** `pricing.plans.currency`: a word per currency in Arabic, the ISO code in English. */
  labels: Readonly<Record<string, string>>;
  perMonth: string;
  /** Under a monthly price. */
  note: string;
  yearlyNote: string;
}) {
  const pricing = usePlanPricing();
  const currency = pricing?.currency ?? USD;
  const interval = pricing?.interval ?? "monthly";
  const price = paidPlanPrice(currency, plan, interval);
  const label = currencyLabel(currency, labels);
  // The number in a left-to-right isolate, so it never flips inside Arabic text.
  const total = `⁦${formatPlanAmount(price.total)}⁩ ${label}`;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-ink-900">
        <Num dir="ltr" className="text-[44px] leading-none font-extrabold min-[641px]:text-[54px]">
          {formatPlanAmount(price.perMonth)}
        </Num>
        <span className="text-[22px] leading-none font-bold min-[641px]:text-[26px]">{label}</span>
        <span className="text-[15px] font-semibold text-ink-500">{perMonth}</span>
      </div>
      <p className="m-0 text-[13px] text-ink-500">{interval === "yearly" ? yearlyNote.replace("{price}", total) : note}</p>
    </div>
  );
}
