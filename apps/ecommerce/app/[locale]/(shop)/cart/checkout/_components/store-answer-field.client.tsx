"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import { Textarea } from "@workspace/ui/components/textarea";
import type { CheckoutAnswerError } from "@workspace/lib/orders/checkout-answers";
import { CHECKOUT_ANSWER_MAX, isCustomItem, type CheckoutFormItem } from "@workspace/lib/stores/checkout-form";

export type StoreCheckoutAnswers = Record<string, string | boolean>;

/** A field's name, with a star when the store requires it and "(optional)" when it doesn't. */
export function StoreFieldLabel({ htmlFor, text, required }: { htmlFor: string; text: string; required: boolean }) {
  const t = useTranslations("storeCheckoutForm");
  return (
    <Label htmlFor={htmlFor} className="inline leading-normal break-words">
      {text}
      {required ? <span className="text-red-500"> *</span> : <span className="font-normal text-gray-500"> ({t("optional")})</span>}
    </Label>
  );
}

/**
 * A field with the seller's own line under it (F-194 description). The line is
 * store data, shown as text only. Without one the field is returned as it is.
 */
export function withStoreFieldHint(item: CheckoutFormItem, field: ReactNode): ReactNode {
  if (!item.description || !field) return field;
  return (
    <div className="grid min-w-0 gap-1.5">
      {field}
      <p className="text-xs break-words text-gray-600">{item.description}</p>
    </div>
  );
}

/**
 * One of the store's extra checkout fields (ROADMAP.md F-25a, F-194): another
 * phone, or a field the seller added. The labels and choices are store data,
 * shown as text only; the server checks every answer again.
 */
export function StoreAnswerField({
  item,
  value,
  onChange,
  error,
}: {
  item: CheckoutFormItem;
  value: string | boolean | undefined;
  onChange: (value: string | boolean) => void;
  error: CheckoutAnswerError | null;
}) {
  const t = useTranslations("storeCheckoutForm");
  const id = `checkout-${item.key}`;
  const type = isCustomItem(item) ? item.type : "phone";
  const label = isCustomItem(item) ? item.label : t("secondPhone");
  const required = item.mode === "required";
  const text = typeof value === "string" ? value : "";
  const shared = { id, value: text, "aria-invalid": Boolean(error) || undefined, maxLength: CHECKOUT_ANSWER_MAX };
  const onText = (e: { target: { value: string } }) => onChange(e.target.value);

  return (
    <div className="grid min-w-0 gap-1.5">
      {type === "checkbox" ? (
        <div className="flex items-start gap-2.5">
          <Checkbox id={id} checked={value === true} aria-invalid={Boolean(error) || undefined} onCheckedChange={(checked) => onChange(checked === true)} />
          <StoreFieldLabel htmlFor={id} text={label} required={required} />
        </div>
      ) : (
        <>
          <div>
            <StoreFieldLabel htmlFor={id} text={label} required={required} />
          </div>
          {type === "textarea" ? (
            <Textarea {...shared} rows={3} className="w-full resize-none" onChange={onText} />
          ) : type === "select" && isCustomItem(item) ? (
            <Select value={text} onValueChange={onChange}>
              <SelectTrigger id={id} className="w-full" aria-invalid={Boolean(error) || undefined}>
                <SelectValue placeholder={t("choose")} />
              </SelectTrigger>
              <SelectContent>
                {item.options.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : type === "phone" ? (
            <Input {...shared} type="tel" inputMode="tel" autoComplete="off" dir="ltr" maxLength={20} placeholder="01XXXXXXXXX" className="text-start rtl:text-end" onChange={onText} />
          ) : (
            <Input {...shared} type={type === "date" ? "date" : "text"} inputMode={type === "number" ? "decimal" : undefined} onChange={onText} />
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-500">
          {t(`errors.${error}`)}
        </p>
      )}
    </div>
  );
}
