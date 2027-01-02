"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { EyeOff, ListChecks, Lock, MessageSquareText, Pencil, Plus, Trash2 } from "lucide-react";

import {
  CHECKOUT_FIELD_CHOICES,
  CUSTOM_FIELDS_MAX,
  effectiveCheckoutForm,
  fieldMode,
  isCustomItem,
  type CheckoutFieldKey,
  type CheckoutFieldMode,
  type CheckoutFormItem,
  type CustomItem,
  type StoreCheckoutForm,
} from "@workspace/lib/stores/checkout-form";
import type { GovernorateNeed } from "@workspace/lib/stores/fulfillment-options";
import { SortableList } from "@/components/form/sortable-list.client";
import { CheckRow, IconButton, Note, Row, Rows, SectionCard, SellerButton } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { CustomFieldModal } from "./custom-field-modal.client";
import { FieldDescriptionModal } from "./field-description-modal.client";
import { newId } from "./new-id.lib";
import { SwitchRow } from "./switch-row";

/**
 * The checkout's fields in one list the seller sorts by Drag & Drop: hide or
 * require the ready-made ones, add their own. Name, phone and address stay,
 * because no order can go through without them.
 */
export function CheckoutFieldsCard({
  form,
  allPhoneCodes,
  governorateNeed,
  disabled,
  onChange,
  onAllPhoneCodesChange,
}: {
  form: StoreCheckoutForm;
  allPhoneCodes: boolean;
  governorateNeed: GovernorateNeed | null;
  disabled: boolean;
  onChange: (next: StoreCheckoutForm) => void;
  onAllPhoneCodesChange: (on: boolean) => void;
}) {
  const t = useTranslations("storeCheckoutSettings");
  const [editing, setEditing] = useState<CustomItem | null>(null);
  // The key of the ready-made field whose description is being edited.
  const [describing, setDescribing] = useState<string | null>(null);
  // What the checkout really shows: the governorate stays while something needs it.
  const { items } = effectiveCheckoutForm(form, { canHideGovernorate: governorateNeed === null });
  const shown = items.filter((item) => item.mode !== "hidden" || isCustomItem(item));
  const hidden = items.filter((item) => item.mode === "hidden" && !isCustomItem(item));
  const customCount = items.filter(isCustomItem).length;

  // Any edit puts every field in one list, as the seller sees it here.
  const setItems = (next: CheckoutFormItem[]) => onChange({ version: 2, items: next });
  const setMode = (key: string, mode: CheckoutFieldMode) =>
    setItems(
      form.items.map((item) => {
        if (item.key === key) return { ...item, mode };
        // An area is one of a governorate's, so it can't be asked alone.
        return key === "governorate" && mode === "hidden" && item.key === "area" ? { ...item, mode } : item;
      }),
    );
  /** The hidden fields keep their place after the field they follow. */
  const reorder = (next: CheckoutFormItem[]) => {
    const order = next.map((item) => item.key);
    const result: CheckoutFormItem[] = order.map((key) => form.items.find((item) => item.key === key)!);
    form.items.forEach((item, index) => {
      if (order.includes(item.key)) return;
      const before = form.items[index - 1]?.key;
      result.splice(result.findIndex((other) => other.key === before) + 1, 0, item);
    });
    setItems(result);
  };
  const setDescription = (key: string, description: string) =>
    setItems(form.items.map((item) => (item.key === key ? { ...item, description: description || undefined } : item)));
  const saveCustom = (item: CustomItem) => {
    const known = form.items.some((other) => other.key === item.key);
    setItems(known ? form.items.map((other) => (other.key === item.key ? item : other)) : [...form.items, item]);
    setEditing(null);
  };

  const label = (item: CheckoutFormItem) => (isCustomItem(item) ? item.label : t(`fields.${item.key as CheckoutFieldKey}`));
  const canHide = (item: CheckoutFormItem) =>
    !isCustomItem(item) && CHECKOUT_FIELD_CHOICES[item.key as CheckoutFieldKey].includes("hidden") && !(item.key === "governorate" && governorateNeed);
  const canBeOptional = (item: CheckoutFormItem) => isCustomItem(item) || CHECKOUT_FIELD_CHOICES[item.key as CheckoutFieldKey].includes("optional");

  return (
    <SectionCard id="checkout-form" icon={ListChecks} title={t("formTitle")} description={t("formDescription")}>
      <SortableList
        id="checkout-form-fields"
        className="gap-2"
        items={shown}
        getId={(item) => item.key}
        handleLabel={(item) => t("dragField", { field: label(item) })}
        disabled={disabled}
        onReorder={reorder}
        renderItem={(item, _index, { isDragging, handle }) => (
          <Row
            className={cn("rounded-2xl border border-(--s-line) bg-(--s-surface) py-2 ps-2", isDragging && "shadow-lg")}
            start={handle}
            end={
              <span className="flex shrink-0 items-center gap-1">
                {canBeOptional(item) && (
                  <CheckRow
                    className="items-center gap-1.5 pe-1 text-xs [&_input]:mt-0 [&_input]:size-4"
                    label={t("modes.required")}
                    aria-label={t("requireField", { field: label(item) })}
                    checked={item.mode === "required"}
                    disabled={disabled}
                    onChange={(e) => setMode(item.key, e.target.checked ? "required" : "optional")}
                  />
                )}
                {isCustomItem(item) ? (
                  <>
                    <IconButton disabled={disabled} aria-label={t("editField", { field: item.label })} onClick={() => setEditing(item)}>
                      <Pencil />
                    </IconButton>
                    <IconButton
                      disabled={disabled}
                      aria-label={t("removeField", { field: item.label })}
                      onClick={() => setItems(form.items.filter((other) => other.key !== item.key))}
                    >
                      <Trash2 />
                    </IconButton>
                  </>
                ) : (
                  <>
                    <IconButton disabled={disabled} aria-label={t("editDescription", { field: label(item) })} title={t("descriptionLabel")} onClick={() => setDescribing(item.key)}>
                      <MessageSquareText />
                    </IconButton>
                    {canHide(item) ? (
                      <IconButton disabled={disabled} aria-label={t("hideField", { field: label(item) })} title={t("hide")} onClick={() => setMode(item.key, "hidden")}>
                        <EyeOff />
                      </IconButton>
                    ) : (
                      <span className="grid size-9 place-items-center text-(--s-subtle)" title={t("alwaysShown")}>
                        <Lock className="size-4" aria-hidden />
                        <span className="sr-only">{t("alwaysShown")}</span>
                      </span>
                    )}
                  </>
                )}
              </span>
            }
          >
            <b className="block text-[13px] font-bold break-words text-(--s-text)">{label(item)}</b>
            {isCustomItem(item) && <small className="block text-xs text-(--s-subtle)">{t(`types.${item.type}`)}</small>}
            {item.description && <small className="block text-xs break-words text-(--s-subtle)">{item.description}</small>}
          </Row>
        )}
      />

      <div className="flex flex-wrap items-center gap-2">
        {hidden.map((item) => (
          <SellerButton
            key={item.key}
            variant="outline"
            size="sm"
            disabled={disabled || (item.key === "area" && fieldMode({ ...form, items }, "governorate") === "hidden")}
            onClick={() => setMode(item.key, CHECKOUT_FIELD_CHOICES[item.key as CheckoutFieldKey].includes("optional") ? "optional" : "required")}
          >
            <Plus aria-hidden />
            {label(item)}
          </SellerButton>
        ))}
        {customCount < CUSTOM_FIELDS_MAX && (
          <SellerButton
            variant="solid"
            size="sm"
            disabled={disabled}
            onClick={() => setEditing({ key: `custom_${newId()}`, mode: "optional", type: "text", label: "", options: [] })}
          >
            <Plus aria-hidden />
            {t("addField")}
          </SellerButton>
        )}
      </div>

      {governorateNeed && <Note>{t(`governorateNeeded.${governorateNeed}`)}</Note>}

      <Rows>
        <SwitchRow
          title={t("secondPhone")}
          checked={fieldMode(form, "secondPhone") !== "hidden"}
          disabled={disabled}
          onChange={(on) => setMode("secondPhone", on ? "optional" : "hidden")}
        />
        <SwitchRow title={t("allPhoneCodes")} description={t("allPhoneCodesHint")} checked={allPhoneCodes} disabled={disabled} onChange={onAllPhoneCodesChange} />
      </Rows>

      {describing && (
        <FieldDescriptionModal
          key={describing}
          fieldLabel={label(form.items.find((item) => item.key === describing)!)}
          value={form.items.find((item) => item.key === describing)?.description ?? ""}
          onClose={() => setDescribing(null)}
          onSave={(description) => {
            setDescription(describing, description);
            setDescribing(null);
          }}
        />
      )}
      {editing && <CustomFieldModal key={editing.key} item={editing} onClose={() => setEditing(null)} onSave={saveCustom} />}
    </SectionCard>
  );
}
