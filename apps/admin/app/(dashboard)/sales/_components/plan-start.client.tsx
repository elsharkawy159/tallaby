"use client";

import { Field, FieldLabel } from "@workspace/ui/components/field";
import { Label } from "@workspace/ui/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import { Switch } from "@workspace/ui/components/switch";
import { keepsRules, planAt } from "../_lib/person-plan.lib";
import type { PersonPage } from "../_lib/sales-pages.server";
import { monthChoices, monthName } from "../_lib/sales-form.lib";
import { COPY } from "../_lib/sales.copy";

const text = COPY.person;

/** From which month the plan of somebody who is already here counts, and what stays as it is. */
export function PlanStart({
  person,
  month,
  onMonth,
  asIs,
  onAsIs,
}: {
  person: PersonPage;
  month: string;
  onMonth: (month: string) => void;
  /** Whether the first plan starts earlier unchanged; null when that is no question. */
  asIs: boolean | null;
  onAsIs: (on: boolean) => void;
}) {
  const { plans, running, pay } = person;
  const later = plans.filter((plan) => plan.month > month).map((plan) => plan.month);
  const salary = planAt(person, month)?.salary ?? null;
  const keepsSalary = pay?.months.some((row) => row.month > month && row.salary !== salary);
  const choices = monthChoices(running, { withRunning: Boolean(pay) || plans.every((plan) => plan.month > running), until: plans[0]?.month });
  return (
    <>
      <Field className="gap-1.5">
        <FieldLabel htmlFor="sales-month">{text.startMonth}</FieldLabel>
        <Select value={month} onValueChange={onMonth}>
          <SelectTrigger id="sales-month" className="w-full sm:w-72" aria-describedby="sales-month-hint">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {choices.map((choice) => (
              <SelectItem key={choice.value} value={choice.value}>
                {choice.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div id="sales-month-hint" className="space-y-1 text-[13px] text-muted-foreground">
          {!pay && plans.some((plan) => plan.month <= running) && <p>{text.startRunning}</p>}
          {later.length > 0 && <p>{keepsRules(later)}</p>}
          {later.length > 0 && keepsSalary && <p>{text.keepsSalary}</p>}
        </div>
      </Field>
      {asIs !== null && (
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <Label htmlFor="sales-as-is">{text.startAsIs(monthName(month))}</Label>
            <p id="sales-as-is-hint" className="text-[13px] text-muted-foreground">
              {text.startAsIsHint}
            </p>
          </div>
          <Switch id="sales-as-is" checked={asIs} onCheckedChange={onAsIs} aria-describedby="sales-as-is-hint" />
        </div>
      )}
    </>
  );
}
