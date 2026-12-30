"use client";

import { useLocale, useTranslations } from "next-intl";
import { isChoice, isNumeric, OPERATORS_OF, OTHER_OPTION, say, type Comparison, type Operator, type Question } from "@workspace/lib/careers";
import { SelectInput, TextInput } from "@/components/ui";
import { CheckList, NumberInput } from "@/components/ui/inputs.client";

type Asked = Pick<Question, "type" | "options" | "allowOther">;

/** A comparison that can be made at once, for a question just picked. */
export function firstComparison(question: Asked): Comparison {
  const op = OPERATORS_OF[question.type][0]!;
  return { op, ...(question.type === "yes_no" || question.type === "checkbox" ? { value: true } : isChoice(question.type) ? { value: [] } : {}) };
}

/** "is one of … / is between … and …": used by filters, conditions and preferred answers. */
export function ComparisonInput({ question, value, onChange, label }: { question: Asked; value: Comparison; onChange: (value: Comparison) => void; label: string }) {
  const t = useTranslations("team.ops");
  const tAnswer = useTranslations("answer");
  const locale = useLocale();
  const { type } = question;
  const { op } = value;
  const changeOp = (next: Operator) => {
    const kind = (one: Operator) => (one === "answered" || one === "unanswered" ? "none" : one === "between" ? "two" : "one");
    onChange(kind(next) === kind(op) ? { ...value, op: next } : { ...firstComparison(question), op: next });
  };
  const needs = op !== "answered" && op !== "unanswered";
  const pair = Array.isArray(value.value) ? value.value : [];
  const setPair = (index: 0 | 1, item: unknown) => {
    const next = [pair[0], pair[1]];
    next[index] = item as never;
    onChange({ op, value: next as Comparison["value"] });
  };
  const one = (item: unknown, set: (item: unknown) => void, name: string) =>
    type === "date" ? (
      <TextInput type="date" aria-label={name} value={typeof item === "string" ? item : ""} onChange={(event) => set(event.target.value)} className="w-[160px]" />
    ) : (
      <NumberInput aria-label={name} value={typeof item === "number" ? item : null} onValue={(number) => set(number ?? undefined)} className="w-[120px]" />
    );
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <div className="min-w-[150px]">
        <SelectInput aria-label={`${label} · ${t("how")}`} value={op} onChange={(event) => changeOp(event.target.value as Operator)}>
          {OPERATORS_OF[type].map((option) => (
            <option key={option} value={option}>
              {t(option)}
            </option>
          ))}
        </SelectInput>
      </div>
      {needs &&
        (isChoice(type) ? (
          <CheckList label="" options={[...question.options.map((option) => ({ id: option.id, label: say(option.label, locale) || "—" })), ...(question.allowOther ? [{ id: OTHER_OPTION, label: tAnswer("other") }] : [])]} value={pair.map(String)} onChange={(ids) => onChange({ op, value: ids })} />
        ) : type === "yes_no" || type === "checkbox" ? (
          <div className="w-[110px]">
            <SelectInput aria-label={label} value={String(value.value)} onChange={(event) => onChange({ op, value: event.target.value === "true" })}>
              <option value="true">{tAnswer("yes")}</option>
              <option value="false">{tAnswer("no")}</option>
            </SelectInput>
          </div>
        ) : op === "between" ? (
          <>
            {one(pair[0], (item) => setPair(0, item), `${label} · ${t("from")}`)}
            <span className="text-[13px] text-(--s-subtle)">{t("and")}</span>
            {one(pair[1], (item) => setPair(1, item), `${label} · ${t("to")}`)}
          </>
        ) : type === "date" || isNumeric(type) ? (
          one(value.value, (item) => onChange({ op, value: item as Comparison["value"] }), label)
        ) : (
          <TextInput aria-label={label} dir="auto" maxLength={300} value={typeof value.value === "string" ? value.value : ""} onChange={(event) => onChange({ op, value: event.target.value })} className="w-[200px]" />
        ))}
    </div>
  );
}
