"use client";

import { useEffect, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { planCheckoutPiastres, type PlanInterval } from "@workspace/lib/billing/plan-prices";
import { resolvePlanInterval } from "@workspace/lib/billing/plan-transition";
import { ConfirmActionDialog } from "@/components/layout/confirm-action-dialog.client";
import { formatPiastres } from "@/lib/i18n/format";
import { PlanCard, PlanIntervalSwitch, type ConfirmableAction } from "../settings/plan/plan-cards.client";
import { buildPlanPage, type PlanSellerState } from "../settings/plan/plan.lib";
import { schedulePlanAction, undoPlanChangeAction, type PlanActionState } from "../settings/plan/plan.server";
import { startPlanPayment } from "./plan-checkout.server";
import { planPaymentErrorKey } from "./wallet-plans.lib";

/**
 * Free, Basic and Pro at the bottom of /wallet (ROADMAP.md F-161). Choosing a paid
 * plan opens the payment page at its price, and the plan starts by itself once the
 * payment is confirmed. Moving down or cancelling works as on Plan & usage.
 */
export function WalletPlans({ planState, walletBalance }: { planState: PlanSellerState; walletBalance: number }) {
  const t = useTranslations("storeWallet.plans");
  const tPlan = useTranslations("planLive");
  const tRoot = useTranslations();
  const locale = useLocale();
  const walletPiastres = Math.round(walletBalance * 100);
  const [isPending, startTransition] = useTransition();
  /** The payment page is loading: keep the buttons off until the browser leaves. */
  const [leaving, setLeaving] = useState(false);
  const [interval, setBillingInterval] = useState<PlanInterval>(resolvePlanInterval(planState.planInterval));
  const [confirm, setConfirm] = useState<ConfirmableAction | null>(null);

  const model = buildPlanPage(planState, { interval, locale, walletPiastres });

  // Back from the payment page (bfcache): the buttons work again.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => event.persisted && setLeaving(false);
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const pay = (action: Extract<ConfirmableAction, { kind: "start" | "upgrade" | "renew" }>) =>
    startTransition(async () => {
      const result = await startPlanPayment(action.plan, action.interval);
      setConfirm(null);
      if (!result.success) {
        toast.error(tRoot(planPaymentErrorKey(result.error)));
        return;
      }
      setLeaving(true);
      window.location.assign(result.sessionUrl);
    });

  const change = (work: () => Promise<PlanActionState>, done: string) =>
    startTransition(async () => {
      const result = await work();
      setConfirm(null);
      if (result.success) toast.success(done);
      else toast.error(tPlan(`errors.${result.error}`));
    });

  // A first plan goes straight to the payment page. An upgrade asks first: it ends a period already paid for. So does a longer period.
  const onChoose = (action: ConfirmableAction) => (action.kind === "start" ? pay(action) : setConfirm(action));

  const runConfirmed = (action: ConfirmableAction) => {
    if ("chargePiastres" in action) pay(action);
    else if (action.kind === "schedule")
      change(() => schedulePlanAction(action.plan, action.interval), tPlan("scheduledDone", { date: action.dateText }));
    else change(() => schedulePlanAction("free", null), tPlan("cancelledDone"));
  };

  const confirmTitle = (action: ConfirmableAction) =>
    "chargePiastres" in action
      ? t("payTitle", { amount: formatPiastres(planCheckoutPiastres(action.chargePiastres, walletPiastres), locale) })
      : tPlan(action.confirm.titleKey, action.confirm.values);

  return (
    <section id="plans" aria-labelledby="wallet-plans-title" className="flex scroll-mt-24 flex-col gap-3.5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id="wallet-plans-title" className="text-(length:--s-fs-section) font-bold text-(--s-ink)">
            {t("title")}
          </h2>
          <p className="mt-0.5 text-pretty text-[13px] text-(--s-subtle)">{t("description")}</p>
          {walletPiastres < 0 && (
            <p className="mt-0.5 text-pretty text-[13px] text-(--s-subtle)">
              {t("debt", { amount: formatPiastres(-walletPiastres, locale) })}
            </p>
          )}
        </div>
        <PlanIntervalSwitch value={interval} onChange={setBillingInterval} />
      </div>

      <div className="grid grid-cols-3 items-stretch gap-3.5 max-[860px]:grid-cols-1 [&>*]:min-w-0">
        {model.cards.map((card) => (
          <PlanCard
            key={card.id}
            card={card}
            interval={interval}
            pending={isPending || leaving}
            scheduledDate={model.scheduled?.dateText ?? ""}
            payOnline
            onConfirm={onChoose}
            onUndo={() => change(undoPlanChangeAction, tPlan("undone"))}
          />
        ))}
      </div>

      <ConfirmActionDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={confirm ? confirmTitle(confirm) : ""}
        description={confirm ? tPlan(confirm.confirm.bodyKey, confirm.confirm.values) : undefined}
        confirmLabel={confirm ? ("chargePiastres" in confirm ? t("pay") : tPlan(confirm.labelKey, confirm.confirm.values)) : ""}
        cancelLabel={tPlan("back")}
        destructive={confirm?.kind === "cancel"}
        pending={isPending || leaving}
        onConfirm={() => confirm && runConfirmed(confirm)}
      />
    </section>
  );
}
