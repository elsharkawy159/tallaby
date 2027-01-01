"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { PartnerTerms } from "@workspace/lib/partners";
import { Field, FieldRow, Figure, SelectInput, TextInput } from "@/components/ui";
import { CALCULATOR_MAX, parseMerchantCount, projectedEarnings, type CalculatorPlan } from "@/lib/calculator.lib";
import { formatEgp } from "@/lib/i18n/format.lib";

/** What some merchants on a plan would bring. The prices come from the server, so the page and the plans can't differ. `terms` are the partner's own. */
export function Calculator({ plans, terms }: { plans: CalculatorPlan[]; terms: PartnerTerms }) {
  const t = useTranslations("overview.calculator");
  const locale = useLocale();
  const [typed, setTyped] = useState("10");
  const [planId, setPlanId] = useState(plans[0]!.id);
  const { monthly, total } = projectedEarnings(parseMerchantCount(typed), plans.find(({ id }) => id === planId)!.price, terms);
  return (
    <>
      <FieldRow>
        <Field label={t("merchants")} htmlFor="calculator-merchants">
          <TextInput id="calculator-merchants" inputMode="numeric" autoComplete="off" maxLength={6} value={typed} onChange={(event) => setTyped(event.target.value)} onBlur={() => setTyped(String(parseMerchantCount(typed)))} aria-describedby="calculator-note" />
        </Field>
        <Field label={t("plan")} htmlFor="calculator-plan">
          <SelectInput id="calculator-plan" value={planId} onChange={(event) => setPlanId(event.target.value as CalculatorPlan["id"])}>
            {plans.map(({ id, name, price }) => (
              <option key={id} value={id}>
                {t("planOption", { plan: name, price: formatEgp(price, locale) })}
              </option>
            ))}
          </SelectInput>
        </Field>
      </FieldRow>
      <dl aria-live="polite" className="m-0 grid grid-cols-2 gap-3 rounded-(--s-r-field) bg-(--s-tint) p-3.5 text-[13px] text-(--s-muted)">
        <div className="@container min-w-0">
          <dt>{t("monthly")}</dt>
          <Figure>{formatEgp(monthly, locale)}</Figure>
        </div>
        <div className="@container min-w-0">
          <dt>{t("total", { months: terms.months })}</dt>
          <Figure>{formatEgp(total, locale)}</Figure>
        </div>
      </dl>
      <p id="calculator-note" className="text-xs text-pretty text-(--s-subtle)">
        {t("note", { max: CALCULATOR_MAX })}
      </p>
    </>
  );
}
