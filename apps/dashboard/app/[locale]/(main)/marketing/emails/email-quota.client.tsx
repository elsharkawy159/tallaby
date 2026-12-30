"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { EMAIL_PACK_EMAILS, EMAIL_PACK_PIASTRES } from "@workspace/lib/billing";
import type { EmailAllowance } from "@workspace/lib/email-campaigns/server";
import { ConfirmActionDialog } from "@/components/layout/confirm-action-dialog.client";
import { SellerButton, SellerCard } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import { useRouter } from "@/i18n/navigation";
import { formatNumber, formatPiastres } from "@/lib/i18n/format";
import { UsageMeter } from "../../settings/plan/usage-meter";
import { buyEmails } from "./email-campaigns.server";

/** This month's emails as a bar, the bought ones beside it, and buying more from the wallet (ROADMAP.md F-69, F-198). */
export function EmailQuotaCard({ allowance, canBuy }: { allowance: EmailAllowance; canBuy: boolean }) {
  const t = useTranslations("emailCampaigns.allowance");
  const tErrors = useTranslations("emailCampaigns.errors");
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const values = { emails: formatNumber(EMAIL_PACK_EMAILS, locale), price: formatPiastres(EMAIL_PACK_PIASTRES, locale) };
  const monthlyLeft = Math.max(0, allowance.remaining - allowance.purchased);

  const buy = () =>
    startTransition(async () => {
      const result = await buyEmails({ packs: 1 });
      if (!result.success) {
        toast.error(tErrors(result.error));
        return;
      }
      toast.success(t("bought", { emails: values.emails }));
      setOpen(false);
      router.refresh();
    });

  return (
    <SellerCard className="p-(--s-pad-card)">
      <UsageMeter
        title={t("title")}
        help={t("help")}
        total={formatNumber(allowance.remaining, locale)}
        left={monthlyLeft}
        allowance={allowance.monthly}
        label={t("monthly", { left: formatNumber(monthlyLeft, locale), monthly: formatNumber(allowance.monthly, locale) })}
      />
      {(allowance.purchased > 0 || canBuy) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-(--s-line-soft) pt-3">
          <p className="text-[13px] text-(--s-muted)">{t("extra", { count: formatNumber(allowance.purchased, locale) })}</p>
          {canBuy && (
            <SellerButton type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
              <Plus aria-hidden />
              {t("buy", values)}
            </SellerButton>
          )}
        </div>
      )}
      <ConfirmActionDialog
        open={open}
        onOpenChange={setOpen}
        title={t("buyTitle", values)}
        description={t("buyBody", values)}
        confirmLabel={t("buyConfirm", values)}
        pending={pending}
        onConfirm={buy}
      />
    </SellerCard>
  );
}
