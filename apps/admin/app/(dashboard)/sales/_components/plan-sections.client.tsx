"use client";

import type { ReactNode } from "react";
import { FieldError } from "@workspace/ui/components/field";
import { KPI_KEYS, calculateMonth, payRulesSchema, type KpiKey } from "@workspace/lib/sales";
import { Panel, PanelBody, PanelHeader, percent } from "@/components/admin-ui";
import { cn } from "@workspace/ui/lib/utils";
import { egp, rulesOf, toCount, weightTotal, type SalesForm } from "../_lib/sales-form.lib";
import { COPY, KPI_LABELS } from "../_lib/sales.copy";
import { Calculator } from "./calculator.client";
import { ChoiceInput, SwitchInput, TextInput, errorId, useSalesForm } from "./form-context.client";

export function FormSection({ title, hint, children }: { title: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <Panel>
      <PanelHeader title={title} description={hint} />
      <PanelBody className="gap-5">{children}</PanelBody>
    </Panel>
  );
}

export const TwoColumns = ({ children }: { children: ReactNode }) => <div className="grid gap-5 sm:grid-cols-2">{children}</div>;

/** The most each target can pay, once the plan is complete. */
function maxBonuses(form: SalesForm): Partial<Record<KpiKey, number>> {
  const parsed = payRulesSchema.safeParse(rulesOf(form));
  if (!parsed.success) return {};
  return Object.fromEntries(calculateMonth(parsed.data, { registered: 0, paying: 0 }).kpis.map((kpi) => [kpi.key, kpi.max]));
}

function Conversion() {
  const { form } = useSalesForm();
  const [registered, paying] = [toCount(form.registeredTarget), toCount(form.payingTarget)];
  const known = form.registeredOn && form.payingOn && registered && paying !== undefined && Number.isFinite(registered) && Number.isFinite(paying);
  return (
    <p className="text-[13px] text-muted-foreground">
      {COPY.plan.conversion}:{" "}
      <b className="text-foreground">{known ? COPY.plan.conversionValue(percent((paying! / registered!) * 100)) : COPY.plan.noConversion}</b>
    </p>
  );
}

/** Targets, bonus split, extra bonus and the preview: what a plan is, for a person and for a template. */
export function PlanSections() {
  const { form, errors } = useSalesForm();
  const on = KPI_KEYS.filter((key) => form[`${key}On`]);
  const bonuses = maxBonuses(form);
  const total = weightTotal(form);
  const text = COPY.person.sections;
  return (
    <>
      <FormSection title={text.targets}>
        <TwoColumns>
          {KPI_KEYS.map((key) => (
            <SwitchInput key={key} field={`${key}On`}>
              {form[`${key}On`] && <TextInput field={`${key}Target`} inputMode="numeric" />}
            </SwitchInput>
          ))}
        </TwoColumns>
        <Conversion />
      </FormSection>

      <FormSection title={text.kpis}>
        <TextInput field="maxBonus" inputMode="decimal" />
        {on.length > 0 && (
          <TwoColumns>
            {on.map((key) => (
              <div key={key} className="space-y-4">
                <TextInput
                  field={`${key}Weight`}
                  inputMode="numeric"
                  also={errors.weights ? errorId("weights") : "sales-weight-total"}
                  hint={bonuses[key] === undefined ? undefined : COPY.plan.bonusOf(egp(bonuses[key]))}
                />
                <SwitchInput field={`${key}UnlockOn`}>{form[`${key}UnlockOn`] && <TextInput field={`${key}UnlockMin`} inputMode="numeric" />}</SwitchInput>
              </div>
            ))}
          </TwoColumns>
        )}
        <div>
          <p id="sales-weight-total" aria-live="polite" className={cn("text-sm font-medium", total === 100 ? "text-success" : "text-destructive-foreground")}>
            {total === 100 ? COPY.plan.weightOk : total === null ? COPY.plan.weightTotalUnknown : COPY.plan.weightTotal(total)}
          </p>
          <FieldError id={errorId("weights")}>{errors.weights}</FieldError>
        </div>
      </FormSection>

      <FormSection title={text.extra}>
        <SwitchInput field="extraOn" hint={COPY.plan.extraHint}>
          {form.extraOn && (
            <TwoColumns>
              <ChoiceInput field="extraKey" options={KPI_KEYS.map((key) => ({ value: key, label: KPI_LABELS[key] }))} />
              <TextInput field="extraGroupSize" inputMode="numeric" />
              <TextInput field="extraAmount" inputMode="decimal" />
              <TextInput field="extraCap" inputMode="decimal" />
            </TwoColumns>
          )}
        </SwitchInput>
        <SwitchInput field="prorate" hint={COPY.plan.prorateHint} />
      </FormSection>

      <FormSection title={text.preview} hint={COPY.calculator.hint}>
        <Calculator />
      </FormSection>
    </>
  );
}
