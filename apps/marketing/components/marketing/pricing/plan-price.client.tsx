"use client";

import type { PaidPlanId } from "@workspace/lib/billing/plan-prices";
import { Num } from "@/components/marketing/site/layout-primitives";
import { formatPlanAmount, paidPlanPrice } from "./plan-cards.lib";
import { usePlanPricing } from "./plan-pricing.client";

/**
 * One fixed price in EGP, exact (owner, 2026-12-22): the Free plan's order fee
 * ("2 جنيه لكل طلب"), or a paid plan's monthly price on /subscription, which has
 * no yearly choice. `piastres` comes from the billing module. `inverted` on dark teal.
 */
export function PlanPrice({ piastres, label, per, note, inverted = false }: { piastres: number; label: string; per: string; note: string; inverted?: boolean }) {
  const strong = inverted ? "text-white" : "text-ink-900";
  const soft = inverted ? "text-white/75" : "text-ink-500";
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <Num dir="ltr" className={`text-[44px] leading-none font-extrabold min-[641px]:text-[54px] ${strong}`}>
          {formatPlanAmount(piastres / 100)}
        </Num>
        <span className={`text-[22px] leading-none font-bold min-[641px]:text-[26px] ${strong}`}>{label}</span>
        <span className={`text-[15px] font-semibold ${soft}`}>{per}</span>
      </div>
      <p className={`m-0 text-[13px] ${soft}`}>{note}</p>
    </div>
  );
}

/**
 * The price block of a paid card (Basic, Pro) in EGP. Monthly: the monthly
 * price. Yearly: the per-month equivalent, big, and the year's total under it
 * ("4,990 جنيه تُدفع مرة كل سنة"). `yearlyNote` holds `{price}` for the total.
 */
export function PaidPlanPrice({
  plan,
  label,
  perMonth,
  note,
  yearlyNote,
  inverted = false,
}: {
  plan: PaidPlanId;
  /** The currency word: "جنيه" in Arabic, "EGP" in English. */
  label: string;
  perMonth: string;
  /** Under a monthly price. */
  note: string;
  yearlyNote: string;
  inverted?: boolean;
}) {
  const soft = inverted ? "text-white/75" : "text-ink-500";
  const interval = usePlanPricing()?.interval ?? "monthly";
  const price = paidPlanPrice(plan, interval);
  // The number in a left-to-right isolate, so it never flips inside Arabic text.
  const total = `⁦${formatPlanAmount(price.total)}⁩ ${label}`;
  return (
    <div className="flex flex-col gap-1.5">
      <div className={`flex flex-wrap items-baseline gap-x-2 gap-y-1 ${inverted ? "text-white" : "text-ink-900"}`}>
        <Num dir="ltr" className="text-[44px] leading-none font-extrabold min-[641px]:text-[54px]">
          {formatPlanAmount(price.perMonth)}
        </Num>
        <span className="text-[22px] leading-none font-bold min-[641px]:text-[26px]">{label}</span>
        <span className={`text-[15px] font-semibold ${soft}`}>{perMonth}</span>
      </div>
      <p className={`m-0 text-[13px] ${soft}`}>{interval === "yearly" ? yearlyNote.replace("{price}", total) : note}</p>
    </div>
  );
}
