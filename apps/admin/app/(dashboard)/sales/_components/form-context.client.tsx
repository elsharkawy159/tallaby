"use client";

import { createContext, useContext, type HTMLAttributes, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@workspace/ui/components/field";
import { Input } from "@workspace/ui/components/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import { Switch } from "@workspace/ui/components/switch";
import { Textarea } from "@workspace/ui/components/textarea";
import { Pill } from "@/components/admin-ui";
import { firstError, type FormErrors, type FormField, type PayForm, type SalesForm } from "../_lib/sales-form.lib";
import { COPY, FIELD_LABELS } from "../_lib/sales.copy";

/** The form a person and a template share: every field reads its value, mistake and mark from here. */
export type FormApi = {
  form: SalesForm;
  errors: FormErrors;
  /** Fields that differ from the chosen template. */
  changed: readonly FormField[];
  set: (patch: Partial<SalesForm>) => void;
  setPay: (patch: Partial<PayForm>) => void;
  reset: (field: FormField) => void;
};

const FormContext = createContext<FormApi | null>(null);
export const FormProvider = FormContext.Provider;
export function useSalesForm(): FormApi {
  const api = useContext(FormContext);
  if (!api) throw new Error("A sales field is outside its form");
  return api;
}

export const fieldId = (field: FormField) => `sales-${field}`;

/** Puts the focus on the first field with a mistake. The weights' one total sits on the first weight. */
export function focusFirstError(errors: FormErrors): void {
  const first = firstError(errors);
  if (!first) return;
  const ids = first === "weights" ? [fieldId("registeredWeight"), fieldId("payingWeight")] : [fieldId(first)];
  const focus = () => ids.map((id) => document.getElementById(id)).find(Boolean)?.focus();
  // After the render that marks the fields and makes a locked form usable again.
  requestAnimationFrame(() => requestAnimationFrame(focus));
}

export const errorId = (field: FormField) => `${fieldId(field)}-error`;
const hintId = (field: FormField) => `${fieldId(field)}-hint`;

const describedBy = (field: FormField, hint: ReactNode, error: string | undefined, also?: string) =>
  [error && errorId(field), Boolean(hint) && hintId(field), also].filter(Boolean).join(" ") || undefined;

/** Says that a field differs from the template, with the way back. */
export function ChangedMark({ field }: { field: FormField }) {
  const { changed, reset } = useSalesForm();
  if (!changed.includes(field)) return null;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <Pill tone="primary">{COPY.person.changedMark}</Pill>
      <Button type="button" variant="link" size="sm" className="h-6 px-0 text-xs" onClick={() => reset(field)}>
        <RotateCcw className="size-3" aria-hidden />
        {COPY.person.resetOne}
        <span className="sr-only">: {FIELD_LABELS[field]}</span>
      </Button>
    </span>
  );
}

/** The label, hint, mistake and mark around any control. */
function Frame({ field, label, hint, children }: { field: FormField; label?: ReactNode; hint?: ReactNode; children: ReactNode }) {
  const error = useSalesForm().errors[field];
  return (
    <Field className="gap-1.5" data-invalid={error ? true : undefined}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
        <FieldLabel htmlFor={fieldId(field)}>{label ?? FIELD_LABELS[field]}</FieldLabel>
        <ChangedMark field={field} />
      </div>
      {children}
      {hint && (
        <FieldDescription id={hintId(field)} className="text-[13px]">
          {hint}
        </FieldDescription>
      )}
      <FieldError id={errorId(field)}>{error}</FieldError>
    </Field>
  );
}

type TextField = { [K in keyof SalesForm]-?: SalesForm[K] extends string ? K : never }[keyof SalesForm] | keyof PayForm;
const PAY_FIELDS: readonly string[] = ["salary", "notes", "reason"];

export function TextInput({
  field,
  label,
  hint,
  also,
  multiline = false,
  ...input
}: {
  field: TextField;
  label?: ReactNode;
  hint?: ReactNode;
  /** The id of one more text that describes the field. */
  also?: string;
  multiline?: boolean;
  type?: "text" | "email" | "tel" | "url" | "date";
  inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
  dir?: "auto" | "ltr";
  min?: string;
  max?: string;
  maxLength?: number;
}) {
  const { form, errors, set, setPay } = useSalesForm();
  const isPay = PAY_FIELDS.includes(field);
  const value = (isPay ? form.pay?.[field as keyof PayForm] : form[field as keyof SalesForm]) as string | undefined;
  const props = {
    id: fieldId(field),
    name: field,
    value: value ?? "",
    "aria-invalid": errors[field] || (errors.weights && field.endsWith("Weight")) ? true : undefined,
    "aria-describedby": describedBy(field, hint, errors[field], also),
    onChange: (event: { target: { value: string } }) => (isPay ? setPay({ [field]: event.target.value }) : set({ [field]: event.target.value })),
  };
  return (
    <Frame field={field} label={label} hint={hint}>
      {multiline ? <Textarea rows={3} dir={input.dir} maxLength={input.maxLength} {...props} /> : <Input autoComplete="off" {...input} {...props} />}
    </Frame>
  );
}

type ChoiceField = "locale" | "managerId" | "employmentType" | "extraKey";
/** Radix takes no empty value. */
const NONE = "none";

export function ChoiceInput({ field, options, hint }: { field: ChoiceField; options: { value: string; label: ReactNode }[]; hint?: ReactNode }) {
  const { form, errors, set } = useSalesForm();
  return (
    <Frame field={field} hint={hint}>
      <Select value={form[field] || NONE} onValueChange={(value) => set({ [field]: value === NONE ? "" : value })}>
        <SelectTrigger id={fieldId(field)} className="w-full" aria-invalid={errors[field] ? true : undefined} aria-describedby={describedBy(field, hint, errors[field])}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value || NONE} value={option.value || NONE}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Frame>
  );
}

type SwitchField = "registeredOn" | "payingOn" | "registeredUnlockOn" | "payingUnlockOn" | "extraOn" | "prorate";

export function SwitchInput({ field, hint, children }: { field: SwitchField; hint?: ReactNode; children?: ReactNode }) {
  const { form, errors, set } = useSalesForm();
  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <FieldLabel htmlFor={fieldId(field)}>{FIELD_LABELS[field]}</FieldLabel>
          {hint && (
            <p id={hintId(field)} className="text-[13px] text-muted-foreground">
              {hint}
            </p>
          )}
          <ChangedMark field={field} />
        </div>
        <Switch id={fieldId(field)} checked={form[field]} onCheckedChange={(on) => set({ [field]: on })} aria-describedby={describedBy(field, hint, errors[field])} />
      </div>
      <FieldError id={errorId(field)}>{errors[field]}</FieldError>
      {children}
    </div>
  );
}
