"use client";

import { useEffect, useMemo, useState } from "react";
import {
  changedFields,
  fillFrom,
  refusalOf,
  resetField,
  type FillMode,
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

/** One form's values, mistakes and template. `filled` is the form right after the last fill: what differs since is the admin's own work. */
export function useFormState(initial: SalesForm, template: TemplateValues | null, mode: FillMode) {
  const [form, setForm] = useState(initial);
  const [filled, setFilled] = useState(initial);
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
      setForm((now) => ({ ...now, ...patch }));
      edited(Object.keys(patch));
    },
    setPay: (patch: Partial<PayForm>) => {
      setForm((now) => (now.pay ? { ...now, pay: { ...now.pay, ...patch } } : now));
      edited(Object.keys(patch));
    },
    reset: (field: FormField) => {
      if (!template) return;
      setForm((now) => resetField(now, template, field, mode));
      edited([field]);
    },
  };
  /** Puts a template in the plan's fields. Mistakes elsewhere stay. */
  const fill = (values: TemplateValues) => {
    const next = fillFrom(form, values, mode, template);
    setForm(next);
    setFilled(next);
    setErrors((now) => clearErrors(openErrors(now, next, { plan: false, reason: false }), mode === "new" ? ["role", "employmentType", "hoursPerDay"] : []));
    setProblem((now) => (now?.stale ? now : null));
  };
  const replace = (next: SalesForm) => {
    setForm(next);
    setFilled(next);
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
  return { form, filled, api, problem, setProblem, fill, replace, showErrors, refuse };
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
