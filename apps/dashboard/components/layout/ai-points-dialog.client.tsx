"use client";

import { useEffect, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useLocale, useTranslations } from "next-intl";
import { LoaderCircle, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { CREDIT_PACK_CREDITS, CREDIT_PACK_PIASTRES, TOP_UP_MIN_PIASTRES } from "@workspace/lib/billing";
import { aiCreditsMonthlyShown } from "@workspace/lib/plans";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
import { buyCreditPacksAction } from "@/app/[locale]/(main)/settings/plan/plan.server";
import { ChoiceCheck } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { aiCreditsReset } from "@/lib/billing/ai-credits-reset.lib";
import { AI_POINTS_EVENT, announceAiPoints, type AiPointsOffer } from "@/lib/billing/ai-points.lib";
import { formatPiastres } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";

/** Packs of CREDIT_PACK_CREDITS on offer here; Plan & usage sells any number. */
const PACKS = [1, 3, 5];

/**
 * The one "out of AI points" pop-up, opened from any AI button by
 * `askForAiPoints`. A topped-up seller buys points here, paid from the wallet;
 * a new seller, or an empty wallet, gets the top-up button. The wallet opens in
 * a new tab, so a half-filled product form or an open editor isn't lost.
 */
export function AiPointsDialog() {
  const t = useTranslations("aiPoints");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  // Kept while the pop-up closes, so its text doesn't change during the animation.
  const [offer, setOffer] = useState<AiPointsOffer>({ mode: "activate", walletPiastres: 0 });
  const [packs, setPacks] = useState(1);
  const [buying, startBuying] = useTransition();
  const egp = (piastres: number) => formatPiastres(piastres, locale);
  const min = egp(TOP_UP_MIN_PIASTRES);
  // Out of credits on an activated account: say when the weekly credits come back.
  const reset = offer.mode === "activate" ? null : aiCreditsReset(offer.resetsAt, locale);

  useEffect(() => {
    const onAsk = (event: Event) => {
      event.preventDefault();
      setOffer((event as CustomEvent<AiPointsOffer>).detail);
      setPacks(1);
      setOpen(true);
    };
    window.addEventListener(AI_POINTS_EVENT, onAsk);
    return () => window.removeEventListener(AI_POINTS_EVENT, onAsk);
  }, []);

  const buy = () =>
    startBuying(async () => {
      const result = await buyCreditPacksAction(packs).catch(() => ({ success: false, error: "generic" }) as const);
      if (result.success) {
        toast.success(t("added", { count: packs * CREDIT_PACK_CREDITS }));
        setOpen(false);
        void announceAiPoints();
      } else if (result.error === "insufficient_balance") {
        // The wallet was spent elsewhere since the pop-up opened.
        setOffer({ mode: "topUp", walletPiastres: 0 });
      } else {
        toast.error(t(result.error === "unauthorized" ? "notAllowed" : "failed"));
      }
    });

  return (
    <Dialog open={open} onOpenChange={(next) => !buying && setOpen(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="items-center text-center sm:text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
            <Sparkles className="size-6" aria-hidden />
          </span>
          <DialogTitle>{t(`${offer.mode}.title`)}</DialogTitle>
          <DialogDescription>
            {offer.mode === "buy"
              ? t("buy.body", { balance: egp(offer.walletPiastres) })
              : offer.mode === "topUp"
                ? t("topUp.body", { min })
                : t("activate.body", { count: aiCreditsMonthlyShown("free"), min })}
          </DialogDescription>
          {reset && <p className="text-sm text-muted-foreground">{t("resetsIn", reset)}</p>}
        </DialogHeader>

        {offer.mode === "buy" && (
          <div role="radiogroup" aria-label={t("buy.choose")} className="grid grid-cols-3 gap-2">
            {PACKS.map((count) => {
              const cost = count * CREDIT_PACK_PIASTRES;
              const selected = packs === count;
              return (
                <label
                  key={count}
                  className={cn(
                    "relative flex cursor-pointer flex-col items-center rounded-2xl border-[1.5px] border-border px-2 py-4 text-center transition-colors",
                    "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-45",
                    selected && "border-primary",
                  )}
                >
                  <input
                    type="radio"
                    name="ai-points-pack"
                    className="sr-only"
                    checked={selected}
                    disabled={buying || cost > offer.walletPiastres}
                    onChange={() => setPacks(count)}
                  />
                  <span className="text-lg font-bold tabular-nums">{t("buy.points", { count: count * CREDIT_PACK_CREDITS })}</span>
                  <span className="text-sm text-muted-foreground tabular-nums">{egp(cost)}</span>
                  <ChoiceCheck selected={selected} className="bg-primary text-primary-foreground" />
                </label>
              );
            })}
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-center">
          <Button type="button" variant="outline" disabled={buying} onClick={() => setOpen(false)}>
            {t("later")}
          </Button>
          {offer.mode === "buy" ? (
            <Button type="button" variant="accent" disabled={buying} onClick={buy}>
              {buying && <LoaderCircle className="animate-spin" aria-hidden />}
              {t("buy.submit", { amount: egp(packs * CREDIT_PACK_PIASTRES) })}
            </Button>
          ) : (
            <Button asChild variant="accent">
              <Link href="/wallet?topup=1" target="_blank" onClick={() => setOpen(false)}>
                {t("topUpNow")}
              </Link>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
