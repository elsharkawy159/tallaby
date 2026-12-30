"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { LoaderCircle } from "lucide-react";
import {
  AFFILIATE_COOKIE_DAYS_DEFAULT,
  AFFILIATE_COOKIE_DAYS_MAX,
  AFFILIATE_FIXED_MAX,
  AFFILIATE_NAME_MAX,
  AFFILIATE_PHONE_MAX,
  type AffiliateInput,
  type CommissionType,
} from "@workspace/lib/store-affiliates";
import { Field, FieldRow, InputGroup, Modal, NativeSelect, SellerButton, TextInput, Toggle } from "@/components/seller-ui";
import type { AffiliateView } from "./affiliates.dto";

/** Adds an affiliate or changes one. Mounted only while open, so it always starts from the saved values. */
export function AffiliateDialog({
  affiliate,
  unit,
  pending,
  onSubmit,
  onClose,
}: {
  /** Null: a new affiliate. */
  affiliate: AffiliateView | null;
  /** The store's currency, beside a fixed commission. */
  unit: string;
  pending: boolean;
  onSubmit: (input: AffiliateInput) => void;
  onClose: () => void;
}) {
  const t = useTranslations("affiliates");
  const tCommon = useTranslations("common");
  const id = useId();
  const [name, setName] = useState(affiliate?.name ?? "");
  const [email, setEmail] = useState(affiliate?.email ?? "");
  const [phone, setPhone] = useState(affiliate?.phone ?? "");
  const [type, setType] = useState<CommissionType>(affiliate?.commissionType ?? "percent");
  const [value, setValue] = useState(affiliate ? String(affiliate.commissionValue) : "10");
  const [cookieDays, setCookieDays] = useState(String(affiliate?.cookieDays ?? AFFILIATE_COOKIE_DAYS_DEFAULT));
  const [active, setActive] = useState(affiliate?.active ?? true);

  return (
    <Modal
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      title={affiliate ? t("edit") : t("add")}
      description={affiliate ? t("editNote") : undefined}
      width={560}
      footer={
        <>
          <SellerButton variant="outline" onClick={onClose} disabled={pending}>
            {tCommon("cancel")}
          </SellerButton>
          <SellerButton type="submit" form={`${id}-form`} disabled={pending}>
            {pending && <LoaderCircle className="animate-spin" aria-hidden />}
            {affiliate ? t("save") : t("add")}
          </SellerButton>
        </>
      }
    >
      <form
        id={`${id}-form`}
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit({ name, email, phone: phone || null, commissionType: type, commissionValue: Number(value), cookieDays: Number(cookieDays), active });
        }}
      >
        <Field label={t("name")} htmlFor={`${id}-name`}>
          <TextInput id={`${id}-name`} required autoFocus maxLength={AFFILIATE_NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} disabled={pending} />
        </Field>
        <FieldRow>
          <Field label={t("email")} htmlFor={`${id}-email`}>
            <TextInput id={`${id}-email`} type="email" dir="ltr" required maxLength={320} value={email} onChange={(e) => setEmail(e.target.value)} disabled={pending} />
          </Field>
          <Field label={t("phone")} hint={t("optional")} htmlFor={`${id}-phone`}>
            <TextInput id={`${id}-phone`} type="tel" dir="ltr" maxLength={AFFILIATE_PHONE_MAX} value={phone} onChange={(e) => setPhone(e.target.value)} disabled={pending} />
          </Field>
        </FieldRow>
        <FieldRow>
          <Field label={t("commissionType")} htmlFor={`${id}-type`}>
            <NativeSelect id={`${id}-type`} value={type} onChange={(e) => setType(e.target.value as CommissionType)} disabled={pending}>
              <option value="percent">{t("percent")}</option>
              <option value="fixed">{t("fixed")}</option>
            </NativeSelect>
          </Field>
          <Field label={t("commissionValue")} htmlFor={`${id}-value`}>
            <InputGroup
              id={`${id}-value`}
              type="number"
              inputMode="decimal"
              min="0.01"
              max={type === "percent" ? 100 : AFFILIATE_FIXED_MAX}
              step="0.01"
              required
              end={type === "percent" ? "%" : unit}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              disabled={pending}
            />
          </Field>
        </FieldRow>
        <p className="-mt-2 text-xs text-(--s-subtle)">{type === "percent" ? t("percentNote") : t("fixedNote")}</p>
        <Field label={t("cookieDays")} htmlFor={`${id}-days`}>
          <InputGroup
            id={`${id}-days`}
            type="number"
            inputMode="numeric"
            min="1"
            max={AFFILIATE_COOKIE_DAYS_MAX}
            step="1"
            required
            end={t("days")}
            aria-describedby={`${id}-days-note`}
            value={cookieDays}
            onChange={(e) => setCookieDays(e.target.value)}
            disabled={pending}
          />
          <p id={`${id}-days-note`} className="text-xs text-(--s-subtle)">
            {t("cookieNote")}
          </p>
        </Field>
        <Toggle checked={active} onCheckedChange={setActive} disabled={pending} label={t("activeNote")} />
      </form>
    </Modal>
  );
}
