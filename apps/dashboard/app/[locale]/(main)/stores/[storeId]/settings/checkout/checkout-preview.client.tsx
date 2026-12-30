"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";

import {
  checkoutFieldGroups,
  effectiveCheckoutForm,
  isCustomItem,
  type CheckoutFieldKey,
  type CheckoutFormItem,
} from "@workspace/lib/stores/checkout-form";
import { deliveryMethodsFor } from "@workspace/lib/stores/fulfillment-options";
import { Segmented } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import type { StoreCheckoutSettings } from "./checkout-settings.dto";

const PANEL = "rounded-(--s-r-row) border border-(--s-line) bg-(--s-tint) p-3.5";
const BUTTON = "flex min-h-9 w-full items-center justify-center rounded-lg px-2 text-center text-xs font-bold break-words";

/** Both pages as the customer gets them, from the unsaved edits. */
export function CheckoutPreview({ settings, canHideGovernorate, hasWhatsapp }: { settings: StoreCheckoutSettings; canHideGovernorate: boolean; hasWhatsapp: boolean }) {
  const t = useTranslations("storeCheckoutSettings");
  const [page, setPage] = useState<"checkout" | "thankYou">("checkout");
  return (
    <>
      <Segmented
        label={t("previewTitle")}
        className="w-full"
        value={page}
        onChange={setPage}
        options={[
          { value: "checkout", label: t("preview.checkout") },
          { value: "thankYou", label: t("thankYouTitle") },
        ]}
      />
      {page === "checkout" ? <CheckoutPage settings={settings} canHideGovernorate={canHideGovernorate} /> : <ThankYouPage value={settings.thankYou} hasWhatsapp={hasWhatsapp} />}
    </>
  );
}

function CheckoutPage({ settings, canHideGovernorate }: { settings: StoreCheckoutSettings; canHideGovernorate: boolean }) {
  const t = useTranslations("storeCheckoutSettings");
  const { layout, buttonText, note } = settings.checkoutPage;
  const { main, afterPayment } = checkoutFieldGroups(effectiveCheckoutForm(settings.checkoutForm, { canHideGovernorate }));
  const methods = deliveryMethodsFor(settings.fulfillment);
  const fields = (items: CheckoutFormItem[]) =>
    items.map((item) => (
      <div key={item.key} className="flex flex-col gap-1">
        <p className="text-[11px] font-semibold break-words text-(--s-text)">
          {isCustomItem(item) ? item.label : t(`fields.${item.key as CheckoutFieldKey}`)}
          {item.mode === "required" && <span className="text-destructive"> *</span>}
        </p>
        <span className={cn("block rounded-md border border-(--s-field) bg-(--s-surface)", item.key === "notes" || (isCustomItem(item) && item.type === "textarea") ? "h-10" : "h-6")} />
      </div>
    ));

  const summary = (
    <div className="flex h-fit flex-col gap-1.5 rounded-lg bg-(--s-surface) p-2">
      <b className="text-[11px] font-bold text-(--s-text)">{t("preview.summary")}</b>
      {[0, 1].map((line) => (
        <i key={line} aria-hidden className="h-2 rounded bg-(--s-fill)" />
      ))}
    </div>
  );
  return (
    <div className={cn(PANEL, "grid gap-3", layout === "formFirst" && "grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]", layout === "summaryFirst" && "grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]")}>
      {layout === "summaryFirst" && summary}
      <div className="flex min-w-0 flex-col gap-2.5">
        {methods.length > 1 && (
          <div className="grid grid-cols-2 gap-1.5">
            {methods.map((method, index) => (
              <span key={method} className={cn("rounded-md border p-1.5 text-center text-[11px] font-semibold", index === 0 ? "border-(--s-primary) text-(--s-primary)" : "border-(--s-field) text-(--s-muted)")}>
                {t(`preview.${method}`)}
              </span>
            ))}
          </div>
        )}
        {fields(main)}
        <span className="rounded-md bg-(--s-fill) p-2 text-[11px] font-semibold text-(--s-muted)">{t("preview.payment")}</span>
        {fields(afterPayment)}
        {layout === "oneColumn" && summary}
        {note.trim() && <p className="text-[11px] break-words whitespace-pre-wrap text-(--s-muted)">{note}</p>}
        <span className={cn(BUTTON, "bg-(--s-primary) text-(--s-solid-fg)")}>{buttonText.trim() || t("look.buttonTextDefault")}</span>
      </div>
      {layout === "formFirst" && summary}
    </div>
  );
}

function ThankYouPage({ value, hasWhatsapp }: { value: StoreCheckoutSettings["thankYou"]; hasWhatsapp: boolean }) {
  const t = useTranslations("storeCheckoutSettings");
  return (
    <div className={cn(PANEL, "flex flex-col items-center gap-2 text-center")}>
      <span className="grid size-[46px] place-items-center rounded-full bg-success-soft text-success">
        <Check className="size-[22px]" aria-hidden />
      </span>
      <b className="text-sm font-bold text-(--s-ink)">{t("preview.thanks")}</b>
      {value.message.trim() && <p className="max-w-full text-[12.5px] break-words whitespace-pre-wrap text-(--s-muted)">{value.message}</p>}
      {value.whatsappButton && hasWhatsapp && (
        <span className={cn(BUTTON, "gap-1.5 bg-(--s-whatsapp) text-white")}>
          <WhatsAppIcon fill="currentColor" className="size-[15px]" aria-hidden />
          {t("preview.whatsapp")}
        </span>
      )}
      {value.suggestedProducts && (
        <span aria-hidden className="grid w-full grid-cols-4 gap-1.5">
          {[0, 1, 2, 3].map((n) => (
            <i key={n} className="aspect-square rounded-lg bg-(--s-fill)" />
          ))}
        </span>
      )}
    </div>
  );
}
