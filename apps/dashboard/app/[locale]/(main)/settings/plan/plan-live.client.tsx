"use client";

import { useId, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ChevronDown, LoaderCircle, Minus, Plus, RefreshCw } from "lucide-react";
import {
  CREDIT_PACK_CREDITS,
  CREDIT_PACK_PIASTRES,
  EMAIL_PACK_EMAILS,
  EMAIL_PACK_PIASTRES,
  FREE_ORDER_FEE_PIASTRES,
  BASIC_MONTHLY_PIASTRES,
  TOP_UP_MIN_PIASTRES,
} from "@workspace/lib/billing";
import type { PlanInterval } from "@workspace/lib/billing/plan-prices";
import { resolvePlanInterval } from "@workspace/lib/billing/plan-transition";
import type { AiCreditStatus } from "@workspace/lib/billing/credits";
import { AI_CREDITS_WEEKLY_NOT_ACTIVATED, aiCreditsMonthlyShown } from "@workspace/lib/plans";
import { ConfirmActionDialog } from "@/components/layout/confirm-action-dialog.client";
import { Note, PageContainer, PageHeader, SellerButton, SellerCard } from "@/components/seller-ui";
import { formatDate, formatNumber, formatPiastres } from "@/lib/i18n/format";
import { aiCreditsReset } from "@/lib/billing/ai-credits-reset.lib";
import { cn } from "@/lib/utils";
import { PlanCard, PlanIntervalSwitch, type ConfirmableAction } from "./plan-cards.client";
import { PlanCompare } from "./plan-compare";
import { RenewPlanDialog } from "./renew-plan.client";
import { UsageMeter } from "./usage-meter";
import { PAID_NAMES, buildPlanPage, buildRenewModel, planErrorView, spendablePiastres, type PlanCardAction, type PlanSellerState, type TopUpPrompt } from "./plan.lib";
import { buyCreditPacksAction, schedulePlanAction, startPlanAction, undoPlanChangeAction, type PlanActionState } from "./plan.server";

export type PlanLiveProps = {
  planState: PlanSellerState;
  credits: AiCreditStatus;
  /** Campaign emails: the plan's monthly number, how many of it are left, and the bought ones left. */
  emails: { monthly: number; monthlyLeft: number; purchased: number };
  walletBalance: number;
  /** How far below zero a plan charge may take the wallet, in piastres (`seller_wallet.negative_limit`, NULL = 0). */
  overdraftPiastres?: number;
  /** Null for a seller who isn't activated: no order numbers yet (ROADMAP.md F-68). */
  ordersLast30Days: number | null;
};

/**
 * Plan & usage once the new pricing is live (ROADMAP.md F-55e; Basic plan
 * design). The seller's own numbers come first, then Free, Basic and Pro with the
 * period switch, a comparison table and prices in EGP, which is also what the wallet
 * pays. Which button a card has comes from `plan.lib.ts`; the
 * server action decides again and charges.
 */
export function PlanLive(props: PlanLiveProps) {
  const { planState, credits, emails, walletBalance, overdraftPiastres = 0, ordersLast30Days } = props;
  const t = useTranslations("planLive");
  const locale = useLocale();
  const egp = (piastres: number) => formatPiastres(piastres, locale);
  const walletPiastres = Math.round(walletBalance * 100);
  const [isPending, startTransition] = useTransition();
  const [interval, setBillingInterval] = useState<PlanInterval>(resolvePlanInterval(planState.planInterval));
  const [confirm, setConfirm] = useState<ConfirmableAction | null>(null);
  /** The period the Renew dialog opens on; null while it is closed. */
  const [renewing, setRenewing] = useState<PlanInterval | null>(null);
  const [shortfall, setShortfall] = useState<TopUpPrompt | null>(null);
  const [packs, setPacks] = useState(1);
  const [buyOpen, setBuyOpen] = useState(false);
  const buyPanelId = useId();

  const model = buildPlanPage(planState, { interval, locale, walletPiastres, overdraftPiastres });
  const renewal = buildRenewModel(planState, { locale, walletPiastres, overdraftPiastres });
  const paid = model.current !== "free";
  const currentName = paid ? PAID_NAMES[model.current as keyof typeof PAID_NAMES] : null;

  const freeCost = (ordersLast30Days ?? 0) * FREE_ORDER_FEE_PIASTRES;
  const basicSaves = freeCost > BASIC_MONTHLY_PIASTRES;
  const packCost = packs * CREDIT_PACK_PIASTRES;
  const canAffordPacks = walletPiastres >= packCost;
  const format1000 = formatNumber(EMAIL_PACK_EMAILS, locale);
  // monthlyAllowance / monthlyRemaining hold the WEEKLY pool (names predate the weekly switch).
  const reset = credits.stopped ? null : aiCreditsReset(credits.resetsAt, locale);

  const act = (work: () => Promise<PlanActionState>, done: string, action: PlanCardAction = { kind: "none" }) =>
    startTransition(async () => {
      const result = await work();
      setConfirm(null);
      if (result.success) {
        setShortfall(null);
        toast.success(done);
        return;
      }
      const view = planErrorView(result.error, action, spendablePiastres(walletPiastres, overdraftPiastres), locale);
      setShortfall(result.error === "insufficient_balance" ? view.topUp : null);
      toast.error(t(view.messageKey));
    });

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
      {model.periodLine && <> {t(model.periodLine.key, { date: model.periodLine.date })}</>}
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
                  ? t("paidSummary", { fees: egp(freeCost), plan: currentName })
                  : basicSaves
                    ? t("freeButBasicSaves", { fees: egp(freeCost), saves: egp(freeCost - BASIC_MONTHLY_PIASTRES) })
                    : t("freeIsRight", { fees: egp(freeCost) })}
              </p>
            </>
          )}
          {renewal && (
            <SellerButton className="mt-4" disabled={isPending} onClick={() => setRenewing(renewal.current)}>
              <RefreshCw aria-hidden />
              {t("actions.renew")}
            </SellerButton>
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

      {/* Interval. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PlanIntervalSwitch value={interval} onChange={setBillingInterval} />
      </div>

      {/* Free, Basic, Pro. */}
      <div className="grid grid-cols-3 items-stretch gap-3.5 max-[860px]:grid-cols-1 [&>*]:min-w-0">
        {model.cards.map((card) => (
          <PlanCard
            key={card.id}
            card={card}
            interval={interval}
            pending={isPending}
            scheduledDate={model.scheduled?.dateText ?? ""}
            // The same plan for longer is a renewal: the dialog shows the new end date.
            onConfirm={(action) => (action.kind === "renew" ? setRenewing(action.interval) : setConfirm(action))}
            onUndo={() => act(undoPlanChangeAction, t("undone"))}
          />
        ))}
      </div>
      <p className="-mt-1 text-pretty text-xs text-(--s-subtle)">
        {t("emailsExtra", { price: egp(EMAIL_PACK_PIASTRES), emails: format1000 })}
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

      {/* Campaign emails */}
      <SellerCard className="p-[22px] max-[720px]:p-4">
        <UsageMeter
          title={t("emailsTitle")}
          help={t("emailsHelp")}
          total={formatNumber(emails.monthlyLeft + emails.purchased, locale)}
          left={emails.monthlyLeft}
          allowance={emails.monthly}
          label={t("emailsLeft", { left: emails.monthlyLeft, total: emails.monthly })}
        >
          {emails.purchased > 0 && <> {t("emailsPurchased", { count: emails.purchased })}</>}
        </UsageMeter>
      </SellerCard>

      {/* AI credits */}
      <SellerCard className="p-[22px] max-[720px]:p-4">
        <UsageMeter
          title={t("creditsTitle")}
          help={t("creditsHelp")}
          total={formatNumber(credits.total, locale)}
          left={credits.monthlyRemaining}
          allowance={credits.monthlyAllowance}
          label={t("weeklyLeft", { left: credits.monthlyRemaining, total: credits.monthlyAllowance })}
        >
          {credits.purchasedRemaining > 0 && <> {t("purchasedLeft", { count: credits.purchasedRemaining })}</>}
          {reset && <> {t("resetsIn", reset)}</>}
        </UsageMeter>
        {credits.notActivated && (
          <Note tone="amber" className="mt-3">
            {credits.stopped
              ? t("creditsStopped", { full: aiCreditsMonthlyShown("free"), min: egp(TOP_UP_MIN_PIASTRES) })
              : t("creditsNotActivated", { locked: AI_CREDITS_WEEKLY_NOT_ACTIVATED * 4, full: aiCreditsMonthlyShown("free"), min: egp(TOP_UP_MIN_PIASTRES) })}{" "}
            <Link href="/wallet" className="underline underline-offset-2">
              {t("topUpFirst")}
            </Link>
          </Note>
        )}

        <div className="mt-5 border-t border-(--s-line-soft) pt-5">
          <SellerButton
            type="button"
            variant="outline"
            aria-expanded={buyOpen}
            aria-controls={buyPanelId}
            onClick={() => setBuyOpen((open) => !open)}
          >
            {t("buyCredits")}
            <ChevronDown
              className={cn("transition-transform duration-200 motion-reduce:transition-none", buyOpen && "rotate-180")}
              aria-hidden
            />
          </SellerButton>
          <div id={buyPanelId} hidden={!buyOpen} className="mt-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex h-(--s-h-lg) items-stretch overflow-hidden rounded-(--s-r-field) border-[1.5px] border-(--s-field) bg-(--s-surface)">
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
              <span className="text-[15px] font-bold text-(--s-ink) tabular-nums" aria-live="polite">
                {egp(packCost)}
              </span>
              {canAffordPacks ? (
                <SellerButton
                  variant="outline"
                  disabled={isPending}
                  onClick={() => act(() => buyCreditPacksAction(packs), t("bought", { count: packs * CREDIT_PACK_CREDITS }))}
                >
                  {isPending && <LoaderCircle className="animate-spin" aria-hidden />}
                  {t("buy")}
                </SellerButton>
              ) : (
                <SellerButton asChild variant="outline">
                  <Link href="/wallet?topup=1">{t("topUpFirst")}</Link>
                </SellerButton>
              )}
              <span className="text-xs text-(--s-subtle)">{t("buyNote")}</span>
            </div>
          </div>
        </div>
      </SellerCard>

      <PlanCompare current={model.current} />

      {renewal && renewing && (
        <RenewPlanDialog model={renewal} walletPiastres={walletPiastres} initialInterval={renewing} onClose={() => setRenewing(null)} />
      )}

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
