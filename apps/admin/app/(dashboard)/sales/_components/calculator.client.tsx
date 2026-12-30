"use client";

import { useState } from "react";
import { MAX_SALES_COUNT, calculateMonth, payRulesSchema } from "@workspace/lib/sales";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { Switch } from "@workspace/ui/components/switch";
import { calculatorLines, egp, rulesOf, salaryError, toCount, toPiastres } from "../_lib/sales-form.lib";
import { COPY } from "../_lib/sales.copy";
import { useSalesForm } from "./form-context.client";

const isCount = (value: number | undefined): value is number => value !== undefined && Number.isInteger(value) && value >= 0 && value <= MAX_SALES_COUNT;

function CountInput({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} inputMode="numeric" autoComplete="off" value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

/** Any two numbers in, the month's bonus line by line out: the same calculation the server uses. */
export function Calculator() {
  const { form } = useSalesForm();
  const text = COPY.calculator;
  // Starts at the targets, and follows them until somebody types.
  const [typed, setTyped] = useState<{ registered?: string; paying?: string }>({});
  const [part, setPart] = useState(false);
  const [days, setDays] = useState("15");
  const [of, setOf] = useState("30");
  const registered = typed.registered ?? (form.registeredOn ? form.registeredTarget : "0");
  const paying = typed.paying ?? (form.payingOn ? form.payingTarget : "0");

  const rules = payRulesSchema.safeParse(rulesOf(form));
  const counts = { registered: toCount(registered), paying: toCount(paying) };
  const share = part ? { days: toCount(days), of: toCount(of) } : { days: 1, of: 1 };
  const problem = !rules.success
    ? text.fixPlan
    : !isCount(counts.registered) || !isCount(counts.paying)
      ? text.fixCounts
      : !isCount(share.days) || !isCount(share.of) || share.of < 1 || share.of > 31 || share.days > share.of
        ? text.fixDays
        : null;
  const result =
    rules.success && problem === null
      ? calculateMonth(rules.data, { registered: counts.registered!, paying: counts.paying! }, { days: share.days!, of: share.of! })
      : null;
  const salary = form.pay && salaryError(form.pay.salary, null) === null ? toPiastres(form.pay.salary) : undefined;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <CountInput id="calculator-registered" label={text.registered} value={registered} onChange={(value) => setTyped((now) => ({ ...now, registered: value }))} />
        <CountInput id="calculator-paying" label={text.paying} value={paying} onChange={(value) => setTyped((now) => ({ ...now, paying: value }))} />
      </div>
      <div className="flex items-center gap-2.5">
        <Switch id="calculator-part" size="sm" checked={part} onCheckedChange={setPart} />
        <Label htmlFor="calculator-part">{text.partMonth}</Label>
      </div>
      {part && (
        <div className="grid grid-cols-2 gap-4">
          <CountInput id="calculator-days" label={text.days} value={days} onChange={setDays} />
          <CountInput id="calculator-of" label={text.daysOf} value={of} onChange={setOf} />
        </div>
      )}
      <div aria-live="polite" className="rounded-xl bg-muted/60 p-4 text-sm">
        {!result ? (
          <p className="text-muted-foreground">{problem}</p>
        ) : (
          <dl className="space-y-2.5">
            {calculatorLines(result).map((line) => (
              <div key={line.key} className="flex items-start justify-between gap-4">
                <dt className="min-w-0">
                  {line.label}
                  {(line.progress || line.note) && (
                    <span className="block text-xs text-muted-foreground">{[line.progress, line.note].filter(Boolean).join(" · ")}</span>
                  )}
                </dt>
                <dd className="shrink-0 tabular-nums">{egp(line.amount)}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4 border-t pt-2.5 font-bold">
              <dt>{text.incentive}</dt>
              <dd className="tabular-nums">{egp(result.incentive)}</dd>
            </div>
            {salary !== undefined && (
              <>
                <div className="flex justify-between gap-4">
                  <dt>
                    {text.salary}
                    {part && <span className="block text-xs text-muted-foreground">{text.salaryNote}</span>}
                  </dt>
                  <dd className="tabular-nums">{egp(salary)}</dd>
                </div>
                <div className="flex justify-between gap-4 border-t pt-2.5 font-bold">
                  <dt>{text.total}</dt>
                  <dd className="tabular-nums">{egp(salary + result.incentive)}</dd>
                </div>
              </>
            )}
          </dl>
        )}
      </div>
    </div>
  );
}
