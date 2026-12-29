"use client";

import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Check, Sparkles } from "lucide-react";
import { intervalFreeMonths, PLAN_INTERVALS, type PlanInterval } from "@workspace/lib/billing/plan-prices";
import { aiCreditsMonthlyShown } from "@workspace/lib/plans";
import { SellerButton, SellerCard, Tag } from "@/components/seller-ui";
import { formatPiastres } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { PAID_NAMES, planCardItems, type PlanCardAction, type PlanCardModel } from "./plan.lib";

/** The plan cards and the payment period switch, shared by Plan & usage and the bottom of /wallet (F-161). */

export type ConfirmableAction = Extract<PlanCardAction, { kind: "start" | "upgrade" | "renew" | "schedule" | "cancel" }>;

export function PlanIntervalSwitch({ value: selected, onChange }: { value: PlanInterval; onChange: (value: PlanInterval) => void }) {
  const t = useTranslations("planLive");
  return (
    <div role="group" aria-label={t("intervalLabel")} className="inline-grid grid-cols-4 rounded-full bg-(--s-fill) p-1 max-[720px]:w-full max-[720px]:grid-cols-2 max-[720px]:rounded-[22px]">
      {PLAN_INTERVALS.map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={selected === value}
          onClick={() => onChange(value)}
          className={cn(
            "inline-flex h-(--s-h-sm) cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[13px] font-bold max-[720px]:h-10 max-[720px]:px-2 transition-colors duration-150",
            selected === value ? "bg-(--s-surface) text-(--s-ink) shadow-sm" : "text-(--s-muted) hover:text-(--s-ink)",
          )}
        >
          {t(value)}
          {intervalFreeMonths(value) > 0 && (
            <span className="rounded-full bg-(--s-tint) px-2 py-0.5 text-[11px] font-bold text-(--s-primary)">{t("freeMonths", { count: intervalFreeMonths(value) })}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function PlanCard({
  card,
  interval,
  pending,
  scheduledDate,
  payOnline = false,
  onConfirm,
  onUndo,
}: {
  card: PlanCardModel;
  interval: PlanInterval;
  pending: boolean;
  scheduledDate: string;
  /** The plan is paid on the payment page (/wallet), so the wallet balance doesn't matter here. */
  payOnline?: boolean;
  onConfirm: (action: ConfirmableAction) => void;
  onUndo: () => void;
}) {
  const t = useTranslations("planLive");
  const locale = useLocale();
  const { action, limits } = card;
  // Same lines as the cards on tallaby.com; <b> marks the part that differs between the cards.
  const lines = planCardItems(card.id, limits, aiCreditsMonthlyShown("free")).map((item) => ({
    id: item.key,
    node: t.rich(`items.${item.key}`, { ...item.values, b: (chunks) => <strong className="font-bold text-(--s-ink)">{chunks}</strong> }),
  }));
  const planName = card.id === "free" ? t("plans.free") : PAID_NAMES[card.id];

  return (
    <SellerCard
      className={cn(
        "flex flex-col p-[22px] max-[720px]:p-4",
        card.current && "border-(--s-primary) shadow-[0_0_0_3px_var(--s-focus-soft)]",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-(length:--s-fs-section) font-bold text-(--s-ink)">{t(`plans.${card.id}`)}</h3>
        {card.current && <Tag tone="info">{t("current")}</Tag>}
        {card.scheduledHere && action.kind === "none" && <Tag tone="muted">{t("scheduledTag", { date: scheduledDate })}</Tag>}
      </div>
      <p className="mt-1 font-montserrat text-[24px] font-extrabold text-(--s-ink) tabular-nums">
        <bdi>{t("price", { price: card.priceText, interval: card.id === "free" ? "monthly" : interval })}</bdi>
      </p>
      {card.perMonthText && <p className="text-xs text-(--s-subtle)">{t("perMonth", { price: card.perMonthText })}</p>}
      <p className="text-xs font-semibold text-(--s-muted)">
        {limits.orderFeePiastres > 0 ? t("feePerOrder", { fee: formatPiastres(limits.orderFeePiastres, locale) }) : t("noFeePerOrder")}
      </p>
      <ul className="mt-3.5 flex flex-1 flex-col gap-2.5 text-[13px] text-(--s-body)">
        {lines.map((line) => (
          <li key={line.id} className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
            <span>{line.node}</span>
          </li>
        ))}
      </ul>
      {card.needsInterval && <p className="mt-5 text-pretty text-xs text-(--s-subtle)">{t("needsInterval", { interval: card.needsInterval })}</p>}
      {action.kind !== "none" && (
        <div className="mt-5">
          {"chargePiastres" in action &&
            (action.topUp && !payOnline ? (
              <>
                <SellerButton asChild variant="outline" className="w-full">
                  <Link href="/wallet?topup=1">{t("topUpFirst")}</Link>
                </SellerButton>
                <p className="mt-2 text-xs text-(--s-subtle)">{t("topUpMissing", { amount: action.topUp.missingText })}</p>
              </>
            ) : (
              <SellerButton className="w-full" disabled={pending} onClick={() => onConfirm(action)}>
                <Sparkles aria-hidden />
                {t(action.labelKey, { plan: planName })}
              </SellerButton>
            ))}
          {(action.kind === "schedule" || action.kind === "cancel") && (
            <SellerButton variant="mini" className="w-full" disabled={pending} onClick={() => onConfirm(action)}>
              {t(action.labelKey, { plan: planName })}
            </SellerButton>
          )}
          {action.kind === "undo" && (
            <SellerButton variant="outline" className="w-full" disabled={pending} onClick={onUndo}>
              {t(action.labelKey)}
            </SellerButton>
          )}
        </div>
      )}
    </SellerCard>
  );
}
