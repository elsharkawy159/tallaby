"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import type { PlanInterval } from "@workspace/lib/billing/plan-prices";
import { Link } from "@/i18n/navigation";
import { useTransition } from "@/hooks/use-transition";
import { Modal, Note, OptionCard, SellerButton } from "@/components/seller-ui";
import { formatPiastres } from "@/lib/i18n/format";
import { PAID_NAMES, type RenewModel } from "./plan.lib";
import { renewPlanAction } from "./plan.server";

/**
 * "Renew now" (F-195), on Plan & usage and Billing: pick a period, see the new end date, pay from
 * the wallet. The model comes from `buildRenewModel`; the server decides again and charges.
 */
export function RenewPlanDialog({
  model,
  walletPiastres,
  initialInterval,
  onClose,
}: {
  model: RenewModel;
  walletPiastres: number;
  initialInterval?: PlanInterval;
  onClose: () => void;
}) {
  const t = useTranslations("planLive");
  const locale = useLocale();
  const [isPending, startTransition] = useTransition();
  const [interval, setPeriod] = useState<PlanInterval>(initialInterval ?? model.current);
  const picked = model.options.find((option) => option.interval === interval)!;

  const pay = () =>
    startTransition(async () => {
      const result = await renewPlanAction(interval, model.periodEnd);
      if (result.success) {
        toast.success(t("renew.done", { date: picked.newEndText }));
        onClose();
      } else {
        toast.error(t(`errors.${result.error}`));
      }
    });

  return (
    <Modal
      open
      onOpenChange={(open) => !open && !isPending && onClose()}
      title={t("renew.title", { plan: PAID_NAMES[model.plan] })}
      description={t("renew.description", { date: model.periodEndText })}
      footer={
        <>
          <SellerButton variant="outline" disabled={isPending} onClick={onClose}>
            {t("back")}
          </SellerButton>
          {picked.topUp ? (
            <SellerButton asChild>
              <Link href="/wallet?topup=1">{t("topUpFirst")}</Link>
            </SellerButton>
          ) : (
            <SellerButton disabled={isPending} onClick={pay}>
              {t("renew.pay", { amount: picked.priceText })}
            </SellerButton>
          )}
        </>
      }
    >
      <fieldset className="flex flex-col gap-2" disabled={isPending}>
        <legend className="sr-only">{t("intervalLabel")}</legend>
        {model.options.map((option) => (
          <OptionCard
            key={option.interval}
            name="renew-interval"
            value={option.interval}
            checked={option.interval === interval}
            onChange={() => setPeriod(option.interval)}
            title={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {t(option.interval)}
                <bdi className="tabular-nums">{option.priceText}</bdi>
                {option.freeMonths > 0 && (
                  <span className="rounded-full bg-(--s-fill) px-2 py-0.5 text-[11px] text-(--s-primary)">{t("freeMonths", { count: option.freeMonths })}</span>
                )}
              </span>
            }
            description={t("renew.until", { date: option.newEndText })}
          />
        ))}
      </fieldset>
      <p className="text-[13px] text-(--s-muted)">{t("renew.wallet", { balance: formatPiastres(walletPiastres, locale) })}</p>
      {picked.topUp && (
        <Note tone="amber" className="text-[13px]">
          {t("topUpMissing", { amount: picked.topUp.missingText })}
        </Note>
      )}
      {model.dropsSchedule && (
        <Note tone="info" className="text-[13px]">
          {t("renew.dropsSchedule")}
        </Note>
      )}
    </Modal>
  );
}

/** The button with its dialog, for a server page. */
export function RenewPlanButton({ model, walletPiastres }: { model: RenewModel; walletPiastres: number }) {
  const t = useTranslations("planLive");
  const [open, setOpen] = useState(false);
  return (
    <>
      <SellerButton onClick={() => setOpen(true)}>
        <RefreshCw aria-hidden />
        {t("actions.renew")}
      </SellerButton>
      {open && <RenewPlanDialog model={model} walletPiastres={walletPiastres} onClose={() => setOpen(false)} />}
    </>
  );
}
