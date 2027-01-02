"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ShoppingBag, ShoppingCart } from "lucide-react";
import { TabsContent } from "@workspace/ui/components/tabs";

import { fieldMode } from "@workspace/lib/stores/checkout-form";
import type { GovernorateNeed } from "@workspace/lib/stores/fulfillment-options";
import type { StoreMinOrder } from "@workspace/lib/stores/min-order";
import { Note, Rows, SaveBar, SectionCard } from "@/components/seller-ui";
import { SectionTabs } from "@/components/seller-ui/section-tabs.client";
import { useTransition } from "@/hooks/use-transition";
import type { MoneyUnit } from "@/lib/i18n/format";
import { CheckoutFieldsCard } from "./checkout-fields.client";
import { CheckoutFulfillmentCard } from "./checkout-fulfillment.client";
import { CheckoutLookCard } from "./checkout-look.client";
import { CheckoutPreview } from "./checkout-preview.client";
import type { StoreCheckoutSettings } from "./checkout-settings.dto";
import { saveStoreCheckoutSettings } from "./checkout-settings.server";
import { StoreMinOrderCard, useStoreMinOrder } from "./min-order.client";
import { SwitchRow } from "./switch-row";
import { ThankYouCard } from "./thank-you-settings.client";

/**
 * Store settings › Checkout (ROADMAP.md F-25, F-13b, F-194). One draft of all
 * the settings, one save bar, and a preview that follows the unsaved edits.
 */
export function StoreCheckoutSettingsForm({
  storeId,
  siteUrl,
  money,
  initialMinOrder,
  initial,
  governorateNeed,
  hasWhatsapp,
  readOnly,
}: {
  storeId: string;
  siteUrl: string;
  money: MoneyUnit;
  initialMinOrder: StoreMinOrder;
  initial: StoreCheckoutSettings;
  /** Why the governorate can't be hidden now, or null when it can. */
  governorateNeed: GovernorateNeed | null;
  hasWhatsapp: boolean;
  readOnly: boolean;
}) {
  const t = useTranslations("storeCheckoutSettings");
  // The two pages the customer goes through: the settings and the preview show one at a time.
  const [page, setPage] = useState<"checkout" | "thankYou">("checkout");
  const minOrder = useStoreMinOrder(storeId, money, initialMinOrder);
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [isPending, startTransition] = useTransition();
  const disabled = readOnly || isPending;
  const settingsDirty = JSON.stringify(draft) !== JSON.stringify(saved);

  const set = <K extends keyof StoreCheckoutSettings>(key: K, value: StoreCheckoutSettings[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const setCheckoutPage = (change: Partial<StoreCheckoutSettings["checkoutPage"]>) =>
    setDraft((current) => ({ ...current, checkoutPage: { ...current.checkoutPage, ...change } }));

  const save = () =>
    startTransition(async () => {
      const minError = await minOrder.save();
      if (minError) {
        toast.error(minError);
        return;
      }
      if (settingsDirty) {
        const result = await saveStoreCheckoutSettings(storeId, draft);
        if (!result.success) {
          toast.error(t(`errors.${result.error}`));
          return;
        }
        setSaved(result.settings);
        setDraft(result.settings);
      }
      toast.success(t("saved"));
    });

  const discard = () => {
    minOrder.reset();
    setDraft(saved);
  };

  const emailRequired = fieldMode(draft.checkoutForm, "email") === "required";
  const setEmailRequired = (required: boolean) =>
    set("checkoutForm", {
      ...draft.checkoutForm,
      items: draft.checkoutForm.items.map((item) => (item.key === "email" ? { ...item, mode: required ? "required" : "optional" } : item)),
    });

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-4 max-[1180px]:grid-cols-1">
      <div className="flex min-w-0 flex-col gap-4">
        {readOnly && <Note tone="amber">{t("readOnly")}</Note>}

        <SectionTabs
          label={t("pagesLabel")}
          value={page}
          onValueChange={setPage}
          tabs={[
            { value: "checkout", label: t("preview.checkout") },
            { value: "thankYou", label: t("thankYouTab") },
          ]}
        >
          <TabsContent value="checkout" className="flex flex-col gap-4">
        <StoreMinOrderCard money={money} state={minOrder} disabled={disabled} />

        <SectionCard icon={ShoppingCart} title={t("rulesTitle")} description={t("rulesDescription")}>
          <Rows>
            <SwitchRow
              title={t("buyNow")}
              description={t("buyNowHint")}
              checked={draft.checkoutPage.buyNow}
              disabled={disabled}
              onChange={(buyNow) => setCheckoutPage({ buyNow })}
            />
            <SwitchRow
              title={t("autoOpenCart")}
              description={t("autoOpenCartHint")}
              checked={draft.autoOpenCart}
              disabled={disabled}
              onChange={(on) => set("autoOpenCart", on)}
            />
            <SwitchRow
              title={t("emailRequired")}
              description={t("emailRequiredHint")}
              checked={emailRequired}
              disabled={disabled}
              onChange={setEmailRequired}
            />
          </Rows>
        </SectionCard>

        <CheckoutFulfillmentCard storeId={storeId} value={draft.fulfillment} disabled={disabled} onChange={(next) => set("fulfillment", next)} />

        <CheckoutFieldsCard
          form={draft.checkoutForm}
          allPhoneCodes={draft.checkoutPage.allPhoneCodes}
          governorateNeed={governorateNeed}
          disabled={disabled}
          onChange={(next) => set("checkoutForm", next)}
          onAllPhoneCodesChange={(allPhoneCodes) => setCheckoutPage({ allPhoneCodes })}
        />

        <CheckoutLookCard value={draft.checkoutPage} disabled={disabled} onChange={setCheckoutPage} />
          </TabsContent>
          <TabsContent value="thankYou" className="flex flex-col gap-4">
            <ThankYouCard value={draft.thankYou} siteUrl={siteUrl} hasWhatsapp={hasWhatsapp} disabled={disabled} onChange={(next) => set("thankYou", next)} />
          </TabsContent>
        </SectionTabs>
      </div>

      <SectionCard icon={ShoppingBag} title={t("previewTitle")} className="sticky top-4 max-[1180px]:static">
        <CheckoutPreview page={page} settings={draft} canHideGovernorate={governorateNeed === null} hasWhatsapp={hasWhatsapp} />
      </SectionCard>

      {!readOnly && <SaveBar dirty={minOrder.dirty || settingsDirty} saving={isPending} onSave={save} onDiscard={discard} />}
    </div>
  );
}
