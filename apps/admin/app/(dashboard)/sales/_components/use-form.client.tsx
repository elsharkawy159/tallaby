"use client";

import { useEffect, useMemo, useState } from "react";
import {
  changedFields,
  chooseTemplate,
  refusalOf,
  resetField,
  type FillMode,
  type FillState,
  type FormErrors,
  type FormField,
  type PayForm,
  type SalesForm,
  type TemplateValues,
} from "../_lib/sales-form.lib";
import { clearErrors, openErrors } from "../_lib/form-errors.lib";
import { focusFirstError, type FormApi } from "./form-context.client";

/** What the server answered. `stale`: somebody else saved, so nothing can be saved before a reload. */
export type Problem = { text: string; stale: boolean };

/** One form's values, mistakes and template. */
export function useFormState(initial: SalesForm, template: TemplateValues | null, mode: FillMode) {
  const [state, setState] = useState<FillState>({ form: initial, filled: initial, salaryFilled: false });
  const { form } = state;
  const [errors, setErrors] = useState<FormErrors>({});
  const [problem, setProblem] = useState<Problem | null>(null);
  const changed = useMemo(() => (template ? changedFields(form, template, mode) : []), [form, template, mode]);

  /** A corrected field loses its mistake. What the server said goes too, except that somebody else saved: that stays true. */
  const edited = (fields: string[]) => {
    setErrors((now) => clearErrors(now, fields));
    setProblem((now) => (now?.stale ? now : null));
  };
  const api: FormApi = {
    form,
    errors,
    changed,
    set: (patch) => {
      setState((now) => ({ ...now, form: { ...now.form, ...patch } }));
      edited(Object.keys(patch));
    },
    setPay: (patch: Partial<PayForm>) => {
      setState((now) =>
        now.form.pay ? { ...now, form: { ...now.form, pay: { ...now.form.pay, ...patch } }, salaryFilled: now.salaryFilled && patch.salary === undefined } : now,
      );
      edited(Object.keys(patch));
    },
    reset: (field: FormField) => {
      if (!template) return;
      setState((now) => ({ ...now, form: resetField(now.form, template, field, mode), salaryFilled: now.salaryFilled || field === "salary" }));
      edited([field]);
    },
  };
  /** Puts a template in the plan's fields. Mistakes elsewhere stay. `own`: the salary from before any template. */
  const fill = (values: TemplateValues, own: string) => {
    const next = chooseTemplate(state, values, mode, own);
    setState(next);
    setErrors((now) => clearErrors(openErrors(now, next.form, { plan: false, reason: false }), mode === "new" ? ["role", "employmentType", "hoursPerDay"] : []));
    setProblem((now) => (now?.stale ? now : null));
  };
  const replace = (next: SalesForm) => {
    setState({ form: next, filled: next, salaryFilled: false });
    setErrors({});
    setProblem(null);
  };
  const showErrors = (next: FormErrors) => {
    setErrors(next);
    setProblem(null);
    focusFirstError(next);
  };
  /** A refusal shows at its fields. One about no field that is on the page is said beside the button. */
  const refuse = (answer: Parameters<typeof refusalOf>[0], shows: { plan: boolean; reason: boolean }) => {
    const refusal = refusalOf(answer, form);
    const fields = openErrors(refusal.fields ?? {}, form, shows);
    if (Object.keys(fields).length) return showErrors(fields);
    setErrors({});
    setProblem({ text: refusal.error, stale: answer.error === "changed" });
  };
  return { form, state, api, problem, setProblem, fill, replace, showErrors, refuse };
}

/** Asks before the tab closes with work that isn't saved. */
export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}
