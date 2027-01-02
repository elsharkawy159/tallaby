"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { CHECKOUT_FIELD_DESCRIPTION_MAX } from "@workspace/lib/stores/checkout-form";
import { Field, Modal, SellerButton, TextInput } from "@/components/seller-ui";

/** The line under one of the ready-made fields (a hint for the customer); empty removes it. */
export function FieldDescriptionModal({
  fieldLabel,
  value,
  onClose,
  onSave,
}: {
  fieldLabel: string;
  value: string;
  onClose: () => void;
  onSave: (description: string) => void;
}) {
  const t = useTranslations("storeCheckoutSettings");
  const [text, setText] = useState(value);
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("descriptionTitle", { field: fieldLabel })}
      footer={
        <>
          <SellerButton onClick={() => onSave(text.trim())}>{t("fulfillment.done")}</SellerButton>
          <SellerButton variant="outline" onClick={onClose}>
            {t("fulfillment.cancel")}
          </SellerButton>
        </>
      }
    >
      <Field label={t("descriptionLabel")} htmlFor="field-description" note={t("descriptionHint", { count: text.length, max: CHECKOUT_FIELD_DESCRIPTION_MAX })}>
        <TextInput
          id="field-description"
          value={text}
          maxLength={CHECKOUT_FIELD_DESCRIPTION_MAX}
          placeholder={t("descriptionPlaceholder")}
          onChange={(e) => setText(e.target.value)}
        />
      </Field>
    </Modal>
  );
}
