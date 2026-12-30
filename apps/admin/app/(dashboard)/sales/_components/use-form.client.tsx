"use client";

import { useEffect, useMemo, useState } from "react";
import {
  changedFields,
  fillFrom,
  resetField,
  type FillMode,
  type FormErrors,
  type FormField,
  type PayForm,
  type SalesForm,
  type TemplateValues,
} from "../_lib/sales-form.lib";
import { focusFirstError, type FormApi } from "./form-context.client";

/** One form's values, mistakes and template. `filled` is the form right after the last fill: what differs since is the admin's own work. */
export function useFormState(initial: SalesForm, template: TemplateValues | null, mode: FillMode) {
  const [form, setForm] = useState(initial);
  const [filled, setFilled] = useState(initial);
  const [errors, setErrors] = useState<FormErrors>({});
  const changed = useMemo(() => (template ? changedFields(form, template, mode) : []), [form, template, mode]);

  const clear = (fields: string[]) =>
    setErrors((now) => {
      const gone = (field: string) => fields.includes(field) || (field === "weights" && fields.some((name) => name.endsWith("Weight") || name.endsWith("On")));
      return Object.fromEntries(Object.entries(now).filter(([field]) => !gone(field)));
    });
  const api: FormApi = {
    form,
    errors,
    changed,
    set: (patch) => {
      setForm((now) => ({ ...now, ...patch }));
      clear(Object.keys(patch));
    },
    setPay: (patch: Partial<PayForm>) => {
      setForm((now) => (now.pay ? { ...now, pay: { ...now.pay, ...patch } } : now));
      clear(Object.keys(patch));
    },
    reset: (field: FormField) => {
      if (!template) return;
      setForm((now) => resetField(now, template, field, mode));
      clear([field]);
    },
  };
  /** Puts a template or another plan in the plan's fields. */
  const fill = (values: TemplateValues, fillMode: FillMode = mode) => {
    const next = fillFrom(form, values, fillMode);
    setForm(next);
    setFilled(next);
    setErrors({});
  };
  const replace = (next: SalesForm) => {
    setForm(next);
    setFilled(next);
    setErrors({});
  };
  const showErrors = (next: FormErrors) => {
    setErrors(next);
    focusFirstError(next);
  };
  return { form, filled, api, fill, replace, showErrors };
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
