"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Sparkles } from "lucide-react";
import { TOP_UP_MIN_USD_CENTS } from "@workspace/lib/billing";
import { PLANS } from "@workspace/lib/plans";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
import { Link } from "@/i18n/navigation";
import { ACTIVATE_FOR_AI_EVENT } from "@/lib/billing/activate-for-ai.lib";
import { formatUsdShort } from "@/lib/billing/order-lock-copy.lib";

/**
 * "Activate your store": opens when a seller who never topped up has used their
 * AI credits (`askToActivateForAi`). The wallet opens in a new tab, so a
 * half-filled product form or an open editor isn't lost.
 */
export function ActivateForAiDialog() {
  const t = useTranslations("activateForAi");
  const locale = useLocale();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onAsk = (event: Event) => {
      event.preventDefault();
      setOpen(true);
    };
    window.addEventListener(ACTIVATE_FOR_AI_EVENT, onAsk);
    return () => window.removeEventListener(ACTIVATE_FOR_AI_EVENT, onAsk);
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="items-center text-center sm:text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
            <Sparkles className="size-6" aria-hidden />
          </span>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>
            {t("body", { count: PLANS.free.aiCreditsMonthly, min: formatUsdShort(TOP_UP_MIN_USD_CENTS, locale) })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:justify-center">
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            {t("later")}
          </Button>
          <Button asChild variant="accent">
            <Link href="/wallet?topup=1" target="_blank" onClick={() => setOpen(false)}>
              {t("topUp")}
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
