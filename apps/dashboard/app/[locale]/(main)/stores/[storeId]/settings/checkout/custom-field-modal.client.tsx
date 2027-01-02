"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import {
  CHECKOUT_FIELD_DESCRIPTION_MAX,
  CHECKOUT_QUESTION_MAX,
  CUSTOM_FIELD_TYPES,
  CUSTOM_OPTIONS_MAX,
  CUSTOM_OPTION_MAX,
  type CustomFieldType,
  type CustomItem,
} from "@workspace/lib/stores/checkout-form";
import { CheckRow, Field, Modal, NativeSelect, SellerButton, TextArea, TextInput } from "@/components/seller-ui";

const readOptions = (text: string) =>
  [...new Set(text.split("\n").map((line) => line.trim().slice(0, CUSTOM_OPTION_MAX)).filter(Boolean))].slice(0, CUSTOM_OPTIONS_MAX);

/** Adds or edits one of the seller's own checkout fields. */
export function CustomFieldModal({ item, onClose, onSave }: { item: CustomItem; onClose: () => void; onSave: (item: CustomItem) => void }) {
  const t = useTranslations("storeCheckoutSettings");
  const [label, setLabel] = useState(item.label);
  const [type, setType] = useState<CustomFieldType>(item.type);
  const [description, setDescription] = useState(item.description ?? "");
  const [required, setRequired] = useState(item.mode === "required");
  const [optionsText, setOptionsText] = useState(item.options.join("\n"));
  const options = type === "select" ? readOptions(optionsText) : [];
  const ready = Boolean(label.trim()) && (type !== "select" || options.length > 0);

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={item.label ? t("customField.editTitle") : t("addField")}
      footer={
        <>
          <SellerButton disabled={!ready} onClick={() => onSave({ ...item, label: label.trim(), type, options, mode: required ? "required" : "optional", description: description.trim() || undefined })}>
            {t("fulfillment.done")}
          </SellerButton>
          <SellerButton variant="outline" onClick={onClose}>
            {t("fulfillment.cancel")}
          </SellerButton>
        </>
      }
    >
      <Field label={t("questionLabel")} htmlFor="custom-field-label" required>
        <TextInput
          id="custom-field-label"
          value={label}
          maxLength={CHECKOUT_QUESTION_MAX}
          placeholder={t("questionPlaceholder")}
          onChange={(e) => setLabel(e.target.value)}
        />
      </Field>
      <Field label={t("descriptionLabel")} htmlFor="custom-field-description" note={t("descriptionHint", { count: description.length, max: CHECKOUT_FIELD_DESCRIPTION_MAX })}>
        <TextInput
          id="custom-field-description"
          value={description}
          maxLength={CHECKOUT_FIELD_DESCRIPTION_MAX}
          placeholder={t("descriptionPlaceholder")}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <Field label={t("customField.type")} htmlFor="custom-field-type">
        <NativeSelect id="custom-field-type" value={type} onChange={(e) => setType(e.target.value as CustomFieldType)}>
          {CUSTOM_FIELD_TYPES.map((key) => (
            <option key={key} value={key}>
              {t(`types.${key}`)}
            </option>
          ))}
        </NativeSelect>
      </Field>
      {type === "select" && (
        <Field label={t("customField.options")} htmlFor="custom-field-options" note={t("customField.optionsHint", { max: CUSTOM_OPTIONS_MAX })} required>
          <TextArea id="custom-field-options" rows={4} value={optionsText} onChange={(e) => setOptionsText(e.target.value)} />
        </Field>
      )}
      <CheckRow label={t("customField.required")} checked={required} onChange={(e) => setRequired(e.target.checked)} />
    </Modal>
  );
}
