"use client";

import * as React from "react";
import { cn } from "@workspace/ui/lib/utils";
import { Num } from "@/components/marketing/site/layout-primitives";
import { MockRow } from "./home-card";

/** The deposit shares a seller can pick (cod-deposit.lib.ts). */
const PERCENTS = [10, 20, 30, 50] as const;
/** The sample order's total. */
const ORDER_TOTAL = 1340;

/** The deposit mock-up: pick a share and see what the customer pays up front on a sample order. */
export function HomeDeposit({ labels }: { labels: { now: string; group: string; of: string; currency: string } }) {
  const [percent, setPercent] = React.useState<number>(20);
  return (
    <MockRow className="flex-col items-stretch gap-0 px-[18px] py-4">
      <span className="flex flex-wrap justify-between gap-x-2" aria-live="polite">
        {labels.now}
        <span>
          <Num>{((ORDER_TOTAL * percent) / 100).toLocaleString("en-US")}</Num> {labels.of} <Num>{ORDER_TOTAL.toLocaleString("en-US")}</Num> {labels.currency}
        </span>
      </span>
      <span aria-hidden className="my-3.5 block h-2 rounded-full bg-bar">
        <span style={{ width: `${percent}%` }} className="block h-full rounded-full bg-amber-600 transition-[width] duration-200 ease-out" />
      </span>
      <div role="group" aria-label={labels.group} className="grid grid-cols-4 gap-2">
        {PERCENTS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={value === percent}
            onClick={() => setPercent(value)}
            className={cn(
              "h-11 rounded-xl border-[1.5px] font-latin text-sm font-bold text-ink-900 transition-colors",
              value === percent ? "border-amber-600 bg-tint-amber" : "border-line bg-surface hover:border-line-strong",
            )}
          >
            {value}%
          </button>
        ))}
      </div>
    </MockRow>
  );
}
