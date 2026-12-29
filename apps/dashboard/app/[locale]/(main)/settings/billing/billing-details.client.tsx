"use client";

import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Field, FieldRow, SectionCard, SellerButton, TextArea, TextInput } from "@/components/seller-ui";
import { useLocalizedResolver } from "@/lib/i18n/localized-resolver";
import { billingDetailsSchema, type BillingDetails } from "./billing.dto";
import { saveBillingDetailsAction } from "./billing.server";

/** Billing › Details: what the seller's invoices say about them. */
export function BillingDetailsForm({ initial, businessName }: { initial: BillingDetails; businessName: string | null }) {
  const t = useTranslations("billing.details");
  const form = useForm<BillingDetails>({
    resolver: useLocalizedResolver(zodResolver(billingDetailsSchema) as Resolver<BillingDetails>),
    defaultValues: initial,
  });
  const { errors, isDirty, isSubmitting } = form.formState;

  const save = form.handleSubmit(async (values) => {
    const result = await saveBillingDetailsAction(values);
    if (!result.success) {
      toast.error(t(`errors.${result.error}`));
      return;
    }
    form.reset(values);
    toast.success(t("saved"));
  });

  return (
    <SectionCard title={t("title")} description={t("description")}>
      <form onSubmit={save} className="flex flex-col gap-4" noValidate>
        <FieldRow>
          <Field label={t("companyName")} htmlFor="billing-company" error={errors.companyName?.message}>
            <TextInput
              id="billing-company"
              autoComplete="organization"
              maxLength={120}
              placeholder={businessName ?? undefined}
              aria-invalid={!!errors.companyName}
              {...form.register("companyName")}
            />
          </Field>
          <Field label={t("taxNumber")} htmlFor="billing-tax" error={errors.taxNumber?.message}>
            <TextInput id="billing-tax" dir="auto" maxLength={40} aria-invalid={!!errors.taxNumber} {...form.register("taxNumber")} />
          </Field>
        </FieldRow>
        <Field label={t("address")} htmlFor="billing-address" error={errors.address?.message}>
          <TextArea
            id="billing-address"
            rows={3}
            autoComplete="street-address"
            maxLength={300}
            aria-invalid={!!errors.address}
            {...form.register("address")}
          />
        </Field>
        <SellerButton type="submit" className="self-start" disabled={!isDirty || isSubmitting}>
          {t("save")}
        </SellerButton>
      </form>
    </SectionCard>
  );
}
