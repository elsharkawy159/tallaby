"use client";

import { useTranslations } from "next-intl";
import { LayoutPanelLeft } from "lucide-react";

import { CHECKOUT_BUTTON_MAX, CHECKOUT_LAYOUTS, CHECKOUT_NOTE_MAX, type CheckoutLayout, type StoreCheckoutPage } from "@workspace/lib/stores/checkout-page";
import { ChoiceCheck, Field, SectionCard, TextArea, TextInput } from "@/components/seller-ui";
import { cn } from "@/lib/utils";

/** The checkout page's layout on a computer, its order button and its note. */
export function CheckoutLookCard({
  value,
  disabled,
  onChange,
}: {
  value: StoreCheckoutPage;
  disabled: boolean;
  onChange: (change: Partial<StoreCheckoutPage>) => void;
}) {
  const t = useTranslations("storeCheckoutSettings.look");
  return (
    <SectionCard id="checkout-look" icon={LayoutPanelLeft} title={t("title")} description={t("description")}>
      <fieldset disabled={disabled} className="grid grid-cols-3 gap-2.5 max-[600px]:gap-2">
        <legend className="sr-only">{t("layout")}</legend>
        {CHECKOUT_LAYOUTS.map((layout) => (
          <label
            key={layout}
            className="relative flex cursor-pointer flex-col gap-2 rounded-2xl border-[1.5px] border-(--s-field) bg-(--s-surface) p-2.5 text-center text-xs font-semibold text-(--s-text) transition-[border-color] duration-150 hover:border-(--s-outline) has-checked:border-(--s-primary) has-focus-visible:outline-[3px] has-focus-visible:outline-offset-2 has-focus-visible:outline-(--s-focus) has-disabled:cursor-not-allowed has-disabled:opacity-60"
          >
            <input
              type="radio"
              name="checkout-layout"
              className="absolute size-px opacity-0"
              checked={value.layout === layout}
              onChange={() => onChange({ layout })}
            />
            <LayoutPicture layout={layout} />
            {t(`layouts.${layout}`)}
            <ChoiceCheck selected={value.layout === layout} />
          </label>
        ))}
      </fieldset>
      <p className="text-xs text-(--s-faint)">{t("phoneNote")}</p>

      <Field label={t("buttonText")} htmlFor="checkout-button-text" note={t("buttonTextHint")}>
        <TextInput
          id="checkout-button-text"
          value={value.buttonText}
          maxLength={CHECKOUT_BUTTON_MAX}
          disabled={disabled}
          placeholder={t("buttonTextDefault")}
          onChange={(e) => onChange({ buttonText: e.target.value })}
        />
      </Field>
      <Field label={t("note")} htmlFor="checkout-note" note={t("noteHint")}>
        <TextArea
          id="checkout-note"
          rows={2}
          value={value.note}
          maxLength={CHECKOUT_NOTE_MAX}
          disabled={disabled}
          placeholder={t("notePlaceholder")}
          onChange={(e) => onChange({ note: e.target.value })}
        />
      </Field>
    </SectionCard>
  );
}

/** The form as lines, the summary as a block. */
function LayoutPicture({ layout }: { layout: CheckoutLayout }) {
  const form = (
    <span className="flex flex-1 flex-col gap-1">
      {[0, 1, 2].map((line) => (
        <i key={line} className="h-2 rounded-[3px] border border-(--s-field) bg-(--s-surface)" />
      ))}
    </span>
  );
  const summary = <i className={cn("rounded-[4px] bg-(--s-primary)/25", layout === "oneColumn" ? "h-4" : "w-1/3")} />;
  return (
    <span aria-hidden className={cn("flex h-16 gap-1.5 rounded-lg bg-(--s-fill) p-2", layout === "oneColumn" && "flex-col px-[22%]")}>
      {layout === "summaryFirst" ? (
        <>
          {summary}
          {form}
        </>
      ) : (
        <>
          {form}
          {summary}
        </>
      )}
    </span>
  );
}
