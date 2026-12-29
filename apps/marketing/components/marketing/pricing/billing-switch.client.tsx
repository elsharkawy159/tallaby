"use client";

import { useRef } from "react";
import type { PlanInterval } from "@workspace/lib/billing/plan-prices";
import { cn } from "@workspace/ui/lib/utils";
import { usePlanPricing } from "./plan-pricing.client";

/** The site compares the two ends; the dashboard also offers 3 and 6 months. */
const INTERVALS = ["monthly", "yearly"] as const satisfies readonly PlanInterval[];
type SiteInterval = (typeof INTERVALS)[number];

/**
 * Monthly / yearly: a radio group of two buttons (arrow keys move and pick,
 * like native radios; Tab enters on the picked one). Yearly carries the
 * "2 months free" badge. Labels come from the server (`pricing.plans`).
 */
export function BillingSwitch({ label, monthly, yearly, badge }: { label: string; monthly: string; yearly: string; badge: string }) {
  const pricing = usePlanPricing();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = pricing?.interval ?? "monthly";
  const names: Record<SiteInterval, string> = { monthly, yearly };

  const pick = (index: number) => {
    const next = INTERVALS[(index + INTERVALS.length) % INTERVALS.length]!;
    pricing?.setInterval(next);
    refs.current[INTERVALS.indexOf(next)]?.focus();
  };

  return (
    <div role="radiogroup" aria-label={label} className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-surface p-1">
      {INTERVALS.map((interval, index) => {
        const checked = interval === current;
        return (
          <button
            key={interval}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => pricing?.setInterval(interval)}
            onKeyDown={(event) => {
              // Arrow keys follow the reading direction in RTL too: the next option is the other one either way.
              if (["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(event.key)) {
                event.preventDefault();
                pick(index + 1);
              }
            }}
            className={cn(
              "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors duration-150 focus-visible:shadow-[var(--ring-focus)] focus-visible:outline-none",
              checked ? "bg-teal-900 text-white" : "text-ink-700 hover:text-ink-900",
            )}
          >
            {names[interval]}
            {interval === "yearly" ? (
              <span className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-bold", checked ? "bg-amber-600 text-teal-900" : "bg-tint text-ink-brand")}>{badge}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
