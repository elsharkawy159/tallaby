"use client";

import { useRef, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { RotateCcw } from "lucide-react";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";

import { Field, SaveBar, SectionCard, Segmented, SellerButton, TextArea } from "@/components/seller-ui";
import {
  ORDER_CONFIRM_DEFAULTS,
  ORDER_CONFIRM_PLACEHOLDERS,
  ORDER_CONFIRM_TEMPLATE_MAX,
  isOrderConfirmDefault,
  renderOrderConfirmMessage,
  type OrderConfirmLocale,
} from "../../../../orders/order-confirm.lib";
import { saveOrderConfirmTemplate } from "./protection.server";

/**
 * The store's WhatsApp "please confirm your order" message (ROADMAP.md F-02g).
 * /orders opens wa.me with it filled in for each new order; the seller then
 * presses "Confirm order". Empty = the default in the store's language.
 */
export function OrderConfirmTemplateSettings({
  storeId,
  storeName,
  storeLocale,
  initialLocale,
  initial,
  readOnly,
}: {
  storeId: string;
  storeName: string;
  /** The store's language: what the message uses until the seller picks one. */
  storeLocale: OrderConfirmLocale;
  /** The language the seller picked and saved, if any. */
  initialLocale: OrderConfirmLocale | null;
  initial: string | null;
  readOnly: boolean;
}) {
  const t = useTranslations("orderProtection");
  const [saved, setSaved] = useState(initial);
  const [savedLocale, setSavedLocale] = useState(initialLocale ?? storeLocale);
  const [locale, setLocale] = useState(savedLocale);
  const [value, setValue] = useState(initial ?? ORDER_CONFIRM_DEFAULTS[initialLocale ?? storeLocale]);
  const [isPending, startTransition] = useTransition();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dirty = value.trim() !== (saved ?? ORDER_CONFIRM_DEFAULTS[savedLocale]) || locale !== savedLocale;

  // A ready-made message changes language with the choice; the seller's own words stay as they wrote them.
  const pickLocale = (next: OrderConfirmLocale) => {
    if (isOrderConfirmDefault(value)) setValue(ORDER_CONFIRM_DEFAULTS[next]);
    setLocale(next);
  };

  const preview = renderOrderConfirmMessage(value.trim() || null, {
    storeName,
    locale,
    order: {
      customerName: t("sample.name"),
      customerPhone: "01012345678",
      orderNumber: "1042",
      subtotal: "320",
      shippingCost: "35",
      discountAmount: "0",
      totalAmount: "355",
      lines: [{ productName: t("sample.product"), variantName: null, quantity: 1 }],
      address: { line: t("sample.line"), area: t("sample.area") },
    },
  });

  const save = (next: string, language: OrderConfirmLocale = locale) => {
    startTransition(async () => {
      // Saving the default text keeps the store on the default (it follows future wording).
      const result = await saveOrderConfirmTemplate(storeId, next.trim() === ORDER_CONFIRM_DEFAULTS[language] ? "" : next, language);
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      setSaved(result.data);
      setSavedLocale(language);
      setLocale(language);
      setValue(result.data ?? ORDER_CONFIRM_DEFAULTS[language]);
      toast.success(t("saved"));
    });
  };

  /** Puts a placeholder where the cursor is, or at the end. */
  const insert = (token: string) => {
    const box = textareaRef.current;
    const start = box?.selectionStart ?? value.length;
    const end = box?.selectionEnd ?? value.length;
    const next = `${value.slice(0, start)}${token}${value.slice(end)}`;
    if (next.length > ORDER_CONFIRM_TEMPLATE_MAX) return;
    setValue(next);
    requestAnimationFrame(() => {
      box?.focus();
      box?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  return (
    <SectionCard
      icon={WhatsAppIcon}
      tone="success"
      title={t("confirmTitle")}
      description={t("confirmDescription")}
      action={
        saved ? (
          <SellerButton variant="mini" size="xs" disabled={readOnly || isPending} onClick={() => save("", locale)}>
            <RotateCcw aria-hidden />
            <span className="max-[600px]:sr-only">{t("useDefault")}</span>
          </SellerButton>
        ) : undefined
      }
    >
      <Segmented
        label={t("language")}
        value={locale}
        onChange={pickLocale}
        options={[
          { value: "ar", label: t("languageAr") },
          { value: "en", label: t("languageEn") },
        ]}
      />
      <p className="-mt-1 text-xs text-(--s-subtle)">{t("languageHint")}</p>
      <div className="grid grid-cols-2 items-start gap-4 max-[860px]:grid-cols-1">
        <Field label={t("template")} htmlFor="confirm-template">
          <TextArea
            ref={textareaRef}
            id="confirm-template"
            dir="auto"
            rows={9}
            maxLength={ORDER_CONFIRM_TEMPLATE_MAX}
            value={value}
            disabled={readOnly}
            className="min-h-[220px]"
            onChange={(event) => setValue(event.target.value)}
          />
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-(--s-subtle)">
            <span>{t("placeholders")}</span>
            {ORDER_CONFIRM_PLACEHOLDERS.map((key) => (
              <button
                key={key}
                type="button"
                dir="ltr"
                disabled={readOnly}
                onClick={() => insert(`{${key}}`)}
                className="h-7 cursor-pointer rounded-full border border-dashed border-(--s-field-strong) bg-(--s-surface) px-2.5 font-montserrat text-[11.5px] font-semibold text-(--s-link) transition-colors duration-150 hover:border-solid hover:border-(--s-primary) hover:bg-(--s-hover) disabled:pointer-events-none disabled:opacity-50 max-[600px]:h-10"
              >
                {`{${key}}`}
              </button>
            ))}
          </div>
        </Field>
        {/* A picture of WhatsApp, so it keeps WhatsApp's own colours in both themes. */}
        <div className="flex flex-col gap-2">
          <span className="text-(length:--s-fs-md) font-bold text-(--s-text)">{t("preview")}</span>
          <div className="flex min-h-[220px] flex-col gap-2 rounded-(--s-r-row) bg-[#efeae2] p-3.5 dark:bg-[#0b141a]">
            <div className="flex items-center gap-2.5 rounded-xl bg-white px-2.5 py-2 dark:bg-[#202c33]">
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-(--tallaby-teal-700) font-montserrat text-sm font-extrabold text-white">
                {storeName.trim().charAt(0).toUpperCase()}
              </span>
              <b className="min-w-0 truncate text-[13px] font-bold text-[#1f2c2f] dark:text-[#e9edef]">
                <bdi>{storeName}</bdi>
              </b>
            </div>
            <div dir="auto" className="max-w-[92%] self-start rounded-xl rounded-ss-[3px] bg-[#d9fdd3] px-3 py-2.5 text-[13px] leading-[1.75] break-words whitespace-pre-wrap text-[#1f2c2f] dark:bg-[#005c4b] dark:text-[#e9edef]">
              {preview}
            </div>
          </div>
        </div>
      </div>
      {!readOnly && <SaveBar dirty={dirty} saving={isPending} onSave={() => save(value)} onDiscard={() => {
          setLocale(savedLocale);
          setValue(saved ?? ORDER_CONFIRM_DEFAULTS[savedLocale]);
        }} />}
    </SectionCard>
  );
}
