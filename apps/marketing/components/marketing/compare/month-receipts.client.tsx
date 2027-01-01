"use client";

import * as React from "react";
import Image from "next/image";
import { ChoiceGroup } from "@/components/marketing/site/choice-group.client";
import { useVisitorPrices } from "@/components/marketing/pricing/visitor-prices.client";
import type { CompetitorReceipt } from "@/lib/marketing/compare.lib";
import { FALLBACK_EGP_PER_USD, formatNumber } from "@/lib/marketing/pricing.lib";
import { competitorReceipt, RECEIPT_DEFAULT_ORDERS, RECEIPT_ORDERS, tallabyReceipt, type ReceiptLines } from "@/lib/marketing/receipt.lib";
import { cn } from "@workspace/ui/lib/utils";

export type ReceiptLabels = {
  question: string;
  subscription: string;
  orderFees: string;
  saleFee: string;
  total: string;
  free: string;
  plus: string;
  competitorPlan: string;
  note: string;
};

/** The torn edge of a printed receipt. */
const TORN = "[mask:conic-gradient(from_-45deg_at_bottom,#0000,#000_1deg_89deg,#0000_90deg)_50%/14px_100%]";

/** What the same month costs on Tallaby and on the other platform, as two printed receipts. */
export function MonthReceipts({ name, receipt, labels, saleFee }: { name: string; receipt: CompetitorReceipt; labels: ReceiptLabels; saleFee?: string }) {
  const prices = useVisitorPrices();
  const [orders, setOrders] = React.useState<number>(RECEIPT_DEFAULT_ORDERS);
  const locale = prices?.locale ?? "ar";
  const ours = tallabyReceipt(orders, locale);
  const theirs = competitorReceipt(receipt, orders, prices?.rate ?? FALLBACK_EGP_PER_USD, locale);

  return (
    <div className="min-w-0">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <span className="text-[15px] font-bold text-ink-900">{labels.question}</span>
        <ChoiceGroup
          value={String(orders)}
          onChange={(value) => setOrders(Number(value))}
          options={RECEIPT_ORDERS.map((count) => ({ value: String(count), label: formatNumber(count) }))}
          label={labels.question}
          itemClassName="min-h-11 min-w-14 font-latin tabular-nums"
        />
      </div>
      <div aria-live="polite" className="grid grid-cols-2 items-start gap-3 sm:gap-5">
        <Receipt
          ours
          heading={
            <>
              <Image src="/logo-primary.png" alt="طلبي" width={94} height={24} className="h-5 w-auto dark:hidden" />
              <Image src="/logo-white.png" alt="طلبي" width={94} height={24} className="hidden h-5 w-auto dark:block" />
            </>
          }
          plan={ours.plan === "free" ? labels.free : labels.plus}
          lines={ours}
          labels={labels}
        />
        <Receipt heading={name} plan={labels.competitorPlan} lines={theirs} labels={labels} saleFee={saleFee} />
      </div>
      <p className="mt-4 text-[13px] text-pretty text-ink-500">{labels.note}</p>
    </div>
  );
}

function Receipt({ heading, plan, lines, labels, saleFee, ours }: { heading: React.ReactNode; plan: string; lines: ReceiptLines; labels: ReceiptLabels; saleFee?: string; ours?: boolean }) {
  const rows = [
    { label: labels.subscription, value: lines.subscription },
    { label: labels.orderFees, value: lines.orderFees },
    ...(saleFee ? [{ label: labels.saleFee, value: `+ ${saleFee}` }] : []),
  ];
  return (
    <section className={cn("min-w-0 drop-shadow-[0_14px_26px_rgba(13,55,67,0.12)] dark:drop-shadow-none", !ours && "mt-7")}>
      <div className={cn("rounded-t-lg border-t-[6px] bg-surface px-3.5 pt-5 pb-5 sm:px-6", ours ? "border-amber-600" : "border-tint-strong")}>
        <h3 className="flex min-h-6 items-center text-[17px] font-bold text-ink-900">{heading}</h3>
        <p className="mt-1 min-h-[3em] text-[13px] leading-normal text-pretty text-ink-500">{plan}</p>
        <dl className="mt-3 grid gap-3 border-t border-dashed border-tint-strong pt-4 text-[13.5px]">
          {rows.map((row) => (
            <div key={row.label} className="flex flex-col justify-between gap-x-3 sm:flex-row">
              <dt className="text-ink-500">{row.label}</dt>
              <dd className="font-latin font-semibold whitespace-nowrap text-ink-900 tabular-nums">{row.value}</dd>
            </div>
          ))}
          <div className="border-t border-dashed border-tint-strong pt-4">
            <dt className="text-ink-700">{labels.total}</dt>
            <dd className={cn("mt-1 font-latin text-[clamp(20px,2.3vw,30px)] leading-tight font-extrabold tabular-nums", ours ? "text-ink-900" : "text-ink-600")}>{lines.total}</dd>
          </div>
        </dl>
      </div>
      <div aria-hidden className={cn("h-[7px] rotate-180 bg-surface", TORN)} />
    </section>
  );
}
