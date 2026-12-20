"use client";

import * as React from "react";
import { Info } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Slider } from "@workspace/ui/components/slider";
import { cn } from "@workspace/ui/lib/utils";
import { currencyLabel, formatLocalApprox, isApproxCurrency } from "@/lib/marketing/local-currency.lib";
import { FALLBACK_EGP_PER_USD, PLAN_PRICES, estimatePlansLocal, formatNumber, growthBreakEvenOrdersShown, planMonthlyPrice } from "@/lib/marketing/pricing.lib";
import { formatPlanAmount } from "./plan-cards.lib";
import { usePlanPricing } from "./plan-pricing.client";
import { useVisitorPrices } from "./visitor-prices.client";

const MIN_ORDERS = 10;
const MAX_ORDERS = 3000;
const PRESETS = [100, 500, 1000, 2000] as const;

const lightSlider =
  "[&_[data-slot=slider-track]]:h-2 [&_[data-slot=slider-track]]:bg-neutral-200 dark:[&_[data-slot=slider-track]]:bg-surface-muted [&_[data-slot=slider-range]]:bg-teal-700 [&_[data-slot=slider-thumb]]:size-6 [&_[data-slot=slider-thumb]]:border-ink-brand";

/**
 * "What would a month cost you?": orders a month only (owner, 2026-11-06),
 * with Free, Growth and Pro, side by side with the slider on wide screens and
 * stacked on phones. Amounts show in the plan cards' currency
 * (`PlanPricingProvider`): Growth and Pro at the hand-set price, Free's order
 * fees at the live rate (EGP with the wallet's rounding) and "≈". `rates`
 * (USD→X by ISO code, EGP always among them) stand in outside the provider.
 * Pro has Growth's features at a higher price, so the "cheaper" badge is Free or Growth.
 */
export function FeeEstimator({ rates }: { rates: Record<string, number> }) {
  const t = useTranslations("pricing.estimate");
  const planNames = useTranslations("pricing.plans");
  const tc = useTranslations("pricing.plans.currency");
  const locale = useLocale();
  const [orders, setOrders] = React.useState(300);

  const visitor = useVisitorPrices();
  const currency = usePlanPricing()?.currency ?? "USD";
  const allRates = visitor?.rates ?? rates;
  // USD, the billing currency, is always 1; EGP always has the wallet's rate. Another currency the feed lacks reads USD.
  const code = currency === "USD" || allRates[currency] ? currency : "USD";
  const rate = code === "USD" ? 1 : (allRates[code] ?? (code === "EGP" ? FALLBACK_EGP_PER_USD : 1));
  const label = visitor ? currencyLabel(code, visitor.labels) : tc(code);
  const estimate = estimatePlansLocal({ orders, currency: code, rate });
  const approx = isApproxCurrency(code);
  const fee = formatLocalApprox(PLAN_PRICES.free.orderFeeCents, code, rate, locale, label);
  const plans = [
    { id: "free" as const, name: t("free"), amount: estimate.free, approx, detail: t("perOrder", { fee }) },
    { id: "growth" as const, name: planNames("growthName"), amount: estimate.growth, approx: false, detail: t("perMonth", { price: planMonthlyPrice(code, "growth", locale) }) },
    { id: "pro" as const, name: "Pro", amount: estimate.pro, approx: false, detail: t("perMonth", { price: planMonthlyPrice(code, "pro", locale) }) },
  ];
  const saving = `${approx ? "≈ " : ""}${locale === "en" ? "" : "⁦"}${formatPlanAmount(estimate.saving)}${locale === "en" ? "" : "⁩"} ${label}`;

  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface shadow-soft min-[641px]:rounded-card-lg">
      <div className="grid min-[861px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5 p-6 min-[641px]:p-9">
          <div className="flex items-end justify-between gap-3">
            <span className="text-[15px] font-semibold text-ink-700">
              {t("orders")}
            </span>
            <b className="font-latin text-[40px] leading-none font-extrabold text-ink-900 tabular-nums min-[641px]:text-[48px]">{formatNumber(orders)}</b>
          </div>
          <div>
            <Slider
              dir="ltr"
              min={MIN_ORDERS}
              max={MAX_ORDERS}
              step={10}
              value={[orders]}
              onValueChange={([v]) => setOrders(v ?? MIN_ORDERS)}
              aria-label={t("orders")}
              className={cn("py-2", lightSlider)}
            />
            <div dir="ltr" className="mt-2 flex justify-between font-latin text-xs text-ink-400">
              <span>{formatNumber(MIN_ORDERS)}</span>
              <span className="sr-only">{t("range", { min: formatNumber(MIN_ORDERS), max: formatNumber(MAX_ORDERS) })}</span>
              <span>{formatNumber(MAX_ORDERS)}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                aria-pressed={orders === preset}
                onClick={() => setOrders(preset)}
                className={cn(
                  "h-10 min-w-[64px] rounded-full border px-4 font-latin text-sm font-semibold transition-colors duration-150 focus-visible:shadow-[var(--ring-focus)] focus-visible:outline-none",
                  orders === preset ? "border-teal-900 bg-teal-900 text-white" : "border-line-strong bg-surface text-ink-700 hover:border-ink-brand",
                )}
              >
                {formatNumber(preset)}
              </button>
            ))}
          </div>
          <p className="mt-auto flex items-start gap-2 rounded-card-sm bg-tint/70 p-3.5 text-[13.5px] text-pretty text-ink-700">
            <Info className="mt-0.5 size-4 flex-none text-ink-brand" aria-hidden />
            {t("breakEven", { orders: formatNumber(growthBreakEvenOrdersShown()), price: planMonthlyPrice(code, "growth", locale) })}
          </p>
        </div>

        <div className="flex flex-col gap-3 border-t border-line bg-amber-50 p-6 dark:bg-amber-500/[0.07] min-[641px]:p-9 min-[861px]:border-s min-[861px]:border-t-0">
          <span className="text-sm font-semibold text-[#6b5a3a] dark:text-[#e3cfa6]">{t("monthly")}</span>
          <div aria-live="polite" aria-atomic className="grid gap-3">
            {plans.map((plan) => {
              const best = estimate.cheaper === plan.id;
              return (
                <div key={plan.id} className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-card-sm border bg-surface p-4", best ? "border-ink-brand shadow-soft" : "border-[#8a5300]/15 dark:border-amber-500/20")}>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="flex items-center gap-2">
                      <b className={cn("text-[15px] text-ink-900", plan.id !== "free" && "font-latin")}>{plan.name}</b>
                      {best ? <span className="rounded-full bg-teal-900 px-2 py-0.5 text-[11px] font-bold text-white">{t("cheaper")}</span> : null}
                    </span>
                    <small className="text-xs text-[#6b5a3a] dark:text-[#e3cfa6]">{plan.detail}</small>
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <span className="flex items-baseline gap-1.5">
                      {plan.approx ? <span className="text-[18px] leading-none font-bold text-ink-900">≈</span> : null}
                      <b dir="ltr" className="font-latin text-[28px] leading-none font-extrabold text-ink-900 tabular-nums">
                        {formatPlanAmount(plan.amount)}
                      </b>
                      <span className="text-[15px] leading-none font-bold text-ink-900">{label}</span>
                    </span>
                  </span>
                </div>
              );
            })}
            {estimate.saving > 0 ? (
              <p className="text-sm font-semibold text-[#5b4a2c] dark:text-[#f0dcb4]">
                {t(estimate.cheaper === "growth" ? "savingGrowth" : "savingFree", { amount: saving })}
              </p>
            ) : null}
          </div>
          <p className="mt-auto text-[13px] text-pretty text-[#6b5a3a] dark:text-[#e3cfa6]">{t("note")}</p>
        </div>
      </div>
    </div>
  );
}
