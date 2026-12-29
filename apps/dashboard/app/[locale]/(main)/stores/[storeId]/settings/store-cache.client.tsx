"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { ConfirmActionDialog } from "@/components/layout/confirm-action-dialog.client";
import { SectionCard, SellerButton } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import { clearStoreCacheAction } from "./store-cache.server";

export function ClearStoreCacheCard({ storeId }: { storeId: string }) {
  const t = useTranslations("storeSettings.cache");
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const clear = () =>
    startTransition(async () => {
      const result = await clearStoreCacheAction(storeId);
      if (result.success) toast.success(t("done"));
      else if (result.error === "wait") toast.error(t("wait", { minutes: result.minutes }));
      else toast.error(t("failed"));
      setOpen(false);
    });

  return (
    <SectionCard
      id="cache"
      icon={RefreshCw}
      title={t("title")}
      description={t("description")}
      action={
        <SellerButton type="button" variant="outline" disabled={isPending} onClick={() => setOpen(true)}>
          {t("button")}
        </SellerButton>
      }
    >
      <ConfirmActionDialog
        open={open}
        onOpenChange={setOpen}
        title={t("confirmTitle")}
        description={t("confirmDescription")}
        confirmLabel={t("button")}
        pending={isPending}
        onConfirm={clear}
      >
        <div className="rounded-(--s-r-row) bg-(--s-surface-2) p-3.5 text-start text-[13px] leading-[1.7] text-(--s-muted)">
          <b className="block text-(--s-text)">{t("slowTitle")}</b>
          {t("slow")}
        </div>
      </ConfirmActionDialog>
    </SectionCard>
  );
}
