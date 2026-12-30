"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@workspace/ui/components/field";
import { Input } from "@workspace/ui/components/input";
import type { PayRules } from "@workspace/lib/sales";
import { Note, Panel, PanelBody, PanelHeader, Pill, date, dateTime } from "@/components/admin-ui";
import type { PersonPage } from "../_lib/sales-pages.server";
import { egp, monthList, monthName, refusalOf, salaryError, toPiastres } from "../_lib/sales-form.lib";
import { COPY, KPI_LABELS, MISSING } from "../_lib/sales.copy";
import { fillSalaryAction } from "../sales.server";
import { AskDialog } from "./ask-dialog.client";

const text = COPY.person;

/** Bonus rules in a few short lines. */
export function RulesText({ rules }: { rules: PayRules }) {
  return (
    <ul className="space-y-0.5">
      {rules.kpis.map((kpi) => (
        <li key={kpi.key}>
          {COPY.plan.summary(kpi.target, kpi.key)} · {kpi.weight} %{kpi.unlock ? `, ${COPY.plan.unlockHint(kpi.unlock.min, kpi.unlock.key)}` : ""}
        </li>
      ))}
      <li>
        {COPY.plan.bonusOf(egp(rules.maxBonus))}
        {rules.extra ? ` · ${KPI_LABELS[rules.extra.key]}: ${COPY.plan.extraText(rules.extra.groupSize, egp(rules.extra.amount))}` : ""}
      </li>
    </ul>
  );
}

/** Every plan with its month, newest first, and the salary for who may see it. */
export function PersonHistory({ page, onSaved, waiting }: { page: PersonPage; onSaved: (lines: string[]) => void; waiting: boolean }) {
  const [filling, setFilling] = useState<string | null>(null);
  const [salary, setSalary] = useState("");
  const [wrong, setWrong] = useState<string | null>(null);
  const { pay } = page;
  const now = page.plans.findLast((plan) => plan.month <= page.running)?.month;

  const fill = async () => {
    const problem = salary.trim() ? salaryError(salary, null) : MISSING.salary!;
    if (problem || !pay || !filling) {
      setWrong(problem);
      requestAnimationFrame(() => document.getElementById("fill-salary")?.focus());
      return "";
    }
    const answer = await fillSalaryAction({ memberId: page.person.id, payRevision: pay.revision, month: filling, salary: toPiastres(salary)!, reason: null }).catch(() => ({
      ok: false as const,
      error: "failed" as const,
    }));
    if (!answer.ok) return refusalOf(answer).error;
    toast.success(text.saved);
    onSaved([text.saved, text.savedSalary(monthList(answer.salaryMonths))]);
    return null;
  };

  return (
    <Panel>
      <PanelHeader title={text.history} description={page.plans.length ? text.historyHint : undefined} />
      <PanelBody className="gap-4">
        {page.plans.length === 0 && <p className="text-sm text-muted-foreground">{text.noPlanYet}</p>}
        {pay && page.plans.length > 0 && (
          <Note>{pay.last ? text.lastPay(pay.last.by ?? text.someone, dateTime(pay.last.at)) : text.lastPayNever}</Note>
        )}
        <ol className="divide-y">
          {page.plans.toReversed().map((plan) => {
            const row = pay?.months.find((one) => one.month === plan.month);
            return (
              <li key={plan.month} className="space-y-1.5 py-3 text-sm first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{monthName(plan.month)}</h3>
                  {plan.month === now && <Pill tone="success">{text.inForce}</Pill>}
                  <span className="text-xs text-muted-foreground">
                    <bdi>{plan.templateName ? text.fromTemplate(plan.templateName) : text.ownRules}</bdi>
                  </span>
                </div>
                <RulesText rules={plan.rules} />
                {pay && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>
                      {COPY.calculator.salary}: <b>{row?.salary == null ? COPY.notSet : egp(row.salary)}</b>
                    </span>
                    {(row?.salary ?? null) === null && !page.isOwn && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={waiting}
                        onClick={() => {
                          setSalary("");
                          setWrong(null);
                          setFilling(plan.month);
                        }}
                      >
                        {text.fillSalary}
                      </Button>
                    )}
                  </div>
                )}
                {row?.reason && (
                  <p dir="auto" className="text-start text-muted-foreground">
                    {row.reason}
                  </p>
                )}
                {row?.notes && (
                  <p dir="auto" className="text-start whitespace-pre-line text-muted-foreground">
                    {row.notes}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  <bdi>{text.historyBy(plan.savedBy ?? text.someone, dateTime(plan.savedAt))}</bdi>
                </p>
              </li>
            );
          })}
        </ol>
        {page.periods.length > 0 && (
          <div className="border-t pt-4 text-sm">
            <h3 className="font-semibold">{text.periods}</h3>
            <ul className="mt-1 text-muted-foreground">
              {page.periods.map((period) => (
                <li key={period.joinedOn}>
                  {date(period.joinedOn)} – {date(period.endedOn)}
                </li>
              ))}
            </ul>
          </div>
        )}
      </PanelBody>
      <AskDialog
        open={filling !== null}
        onClose={() => setFilling(null)}
        title={filling ? text.fillSalaryTitle(monthName(filling)) : ""}
        text={text.fillSalaryHint}
        confirmLabel={COPY.save}
        run={fill}
      >
        <Field className="gap-1.5" data-invalid={wrong ? true : undefined}>
          <FieldLabel htmlFor="fill-salary">{COPY.calculator.salary}</FieldLabel>
          <Input
            id="fill-salary"
            inputMode="decimal"
            autoComplete="off"
            value={salary}
            aria-invalid={wrong ? true : undefined}
            aria-describedby={wrong ? "fill-salary-error fill-salary-hint" : "fill-salary-hint"}
            onChange={(event) => {
              setSalary(event.target.value);
              setWrong(null);
            }}
          />
          <FieldDescription id="fill-salary-hint">EGP</FieldDescription>
          <FieldError id="fill-salary-error">{wrong}</FieldError>
        </Field>
      </AskDialog>
    </Panel>
  );
}
