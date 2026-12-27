"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { LoaderCircle } from "lucide-react";
import { shippingRulesSettingsSchema, type ShippingRulesSettings } from "@workspace/lib/shipping/rules-dto";
import { CurrencyInput } from "@/components/form/currency-input";
import { toAsciiDigits } from "@/components/form/form-ui";
import { Field, FieldRow, SellerButton, TextInput } from "@/components/seller-ui";
import { formatRuleNumber } from "./rule-sentence.lib";
import { saveShippingRulesSettings } from "./rules.server";
import type { RulesMoney } from "./rules.types";

const price = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
const priceText = (n: number | null) => (n === null ? "" : String(n));

/**
 * Lowest / highest delivery price and the default weight
 * (`stores.settings.shippingRules`, ROADMAP.md F-150e). Saved on its own
 * button, apart from the page's save bar.
 */
export function RulesSettingsForm({
  storeId,
  money,
  initial,
  readOnly,
  onSaved,
}: {
  storeId: string;
  money: RulesMoney;
  initial: ShippingRulesSettings;
  readOnly: boolean;
  onSaved: (next: ShippingRulesSettings) => void;
}) {
  const t = useTranslations("storeShippingRules.limits");
  const tErrors = useTranslations("storeShipping");
  const [saved, setSaved] = useState(initial);
  const [minPrice, setMinPrice] = useState(priceText(initial.minPrice));
  const [maxPrice, setMaxPrice] = useState(priceText(initial.maxPrice));
  const [weight, setWeight] = useState(formatRuleNumber(initial.defaultWeightGrams / 1000));
  const [isPending, startTransition] = useTransition();

  const kg = Number(weight.replace(",", "."));
  const next = {
    defaultWeightGrams: weight.trim() === "" ? NaN : Math.round(kg * 1000),
    minPrice: price(minPrice),
    maxPrice: price(maxPrice),
  };
  const parsed = shippingRulesSettingsSchema.safeParse(next);
  const weightBad = !Number.isInteger(next.defaultWeightGrams) || next.defaultWeightGrams < 1 || next.defaultWeightGrams > 1_000_000;
  const orderBad = next.minPrice !== null && next.maxPrice !== null && next.minPrice > next.maxPrice;
  const changed =
    next.defaultWeightGrams !== saved.defaultWeightGrams || next.minPrice !== saved.minPrice || next.maxPrice !== saved.maxPrice;

  const submit = () => {
    if (!parsed.success) return;
    startTransition(async () => {
      const result = await saveShippingRulesSettings(storeId, parsed.data);
      if (result.success) {
        setSaved(parsed.data);
        onSaved(parsed.data);
        toast.success(t("saved"));
      } else {
        toast.error(tErrors(`errors.${result.error}`));
      }
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <FieldRow>
        <Field label={t("minPrice")} htmlFor="rules-min-price">
          <CurrencyInput {...money} id="rules-min-price" disabled={readOnly} placeholder={t("noLimit")} value={minPrice} onChange={setMinPrice} />
        </Field>
        <Field label={t("maxPrice")} htmlFor="rules-max-price" error={orderBad ? t("orderError") : undefined}>
          <CurrencyInput
            {...money}
            id="rules-max-price"
            disabled={readOnly}
            placeholder={t("noLimit")}
            invalid={orderBad}
            value={maxPrice}
            onChange={setMaxPrice}
          />
        </Field>
      </FieldRow>
      <p className="text-pretty text-xs text-(--s-faint)">{t("limitsHelp")}</p>
      <Field
        label={t("defaultWeight")}
        htmlFor="rules-default-weight"
        note={t("defaultWeightHelp")}
        error={weightBad ? t("weightError") : undefined}
        className="max-w-60"
      >
        <TextInput
          id="rules-default-weight"
          inputMode="decimal"
          dir="ltr"
          disabled={readOnly}
          aria-invalid={weightBad || undefined}
          className="font-montserrat"
          value={weight}
          onChange={(e) => setWeight(toAsciiDigits(e.target.value).replace(/[^\d.]/g, ""))}
        />
      </Field>
      {!readOnly && (
        <div>
          <SellerButton variant="solid" size="sm" disabled={!changed || !parsed.success || isPending} onClick={submit}>
            {isPending && <LoaderCircle className="animate-spin" aria-hidden />}
            {t("save")}
          </SellerButton>
        </div>
      )}
    </div>
  );
}
