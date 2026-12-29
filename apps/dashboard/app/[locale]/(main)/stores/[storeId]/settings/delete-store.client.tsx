"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "@/i18n/navigation";
import { ConfirmActionDialog } from "@/components/layout/confirm-action-dialog.client";
import { Field, Note, SectionCard, SellerButton, TextInput } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import { DELETED_STORE_RESTORE_DAYS, sameStoreName } from "@workspace/lib/stores";
import { deleteStoreAction } from "../../stores.server";

/** Store settings › General › Danger zone (F-192). The owner's only: the page leaves it out for staff. */
export function DeleteStoreCard({ storeId, storeName, blocked }: { storeId: string; storeName: string; blocked: boolean }) {
  const t = useTranslations("storeSettings.danger");
  const tErrors = useTranslations("stores.errors");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [isPending, startTransition] = useTransition();
  const days = DELETED_STORE_RESTORE_DAYS;

  const change = (next: boolean) => {
    setOpen(next);
    if (!next) setTyped("");
  };

  const remove = () =>
    startTransition(async () => {
      const result = await deleteStoreAction(storeId, typed);
      if (!result.success) {
        toast.error(tErrors(result.error));
        return;
      }
      toast.success(t("done", { days }));
      router.push("/stores");
    });

  return (
    <SectionCard
      id="danger"
      icon={TriangleAlert}
      tone="danger"
      title={t("title")}
      description={t("description")}
      className="border-destructive/40"
    >
      <div className="flex items-center justify-between gap-4 max-[600px]:flex-col max-[600px]:items-stretch">
        <div className="min-w-0">
          <b className="block text-sm font-bold text-(--s-ink)">{t("deleteTitle")}</b>
          <p className="text-pretty text-[13px] leading-[1.7] text-(--s-muted)">{t("deleteDescription", { days })}</p>
        </div>
        <SellerButton
          type="button"
          variant="outline"
          disabled={blocked}
          className="shrink-0 border-destructive/50 text-destructive hover:border-destructive"
          onClick={() => setOpen(true)}
        >
          {t("deleteButton")}
        </SellerButton>
      </div>
      {blocked && <Note tone="amber">{t("mainStore")}</Note>}

      <ConfirmActionDialog
        open={open}
        onOpenChange={change}
        title={t("confirmTitle", { name: storeName })}
        description={t("confirmDescription", { days })}
        confirmLabel={t("deleteButton")}
        destructive
        pending={isPending}
        confirmDisabled={!sameStoreName(typed, storeName)}
        onConfirm={remove}
      >
        <Field label={t("typeName", { name: storeName })} htmlFor="delete-store-name">
          <TextInput
            id="delete-store-name"
            value={typed}
            disabled={isPending}
            autoComplete="off"
            onChange={(event) => setTyped(event.target.value)}
          />
        </Field>
      </ConfirmActionDialog>
    </SectionCard>
  );
}
