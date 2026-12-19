"use client";

import { useId, useState, useTransition } from "react";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Check, LoaderCircle, Minus, Plus, Sparkles } from "lucide-react";
import {
  CREDIT_PACK_CREDITS,
  CREDIT_PACK_USD_CENTS,
  EMAIL_PACK_EMAILS,
  EMAIL_PACK_USD_CENTS,
  FREE_ORDER_FEE_USD_CENTS,
  GROWTH_MONTHLY_USD_CENTS,
  TOP_UP_MIN_USD_CENTS,
} from "@workspace/lib/billing";
import type { PlanInterval, PriceCurrency } from "@workspace/lib/billing/plan-prices";
import type { AiCreditStatus } from "@workspace/lib/billing/credits";
import { AI_CREDITS_WEEKLY_NOT_ACTIVATED, aiCreditsMonthlyShown } from "@workspace/lib/plans";
import { ConfirmActionDialog } from "@/components/layout/confirm-action-dialog.client";
import { Note, PageContainer, PageHeader, SellerButton, SellerCard, Tag } from "@/components/seller-ui";
import { formatDate, formatNumber } from "@/lib/i18n/format";
import { aiCreditsReset } from "@/lib/billing/ai-credits-reset.lib";
import { formatUsdShort } from "@/lib/billing/order-lock-copy.lib";
import { PRICE_CURRENCIES, parsePriceCurrency, priceCurrencyCookie } from "@/lib/billing/price-currency.lib";
import { cn } from "@/lib/utils";
import { PAID_NAMES, buildPlanPage, planErrorView, spendableCents, type PlanCardAction, type PlanCardModel, type PlanSellerState, type TopUpPrompt } from "./plan.lib";
import { buyCreditPacksAction, schedulePlanAction, startPlanAction, undoPlanChangeAction, type PlanActionState } from "./plan.server";

export type PlanLiveProps = {
  planState: PlanSellerState;
  /** Display currency (cookie, else country, else USD). The wallet always pays in USD. */
  currency: PriceCurrency;
  credits: AiCreditStatus;
  walletBalance: number;
  /** How far below zero a plan charge may take the wallet, in US cents (`seller_wallet.negative_limit`, NULL = 0). */
  overdraftCents?: number;
  /** Null for a seller who isn't activated: no order numbers yet (ROADMAP.md F-68). */
  ordersLast30Days: number | null;
};

type ConfirmableAction = Extract<PlanCardAction, { kind: "start" | "upgrade" | "schedule" | "cancel" }>;

/**
 * Plan & usage once the new pricing is live (ROADMAP.md F-55e; Growth plan
 * design). The seller's own numbers come first, then Free, Growth and Pro with a
 * monthly / yearly switch and prices in their currency, next to what the USD
 * wallet really pays. Which button a card has comes from `plan.lib.ts`; the
 * server action decides again and charges.
 */
export function PlanLive(props: PlanLiveProps) {
  const { planState, credits, walletBalance, overdraftCents = 0, ordersLast30Days } = props;
  const t = useTranslations("planLive");
  const locale = useLocale();
  // Every amount paid from (or into) the USD store wallet shows in dollars (owner, 2026-11-27).
  const usd = (cents: number) => formatUsdShort(cents, locale);
  const walletCents = Math.round(walletBalance * 100);
  const [isPending, startTransition] = useTransition();
  const [currency, setCurrency] = useState<PriceCurrency>(props.currency);
  const [interval, setBillingInterval] = useState<PlanInterval>(planState.planInterval === "yearly" ? "yearly" : "monthly");
  const [confirm, setConfirm] = useState<ConfirmableAction | null>(null);
  const [shortfall, setShortfall] = useState<TopUpPrompt | null>(null);
  const [packs, setPacks] = useState(1);
  const currencyId = useId();

  const model = buildPlanPage(planState, { interval, currency, locale, walletCents, overdraftCents });
  const paid = model.current !== "free";
  const currentName = paid ? PAID_NAMES[model.current as keyof typeof PAID_NAMES] : null;

  const freeCost = (ordersLast30Days ?? 0) * FREE_ORDER_FEE_USD_CENTS;
  const growthSaves = freeCost > GROWTH_MONTHLY_USD_CENTS;
  const packCost = packs * CREDIT_PACK_USD_CENTS;
  const canAffordPacks = walletCents >= packCost;
  const format1000 = formatNumber(EMAIL_PACK_EMAILS, locale);
  // monthlyAllowance / monthlyRemaining hold the WEEKLY pool (names predate the weekly switch).
  const reset = credits.stopped ? null : aiCreditsReset(credits.resetsAt, locale);
  const weeklyShare = credits.monthlyAllowance > 0 ? Math.min(100, (credits.monthlyRemaining / credits.monthlyAllowance) * 100) : 0;

  const act = (work: () => Promise<PlanActionState>, done: string, action: PlanCardAction = { kind: "none" }) =>
    startTransition(async () => {
      const result = await work();
      setConfirm(null);
      if (result.success) {
        setShortfall(null);
        toast.success(done);
        return;
      }
      const view = planErrorView(result.error, action, spendableCents(walletCents, overdraftCents), locale);
      setShortfall(result.error === "insufficient_balance" ? view.topUp : null);
      toast.error(t(view.messageKey));
    });

  const pickCurrency = (value: string) => {
    const next = parsePriceCurrency(value);
    if (!next) return;
    setCurrency(next);
    // The same cookie as tallaby.com's switcher, so both show the seller's choice.
    document.cookie = priceCurrencyCookie(next, { host: window.location.host, production: process.env.NODE_ENV === "production" });
  };

  const runConfirmed = (action: ConfirmableAction) => {
    if (action.kind === "start" || action.kind === "upgrade") {
      act(() => startPlanAction(action.plan, action.interval), t("started", { plan: PAID_NAMES[action.plan] }), action);
    } else if (action.kind === "schedule") {
      act(() => schedulePlanAction(action.plan, action.interval), t("scheduledDone", { date: action.dateText }), action);
    } else {
      act(() => schedulePlanAction("free", null), t("cancelledDone"), action);
    }
  };

  const planLine = (
    <>
      {currentName ? t("yourPlanPaid", { plan: currentName, interval: model.currentInterval ?? "monthly" }) : t("yourPlanFree")}
      {paid && model.periodEndText && !model.adminGranted && (
        <> {model.scheduled?.plan === "free"
            ? t("endsOn", { date: model.periodEndText })
            : model.scheduled
              ? t("changesOn", { date: model.periodEndText })
              : t("renewsOn", { date: model.periodEndText })}</>
      )}
      {paid && model.adminGranted && <> {model.periodEndText ? t("grantedUntil", { date: model.periodEndText }) : t("granted")}</>}
    </>
  );

  const scheduledText = model.scheduled
    ? model.scheduled.plan === "free"
      ? t("scheduledFree", { date: model.scheduled.dateText })
      : t("scheduled", {
          plan: PAID_NAMES[model.scheduled.plan],
          interval: model.scheduled.interval ?? "monthly",
          date: model.scheduled.dateText,
        })
    : null;

  return (
    <PageContainer narrow>
      <PageHeader title={t("title")} />

      {planState.planGraceUntil && paid && currentName && (
        <Note tone="danger" className="text-[13px]">
          <span role="alert">
            {t("grace", { plan: currentName, date: formatDate(planState.planGraceUntil, locale) })}{" "}
            <Link href="/wallet?topup=1" className="underline">
              {t("topUp")}
            </Link>
          </span>
        </Note>
      )}

      {/* The seller's own numbers come first; they decide which plan makes sense. */}
      <section className="sui-rise relative overflow-hidden rounded-[28px] bg-(--s-setup) px-7 py-[26px] text-white before:pointer-events-none before:absolute before:inset-x-[40%_-10%] before:-top-[70%] before:h-[170%] before:bg-[radial-gradient(50%_50%_at_50%_40%,rgb(253_173_40/0.2),transparent_70%)] max-[720px]:rounded-[24px] max-[720px]:px-[18px] max-[720px]:py-[22px]">
        <div className="relative">
          {ordersLast30Days === null ? (
            <h2 className="text-balance text-[clamp(20px,2.4vw,26px)] font-bold leading-snug text-white">{planLine}</h2>
          ) : (
            <>
              <p className="text-[13px] text-white/70">{planLine}</p>
              <h2 className="mt-1.5 text-balance text-[clamp(20px,2.4vw,26px)] font-bold leading-snug text-white">
                {t("ordersHeadline", { count: ordersLast30Days })}
              </h2>
              <p className="mt-1.5 max-w-prose text-pretty text-sm text-white/75">
                {currentName
                  ? t("paidSummary", { fees: usd(freeCost), plan: currentName })
                  : growthSaves
                    ? t("freeButGrowthSaves", { fees: usd(freeCost), saves: usd(freeCost - GROWTH_MONTHLY_USD_CENTS) })
                    : t("freeIsRight", { fees: usd(freeCost) })}
              </p>
            </>
          )}
        </div>
      </section>

      {scheduledText && (
        <Note tone="info" className="text-[13px]">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span>{scheduledText}</span>
            <SellerButton variant="mini" size="xs" disabled={isPending} onClick={() => act(undoPlanChangeAction, t("undone"))}>
              {t("undo")}
            </SellerButton>
          </span>
        </Note>
      )}

      {/* Interval and currency. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t("intervalLabel")} className="inline-flex rounded-full bg-(--s-fill) p-1">
          {(["monthly", "yearly"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={interval === value}
              onClick={() => setBillingInterval(value)}
              className={cn(
                "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-bold transition-colors duration-150",
                interval === value ? "bg-(--s-surface) text-(--s-ink) shadow-sm" : "text-(--s-muted) hover:text-(--s-ink)",
              )}
            >
              {t(value)}
              {value === "yearly" && (
                <span className="rounded-full bg-(--s-tint) px-2 py-0.5 text-[11px] font-bold text-(--s-primary)">{t("yearlyBadge")}</span>
              )}
            </button>
          ))}
        </div>
        <div className="inline-flex items-center gap-2 text-[13px]">
          <label htmlFor={currencyId} className="font-semibold text-(--s-muted)">
            {t("currencyLabel")}
          </label>
          <select
            id={currencyId}
            value={currency}
            onChange={(event) => pickCurrency(event.target.value)}
            className="h-9 rounded-full border-[1.5px] border-(--s-field) bg-(--s-surface) ps-3 pe-8 text-[13px] font-semibold text-(--s-ink)"
          >
            {PRICE_CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {t(`currencies.${code}`)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Free, Growth, Pro. */}
      <div className="grid grid-cols-3 items-stretch gap-3.5 max-[860px]:grid-cols-1 [&>*]:min-w-0">
        {model.cards.map((card) => (
          <PlanCard
            key={card.id}
            card={card}
            interval={interval}
            pending={isPending}
            creditsShown={card.id === "free" && credits.notActivated ? AI_CREDITS_WEEKLY_NOT_ACTIVATED * 4 : card.limits.credits}
            scheduledDate={model.scheduled?.dateText ?? ""}
            onConfirm={setConfirm}
            onUndo={() => act(undoPlanChangeAction, t("undone"))}
          />
        ))}
      </div>
      <p className="-mt-1 text-pretty text-xs text-(--s-subtle)">
        {t("emailsExtra", { price: usd(EMAIL_PACK_USD_CENTS), emails: format1000 })}
      </p>

      {shortfall && (
        <Note tone="amber" className="text-[13px]">
          <span role="alert">
            {t("topUpMissing", { amount: shortfall.missingText })}{" "}
            <Link href="/wallet?topup=1" className="underline underline-offset-2">
              {t("topUpFirst")}
            </Link>
          </span>
        </Note>
      )}

      {/* AI credits */}
      <SellerCard className="p-[22px] max-[720px]:p-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[16.5px] font-bold text-(--s-ink)">{t("creditsTitle")}</h2>
            <p className="mt-0.5 text-pretty text-[13px] text-(--s-subtle)">{t("creditsHelp")}</p>
          </div>
          <p className="font-montserrat text-[28px] font-extrabold leading-none text-(--s-ink) tabular-nums">{formatNumber(credits.total, locale)}</p>
        </div>
        <div
          className="mt-4 h-2 overflow-hidden rounded-full bg-(--s-fill)"
          role="progressbar"
          aria-label={t("weeklyLeft", { left: credits.monthlyRemaining, total: credits.monthlyAllowance })}
          aria-valuenow={credits.monthlyRemaining}
          aria-valuemin={0}
          aria-valuemax={credits.monthlyAllowance}
        >
          <div className="h-full rounded-full bg-(--s-primary) transition-[width]" style={{ width: `${weeklyShare}%` }} />
        </div>
        <p className="mt-2 text-xs text-(--s-subtle)">
          {t("weeklyLeft", { left: credits.monthlyRemaining, total: credits.monthlyAllowance })}
          {credits.purchasedRemaining > 0 && <> {t("purchasedLeft", { count: credits.purchasedRemaining })}</>}
          {reset && <> {t("resetsIn", reset)}</>}
        </p>
        {credits.notActivated && (
          <Note tone="amber" className="mt-3">
            {credits.stopped
              ? t("creditsStopped", { full: aiCreditsMonthlyShown("free"), min: usd(TOP_UP_MIN_USD_CENTS) })
              : t("creditsNotActivated", { locked: AI_CREDITS_WEEKLY_NOT_ACTIVATED * 4, full: aiCreditsMonthlyShown("free"), min: usd(TOP_UP_MIN_USD_CENTS) })}{" "}
            <Link href="/wallet" className="underline underline-offset-2">
              {t("topUpFirst")}
            </Link>
          </Note>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-(--s-line-soft) pt-5">
          <div className="inline-flex h-11 items-stretch overflow-hidden rounded-[14px] border-[1.5px] border-(--s-field) bg-(--s-surface)">
            <button
              type="button"
              aria-label={t("fewerPacks")}
              disabled={packs <= 1}
              onClick={() => setPacks((n) => Math.max(1, n - 1))}
              className="grid w-11 cursor-pointer place-items-center text-(--s-primary) transition-colors duration-150 hover:bg-(--s-hover) disabled:pointer-events-none disabled:opacity-40"
            >
              <Minus className="size-4" aria-hidden />
            </button>
            <span className="grid min-w-20 place-items-center text-center text-[13px] font-bold text-(--s-ink) tabular-nums">
              {t("creditsCount", { count: packs * CREDIT_PACK_CREDITS })}
            </span>
            <button
              type="button"
              aria-label={t("morePacks")}
              disabled={packs >= 20}
              onClick={() => setPacks((n) => Math.min(20, n + 1))}
              className="grid w-11 cursor-pointer place-items-center text-(--s-primary) transition-colors duration-150 hover:bg-(--s-hover) disabled:pointer-events-none disabled:opacity-40"
            >
              <Plus className="size-4" aria-hidden />
            </button>
          </div>
          {canAffordPacks ? (
            <SellerButton
              variant="outline"
              disabled={isPending}
              onClick={() => act(() => buyCreditPacksAction(packs), t("bought", { count: packs * CREDIT_PACK_CREDITS }))}
            >
              {isPending && <LoaderCircle className="animate-spin" aria-hidden />}
              {t("buy", { amount: usd(packCost) })}
            </SellerButton>
          ) : (
            <SellerButton asChild variant="outline">
              <Link href="/wallet?topup=1">{t("topUpFirst")}</Link>
            </SellerButton>
          )}
          <span className="text-xs text-(--s-subtle)">{t("buyNote")}</span>
        </div>
      </SellerCard>

      <ConfirmActionDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={confirm ? t(confirm.confirm.titleKey, confirm.confirm.values) : ""}
        description={confirm ? t(confirm.confirm.bodyKey, confirm.confirm.values) : undefined}
        confirmLabel={confirm ? t(confirm.labelKey, confirm.confirm.values) : ""}
        cancelLabel={t("back")}
        destructive={confirm?.kind === "cancel"}
        pending={isPending}
        onConfirm={() => confirm && runConfirmed(confirm)}
      />
    </PageContainer>
  );
}

function PlanCard({
  card,
  interval,
  pending,
  creditsShown,
  scheduledDate,
  onConfirm,
  onUndo,
}: {
  card: PlanCardModel;
  interval: PlanInterval;
  pending: boolean;
  creditsShown: number;
  scheduledDate: string;
  onConfirm: (action: ConfirmableAction) => void;
  onUndo: () => void;
}) {
  const t = useTranslations("planLive");
  const locale = useLocale();
  const { action, limits } = card;
  const yearly = card.id !== "free" && interval === "yearly";
  const lines = [
    t("feeLine", { fee: limits.orderFeeCents > 0 ? formatUsdShort(limits.orderFeeCents, locale) : t("noFee") }),
    t("storesLine", { count: limits.stores }),
    t("creditsLine", { count: creditsShown }),
    t("emailsLine", { count: limits.emails }),
    limits.languages === null ? t("languagesUnlimited") : t("languagesLine", { count: limits.languages }),
    t("staffLine", { count: limits.staff }),
    t("unlimited"),
  ];
  const planName = card.id === "free" ? t("plans.free") : PAID_NAMES[card.id];

  return (
    <SellerCard
      className={cn(
        "flex flex-col p-[22px] max-[720px]:p-4",
        card.current && "border-(--s-primary) shadow-[0_0_0_3px_var(--s-focus-soft)]",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[16.5px] font-bold text-(--s-ink)">{t(`plans.${card.id}`)}</h3>
        {card.current && <Tag tone="info">{t("current")}</Tag>}
        {card.scheduledHere && action.kind === "none" && <Tag tone="muted">{t("scheduledTag", { date: scheduledDate })}</Tag>}
      </div>
      <p className="mt-1 font-montserrat text-[24px] font-extrabold text-(--s-ink) tabular-nums">
        <bdi>{t(yearly ? "priceYearly" : "priceMonthly", { price: card.priceText })}</bdi>
      </p>
      {card.perMonthText && <p className="text-xs text-(--s-subtle)">{t("perMonth", { price: card.perMonthText })}</p>}
      {card.debitText && card.debitKey && (
        <p className="mt-1 text-xs font-semibold text-(--s-muted)">{t(card.debitKey, { amount: card.debitText })}</p>
      )}
      <ul className="mt-3.5 flex flex-1 flex-col gap-2.5 text-[13px] text-(--s-body)">
        {lines.map((line) => (
          <li key={line} className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
            <span>{line}</span>
          </li>
        ))}
      </ul>
      {action.kind !== "none" && (
        <div className="mt-5">
          {(action.kind === "start" || action.kind === "upgrade") &&
            (action.topUp ? (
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
