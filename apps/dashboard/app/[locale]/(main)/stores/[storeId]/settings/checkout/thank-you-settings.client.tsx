"use client";

import { useTranslations } from "next-intl";
import { ExternalLink, PartyPopper } from "lucide-react";

import { THANK_YOU_MESSAGE_MAX, type StoreThankYou } from "@workspace/lib/stores/checkout-form";
import { Field, Rows, SectionCard, TextAction, TextArea } from "@/components/seller-ui";
import { SwitchRow } from "./switch-row";

/** What the customer sees right after ordering: a message, "Confirm on WhatsApp" and a few products. */
export function ThankYouCard({
  value,
  siteUrl,
  hasWhatsapp,
  disabled,
  onChange,
}: {
  value: StoreThankYou;
  siteUrl: string;
  hasWhatsapp: boolean;
  disabled: boolean;
  onChange: (next: StoreThankYou) => void;
}) {
  const t = useTranslations("storeCheckoutSettings");
  return (
    <SectionCard
      id="thank-you"
      icon={PartyPopper}
      title={t("thankYouTitle")}
      description={t("thankYouDescription")}
      action={
        <TextAction asChild className="max-[600px]:min-h-10">
          <a href={siteUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink aria-hidden />
            {t("viewStore")}
          </a>
        </TextAction>
      }
    >
      <Field label={t("messageLabel")} htmlFor="thank-you-message" note={t("messageHint", { count: value.message.length, max: THANK_YOU_MESSAGE_MAX })}>
        <TextArea
          id="thank-you-message"
          rows={3}
          maxLength={THANK_YOU_MESSAGE_MAX}
          value={value.message}
          disabled={disabled}
          placeholder={t("messagePlaceholder")}
          onChange={(e) => onChange({ ...value, message: e.target.value })}
        />
      </Field>
      <Rows>
        <SwitchRow
          title={t("whatsappLabel")}
          description={hasWhatsapp ? t("whatsappHint") : t("whatsappMissing")}
          checked={value.whatsappButton}
          disabled={disabled}
          onChange={(whatsappButton) => onChange({ ...value, whatsappButton })}
        />
        <SwitchRow
          title={t("productsLabel")}
          description={t("productsHint")}
          checked={value.suggestedProducts}
          disabled={disabled}
          onChange={(suggestedProducts) => onChange({ ...value, suggestedProducts })}
        />
      </Rows>
    </SectionCard>
  );
}
